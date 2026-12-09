// Scene, camera, input and HUD for the Undersoil prototype.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Game, TYPES, ROOMS, STRONG, WEAK, ARMY_TYPES, LOOK, FORMS } from './game.js';
import { EnemyAI } from './ai.js';
import { W, D, H, CS, diggable, buildChunk, buildWater, buildTunnels } from './world.js';
import { nearestWalkable } from './path.js';
import { AntRenderer } from './render.js';

const $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1d1a17);
scene.fog = new THREE.Fog(0x1d1a17, 160, 320);
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, .5, 800);
const controls = new OrbitControls(camera, renderer.domElement);
controls.mouseButtons = { LEFT: -1, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: -1 };
controls.enableDamping = true; controls.maxPolarAngle = 1.45; controls.minDistance = 12; controls.maxDistance = 260;
controls.screenSpacePanning = false;

scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x5a4330, 1.1));
const sun = new THREE.DirectionalLight(0xfff1dc, 2.2);
sun.position.set(W / 2 - 50, 140, D / 2 + 60); sun.target.position.set(W / 2, 10, D / 2);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -W * .7, right: W * .7, top: D * .9, bottom: -D * .9, near: 10, far: 320 });
sun.shadow.bias = -0.0008; sun.shadow.normalBias = .04;
scene.add(sun, sun.target);

// table + glass antarium
const table = new THREE.Mesh(new THREE.BoxGeometry(W + 40, 4, D + 30), new THREE.MeshStandardMaterial({ color: 0x4a3426, roughness: .7 }));
table.position.set(W / 2, -2.6, D / 2); table.receiveShadow = true; scene.add(table);
const glass = new THREE.MeshPhysicalMaterial({ color: 0xcfe6f0, transparent: true, opacity: .1, roughness: .05, metalness: 0, depthWrite: false, side: THREE.DoubleSide });
const frameM = new THREE.MeshStandardMaterial({ color: 0x23272b, roughness: .4, metalness: .6 });
const tank = new THREE.Group(); scene.add(tank);
const GH = H + 2;
for (const [w, h, d, x, y, z] of [[W, GH, .3, W / 2, GH / 2, -.15], [W, GH, .3, W / 2, GH / 2, D + .15], [.3, GH, D, -.15, GH / 2, D / 2], [.3, GH, D, W + .15, GH / 2, D / 2]]) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glass); m.position.set(x, y, z); m.renderOrder = 9; tank.add(m);
}
for (const [x, z] of [[0, 0], [W, 0], [0, D], [W, D]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.8, GH + .6, .8), frameM); p.position.set(x, GH / 2 - .3, z); p.castShadow = true; tank.add(p); }
for (const y of [-.2]) {
  for (const [w, d, x, z] of [[W + .8, .8, W / 2, 0], [W + .8, .8, W / 2, D], [.8, D + .8, 0, D / 2], [.8, D + .8, W, D / 2]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, .6, d), frameM); b.position.set(x, y, z); tank.add(b); }
}

// ---- game ----
let game, ai, ants, chunks = new Map(), waterMesh = null;
const soilMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const waterMat = new THREE.MeshStandardMaterial({ color: 0x3f86b0, transparent: true, opacity: .62, roughness: .1, metalness: .1, depthWrite: false });
let attackMode = false;
let sel = new Set(), tool = 'select', paused = false, speed = 1, xray = false, sliceOn = false, sliceZ = Math.round(D / 2);

function newGame() {
  if (typeof badges !== 'undefined') { for (const d of badges.values()) d.remove(); badges.clear(); }
  for (const m of chunks.values()) { scene.remove(m); m.geometry.dispose(); } chunks.clear();
  if (waterMesh) { scene.remove(waterMesh); waterMesh.geometry.dispose(); waterMesh = null; }
  if (tunnelMesh) { scene.remove(tunnelMesh); tunnelMesh.geometry.dispose(); tunnelMesh = null; } tunnelDirty = true;
  if (ants) for (const o of [...scene.children]) if (o.isInstancedMesh || o === ants.dropRing || ants.plants.includes(o)) scene.remove(o);
  game = new Game(7 + Math.floor(Math.random() * 1000));
  const diff = $('diff').value;
  ai = new EnemyAI(game, 1, diff === 'easy' ? { bonus: 0, firstAttack: 300, raidSize: 10, armyEvery: 28, maxWorkers: 10, waveGrowth: 6, maxArmy: 30, maxTowers: 1, extraRooms: false, harass: false } : diff === 'hard' ? { bonus: 1, firstAttack: 120, raidSize: 12, armyEvery: 0, maxWorkers: 16, maxArmy: 999 } : {});
  ants = new AntRenderer(scene); ants.setXray(xray);
  game.world.slice = sliceOn ? sliceZ : null; game.world.fogOn = fog; for (const k in bands) delete bands[k]; drawBands(); setPlan(false);
  sel.clear(); $('over').style.display = 'none'; setLevel(game.colonies[0].nest.royal[1]);
  // build all chunks up front
  while (game.world.dirty.size) rebuildSome(999);
  const e = game.colonies[0].nest.entrance;
  controls.target.set(e[0] + 8, 18, e[2]); camera.position.set(e[0] + 8, 44, e[2] + 30); controls.update();
}

