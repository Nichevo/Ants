// Scene, camera, input and HUD for the Undersoil prototype.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Game, TYPES } from './game.js';
import { EnemyAI } from './ai.js';
import { W, D, H, CS, diggable, buildChunk, buildWater } from './world.js';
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
controls.enableDamping = true; controls.maxPolarAngle = 1.45; controls.minDistance = 12; controls.maxDistance = 190;
controls.screenSpacePanning = false;

scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x5a4330, 1.1));
const sun = new THREE.DirectionalLight(0xfff1dc, 2.2);
sun.position.set(W / 2 - 40, 110, D / 2 + 50); sun.target.position.set(W / 2, 10, D / 2);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 60, bottom: -60, near: 10, far: 260 });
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
let sel = new Set(), tool = 'select', paused = false, speed = 1, xray = false, sliceOn = false, sliceZ = 33;

function newGame() {
  for (const m of chunks.values()) { scene.remove(m); m.geometry.dispose(); } chunks.clear();
  if (waterMesh) { scene.remove(waterMesh); waterMesh.geometry.dispose(); waterMesh = null; }
  if (ants) for (const o of [...scene.children]) if (o.isInstancedMesh || o === ants.dropRing || ants.plants.includes(o)) scene.remove(o);
  game = new Game(7 + Math.floor(Math.random() * 1000));
  const diff = $('diff').value;
  ai = new EnemyAI(game, 1, diff === 'easy' ? { bonus: 0, firstAttack: 240, raidSize: 14 } : diff === 'hard' ? { bonus: 1.2, firstAttack: 100, raidSize: 10 } : {});
  ants = new AntRenderer(scene); ants.setXray(xray);
  game.world.slice = sliceOn ? sliceZ : null;
  sel.clear(); $('over').style.display = 'none';
  // build all chunks up front
  while (game.world.dirty.size) rebuildSome(999);
  const e = game.colonies[0].nest.entrance;
  controls.target.set(e[0] + 10, 16, D / 2); camera.position.set(e[0] + 10, 46, D / 2 + 36); controls.update();
}

function rebuildSome(max) {
  const w = game.world; let n = 0;
  for (const k of w.dirty) {
    if (n++ >= max) break;
    w.dirty.delete(k);
    const [cx, cy, cz] = k.split(',').map(Number);
    if (cx * CS >= W || cy * CS >= H || cz * CS >= D) continue;
    const old = chunks.get(k); if (old) { scene.remove(old); old.geometry.dispose(); }
    const m = new THREE.Mesh(buildChunk(w, cx, cy, cz), soilMat); m.castShadow = m.receiveShadow = true; chunks.set(k, m); scene.add(m);
  }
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
  xray = on; soilMat.transparent = on; soilMat.opacity = on ? .16 : 1; sun.castShadow = !on; soilMat.depthWrite = !on; soilMat.needsUpdate = true;
  ants.setXray(on); $('bXray').classList.toggle('on', on);
}
function setTool(t) { tool = t; for (const b of document.querySelectorAll('[data-tool]')) b.classList.toggle('on', b.dataset.tool === t); renderer.domElement.style.cursor = t === 'select' ? 'default' : 'crosshair'; }
let fog = true, seen = new Set(), fogT = 0;
const hiddenFn = u => (sliceOn && u.cell[2] > sliceZ && !sel.has(u.squad)) || (fog && u.team === 1 && !seen.has(u));
// fog of war for units: you only see enemies near your own ants (scouts matter)
function updateFog() {
  seen = new Set(); const mine = game.units.filter(u => u.team === 0);
  for (const e of game.units) { if (e.team !== 1) continue; for (const m of mine) if (Math.abs(m.pos.x - e.pos.x) < 11 && m.pos.distanceToSquared(e.pos) < 121) { seen.add(e); break; } }
}
function setFog(on) { fog = on; $('bFog').classList.toggle('on', on); }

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
function paint(hit, add) {
  if (!hit || hit.floor) return;
  const r = +$('brush').value;
  for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
    if (dx * dx + dy * dy + dz * dz > r * r + .5) continue;
    const x = hit.x + dx, y = hit.y + dy, z = hit.z + dz;
    if (!game.world.shown(x, y, z)) continue;
    if (add) game.addJob(0, x, y, z); else game.removeJob(0, x, y, z);
  }
}

