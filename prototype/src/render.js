// Drawing the ants and small things with instanced meshes (one draw call per part per ant type).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TYPES, TEAM_COLORS, LOOK } from './game.js';
import { W, D } from './world.js';

const MAX = 400;
const P = new THREE.Vector3(), GN = new THREE.Vector3();
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), C = new THREE.Color();
const HONEY = new THREE.Color(0xd9962a), HEAL = new THREE.Color(0x7dff6a);
// ants are drawn smaller than a cell (about 0.7), so the antarium feels big around them
const K = .7;
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

function ell(rx, ry, rz, x, y, z) { const g = new THREE.SphereGeometry(1, 14, 10); g.scale(rx, ry, rz); g.translate(x, y, z); return g; }
function rod(a, b, r) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length();
  const g = new THREE.CylinderGeometry(r * .8, r, l, 5, 1); g.translate(0, l / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...a); return g;
}
function strip(g) { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k); return n; }

// Ant model: +x forward, +y up, feet at y=0. Sizes in cells.
function antParts(type) {
  const T = TYPES[type], s = T.s * .55 * K, gs = T.gaster, hs = T.head;
  const body = [
    ell(.30 * gs, .22 * gs, .22 * gs, -.42 - .08 * gs, .30 + .02 * gs, 0),   // gaster
    ell(.07, .06, .06, -.2, .27, 0),                                       // petiole
    ell(.20, .11, .11, 0, .27, 0),                                         // thorax
    type === 'shield' ? ell(.09, .2, .27, .4, .3, 0) : ell(.14 * hs, .12 * hs, .13 * hs, .26 + .06 * hs, .30, 0),             // head (shieldheads: a flat round plug that seals a tunnel)
    rod([.3 + .1 * hs, .32 + .05 * hs, .05], [.52 + .1 * hs, .55, .2], .018), rod([.52 + .1 * hs, .55, .2], [.7 + .1 * hs, .45, .26], .016),
    rod([.3 + .1 * hs, .32 + .05 * hs, -.05], [.52 + .1 * hs, .55, -.2], .018), rod([.52 + .1 * hs, .55, -.2], [.7 + .1 * hs, .45, -.26], .016),
  ];
  if (type === 'leaper') body.push(rod([.4 + .1 * hs, .28, .07], [.86 + .1 * hs, .3, .05], .022), rod([.4 + .1 * hs, .28, -.07], [.86 + .1 * hs, .3, -.05], .022), ell(.03, .03, .05, .86 + .1 * hs, .3, .03), ell(.03, .03, .05, .86 + .1 * hs, .3, -.03));   // long snap jaws
  else if (type === 'sapper') body.push(ell(.06, .05, .2, .56 + .06 * hs, .2, 0), rod([.4 + .1 * hs, .24, .08], [.6 + .1 * hs, .16, .12], .04), rod([.4 + .1 * hs, .24, -.08], [.6 + .1 * hs, .16, -.12], .04));   // spade jaws
  else if (type === 'soldier') body.push(rod([.38 + .12 * hs, .26, .06], [.62 + .14 * hs, .24, .02], .035 * hs), rod([.38 + .12 * hs, .26, -.06], [.62 + .14 * hs, .24, -.02], .035 * hs));
  else body.push(rod([.36 + .1 * hs, .25, .05], [.5 + .1 * hs, .24, .01], .02), rod([.36 + .1 * hs, .25, -.05], [.5 + .1 * hs, .24, -.01], .02));
  if (type === 'queen') body.push(ell(.32, .02, .12, -.35, .45, .16), ell(.32, .02, .12, -.35, .45, -.16));
  const L = T.legs || 1;
  const legs = (phase) => {
    const out = [];
    [.1, 0, -.1].forEach((x, i) => [1, -1].forEach(side => {
      const fwd = ((i + (side > 0 ? 0 : 1)) % 2 === phase) ? .12 : -.1;
      const hip = [x, .24, .06 * side], knee = [x + fwd * .5 + (i - 1) * -.12 * L, .36 + .2 * (L - 1), .26 * side * L], foot = [x + (fwd + (i - 1) * -.22) * L, 0, .38 * side * L];
      out.push(rod(hip, knee, .022), rod(knee, foot, .018));
    }));
    return out;
  };
  const sc = g => { g.scale(s * 1.8, s * 1.8, s * 1.8); return g; };
  // type mark: a bright saddle on the back of the gaster, in the type's accent colour
  const mark = ell(.2 * gs, .07, .17 * gs, -.45 - .08 * gs, .3 + .2 * gs, 0);
  return { body: sc(mergeGeometries(body.map(strip))), legA: sc(mergeGeometries(legs(0).map(strip))), legB: sc(mergeGeometries(legs(1).map(strip))), mark: LOOK[type] ? sc(strip(mark)) : null };
}