function rebuildSome(max) {
  const w = game.world; let n = 0;
  for (const k of w.dirty) {
    if (n++ >= max) break;
    w.dirty.delete(k);
    const [cx, cy, cz] = k.split(',').map(Number);
    if (cx * CS >= W || cy * CS >= H || cz * CS >= D) continue;
    const old = chunks.get(k); if (old) { scene.remove(old); old.geometry.dispose(); }
    tunnelDirty = true;
    const up = chunks.get(cx + ',' + (cy + 1) + ',' + cz); if (up) up.userData.h = null;  // its ground cache may reach down into this chunk
    const m = new THREE.Mesh(buildChunk(w, cx, cy, cz), soilMat); m.castShadow = m.receiveShadow = true; chunks.set(k, m); scene.add(m);
  }
}
// Height of the smooth ground mesh under a point, cached per chunk on a quarter-cell grid
const groundRay = new THREE.Raycaster(), groundDown = new THREE.Vector3(0, -1, 0), groundO = new THREE.Vector3();
function groundAt(x, y, z) {
  const cy = Math.floor(y), qx = Math.round(x * 4), qz = Math.round(z * 4);
  const key = Math.floor(x / CS) + ',' + Math.floor(cy / CS) + ',' + Math.floor(z / CS);
  const m = chunks.get(key); if (!m) return null;
  if (game.world.wet(Math.floor(x), cy - 1, Math.floor(z)) > .3) return null;   // swimming or on a bridge: stay on the water
  const cache = m.userData.h ||= new Map(), ck = qx + ',' + cy + ',' + qz;
  if (cache.has(ck)) return cache.get(ck);
  const meshes = [m], below = chunks.get(Math.floor(x / CS) + ',' + Math.floor((cy - 1) / CS) + ',' + Math.floor(z / CS)); if (below && below !== m) meshes.push(below);
  groundO.set(qx / 4, cy + .85, qz / 4); groundRay.set(groundO, groundDown); groundRay.far = 2.2;
  const hit = groundRay.intersectObjects(meshes, false)[0];
  const r = hit ? { y: hit.point.y, n: hit.face.normal.clone() } : null;
  if (cache.size > 4000) cache.clear();
  cache.set(ck, r); return r;
}
// X-ray tunnel shapes
const tunnelMat = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0x7a3a10, emissiveIntensity: .9, roughness: .6, transparent: true, opacity: .62, side: THREE.DoubleSide, depthWrite: true });
let tunnelMesh = null, tunnelDirty = true, tunnelT = 0;
function rebuildTunnels(dt) {
  tunnelT -= dt;
  if (!xray) { if (tunnelMesh) tunnelMesh.visible = false; return; }
  if (tunnelDirty && tunnelT <= 0) {
    tunnelDirty = false; tunnelT = .4;
    if (tunnelMesh) { scene.remove(tunnelMesh); tunnelMesh.geometry.dispose(); }
    tunnelMesh = new THREE.Mesh(buildTunnels(game.world), tunnelMat); tunnelMesh.renderOrder = 1; scene.add(tunnelMesh);
  }
  if (tunnelMesh) tunnelMesh.visible = true;
}
let waterT = 0;
function rebuildWater(dt) {
  const w = game.world; waterT -= dt;
  if (!w.waterChanged || waterT > 0) return;
  w.waterChanged = false; waterT = .15;
  if (waterMesh) { scene.remove(waterMesh); waterMesh.geometry.dispose(); }
  waterMesh = new THREE.Mesh(buildWater(w), waterMat); waterMesh.renderOrder = 2; scene.add(waterMesh);
}
function markAll() { for (let x = 0; x < W / CS; x++) for (let y = 0; y < Math.ceil(H / CS); y++) for (let z = 0; z < D / CS; z++) game.world.dirty.add(x + ',' + y + ',' + z); game.world.waterChanged = true; waterT = 0; }

// ---- views ----
function setSlice(on, z = sliceZ) {
  sliceOn = on; sliceZ = Math.max(1, Math.min(D - 1, z));
  game.world.slice = on ? sliceZ : null; markAll(); rebuildSome(999);
  $('bSlice').classList.toggle('on', on); $('slz').value = sliceZ; $('slzv').textContent = on ? 'cut at row ' + sliceZ : 'off';
  tank.children.forEach((m, i) => { if (i === 1) m.visible = !on; });
}
function setXray(on) {
  xray = on; soilMat.transparent = on; soilMat.opacity = on ? .07 : 1; sun.castShadow = !on; tunnelDirty = true; soilMat.depthWrite = !on; soilMat.needsUpdate = true;
  ants.setXray(on); $('bXray').classList.toggle('on', on);
}
// Side view: cut the tank open at your nest and look straight at the cut face
function sideView() {
  const n = game.colonies[0].nest, r = n.royal;
  if (!sliceOn) setSlice(true, r[2] + 1);
  controls.target.set(r[0] + 6, r[1] + 3, sliceZ); camera.position.set(r[0] + 6, r[1] + 9, sliceZ + 40); controls.update();
}
function setTool(t) { tool = t; tunnelStart = null; controls.enableZoom = t !== 'tunnel' && t !== 'chamber'; if (typeof ghost !== 'undefined') ghost.count = 0; for (const b of document.querySelectorAll('[data-tool]')) b.classList.toggle('on', b.dataset.tool === t); renderer.domElement.style.cursor = t === 'select' ? 'default' : 'crosshair'; }
let fog = true, seen = new Set(), fogT = 0;
const hiddenFn = u => (sliceOn && u.cell[2] > sliceZ && !sel.has(u.squad)) || (fog && u.team !== undefined && u.team !== 0 && !seen.has(u));
// fog of war for units: you only see enemies near your own ants (scouts matter)
function updateFog() {
  seen = new Set(); const mine = game.units.filter(u => u.team === 0);
  const w = game.world; for (const m of mine) if (m.type !== 'tower' || !m.explored) { if (w.explore(m.cell[0], m.cell[1], m.cell[2], m.type === 'scout' ? 7 : 5)) w.waterChanged = true; m.explored = true; }
  for (const e of game.units) { if (e.team === 0) continue; for (const m of mine) { const r = TYPES[m.type].sight || 11; if (Math.abs(m.pos.x - e.pos.x) < r && m.pos.distanceToSquared(e.pos) < r * r) { seen.add(e); break; } } }
}
function setFog(on) { fog = on; $('bFog').classList.toggle('on', on); if (game.world.fogOn !== on) { game.world.fogOn = on; markAll(); } }