// ---- mouse ----
const cv = renderer.domElement, box = $('box');
let drag = null;
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  if (e.button === 1) return;
  drag = { x: e.clientX, y: e.clientY, b: e.button, moved: false };
  if (tool === 'dig') paint(terrainHit(e.clientX, e.clientY), e.button === 0);
});
addEventListener('pointermove', e => {
  mouse.x = e.clientX; mouse.y = e.clientY;
  if (!drag) return;
  if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true;
  if (tool === 'dig') { paint(terrainHit(e.clientX, e.clientY), drag.b === 0); return; }
  if (tool === 'select' && drag.b === 0 && drag.moved) {
    Object.assign(box.style, { display: 'block', left: Math.min(drag.x, e.clientX) + 'px', top: Math.min(drag.y, e.clientY) + 'px', width: Math.abs(e.clientX - drag.x) + 'px', height: Math.abs(e.clientY - drag.y) + 'px' });
  }
});
const mouse = { x: 0, y: 0 };
addEventListener('pointerup', e => {
  if (!drag) return; const d = drag; drag = null; box.style.display = 'none';
  if (tool === 'dig' || e.target !== cv && !d.moved) return;
  if (tool === 'drop' && d.b === 0) { const h = terrainHit(e.clientX, e.clientY); if (h && !h.floor) { game.colonies[0].drop = { x: h.x, z: h.z }; game.say('Spoil heap moved. Workers will drop soil there.'); setTool('select'); } return; }
  if (d.b === 0) {
    if (!e.shiftKey) sel.clear();
    if (d.moved) {
      const x0 = Math.min(d.x, e.clientX), x1 = Math.max(d.x, e.clientX), y0 = Math.min(d.y, e.clientY), y1 = Math.max(d.y, e.clientY);
      for (const u of game.units) { if (u.team || !u.squad || hiddenFn(u)) continue; const s = toScreen(u.pos); if (s && s[0] >= x0 && s[0] <= x1 && s[1] >= y0 && s[1] <= y1) sel.add(u.squad); }
    } else { const u = unitAt(e.clientX, e.clientY, u => u.team === 0 && u.squad); if (u) sel.add(u.squad); }
    updateSel();
  } else if (d.b === 2 && !d.moved && sel.size) {
    const foe = unitAt(e.clientX, e.clientY, u => u.team === 1);
    if (foe) { for (const s of sel) game.orderSquad(s, { kind: 'attack', target: foe }); marker(foe.pos, 0xff5040); return; }
    const h = terrainHit(e.clientX, e.clientY); if (!h) return;
    const c = nearestWalkable(game.world, h.x + h.n[0], h.y + h.n[1], h.z + h.n[2], 3); if (!c) return;
    const squads = [...sel];
    squads.forEach((s, i) => {
      const off = squads.length > 1 ? nearestWalkable(game.world, c[0] + ((i % 3) - 1) * 3, c[1], c[2] + (Math.floor(i / 3) - .5) * 3, 3) || c : c;
      game.orderSquad(s, { kind: e.shiftKey ? 'move' : 'amove', cell: off });
    });
    marker(new THREE.Vector3(c[0] + .5, c[1] + .2, c[2] + .5), e.shiftKey ? 0x7dd6ff : 0x9dff6a);
  }
});
const markers = [];
function marker(p, color) {
  const m = new THREE.Mesh(new THREE.RingGeometry(.3, .9, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false }));
  m.position.copy(p); m.renderOrder = 7; m.life = .8; scene.add(m); markers.push(m);
}

// ---- keyboard ----
const keys = {};
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
  const k = e.key.toLowerCase(); keys[k] = true;
  if (k === 'tab') { e.preventDefault(); setSlice(!sliceOn); }
  else if (k === 'x') setXray(!xray);
  else if (k === 'f') setFog(!fog);
  else if (k === 'g') setTool(tool === 'dig' ? 'select' : 'dig');
  else if (k === 'z') setTool(tool === 'drop' ? 'select' : 'drop');
  else if (k === 'escape') { setTool('select'); sel.clear(); updateSel(); $('help').style.display = 'none'; }
  else if (k === ' ') { e.preventDefault(); paused = !paused; $('bPause').textContent = paused ? '▶ Resume' : '❚❚ Pause'; }
  else if (k === '1') hatch('worker'); else if (k === '2') hatch('soldier'); else if (k === '3') hatch('gunner');
  else if (k === '[' && sliceOn) setSlice(true, sliceZ - 1); else if (k === ']' && sliceOn) setSlice(true, sliceZ + 1);
  else if (k === 'h' || k === '?') $('help').style.display = $('help').style.display === 'none' ? 'flex' : 'none';
  else if (e.ctrlKey && k === 'a') { e.preventDefault(); sel = new Set(game.squads.filter(s => s.team === 0)); updateSel(); }
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
function hatch(type) { if (!game.hatch(0, type)) game.say(game.colonies[0].queue.length >= 5 ? 'The queen is busy (5 eggs queued).' : 'Not enough food for ' + TYPES[type].label.toLowerCase() + '.'); }