// A stalk with broad leaves; aphids sit on the leaves (spots).
function makePlant(f) {
  const g = new THREE.Group(), stemM = new THREE.MeshStandardMaterial({ color: 0x4f7a2a, roughness: .7 }), leafM = new THREE.MeshStandardMaterial({ color: 0x5f9a32, roughness: .6, side: THREE.DoubleSide });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.12, .22, 7, 8), stemM); stem.position.y = 3.5; stem.castShadow = true; g.add(stem);
  const spots = [];
  for (let k = 0; k < 5; k++) {
    const a = k * 2.4, h = 1.6 + k * 1.15, leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), leafM);
    leaf.scale.set(1.7 - k * .18, .25, .7); leaf.position.set(Math.cos(a) * 1.1, h, Math.sin(a) * 1.1); leaf.rotation.y = -a; leaf.rotation.z = .25; leaf.castShadow = true; g.add(leaf);
    for (let j = 0; j < 2; j++) spots.push(new THREE.Vector3(f.x + .5 + Math.cos(a) * (.8 + j * .8), f.y + h + .25, f.z + .5 + Math.sin(a) * (.8 + j * .8) + (j ? .2 : -.2)));
  }
  g.position.set(f.x + .5, f.y, f.z + .5); g.userData.spots = spots; return g;
}

// Other insects are deliberately not ant-shaped: a round shelled beetle and an eight-legged spider.
function beetleParts() {
  const body = [
    ell(.62, .36, .5, -.05, .42, 0),                    // shell (elytra)
    ell(.24, .2, .34, .52, .34, 0),                     // pronotum
    ell(.14, .12, .18, .74, .3, 0),                     // head
    rod([.82, .3, .08], [1.02, .34, .2], .03), rod([.82, .3, -.08], [1.02, .34, -.2], .03),
    rod([-.05, .78, 0], [-.05, .78, 0.001], .001),
  ];
  const seam = new THREE.BoxGeometry(1.2, .02, .03); seam.translate(-.05, .78, 0); body.push(seam);
  const legs = ph => { const out = []; [.35, .05, -.25].forEach((x, i) => [1, -1].forEach(sd => { const f = ((i + (sd > 0 ? 0 : 1)) % 2 === ph) ? .14 : -.12; const hip = [x, .3, .3 * sd], knee = [x + f * .5, .4, .62 * sd], foot = [x + f, 0, .78 * sd]; out.push(rod(hip, knee, .045), rod(knee, foot, .035)); })); return out; };
  const sc = g => { g.scale(1.25 * K, 1.25 * K, 1.25 * K); return g; };
  return { body: sc(mergeGeometries(body.map(strip))), legA: sc(mergeGeometries(legs(0).map(strip))), legB: sc(mergeGeometries(legs(1).map(strip))) };
}
function spiderParts() {
  const body = [ell(.42, .34, .36, -.45, .5, 0), ell(.28, .2, .24, .12, .42, 0), ell(.07, .07, .07, .36, .5, .08), ell(.07, .07, .07, .36, .5, -.08),
    rod([.36, .36, .06], [.5, .26, .07], .04), rod([.36, .36, -.06], [.5, .26, -.07], .04)];
  const legs = ph => { const out = []; [.3, .17, .03, -.1].forEach((x, i) => [1, -1].forEach(sd => { const f = ((i + (sd > 0 ? 0 : 1)) % 2 === ph) ? .16 : -.14; const hip = [x, .42, .14 * sd], knee = [x + f * .4 + (1.5 - i) * .2, .85, .55 * sd], foot = [x + f + (1.5 - i) * .45, 0, .95 * sd]; out.push(rod(hip, knee, .035), rod(knee, foot, .025)); })); return out; };
  const sc = g => { g.scale(1.15 * K, 1.15 * K, 1.15 * K); return g; };
  return { body: sc(mergeGeometries(body.map(strip))), legA: sc(mergeGeometries(legs(0).map(strip))), legB: sc(mergeGeometries(legs(1).map(strip))) };
}
// Spitter tower: a clay mound with a gunner's head and nozzle on top.
function towerParts() {
  const mound = new THREE.CylinderGeometry(.45, 1.1, 1.3, 10, 1); mound.translate(0, .65, 0);
  const rim = new THREE.TorusGeometry(.42, .1, 6, 12); rim.rotateX(Math.PI / 2); rim.translate(0, 1.3, 0);
  const head = ell(.28, .26, .3, .05, 1.5, 0), noz = rod([.2, 1.55, 0], [.62, 1.62, 0], .07);
  const nothing = new THREE.BoxGeometry(.001, .001, .001);
  const tb = mergeGeometries([mound, rim, head, noz].map(strip)); tb.scale(.8, .8, .8);
  return { body: tb, legA: strip(nothing), legB: strip(nothing.clone()) };
}
const SPECIAL = { beetle: beetleParts, spider: spiderParts, tower: towerParts };