// ---- picking ----
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function terrainHit(cx, cy) {
  ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  return game.world.raycast(ray.ray.origin, ray.ray.direction);
}
const proj = new THREE.Vector3();
function toScreen(p) { proj.copy(p).project(camera); return proj.z < 1 ? [(proj.x + 1) / 2 * innerWidth, (1 - proj.y) / 2 * innerHeight] : null; }
function unitAt(cx, cy, pred, r = 18) {
  let best = null, bd = r;
  for (const u of game.units) { if (!pred(u) || hiddenFn(u)) continue; const s = toScreen(u.pos); if (!s) continue; const d = Math.hypot(s[0] - cx, s[1] - cy); if (d < bd) { bd = d; best = u; } }
  return best;
}
// ---- dig planning ----
// Where a dig tool points: the cut face in slice view, a depth plane in X-ray, else the ground you click.
let digLevel = 12;
const levelPlane = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6fd3ff, transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide }));
const levelGrid = new THREE.GridHelper(Math.max(W, D), Math.max(W, D), 0x6fd3ff, 0x6fd3ff); levelGrid.material.transparent = true; levelGrid.material.opacity = .18; levelGrid.material.depthWrite = false;
levelPlane.renderOrder = levelGrid.renderOrder = 2; scene.add(levelPlane, levelGrid);
const DIG_TOOLS = ['dig', 'tunnel', 'chamber'];
const usePlane = () => xray && !sliceOn;
function setLevel(y) { digLevel = Math.max(1, Math.min(H - 2, y)); $('lvl').value = digLevel; $('lvlv').textContent = 'row ' + digLevel; }
function digTarget(cx, cy) {
  ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  if ((tool === 'tunnel' || tool === 'chamber') && !sliceOn) return toolTarget();
  if (usePlane()) {
    const o = ray.ray.origin, d = ray.ray.direction; if (Math.abs(d.y) < 1e-4) return null;
    const t = (digLevel + .5 - o.y) / d.y; if (t < 0) return null;
    const x = Math.floor(o.x + d.x * t), z = Math.floor(o.z + d.z * t);
    return game.world.inb(x, digLevel, z) ? [x, digLevel, z] : null;
  }
  const h = game.world.raycast(ray.ray.origin, ray.ray.direction);
  return h && !h.floor ? [h.x, h.y, h.z] : null;
}
function brushCells(c) {
  const r = +$('brush').value, out = [];
  for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) if (dx * dx + dy * dy + dz * dz <= r * r + .5) out.push([c[0] + dx, c[1] + dy, c[2] + dz]);
  return out;
}
function chamberCells(c) {
  const size = +$('brush').value, rx = [2.5, 3.5, 4.5, 6][size], rz = rx * .75, ry = size > 1 ? 2.2 : 1.6, out = [];
  // flat floor: the chamber sits on the clicked row and rises above it
  for (let dx = -Math.ceil(rx); dx <= rx; dx++) for (let dz = -Math.ceil(rz); dz <= rz; dz++) for (let dy = 0; dy <= Math.ceil(ry); dy++)
    if ((dx / rx) ** 2 + (dz / rz) ** 2 + (dy / (ry + .4)) ** 2 <= 1) out.push([c[0] + dx, c[1] + dy, c[2] + dz]);
  return out;
}
function tunnelCells(a, b) {
  const out = new Map(), n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 2));
  for (let i = 0; i <= n; i++) {
    const k = i / n, x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k, z = a[2] + (b[2] - a[2]) * k;
    // 2 cells tall, 2 wide: room for ants going both ways
    for (const [dx, dy, dz] of [[0, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1], [1, 1, 0], [0, 1, 1]]) { const c = [Math.round(x) + dx, Math.round(y) + dy, Math.round(z) + dz]; out.set(c.join(), c); }
  }
  return [...out.values()];
}
// ---- aiming tunnels and chambers ----
// The spot is straight below the cursor, at a depth you set with the wheel. It snaps onto existing tunnels,
// chambers and planned cells near that spot, and in X-ray you can click a glowing tunnel directly.
let snapNote = '', digDepth = 0;
const openAt = (X, Y, Z) => { const w = game.world; return w.inb(X, Y, Z) && ((w.vox[w.idx(X, Y, Z)] === 0 && Y < w.surf[X + W * Z] && !w.unknown(X, Y, Z)) || game.colonies[0].jobs.has(w.idx(X, Y, Z))); };
function floorOf(c) { let [x, y, z] = c; for (let k = 0; k < 3 && y > 1 && openAt(x, y - 1, z); k++) y--; return [x, y, z]; }
function snapAt(x, y, z, r) {
  let best = null, bd = 1e9;
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let dy = -r; dy <= r; dy++) {
    if (!openAt(x + dx, y + dy, z + dz)) continue; const d = dy * dy * 2 + dx * dx + dz * dz; if (d < bd) { bd = d; best = [x + dx, y + dy, z + dz]; }
  }
  return best && floorOf(best);
}
function snapName(c) { const w = game.world; return game.colonies[0].jobs.has(w.idx(...c)) ? 'snaps to a planned tunnel' : 'joins an existing tunnel'; }
function toolTarget() {
  const w = game.world, o = ray.ray.origin, d = ray.ray.direction; snapNote = '';
  const alt = keys['alt'] && tool === 'tunnel' && tunnelStart;
  if (xray && !alt) { const t = w.raycast(o, d, 400, openAt); if (t && !t.floor) { const c = floorOf([t.x, t.y, t.z]); snapNote = snapName(c); return c; } }
  const h = w.raycast(o, d); if (!h || h.floor) return null;
  let x = h.x, z = h.z;
  // in X-ray you see through the soil, so aim where the ray crosses the chosen depth, not under the surface
  const atDepth = y => { if (!xray || Math.abs(d.y) < 1e-4) return; const t = (y + .5 - o.y) / d.y; if (t <= 0) return; const X = Math.floor(o.x + d.x * t), Z = Math.floor(o.z + d.z * t); if (w.inb(X, y, Z)) { x = X; z = Z; } };
  if (tool === 'tunnel' && tunnelStart) {
    const s = tunnelStart, y = Math.max(1, Math.min(H - 2, s[1] + tunnelDy));
    if (alt) return [s[0], y, s[2]];
    atDepth(y);
    const sn = snapAt(x, y, z, 2); if (sn && !(sn[0] === s[0] && sn[2] === s[2] && sn[1] === s[1])) { snapNote = snapName(sn); return sn; }
    return [x, y, z];
  }
  let y = Math.max(1, w.top(x, z) - digDepth);
  if (xray && digDepth) { atDepth(y); y = Math.max(1, w.top(x, z) - digDepth); }
  const sn = snapAt(x, y, z, digDepth ? 2 : 3); if (sn) { snapNote = snapName(sn); return sn; }
  return [x, y, z];
}
let tunnelStart = null, tunnelDy = 0;
// while a tunnel is being laid, the wheel (or R / PgDn) sets how far the end goes down or up
function setTunnelStart(c) { tunnelStart = c; tunnelDy = 0; }
function nudgeDepth(d) { digDepth = Math.max(0, Math.min(H - 4, digDepth - d)); hoverPlan(mouse.x, mouse.y); }
function nudgeTunnel(d) { tunnelDy = Math.max(1 - tunnelStart[1], Math.min(H - 2 - tunnelStart[1], tunnelDy + d)); hoverPlan(mouse.x, mouse.y); }
function planCells(c) {
  if (!c) return [];
  if (tool === 'dig') return brushCells(c);
  if (tool === 'chamber') return chamberCells(c);
  if (tool === 'tunnel') return tunnelStart ? tunnelCells(tunnelStart, c) : [c];
  return [];
}
// every plan action is one undo step (a brush stroke counts as one)
const undoStack = []; let batch = null;
function newBatch() { batch = []; undoStack.push(batch); if (undoStack.length > 40) undoStack.shift(); }
function applyCells(cells, add) {
  const w = game.world, jobs = game.colonies[0].jobs;
  if (!batch) newBatch();
  for (const [x, y, z] of cells) {
    if (!w.inb(x, y, z)) continue;
    if (tool === 'dig' && !usePlane() && !w.shown(x, y, z)) continue;   // brush paints what you can see
    const i = w.idx(x, y, z), had = jobs.has(i);
    if (add) { game.addJob(0, x, y, z); if (!had && jobs.has(i)) batch.push([x, y, z, 1]); }
    else if (had) { game.removeJob(0, x, y, z); batch.push([x, y, z, 0]); }
  }
}
function undo() {
  while (undoStack.length && !undoStack[undoStack.length - 1].length) undoStack.pop();
  const b = undoStack.pop(); if (!b) { game.say('Nothing to undo.'); return; }
  for (const [x, y, z, added] of b) { if (added) game.removeJob(0, x, y, z); else game.addJob(0, x, y, z); }
  batch = null; game.say('Undid the last dig plan change.');
}
// eraser: removes planned cells under the cursor on screen, however deep they are
const eraseR = () => 14 + 12 * +$('brush').value;
function eraseCells(cx, cy) {
  const out = [], v = new THREE.Vector3();
  for (const j of game.colonies[0].jobs.values()) {
    if (sliceOn && j.z > sliceZ) continue;
    v.set(j.x + .5, j.y + .5, j.z + .5).project(camera); if (v.z > 1) continue;
    const sx = (v.x + 1) / 2 * innerWidth, sy = (1 - v.y) / 2 * innerHeight;
    if (Math.hypot(sx - cx, sy - cy) < eraseR()) out.push([j.x, j.y, j.z]);
  }
  return out;
}
// Shift+click with the eraser removes the whole connected planned section under the cursor
function eraseSection(cx, cy) {
  const start = eraseCells(cx, cy); if (!start.length) return [];
  const jobs = game.colonies[0].jobs, w = game.world, seen = new Set(), q = [start[0]], out = [];
  seen.add(w.idx(...start[0]));
  while (q.length) {
    const c = q.pop(); out.push(c);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      const n = [c[0] + dx, c[1] + dy, c[2] + dz]; if (!w.inb(...n)) continue; const i = w.idx(...n);
      if (!seen.has(i) && jobs.has(i)) { seen.add(i); q.push(n); }
    }
  }
  return out;
}
// preview ghost of what the tool would mark
const ghost = new THREE.InstancedMesh(new THREE.BoxGeometry(1.04, 1.04, 1.04), new THREE.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, opacity: .4, depthTest: false, depthWrite: false }), 4000);
ghost.renderOrder = 8; ghost.frustumCulled = false; ghost.count = 0; scene.add(ghost);
const gm = new THREE.Matrix4();
function showGhost(cells, any = false) {
  let n = 0; const w = game.world;
  for (const [x, y, z] of cells) { if (n >= 4000) break; if (!w.inb(x, y, z) || (!any && !diggable(w.vox[w.idx(x, y, z)]))) continue; gm.makeTranslation(x + .5, y + .5, z + .5); ghost.setMatrixAt(n++, gm); }
  ghost.count = n; ghost.instanceMatrix.needsUpdate = true;
}
function hoverPlan(cx, cy) {
  ghost.material.color.set(tool === 'erase' ? 0xff5a4a : 0x7fe0ff);
  if (tool === 'erase') { showGhost(keys['shift'] ? eraseSection(cx, cy) : eraseCells(cx, cy), true); return; }
  if (tool === 'tower' || tool === 'trap') { const c = placeTarget(cx, cy); showGhost(c ? [c] : [], true); return; }
  const c = DIG_TOOLS.includes(tool) ? digTarget(cx, cy) : null;
  showGhost(c ? planCells(c) : []);
  tunnelGuide(c, cx, cy);
}
// depth readout and a plumb line from the tunnel end up to the surface, so slopes and shafts are easy to judge
const guideLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]), new THREE.LineDashedMaterial({ color: 0x7fe0ff, dashSize: .5, gapSize: .3, depthTest: false, transparent: true }));
guideLine.renderOrder = 9; guideLine.visible = false; scene.add(guideLine);
const depthTip = document.createElement('div'); depthTip.className = 'depthtip'; document.body.appendChild(depthTip);
const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.12, 1.12, 1.12));
const aimBox = new THREE.LineSegments(boxEdges, new THREE.LineBasicMaterial({ color: 0x7fe0ff, depthTest: false, transparent: true }));
const startBox = new THREE.LineSegments(boxEdges, new THREE.LineBasicMaterial({ color: 0xffb340, depthTest: false, transparent: true }));
aimBox.renderOrder = startBox.renderOrder = 10; aimBox.visible = startBox.visible = false; scene.add(aimBox, startBox);
function tunnelGuide(c, cx, cy) {
  const on = (tool === 'tunnel' || tool === 'chamber') && c && !sliceOn;
  guideLine.visible = aimBox.visible = !!on; depthTip.style.display = on ? 'block' : 'none';
  startBox.visible = !!(tool === 'tunnel' && tunnelStart); if (tunnelStart) startBox.position.set(tunnelStart[0] + .5, tunnelStart[1] + .5, tunnelStart[2] + .5);
  if (!on) return;
  aimBox.position.set(c[0] + .5, c[1] + .5, c[2] + .5); aimBox.material.color.set(snapNote ? 0x7dff6a : 0x7fe0ff);
  if (!(tool === 'tunnel' && tunnelStart)) {
    const top = game.world.top(c[0], c[2]), below = Math.max(0, top - c[1]);
    guideLine.geometry.setFromPoints([new THREE.Vector3(c[0] + .5, c[1] + .5, c[2] + .5), new THREE.Vector3(c[0] + .5, Math.max(top, c[1]) + 1.5, c[2] + .5)]); guideLine.computeLineDistances();
    depthTip.innerHTML = `<b>${tool === 'tunnel' ? 'Start' : 'Chamber floor'}: ${below ? below + ' below the surface' : 'at the surface'}</b>${snapNote ? ' · <i>' + snapNote + '</i>' : ''}<br><span>Wheel or R / PgDn: deeper or higher · Shift+wheel: zoom${xray ? '' : ' · X-ray (X) lets you click tunnels directly'}</span>`;
    depthTip.style.transform = `translate(${cx + 18}px,${cy + 14}px)`; return;
  }
  const top = game.world.surf[c[0] + W * c[2]] ?? c[1];
  guideLine.geometry.setFromPoints([new THREE.Vector3(c[0] + .5, c[1] + .5, c[2] + .5), new THREE.Vector3(c[0] + .5, Math.max(top, c[1]) + 1.5, c[2] + .5)]); guideLine.computeLineDistances();
  const dy = c[1] - tunnelStart[1], below = top - c[1];
  depthTip.innerHTML = `<b>End: ${dy === 0 ? 'level' : dy < 0 ? '↓ ' + -dy + ' down' : '↑ ' + dy + ' up'}</b> from start · ${below > 0 ? below + ' below the surface' : 'at the surface'}${snapNote ? ' · <i>' + snapNote + '</i>' : ''}<br><span>Wheel or R / PgDn: deeper or higher · hold Alt: straight shaft · Shift+click: keep going · right-click: cancel</span>`;
  depthTip.style.transform = `translate(${cx + 18}px,${cy + 14}px)`;
}
// defenses go on floor cells (the air cell just above the ground you click)
function placeTarget(cx, cy) {
  const h = terrainHit(cx, cy); if (!h || h.floor || h.n[1] !== 1) return null;
  return [h.x, h.y + 1, h.z];
}