// ---- HUD wiring ----
document.querySelectorAll('[data-hatch]').forEach(b => b.onclick = () => hatch(b.dataset.hatch));
document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => setTool(tool === b.dataset.tool && b.dataset.tool !== 'select' ? 'select' : b.dataset.tool));
$('bSlice').onclick = () => setSlice(!sliceOn);
$('slz').oninput = e => setSlice(true, +e.target.value);
$('bXray').onclick = () => setXray(!xray);
$('bFog').onclick = () => setFog(!fog);
$('bPause').onclick = () => { paused = !paused; $('bPause').textContent = paused ? '▶ Resume' : '❚❚ Pause'; };
$('bSpeed').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; $('bSpeed').textContent = speed + '×'; };
$('dig').oninput = e => { game.colonies[0].digShare = +e.target.value / 100; $('digv').textContent = e.target.value + '%'; };
$('brush').oninput = e => { $('brushv').textContent = ['1 cell', 'small', 'medium', 'large'][+e.target.value]; };
$('bHelp').onclick = () => { $('help').style.display = 'flex'; };
$('play').onclick = () => { $('help').style.display = 'none'; };
$('again').onclick = () => newGame();
$('bClearJobs').onclick = () => { game.colonies[0].jobs.clear(); game.say('All dig marks cleared.'); };
function updateSel() {
  const s = [...sel].filter(q => q.units.length); sel = new Set(s);
  if (!s.length) { $('selinfo').innerHTML = '<i>No squad selected. Click or drag-box your soldiers.</i>'; return; }
  $('selinfo').innerHTML = s.map(q => { const hp = q.units.reduce((a, u) => a + u.hp, 0), mx = q.units.reduce((a, u) => a + u.max, 0); return `<div class="sq"><b>${TYPES[q.type].label.replace(' squad', '')}</b> ${q.units.length}/${TYPES[q.type].squad}<span class="bar"><i style="width:${100 * hp / mx}%"></i></span></div>`; }).join('');
}

// ---- queen HP bars ----
const qbars = [0, 1].map(t => { const d = document.createElement('div'); d.className = 'qbar t' + t; d.innerHTML = '<span>' + (t ? 'Enemy queen' : 'Your queen') + '</span><b><i></i></b>'; document.body.appendChild(d); return d; });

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

  if (!paused && !game.over) { const st = dt * speed; for (let i = 0; i < speed; i++) { game.update(st / speed); ai.update(st / speed); } }
  fogT -= dt; if (fogT <= 0) { fogT = .25; updateFog(); }
  rebuildSome(8); rebuildWater(dt);
  ants.update(game, sel, hiddenFn, game.time);
  for (const m of markers) { m.life -= dt; m.scale.setScalar(1 + (.8 - m.life) * 1.5); m.material.opacity = Math.max(0, m.life / .8); if (m.life <= 0) { scene.remove(m); m.geometry.dispose(); } }
  for (let i = markers.length - 1; i >= 0; i--) if (markers[i].life <= 0) markers.splice(i, 1);
  // queen bars
  game.colonies.forEach((c, t) => {
    const q = c.queen, s = q.hp > 0 && !hiddenFn(q) ? toScreen(q.pos.clone().add(new THREE.Vector3(0, 2.2, 0))) : null;
    qbars[t].style.display = s ? 'block' : 'none';
    if (s) { qbars[t].style.transform = `translate(${s[0] - 50}px,${s[1] - 20}px)`; qbars[t].querySelector('i').style.width = Math.max(0, 100 * q.hp / q.max) + '%'; }
  });
  hudT -= dt; if (hudT <= 0) { hudT = .2; hud(); }
  renderer.render(scene, camera);
}
function hud() {
  const c = game.colonies[0], mine = game.units.filter(u => u.team === 0), foes = game.units.filter(u => u.team === 1);
  const cnt = t => mine.filter(u => u.type === t).length;
  $('food').textContent = Math.floor(c.food);
  $('nW').textContent = cnt('worker'); $('nS').textContent = cnt('soldier'); $('nG').textContent = cnt('gunner');
  $('soil').textContent = c.carriedSoil; $('dugv').textContent = c.dug;
  $('foes').textContent = foes.filter(u => u.type !== 'worker' && u.type !== 'queen' && !hiddenFn(u)).length;
  const t = Math.floor(game.time); $('clock').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  $('queue').innerHTML = c.queue.map((q, i) => `<span class="egg" title="${TYPES[q.type].label}">${q.type[0].toUpperCase()}${i === 0 ? `<i style="height:${100 * q.t / q.total}%"></i>` : ''}</span>`).join('') || '<i>No eggs. Spend food to hatch.</i>';
  document.querySelectorAll('[data-hatch]').forEach(b => b.disabled = c.food < TYPES[b.dataset.hatch].cost);
  $('log').innerHTML = game.log.filter(l => game.time - l.t < 12).map(l => `<div>${l.msg}</div>`).join('');
  updateSel();
  if (game.over) { $('over').style.display = 'flex'; $('overt').textContent = game.over === 'win' ? 'Victory! The rival queen is dead.' : 'Defeat. Your queen has fallen.'; }
}
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
$('diff').onchange = () => newGame();

newGame(); setTool('select'); setFog(true);
window.__game = () => game; window.__ai = () => ai;
window.__ui = { setSlice: (o, z) => setSlice(o, z), setXray, sel: () => sel, cam: camera, controls };   // for debugging in the console
frame();