export class AntRenderer {
  constructor(scene) {
    this.scene = scene;
    this.mat = new THREE.MeshStandardMaterial({ roughness: .45, metalness: .05 });
    this.legMat = new THREE.MeshStandardMaterial({ roughness: .6, color: 0xffffff });
    this.markMat = new THREE.MeshStandardMaterial({ roughness: .5 });
    this.sets = {};
    for (const type of Object.keys(TYPES)) {
      const p = SPECIAL[type] ? SPECIAL[type]() : antParts(type), n = type === 'queen' ? 4 : type in SPECIAL ? 40 : MAX;
      const mk = (g, m) => { const im = new THREE.InstancedMesh(g, m, n); im.castShadow = true; im.frustumCulled = false; im.count = 0; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im); return im; };
      this.sets[type] = { body: mk(p.body, this.mat), legA: mk(p.legA, this.legMat), legB: mk(p.legB, this.legMat) };
      if (p.mark) { this.sets[type].mark = mk(p.mark, this.markMat); this.sets[type].mark.castShadow = false; this.sets[type].markCol = new THREE.Color(LOOK[type].color); }
    }
    const ring = new THREE.RingGeometry(.42, .54, 24); ring.rotateX(-Math.PI / 2);
    this.rings = new THREE.InstancedMesh(ring, new THREE.MeshBasicMaterial({ color: 0x7dff6a, transparent: true, opacity: .9, depthTest: false }), MAX); this.rings.renderOrder = 5; this.rings.frustumCulled = false; scene.add(this.rings);
    const dot = new THREE.SphereGeometry(.12, 8, 6);
    this.carry = new THREE.InstancedMesh(dot, new THREE.MeshStandardMaterial({ roughness: .8 }), MAX); this.carry.frustumCulled = false; this.carry.castShadow = true; scene.add(this.carry);
    this.food = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.32, 0), new THREE.MeshStandardMaterial({ color: 0xe8c56a, roughness: .7, flatShading: true }), 600); this.food.frustumCulled = false; this.food.castShadow = true; scene.add(this.food);
    this.jobs = new THREE.InstancedMesh(new THREE.BoxGeometry(1.02, 1.02, 1.02), new THREE.MeshBasicMaterial({ color: 0xffa640, transparent: true, opacity: .3, depthWrite: false, depthTest: false }), 3000); this.jobs.frustumCulled = false; this.jobs.renderOrder = 4; scene.add(this.jobs);
    this.shots = new THREE.InstancedMesh(new THREE.SphereGeometry(.14, 8, 6), new THREE.MeshBasicMaterial({ color: 0xb6ff3a }), 200); this.shots.frustumCulled = false; scene.add(this.shots);
    const trapG = mergeGeometries([new THREE.CylinderGeometry(.9, .9, .06, 16), ...[0, 1, 2, 3, 4, 5].map(k => { const c = new THREE.ConeGeometry(.09, .45, 5); c.translate(Math.cos(k) * .45, .22, Math.sin(k) * .45); return c; })].map(strip));
    this.traps = new THREE.InstancedMesh(trapG, new THREE.MeshStandardMaterial({ roughness: .9 }), 64); this.traps.frustumCulled = false; scene.add(this.traps);
    const dz = new THREE.RingGeometry(1.6, 2.1, 32); dz.rotateX(-Math.PI / 2);
    this.dropRing = new THREE.Mesh(dz, new THREE.MeshBasicMaterial({ color: 0xd9a35a, transparent: true, opacity: .8, depthTest: false })); this.dropRing.renderOrder = 6; scene.add(this.dropRing);
    const ag = new THREE.SphereGeometry(.17, 10, 8); ag.scale(1.3, .9, 1);
    this.aphids = new THREE.InstancedMesh(ag, new THREE.MeshStandardMaterial({ color: 0x9fe04a, roughness: .35, emissive: 0x1a3300 }), 64); this.aphids.frustumCulled = false; scene.add(this.aphids);
    this.plants = [];
    // living bridge: the water surface held up by bridgers, drawn as a mat of dark legs and bodies
    this.bridge = new THREE.InstancedMesh(new THREE.BoxGeometry(1.01, .06, 1.01), new THREE.MeshStandardMaterial({ color: 0x2e2117, roughness: .9, transparent: true, opacity: .5, depthWrite: false }), 600); this.bridge.frustumCulled = false; this.bridge.count = 0; scene.add(this.bridge);
    this.teamCols = TEAM_COLORS.map(c => new THREE.Color(c));
  }
  setXray(on) {
    for (const s of Object.values(this.sets)) for (const m of Object.values(s)) m.renderOrder = on ? 3 : 0;
    for (const m of [this.mat, this.legMat, this.markMat, this.carry.material]) { m.depthTest = !on; m.transparent = on; m.needsUpdate = true; }
  }
  update(game, sel, hidden, t) {
    { const w = game.world; let n = 0; for (const i of w.bridge) { if (n >= 600) break; const y = (i / (W * D)) | 0, x = i % W, z = ((i / W) | 0) % D; tmpM.makeTranslation(x + .5, y + .03, z + .5); this.bridge.setMatrixAt(n++, tmpM); } this.bridge.count = n; this.bridge.instanceMatrix.needsUpdate = true; }
    const counts = {}, ri = { n: 0 }, ci = { n: 0 };
    for (const type in this.sets) counts[type] = 0;
    for (const u of game.units) {
      if (hidden(u)) continue;
      const set = this.sets[u.type], i = counts[u.type]++;
      // sit on the smooth ground mesh rather than the cell grid underneath it
      P.copy(u.pos); Y.copy(u.up).normalize();
      if (this.ground && Y.y > .75 && u.type !== 'tower') {
        const g = this.ground(u.pos.x, u.pos.y, u.pos.z);
        if (g) { const dy = Math.max(-.9, Math.min(.9, g.y + .04 - u.pos.y)); u.ly = u.ly === undefined ? dy : u.ly + (dy - u.ly) * .35; P.y += u.ly; GN.copy(g.n); if (GN.y > .3) Y.lerp(GN, .7).normalize(); }
      } else if (u.ly) u.ly = 0;
      X.copy(u.fwd); X.addScaledVector(Y, -X.dot(Y)); if (X.lengthSq() < 1e-4) X.set(1, 0, 0).addScaledVector(Y, -Y.x); X.normalize(); Z.crossVectors(X, Y);
      tmpM.makeBasis(X, Y, Z).setPosition(P);
      if (u.type === 'tower') { X.set(u.fwd.x, 0, u.fwd.z); if (X.lengthSq() < .01) X.set(1, 0, 0); X.normalize(); Y.set(0, 1, 0); Z.crossVectors(X, Y); tmpM.makeBasis(X, Y, Z).setPosition(u.pos); }
      if (u.type === 'queen') { tmpS.set(1, 1 + Math.sin(t * 2) * .03, 1); tmpM.scale(tmpS); }
      set.body.setMatrixAt(i, tmpM);
      const a = !u.moving || u.phase < .5;
      set.legA.setMatrixAt(i, a ? tmpM : ZERO); set.legB.setMatrixAt(i, a ? ZERO : tmpM);
      const T = TYPES[u.type];
      if (T.color) C.set(T.color); else if (u.type === 'tower') C.set(0x9a6a44).lerp(this.teamCols[u.team], .35); else C.copy(this.teamCols[u.team]);
      if (u.type === 'honeypot') C.lerp(HONEY, .55);
      if (u.healT && t - u.healT < .3) C.lerp(HEAL, .6);
      if (u.hitT && t - u.hitT < .12) C.setRGB(1, .9, .8);
      set.body.setColorAt(i, C);
      if (set.mark) { set.mark.setMatrixAt(i, tmpM); set.mark.setColorAt(i, set.markCol); } C.multiplyScalar(u.type === 'spider' ? .7 : .8); set.legA.setColorAt(i, C); set.legB.setColorAt(i, C);
      if (sel.has(u.squad)) { tmpM.makeTranslation(P.x, P.y + .02, P.z); this.rings.setMatrixAt(ri.n++, tmpM); }
      if (u.carry) {
        tmpP.copy(P).addScaledVector(X, .55 * K * TYPES[u.type].s).addScaledVector(Y, .2);
        tmpM.makeTranslation(tmpP.x, tmpP.y, tmpP.z); this.carry.setMatrixAt(ci.n, tmpM);
        this.carry.setColorAt(ci.n++, C.set(u.carry === 'food' ? 0xf0cf72 : u.carry === 'dew' ? 0xc8f07a : 0x7a5634));
      }
    }
    for (const type in this.sets) { const s = this.sets[type]; for (const m of [s.body, s.legA, s.legB, s.mark].filter(Boolean)) { m.count = counts[type]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
    this.rings.count = ri.n; this.rings.instanceMatrix.needsUpdate = true;
    this.carry.count = ci.n; this.carry.instanceMatrix.needsUpdate = true; if (this.carry.instanceColor) this.carry.instanceColor.needsUpdate = true;
    // food crumbs
    let fi = 0;
    let ai = 0;
    for (const f of game.world.food) {
      if (f.aphid) {
        if (!f.plant) { f.plant = makePlant(f); this.scene.add(f.plant); this.plants.push(f.plant); }
        f.plant.visible = !hidden({ cell: [f.x, f.y, f.z] });
        if (!f.ring) { const rg = new THREE.RingGeometry(6.6, 7, 48); rg.rotateX(-Math.PI / 2); f.ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ transparent: true, opacity: .55, depthTest: false })); f.ring.renderOrder = 6; f.plant.add(f.ring); f.ring.position.y = .15; }
        f.ring.material.color.set(f.owner === 0 ? 0x7dff6a : f.owner === 1 ? 0xff5a3c : 0xd8d0c0);
        for (let k = 0; k < f.amount && f.plant.visible; k++) { const p = f.plant.userData.spots[k % f.plant.userData.spots.length]; tmpM.makeTranslation(p.x, p.y, p.z); this.aphids.setMatrixAt(ai++, tmpM); }
        continue;
      }
      if (f.amount <= 0 || hidden({ cell: [f.x, f.y, f.z] })) continue;
      const n = Math.min(9, Math.ceil(f.amount / 4));
      for (let k = 0; k < n && fi < 600; k++) {
        const a = k * 2.4, r = k ? .35 + .18 * Math.sqrt(k) : 0;
        tmpM.makeRotationY(a * 3).setPosition(f.x + .5 + Math.cos(a) * r, f.y + .2 + (k === 0 ? .15 : 0), f.z + .5 + Math.sin(a) * r);
        this.food.setMatrixAt(fi++, tmpM);
      }
    }
    this.aphids.count = ai; this.aphids.instanceMatrix.needsUpdate = true;
    this.food.count = fi; this.food.instanceMatrix.needsUpdate = true;
    // dig jobs (yours only)
    let ji = 0;
    for (const j of game.colonies[0].jobs.values()) {
      if (ji >= 3000) break; if (hidden({ cell: [j.x, j.y, j.z] })) continue;
      tmpM.makeTranslation(j.x + .5, j.y + .5, j.z + .5); this.jobs.setMatrixAt(ji++, tmpM);
    }
    this.jobs.count = ji; this.jobs.instanceMatrix.needsUpdate = true;
    // your pit traps (enemies can't see them)
    let ti = 0;
    for (const t of game.traps) { if (t.team !== 0 || hidden({ cell: t.cell })) continue; tmpM.makeTranslation(t.cell[0] + .5, t.cell[1] + .03, t.cell[2] + .5); if (!t.armed) tmpM.scale(tmpS.set(1.4, 1, 1.4)); this.traps.setMatrixAt(ti, tmpM); this.traps.setColorAt(ti++, C.set(t.armed ? 0x3a2414 : 0xff6a3a)); }
    this.traps.count = ti; this.traps.instanceMatrix.needsUpdate = true; if (this.traps.instanceColor) this.traps.instanceColor.needsUpdate = true;
    let si = 0;
    for (const s of game.shots) { tmpM.makeTranslation(s.p.x, s.p.y, s.p.z); this.shots.setMatrixAt(si++, tmpM); if (si >= 200) break; }
    this.shots.count = si; this.shots.instanceMatrix.needsUpdate = true;
    const dz = game.colonies[0].drop, w = game.world;
    this.dropRing.position.set(dz.x + .5, w.top(dz.x, dz.z) + 1.05, dz.z + .5);
    this.dropRing.visible = !hidden({ cell: [dz.x, 0, dz.z] });
  }
}