// Where a right-click sends squads. In X-ray (or plan mode) the click goes through the soil to the
// tunnel or chamber under the cursor, since that is what you are looking at.
function orderTarget(cx, cy) {
  const w = game.world;
  if (xray && !sliceOn) {
    ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
    const t = w.raycast(ray.ray.origin, ray.ray.direction, 400, (x, y, z) => w.vox[w.idx(x, y, z)] === 0 && y < w.surf[x + W * z] && !w.unknown(x, y, z) && w.walkable(x, y, z));
    if (t && !t.floor) return [t.x, t.y, t.z];
  }
  const h = terrainHit(cx, cy); if (!h) return null;
  // clicking the pond: bridgers swim out to the surface, others can walk on a bridge that is already there
  const fc = game.floatCell(Math.floor(h.x), Math.floor(h.z));
  if (fc && ([...sel].some(q => q.type === 'bridger') || w.walkable(...fc))) return fc;
  return nearestWalkable(w, h.x + h.n[0], h.y + h.n[1], h.z + h.n[2], 3);
}
// Draw the route the first squad will take for a moment, so a detour (around the pond, through a
// nest entrance) is visible instead of looking like the ants ignored you.
let routeLine = null;
function showRoute(sq, color) {
  if (routeLine) { scene.remove(routeLine); routeLine.geometry.dispose(); routeLine = null; }
  const u = sq && sq.units.find(u => u.path && u.path.length > 1); if (!u) return;
  const pts = u.path.map(c => new THREE.Vector3(c[0] + .5, c[1] + .35, c[2] + .5));
  routeLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color, dashSize: .6, gapSize: .4, transparent: true, depthTest: false }));
  routeLine.computeLineDistances(); routeLine.renderOrder = 9; routeLine.life = 2.5; scene.add(routeLine);
}

// ---- mouse ----
const cv = renderer.domElement, box = $('box');
let drag = null;
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  if (e.button === 1) return;
  drag = { x: e.clientX, y: e.clientY, b: e.button, moved: false };
  if (DIG_TOOLS.includes(tool) || tool === 'erase') newBatch();
  if (tool === 'erase') { applyCells(e.shiftKey ? eraseSection(e.clientX, e.clientY) : eraseCells(e.clientX, e.clientY), false); hoverPlan(e.clientX, e.clientY); return; }
  if (tool === 'dig') applyCells(planCells(digTarget(e.clientX, e.clientY)), e.button === 0);
  else if (tool === 'chamber') { if (e.button === 0) { const c = planCells(digTarget(e.clientX, e.clientY)), use = $('roomType').value; applyCells(c, true); if (c.length) { if (use !== 'plain') game.planRoom(0, use, c); game.say((use === 'plain' ? 'Chamber' : ROOMS[use].label) + ' planned. Connect it with a tunnel (T) so workers can reach it.'); } } else setTool('select'); }
  else if (tool === 'tunnel') {
    if (e.button === 2) { if (tunnelStart) setTunnelStart(null); else setTool('select'); hoverPlan(e.clientX, e.clientY); return; }
    const c = digTarget(e.clientX, e.clientY); if (!c) return;
    if (!tunnelStart) setTunnelStart(c);
    else { applyCells(tunnelCells(tunnelStart, c), true); setTunnelStart(e.shiftKey ? c : null); }
    hoverPlan(e.clientX, e.clientY);
  }
});
addEventListener('pointermove', e => {
  mouse.x = e.clientX; mouse.y = e.clientY;
  if (e.target === cv) hoverPlan(e.clientX, e.clientY);
  if (!drag) return;
  if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true;
  if (tool === 'dig') { applyCells(planCells(digTarget(e.clientX, e.clientY)), drag.b === 0); return; }
  if (tool === 'erase') { applyCells(eraseCells(e.clientX, e.clientY), false); return; }
  if (tool === 'tunnel' || tool === 'chamber') return;
  if (tool === 'select' && drag.b === 0 && drag.moved) {
    Object.assign(box.style, { display: 'block', left: Math.min(drag.x, e.clientX) + 'px', top: Math.min(drag.y, e.clientY) + 'px', width: Math.abs(e.clientX - drag.x) + 'px', height: Math.abs(e.clientY - drag.y) + 'px' });
  }
});
const mouse = { x: 0, y: 0 };
addEventListener('pointerup', e => {
  if (!drag) return; const d = drag; drag = null; box.style.display = 'none'; batch = null;
  if (DIG_TOOLS.includes(tool) || tool === 'erase' || e.target !== cv && !d.moved) return;
  if ((tool === 'tower' || tool === 'trap') && d.b === 0) { const c = placeTarget(e.clientX, e.clientY); if (c) { const err = game.build(0, tool, c); game.say(err || (tool === 'tower' ? 'Spitter tower built.' : 'Pit trap hidden. It fires once.')); } return; }
  if ((tool === 'tower' || tool === 'trap') && d.b === 2) { setTool('select'); return; }
  if (tool === 'drop' && d.b === 0) { const h = terrainHit(e.clientX, e.clientY); if (h && !h.floor) { game.colonies[0].drop = { x: h.x, z: h.z }; game.say('Spoil heap moved. Workers will drop soil there.'); setTool('select'); } return; }
  if (d.b === 0) {
    if (!e.shiftKey) sel.clear();
    if (d.moved) {
      const x0 = Math.min(d.x, e.clientX), x1 = Math.max(d.x, e.clientX), y0 = Math.min(d.y, e.clientY), y1 = Math.max(d.y, e.clientY);
      for (const u of game.units) { if (u.team || !u.squad || hiddenFn(u)) continue; const s = toScreen(u.pos); if (s && s[0] >= x0 && s[0] <= x1 && s[1] >= y0 && s[1] <= y1) sel.add(u.squad); }
    } else { const u = unitAt(e.clientX, e.clientY, u => u.team === 0 && u.squad); if (u) sel.add(u.squad); }
    updateSel();
  } else if (d.b === 2 && !d.moved && sel.size) {
    const foe = unitAt(e.clientX, e.clientY, u => u.team !== 0);
    if (foe) { for (const s of sel) game.orderSquad(s, { kind: 'attack', target: foe }); marker(foe.pos, 0xff5040); return; }
    const c = orderTarget(e.clientX, e.clientY); if (!c) return;
    const squads = [...sel], am = e.ctrlKey || e.altKey || attackMode; attackMode = false; $('bAtk').classList.remove('on');
    game.orderGroup(squads, c, am ? 'amove' : 'move');
    marker(new THREE.Vector3(c[0] + .5, c[1] + .2, c[2] + .5), am ? 0xff9a40 : 0x7dd6ff);
    showRoute(squads[0], am ? 0xff9a40 : 0x7dd6ff);
  }
});
const markers = [];
function marker(p, color) {
  const m = new THREE.Mesh(new THREE.RingGeometry(.3, .9, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false }));
  m.position.copy(p); m.renderOrder = 7; m.life = .8; scene.add(m); markers.push(m); return m;
}

// ---- keyboard ----
const keys = {};
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
  const k = e.key.toLowerCase(); keys[k] = true;
  if (e.ctrlKey && k === 'z') { e.preventDefault(); undo(); }
  else if (k === 'tab') { e.preventDefault(); setSlice(!sliceOn); }
  else if (k === 'x') setXray(!xray);
  else if (k === 'f' && !e.shiftKey) setFog(!fog);
  else if (k === 'v') sideView();
  else if (k === 'g') setTool(tool === 'dig' ? 'select' : 'dig');
  else if (k === 't') setTool(tool === 'tunnel' ? 'select' : 'tunnel');
  else if (k === 'c') setTool(tool === 'chamber' ? 'select' : 'chamber');
  else if ((tool === 'tunnel' || tool === 'chamber') && !sliceOn && (k === 'r' || k === 'pageup')) tunnelStart && tool === 'tunnel' ? nudgeTunnel(1) : nudgeDepth(1);
  else if ((tool === 'tunnel' || tool === 'chamber') && !sliceOn && (k === 'f' && e.shiftKey || k === 'pagedown')) tunnelStart && tool === 'tunnel' ? nudgeTunnel(-1) : nudgeDepth(-1);
  else if (k === 'alt') { e.preventDefault(); hoverPlan(mouse.x, mouse.y); }
  else if (k === 'r' || k === 'pageup') { setLevel(digLevel + 1); hoverPlan(mouse.x, mouse.y); }
  else if (k === 'f' && e.shiftKey || k === 'pagedown') { setLevel(digLevel - 1); hoverPlan(mouse.x, mouse.y); }
  else if (k === 'z') setTool(tool === 'drop' ? 'select' : 'drop');
  else if (k === 'backspace' || k === 'home') { e.preventDefault(); retreat(); }
  else if (k === 'delete' || k === 'k') setTool(tool === 'erase' ? 'select' : 'erase');
  else if (k === 'escape') { setTool('select'); sel.clear(); updateSel(); $('help').style.display = 'none'; }
  else if (k === 'p') { paused = !paused; $('bPause').textContent = paused ? '▶ Resume' : '❚❚ Pause'; }
  else if (k === ' ') { e.preventDefault(); setPlan(!planMode); }
  else if (e.shiftKey && /^Digit[1-5]$/.test(e.code)) hatch(['guard', 'leaper', 'sapper', 'bridger', 'honeypot'][+e.code[5] - 1]);
  else if (k === '5') hatch('shield');
  else if (k >= '6' && k <= '9') { if (e.ctrlKey) saveBand(+k); else recallBand(+k); }
  else if (k === '1') hatch('worker'); else if (k === '2') hatch('soldier'); else if (k === '3') hatch('gunner'); else if (k === '4') hatch('scout');
  else if (k === 'l' && !e.ctrlKey) setForm();
  else if (k === 'o') setStance();
  else if (k === 'i') { badgesOn = !badgesOn; game.say(badgesOn ? 'Squad badges on.' : 'Squad badges off (I).'); }
  else if (k === 'b') setTool(tool === 'tower' ? 'select' : 'tower'); else if (k === 'n') setTool(tool === 'trap' ? 'select' : 'trap');
  else if (k === '[' && sliceOn) setSlice(true, sliceZ - 1); else if (k === ']' && sliceOn) setSlice(true, sliceZ + 1);
  else if (k === 'h' || k === '?') $('help').style.display = $('help').style.display === 'none' ? 'flex' : 'none';
  else if (e.ctrlKey && k === 'a') { e.preventDefault(); sel = new Set(game.squads.filter(s => s.team === 0)); updateSel(); }
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; if (e.key === 'Alt') { e.preventDefault(); hoverPlan(mouse.x, mouse.y); } });
addEventListener('wheel', e => {
  if (e.target !== cv || (tool !== 'tunnel' && tool !== 'chamber') || sliceOn) return;
  e.preventDefault();
  // Shift+wheel still zooms while these tools are out
  if (e.shiftKey) { const off = camera.position.clone().sub(controls.target).multiplyScalar(e.deltaY > 0 ? 1.12 : 1 / 1.12); if (off.length() > 12 && off.length() < 260) camera.position.copy(controls.target).add(off); return; }
  const step = e.deltaY > 0 ? -1 : 1;
  if (tool === 'tunnel' && tunnelStart) nudgeTunnel(step); else nudgeDepth(step);
}, { passive: false });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
// pull the selected squads (or every squad if none is selected) back to the nest entrance, ignoring enemies
function retreat() {
  const squads = sel.size ? [...sel] : game.squads.filter(s => s.team === 0), en = game.colonies[0].nest.entrance;
  squads.forEach((s, i) => { const c = nearestWalkable(game.world, en[0] + 3 + (i % 3) * 2, en[1] + 1, en[2] - 2 + Math.floor(i / 3) * 2, 4) || en; game.orderSquad(s, { kind: 'move', cell: c }); });
  if (squads.length) game.say('Squads falling back to the nest.');
}
// ---- plan mode: time slows to a crawl and X-ray comes on while you plan ----
let planMode = false, xrayBeforePlan = false;
function setPlan(on) {
  planMode = on; $('planBanner').style.display = on ? 'block' : 'none'; $('bPlan').classList.toggle('on', on);
  if (on) { xrayBeforePlan = xray; if (!xray && !sliceOn) setXray(true); } else if (!xrayBeforePlan && xray) setXray(false);
}
// ---- warbands: Ctrl+6..9 saves the selected squads, 6..9 selects them (press twice to jump the camera there) ----
const bands = {}; let lastBand = { k: 0, t: 0 };
function saveBand(k) { bands[k] = [...sel]; game.say('Warband ' + k + ' saved (' + bands[k].length + ' squads).'); drawBands(); }
function recallBand(k) {
  const b = (bands[k] || []).filter(s => s.units.length); if (!b.length) { game.say('Warband ' + k + ' is empty. Select squads and press Ctrl+' + k + '.'); return; }
  sel = new Set(b); updateSel();
  const now = performance.now();
  if (lastBand.k === k && now - lastBand.t < 400) { const u = b[0].units[0], off = camera.position.clone().sub(controls.target); controls.target.copy(u.pos); camera.position.copy(u.pos).add(off); }
  lastBand = { k, t: now };
}
function drawBands() { $('bands').innerHTML = [6, 7, 8, 9].map(k => { const b = (bands[k] || []).filter(s => s.units.length); return `<button data-band="${k}" ${b.length ? '' : 'disabled'}>${k}: ${b.length ? b.length + ' sq' : '—'}</button>`; }).join(''); document.querySelectorAll('[data-band]').forEach(x => x.onclick = () => recallBand(+x.dataset.band)); }
function hatch(type) { const why = game.hatchBlock(0, type); if (why) game.say(why); else game.hatch(0, type); }

// ---- HUD wiring ----
document.querySelectorAll('[data-hatch]').forEach(b => b.onclick = () => hatch(b.dataset.hatch));
document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => setTool(tool === b.dataset.tool && b.dataset.tool !== 'select' ? 'select' : b.dataset.tool));
$('bSlice').onclick = () => setSlice(!sliceOn);
$('slz').oninput = e => setSlice(true, +e.target.value);
$('bXray').onclick = () => setXray(!xray);
$('bFog').onclick = () => setFog(!fog);
$('bSide').onclick = () => sideView();
$('bPlan').onclick = () => setPlan(!planMode);
$('bRetreat').onclick = () => retreat();
$('bAtk').onclick = () => { attackMode = !attackMode; $('bAtk').classList.toggle('on', attackMode); };
$('lvl').oninput = e => setLevel(+e.target.value);
$('bPause').onclick = () => { paused = !paused; $('bPause').textContent = paused ? '▶ Resume' : '❚❚ Pause'; };
$('bSpeed').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; $('bSpeed').textContent = speed + '×'; };
$('dig').oninput = e => { game.colonies[0].digShare = +e.target.value / 100; $('digv').textContent = e.target.value + '%'; };
$('brush').oninput = e => { $('brushv').textContent = ['1 cell', 'small', 'medium', 'large'][+e.target.value]; };
$('bHelp').onclick = () => { $('help').style.display = 'flex'; };
$('play').onclick = () => { $('help').style.display = 'none'; };
$('again').onclick = () => newGame();
$('bClearJobs').onclick = () => { const jobs = game.colonies[0].jobs; newBatch(); for (const j of jobs.values()) batch.push([j.x, j.y, j.z, 0]); jobs.clear(); batch = null; game.say('All dig marks cleared (Ctrl+Z brings them back).'); };
$('bUndo').onclick = () => undo();
// formation (L) and stance (O) for the selected squads
function setForm(f) {
  const s = [...sel]; if (!s.length) { game.say('Select squads first, then L changes their formation.'); return; }
  f ||= FORMS[(FORMS.indexOf(s[0].form) + 1) % FORMS.length];
  for (const q of s) { q.form = f; if (q.anchor && q.units.every(u => !u.order)) game.orderSquad(q, { kind: 'move', cell: q.anchor, dir: q.dir }); }
  game.say('Formation: ' + f + '.'); updateSel();
}
function setStance(st) {
  const s = [...sel]; if (!s.length) { game.say('Select squads first, then O switches hold / engage.'); return; }
  st ||= s[0].stance === 'hold' ? 'engage' : 'hold';
  for (const q of s) { q.stance = st; if (st === 'hold') for (const u of q.units) if (!u.slot) u.slot = u.cell.slice(); }
  game.say(st === 'hold' ? 'Holding position: they only fight what comes within reach.' : 'Engaging: they chase enemies that come near.'); updateSel();
}
const chip = t => `<span class="chip" style="--c:${LOOK[t].color}">${LOOK[t].icon}</span>`;
let selKey = '';
function updateSel() {
  const s = [...sel].filter(q => q.units.length); sel = new Set(s);
  if (!s.length) { if (selKey !== 'none') { selKey = 'none'; $('selinfo').innerHTML = '<i>No squad selected. Click or drag-box your soldiers.</i>'; } return; }
  // rebuild only when something changed, so the buttons stay clickable
  const key = s.map(q => q.id + q.form + q.stance + q.units.length + '|' + Math.round(q.units.reduce((a, u) => a + u.hp, 0))).join();
  if (key === selKey) return; selKey = key;
  $('selinfo').innerHTML = s.map(q => { const hp = q.units.reduce((a, u) => a + u.hp, 0), mx = q.units.reduce((a, u) => a + u.max, 0); return `<div class="sq" title="Strong vs ${STRONG[q.type] || '-'}; weak vs ${WEAK[q.type] || '-'}">${chip(q.type)}<b>${LOOK[q.type].name}</b> ${q.units.length}/${TYPES[q.type].squad}<span class="bar"><i style="width:${100 * hp / mx}%"></i></span></div>`; }).join('') +
    `<div class="row fs">${FORMS.map(f => `<button data-form="${f}" class="${s.every(q => q.form === f) ? 'on' : ''}">${f[0].toUpperCase() + f.slice(1)}</button>`).join('')}<span class="hint">[L]</span></div>` +
    `<div class="row fs"><button data-stance="engage" class="${s.every(q => q.stance !== 'hold') ? 'on' : ''}" title="Chase enemies that come near">Engage</button><button data-stance="hold" class="${s.every(q => q.stance === 'hold') ? 'on' : ''}" title="Stay in formation; only fight what comes within reach">Hold</button><span class="hint">[O]</span></div>` + (() => { const t = [...new Set(s.map(q => q.type))]; return '<div class="hint">' + t.map(k => `<b>${TYPES[k].label.split(' ')[0]}</b>: strong vs ${STRONG[k] || '-'}, weak vs ${WEAK[k] || '-'}`).join('<br>') + '</div>'; })();
}

document.querySelectorAll('[data-hatch]').forEach(b => { const t = b.dataset.hatch; if (LOOK[t]) b.querySelector('span').insertAdjacentHTML('afterbegin', chip(t)); });
$('selinfo').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.form) setForm(b.dataset.form); if (b.dataset.stance) setStance(b.dataset.stance); });

// ---- squad badges: what each squad is, how many and how healthy, over its centre ----
let badgesOn = true; const badges = new Map();
function drawBadges() {
  const live = new Set();
  if (badgesOn) for (const q of game.squads) {
    const vis = q.units.filter(u => !hiddenFn(u)); if (!vis.length) continue;
    const p = vis.reduce((a, u) => a.add(u.pos), new THREE.Vector3()).multiplyScalar(1 / vis.length); p.y += 1.6 + TYPES[q.type].s * .6;
    const s = toScreen(p); if (!s) continue;
    let d = badges.get(q); if (!d) { d = document.createElement('div'); d.className = 'badge t' + q.team; d.innerHTML = `<span class="chip" style="--c:${LOOK[q.type].color}">${LOOK[q.type].icon}</span><span class="nm"></span><b><i></i></b>`; document.body.appendChild(d); badges.set(q, d); }
    live.add(q);
    const hp = q.units.reduce((a, u) => a + u.hp, 0), mx = q.units.reduce((a, u) => a + u.max, 0);
    d.style.transform = `translate(${s[0] | 0}px,${s[1] | 0}px) translate(-50%,-100%)`; d.style.display = '';
    d.querySelector('.nm').textContent = LOOK[q.type].name + ' ' + q.units.length + (q.stance === 'hold' ? ' ⚓\uFE0E' : '');
    d.querySelector('i').style.width = (100 * hp / mx | 0) + '%'; d.classList.toggle('sel', sel.has(q));
  }
  for (const [q, d] of badges) if (!live.has(q)) { if (!q.units.length) { d.remove(); badges.delete(q); } else d.style.display = 'none'; }
}

// ---- queen HP bars ----
const qbars = [0, 1].map(t => { const d = document.createElement('div'); d.className = 'qbar t' + t; d.innerHTML = '<span>' + (t ? 'Enemy queen' : 'Your queen') + '</span><b><i></i></b>'; document.body.appendChild(d); return d; });

// ---- hive room labels ----
const roomTags = [];
function drawRooms() {
  const rooms = game.colonies[0].rooms.filter(r => !r.start); let i = 0;
  for (const r of rooms) {
    if (!roomTags[i]) { const d = document.createElement('div'); d.className = 'roomtag'; document.body.appendChild(d); roomTags[i] = d; }
    const d = roomTags[i++], pct = Math.round(game.roomProgress(r) * 100);
    d.textContent = ROOMS[r.type].label + (r.done ? '' : ' · digging ' + pct + '%'); d.classList.toggle('done', r.done); d.room = r;
  }
  for (; i < roomTags.length; i++) roomTags[i].room = null;
}
function placeRoomTags() {
  for (const d of roomTags) {
    const r = d.room, s = r && !(sliceOn && r.center[2] > sliceZ + 2) ? toScreen(new THREE.Vector3(r.center[0] + .5, r.center[1] + 2.5, r.center[2] + .5)) : null;
    d.style.display = s ? 'block' : 'none'; if (s) d.style.transform = `translate(${s[0]}px,${s[1]}px) translate(-50%,-50%)`;
  }
}
// enemy digging you can't see is heard as a vibration ping
let lastPingSay = -99;
function handlePings() {
  const ps = game.pings || []; game.pings = [];
  for (const p of ps) {
    const w = game.world, i = w.idx(p.x, p.y, p.z);
    if (fog && !w.known[i] && Math.random() < .35) {
      const m = marker(new THREE.Vector3(p.x + .5, p.y + .5, p.z + .5), 0xc48cff); m.big = true;
      if (game.time - lastPingSay > 20) { lastPingSay = game.time; game.say('Digging heard underground (purple pings).'); }
    }
  }
}

// ---- loop ----
const clock = new THREE.Clock(); let hudT = 0;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), .05);
  // camera pan / rotate from keys
  const pan = 40 * dt * (controls.getDistance() / 80), f = new THREE.Vector3(), r = new THREE.Vector3();
  camera.getWorldDirection(f); f.y = 0; f.normalize(); r.crossVectors(f, camera.up);
  const mv = new THREE.Vector3();
  if (keys['w'] || keys['arrowup']) mv.add(f); if (keys['s'] || keys['arrowdown']) mv.sub(f);
  if (keys['d'] || keys['arrowright']) mv.add(r); if (keys['a'] && !keys['control'] || keys['arrowleft']) mv.sub(r);
  if (mv.lengthSq()) { mv.normalize().multiplyScalar(pan); controls.target.add(mv); camera.position.add(mv); }
  controls.target.x = Math.max(-10, Math.min(W + 10, controls.target.x)); controls.target.z = Math.max(-10, Math.min(D + 10, controls.target.z));
  if (keys['q'] || keys['e']) { const a = (keys['q'] ? 1 : -1) * dt * 1.4, off = camera.position.clone().sub(controls.target); off.applyAxisAngle(new THREE.Vector3(0, 1, 0), a); camera.position.copy(controls.target).add(off); }
  controls.update();

  if (!paused && !game.over) { const st = dt * speed * (planMode ? .2 : 1); for (let i = 0; i < speed; i++) { game.update(st / speed); ai.update(st / speed); } }
  fogT -= dt; if (fogT <= 0) { fogT = .25; updateFog(); }
  rebuildSome(8); rebuildWater(dt); rebuildTunnels(dt);
  levelPlane.visible = levelGrid.visible = usePlane() && DIG_TOOLS.includes(tool);
  levelPlane.position.set(W / 2, digLevel + .5, D / 2); levelGrid.position.set(W / 2, digLevel + .52, D / 2);
  ants.ground = groundAt;
  ants.update(game, sel, hiddenFn, game.time);
  for (const m of markers) { m.life -= dt; m.scale.setScalar((m.big ? 2.2 : 1) * (1 + (.8 - m.life) * 1.5)); m.material.opacity = Math.max(0, m.life / .8); if (m.life <= 0) { scene.remove(m); m.geometry.dispose(); } }
  for (let i = markers.length - 1; i >= 0; i--) if (markers[i].life <= 0) markers.splice(i, 1);
  // queen bars
  game.colonies.forEach((c, t) => {
    const q = c.queen, s = q.hp > 0 && !hiddenFn(q) ? toScreen(q.pos.clone().add(new THREE.Vector3(0, 2.2, 0))) : null;
    qbars[t].style.display = s ? 'block' : 'none';
    if (s) { qbars[t].style.transform = `translate(${s[0] - 50}px,${s[1] - 20}px)`; qbars[t].querySelector('i').style.width = Math.max(0, 100 * q.hp / q.max) + '%'; }
  });
  handlePings(); placeRoomTags(); drawBadges();
  if (routeLine) { routeLine.life -= dt; routeLine.material.opacity = Math.min(1, routeLine.life); if (routeLine.life <= 0) { scene.remove(routeLine); routeLine.geometry.dispose(); routeLine = null; } }
  hudT -= dt; if (hudT <= 0) { hudT = .2; hud(); }
  renderer.render(scene, camera);
}
function hud() {
  const c = game.colonies[0], mine = game.units.filter(u => u.team === 0), foes = game.units.filter(u => u.team !== 0);
  const cnt = t => mine.filter(u => u.type === t).length;
  $('food').textContent = Math.floor(c.food) + ' / ' + game.foodCap(0); $('sqv').textContent = game.squadCount(0) + ' / ' + game.squadCap(0); const army = ARMY_TYPES.filter(t => cnt(t)); $('nA').textContent = army.reduce((a, t) => a + cnt(t), 0); $('nA').parentNode.title = army.map(t => TYPES[t].label.split(' ')[0] + 's ' + cnt(t)).join(', ') || 'No army yet';
  $('nW').textContent = cnt('worker'); $('nT').textContent = cnt('tower');
  $('soil').textContent = c.carriedSoil; $('dugv').textContent = c.dug;
  $('foes').textContent = foes.filter(u => u.team === 1 && u.squad && !hiddenFn(u)).length; $('bugs').textContent = foes.filter(u => u.team === 2 && !hiddenFn(u)).length;
  const t = Math.floor(game.time); $('clock').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  $('queue').innerHTML = c.queue.map((q, i) => `<span class="egg" title="${TYPES[q.type].label}">${q.type[0].toUpperCase()}${i === 0 ? `<i style="height:${100 * q.t / q.total}%"></i>` : ''}</span>`).join('') || '<i>No eggs. Spend food to hatch.</i>';
  document.querySelectorAll('[data-hatch]').forEach(b => { const why = game.hatchBlock(0, b.dataset.hatch); b.disabled = !!why && !why.startsWith('The queen'); b.title = why || b.dataset.tip || ''; });
  drawRooms();
  $('log').innerHTML = game.log.filter(l => game.time - l.t < 12).map(l => `<div>${l.msg}</div>`).join('');
  updateSel();
  if (game.over) { $('over').style.display = 'flex'; $('overt').textContent = game.over === 'win' ? 'Victory! The rival queen is dead.' : 'Defeat. Your queen has fallen.'; }
}
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
$('diff').onchange = () => newGame();

newGame(); setTool('select'); setFog(true);
window.__game = () => game; window.__ai = () => ai;
window.__ui = { sideView, setSlice: (o, z) => setSlice(o, z), setXray, sel: () => sel, cam: camera, controls };   // for debugging in the console
frame();
