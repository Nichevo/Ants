// Voxel antarium: soil grid, generation, meshing, digging, soil drops and water flow.
import * as THREE from 'three';

export const W = 96, D = 64, H = 36, CS = 16;
export const AIR = 0, TOP = 1, SAND = 2, CLAY = 3, ROCK = 4, DUMP = 5;
const BASE = { 1: 0x7a5634, 2: 0xb08a52, 3: 0x9a5a3a, 4: 0x7a756d, 5: 0x8e6a45 };
const GRASS = 0x6a7a34;
export const diggable = m => m === TOP || m === SAND || m === CLAY || m === DUMP;
const LAYER = W * D;

export function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

export class World {
  constructor(seed = 7) {
    this.N = W * D * H;
    this.vox = new Uint8Array(this.N);
    this.water = new Float32Array(this.N);
    this.slice = null;            // z cut: cells with z > slice are hidden
    this.dirty = new Set();       // chunk keys to rebuild
    this.wActive = new Set();
    this.waterChanged = true;
    this.r = rng(seed);
    this.food = [];               // food piles {x,y,z,amount}
    this.known = new Uint8Array(this.N);   // underground cells your colony has mapped
    this.fogOn = true;
    this.gen();
  }
  idx(x, y, z) { return x + W * (z + D * y); }
  inb(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D; }
  get(x, y, z) { if (y < 0) return ROCK; return this.inb(x, y, z) ? this.vox[this.idx(x, y, z)] : AIR; }
  solid(x, y, z) { return this.get(x, y, z) !== AIR; }
  // unmapped underground air is drawn as soil: you don't know a tunnel is there until your ants get near
  unknown(x, y, z) { if (!this.fogOn || !this.inb(x, y, z)) return false; const i = this.idx(x, y, z); return this.vox[i] === AIR && !this.known[i] && y < this.surf[x + W * z]; }
  shown(x, y, z) { return (this.solid(x, y, z) || this.unknown(x, y, z)) && (this.slice === null || z <= this.slice || y < 0); }
  // map everything within r of a point; returns true if anything new was learned
  explore(cx, cy, cz, r) {
    let changed = false;
    for (let x = Math.max(0, cx - r); x <= Math.min(W - 1, cx + r); x++) for (let y = Math.max(0, cy - r); y <= Math.min(H - 1, cy + r); y++) for (let z = Math.max(0, cz - r); z <= Math.min(D - 1, cz + r); z++) {
      const i = this.idx(x, y, z); if (this.known[i]) continue;
      if ((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 > r * r) continue;
      this.known[i] = 1; if (this.vox[i] === AIR && y < this.surf[x + W * z]) { changed = true; this.markDirty(x, y, z); }
    }
    return changed;
  }
  wet(x, y, z) { return this.inb(x, y, z) ? this.water[this.idx(x, y, z)] : 0; }
  // Ants walk on any surface: an air cell touching solid ground, a wall or a ceiling. Glass walls are too slippery.
  walkable(x, y, z) {
    if (!this.inb(x, y, z)) return false;
    const i = this.idx(x, y, z);
    if (this.vox[i] !== AIR || this.water[i] > 0.5) return false;
    if (y === 0) return true;
    return this.vox[i - LAYER] !== AIR ||
      (y < H - 1 && this.vox[i + LAYER] !== AIR) ||
      (x > 0 && this.vox[i - 1] !== AIR) || (x < W - 1 && this.vox[i + 1] !== AIR) ||
      (z > 0 && this.vox[i - W] !== AIR) || (z < D - 1 && this.vox[i + W] !== AIR);
  }
  // Direction away from the surface an ant stands on (its "up").
  surfaceNormal(x, y, z, out) {
    out.set(0, 0, 0);
    if (this.solid(x, y - 1, z)) out.y += 1;
    if (this.solid(x, y + 1, z)) out.y -= 1;
    if (this.solid(x - 1, y, z) && x > 0) out.x += 1;
    if (this.solid(x + 1, y, z) && x < W - 1) out.x -= 1;
    if (this.solid(x, y, z - 1) && z > 0) out.z += 1;
    if (this.solid(x, y, z + 1) && z < D - 1) out.z -= 1;
    if (out.lengthSq() < 0.01) out.set(0, 1, 0);
    return out.normalize();
  }
  top(x, z) { for (let y = H - 1; y >= 0; y--) if (this.vox[this.idx(x, y, z)] !== AIR) return y; return -1; }

  gen() {
    const r = this.r, ph = [...Array(8)].map(() => r() * 6.28);
    this.surf = new Int16Array(W * D);
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
      let h = 21 + 1.6 * Math.sin(x * .09 + ph[0]) * Math.cos(z * .11 + ph[1]) + Math.sin(x * .21 + z * .13 + ph[2]) + .5 * Math.sin(x * .37 + ph[3]) * Math.sin(z * .41 + ph[4]);
      const d = Math.hypot((x - 48) / 9, (z - 34) / 6.5);
      if (d < 1) h -= 6.5 * (1 - d * d);
      h = Math.floor(h); this.surf[x + W * z] = h;
      for (let y = 0; y < h; y++) {
        let m = y === 0 ? ROCK : y >= h - 3 ? TOP : y >= h - 8 ? SAND : CLAY;
        if (m === CLAY && Math.sin(x * .3 + y * .5) * Math.cos(z * .25 - y * .4) > .75) m = SAND;
        this.vox[this.idx(x, y, z)] = m;
      }
    }
    const blob = (cx, cy, cz, rx, ry, rz, m) => {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let z = Math.floor(cz - rz); z <= cz + rz; z++)
        if (this.inb(x, y, z) && ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 <= 1) this.vox[this.idx(x, y, z)] = m;
    };
    // rock pockets underground and pebbles on the surface (high ground)
    [[34, 10, 20], [62, 8, 44], [48, 12, 14], [30, 9, 50], [66, 11, 18]].forEach(([x, y, z]) => blob(x, y, z, 3 + r() * 2, 2 + r(), 3 + r() * 2, ROCK));
    [[36, 22], [60, 48], [52, 14], [42, 52]].forEach(([x, z]) => { const h = this.surf[x + W * z]; blob(x, h + 1, z, 3, 2.6, 2.6, ROCK); });
    // pond, filled with water up to its rim
    for (let x = 36; x < 61; x++) for (let z = 24; z < 45; z++) {
      if (Math.hypot((x - 48) / 9, (z - 34) / 6.5) >= 1) continue;
      for (let y = this.surf[x + W * z]; y < 19; y++) { const i = this.idx(x, y, z); if (this.vox[i] === AIR) { this.water[i] = 1; this.wActive.add(i); } }
    }
    // food piles (crumbs)
    [[30, 12], [24, 50], [66, 52], [72, 12], [48, 6], [48, 58], [18, 30], [78, 34]].forEach(([x, z]) => {
      const y = this.top(x, z) + 1; this.food.push({ x, y, z, amount: 30 });
    });
    // aphid plants: honeydew regrows, so these are a steady (contested) food source
    [[34, 44], [62, 22]].forEach(([x, z]) => { const y = this.top(x, z) + 1; this.food.push({ x, y, z, amount: 6, aphid: true, max: 8 }); });
  }
  // Carve a sphere of air (used for the starting nests).
  carve(cx, cy, cz, rad, minY = -99) {
    for (let x = Math.floor(cx - rad); x <= cx + rad; x++) for (let y = Math.floor(cy - rad); y <= cy + rad; y++) for (let z = Math.floor(cz - rad); z <= cz + rad; z++)
      if (this.inb(x, y, z) && y > 0 && y >= minY && (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 <= rad * rad && this.vox[this.idx(x, y, z)] !== ROCK) this.vox[this.idx(x, y, z)] = AIR;
  }
  carveLine(a, b, rad) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 2); for (let i = 0; i <= n; i++) { const k = i / n; this.carve(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, rad); } }
  // Starting nest: entrance shaft, royal chamber, granary. Returns key cells.
  makeNest(cx, cz, dir) {
    const h = this.surf[cx + W * cz];
    const pts = [[cx, h + 1, cz], [cx + 3 * dir, h - 3, cz], [cx + 6 * dir, h - 7, cz + 1], [cx + 9 * dir, h - 9, cz]];
    for (let i = 0; i < pts.length - 1; i++) this.carveLine(pts[i], pts[i + 1], 1.3);
    const royal = [cx + 11 * dir, h - 10, cz];
    for (let x = -5; x <= 5; x++) for (let y = 0; y <= 2; y++) for (let z = -3; z <= 3; z++) if ((x / 5.5) ** 2 + (y / 2.6) ** 2 + (z / 3.5) ** 2 <= 1) { const p = [royal[0] + x, royal[1] + y, royal[2] + z]; if (this.inb(...p)) this.vox[this.idx(...p)] = AIR; }
    this.carveLine([cx + 6 * dir, h - 7, cz + 1], [cx + 5 * dir, h - 8, cz + 7], 1.2);
    for (let x = -3; x <= 3; x++) for (let y = 0; y <= 1; y++) for (let z = -2; z <= 2; z++) { const p = [cx + 5 * dir + x, h - 9 + y, cz + 9 + z]; if (this.inb(...p) && (x / 3.5) ** 2 + (z / 2.6) ** 2 <= 1) this.vox[this.idx(...p)] = AIR; }
    return { entrance: [cx, h, cz], royal: [royal[0], royal[1], royal[2]], granary: [cx + 5 * dir, h - 9, cz + 9] };
  }

  markDirty(x, y, z) {
    const cx = (x / CS) | 0, cy = (y / CS) | 0, cz = (z / CS) | 0;
    for (const [dx, dy, dz] of [[0, 0, 0], [-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]]) {
      const nx = ((x + dx) / CS) | 0, ny = ((y + dy) / CS) | 0, nz = ((z + dz) / CS) | 0;
      if (x + dx >= 0 && y + dy >= 0 && z + dz >= 0) this.dirty.add(nx + ',' + ny + ',' + nz);
    }
    this.dirty.add(cx + ',' + cy + ',' + cz);
  }
  wakeWater(x, y, z) {
    for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      if (this.inb(x + dx, y + dy, z + dz)) { const i = this.idx(x + dx, y + dy, z + dz); if (this.water[i] > 0) this.wActive.add(i); }
    }
  }
  // Dig one cell. Returns the material removed (0 if nothing).
  dig(x, y, z) {
    if (!this.inb(x, y, z) || y === 0) return 0;
    const i = this.idx(x, y, z), m = this.vox[i];
    if (!diggable(m)) return 0;
    this.vox[i] = AIR; this.markDirty(x, y, z); this.wakeWater(x, y, z);
    return m;
  }
  // Drop one pellet of soil near column (x,z). Slides down steep sides so piles keep a natural slope.
  drop(x, z) {
    x = Math.max(0, Math.min(W - 1, x)); z = Math.max(0, Math.min(D - 1, z));
    let y = this.top(x, z) + 1;
    for (let k = 0; k < 8; k++) {
      let best = null;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue;
        const ny = this.top(nx, nz) + 1; if (ny < y - 1 && (!best || ny < best[2])) best = [nx, nz, ny];
      }
      if (!best) break; [x, z, y] = best;
    }
    if (y >= H - 1) return false;
    const i = this.idx(x, y, z);
    if (this.water[i] > 0 && y < H - 1) { this.water[i + LAYER] += this.water[i]; this.water[i] = 0; this.wActive.add(i + LAYER); this.waterChanged = true; }
    this.vox[i] = DUMP; this.markDirty(x, y, z);
    return [x, y, z];
  }

  // ---- water: conserved amounts, flowing down then sideways ----
  stepWater() {
    if (!this.wActive.size) return;
    const next = new Set(), wtr = this.water, vox = this.vox;
    for (const i of this.wActive) {
      let w = wtr[i]; if (w <= 0.002) { wtr[i] = 0; continue; }
      const y = (i / LAYER) | 0, x = i % W, z = ((i / W) | 0) % D; let moved = false;
      if (y > 0) { const b = i - LAYER; if (vox[b] === AIR && wtr[b] < 1) { const m = Math.min(1 - wtr[b], w); wtr[b] += m; w -= m; next.add(b); moved = true; } }
      if (w > 0.002) {
        const ns = []; if (x > 0) ns.push(i - 1); if (x < W - 1) ns.push(i + 1); if (z > 0) ns.push(i - W); if (z < D - 1) ns.push(i + W);
        for (const n of ns) { if (vox[n] !== AIR) continue; const diff = w - wtr[n]; if (diff > 0.02) { const m = diff / 5; wtr[n] += m; w -= m; next.add(n); moved = true; } }
      }
      if (w > 1.001 && y < H - 1 && vox[i + LAYER] === AIR) { wtr[i + LAYER] += w - 1; w = 1; next.add(i + LAYER); moved = true; }
      wtr[i] = w;
      if (moved) { next.add(i); this.waterChanged = true; }
    }
    this.wActive = next;
  }

  // ---- raycast through the grid (respects the slice) ----
  raycast(o, d, maxT = 400, hit = (x, y, z) => this.shown(x, y, z)) {
    let t0 = 0, t1 = maxT;
    for (const [ax, lo, hi] of [['x', 0, W], ['y', 0, H], ['z', 0, D]]) {
      if (Math.abs(d[ax]) < 1e-9) { if (o[ax] < lo || o[ax] > hi) return null; continue; }
      let a = (lo - o[ax]) / d[ax], b = (hi - o[ax]) / d[ax]; if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    }
    if (t0 > t1) return null;
    const p = { x: o.x + d.x * (t0 + 1e-4), y: o.y + d.y * (t0 + 1e-4), z: o.z + d.z * (t0 + 1e-4) };
    let x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z);
    const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
    const tdx = Math.abs(1 / d.x), tdy = Math.abs(1 / d.y), tdz = Math.abs(1 / d.z);
    let tmx = d.x ? ((sx > 0 ? x + 1 - p.x : p.x - x) * tdx) : Infinity, tmy = d.y ? ((sy > 0 ? y + 1 - p.y : p.y - y) * tdy) : Infinity, tmz = d.z ? ((sz > 0 ? z + 1 - p.z : p.z - z) * tdz) : Infinity;
    let n = [0, 0, 0];
    for (let k = 0; k < 600; k++) {
      if (!this.inb(x, y, z)) { if (y < 0) return { x, y: 0, z, n: [0, 1, 0], floor: true }; return null; }
      if (hit(x, y, z)) return { x, y, z, n };
      if (tmx < tmy && tmx < tmz) { x += sx; tmx += tdx; n = [-sx, 0, 0]; }
      else if (tmy < tmz) { y += sy; tmy += tdy; n = [0, -sy, 0]; }
      else { z += sz; tmz += tdz; n = [0, 0, -sz]; }
    }
    return null;
  }
}

// ---- meshing ----
const FACES = [
  { n: [1, 0, 0], c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], s: .78 },
  { n: [-1, 0, 0], c: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], s: .74 },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], s: 1 },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], s: .5 },
  { n: [0, 0, 1], c: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], s: .88 },
  { n: [0, 0, -1], c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], s: .84 },
];
const tmpC = new THREE.Color(), TUNNEL = new THREE.Color(0xffc58a);
function hash(x, y, z) { let h = x * 374761393 + y * 668265263 + z * 2147483647; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) & 1023) / 1023; }

export function buildChunk(world, cx, cy, cz) {
  const pos = [], nor = [], col = [], ind = [];
  const base = {}; for (const k in BASE) base[k] = new THREE.Color(BASE[k]);
  const grass = new THREE.Color(GRASS);
  // little grass tufts: 3 thin blades as pyramids on top faces of surface soil
  const tuft = (x, y, z, sh) => {
    for (let k = 0; k < 3; k++) {
      const hx = x + .2 + hash(x + k, z, 7) * .6, hz = z + .2 + hash(z, x + k, 9) * .6, ht = .45 + hash(x, z, k) * .6, r = .09;
      const tx = hx + (hash(k, x, z) - .5) * .4, tz = hz + (hash(z, k, x) - .5) * .4;
      const base = [[hx - r, y, hz - r], [hx + r, y, hz - r], [hx, y, hz + r]], tip = [tx, y + ht, tz];
      const c1 = .75 + hash(x, k, z) * .35;
      for (let e = 0; e < 3; e++) {
        const a = base[e], b = base[(e + 1) % 3], v = pos.length / 3;
        const nx = (b[2] - a[2]), nz = -(b[0] - a[0]), nl = Math.hypot(nx, nz) || 1;
        pos.push(...a, ...b, ...tip);
        for (let q = 0; q < 3; q++) nor.push(nx / nl, .4, nz / nl);
        col.push(grass.r * sh * .8, grass.g * sh * .8, grass.b * sh * .8, grass.r * sh * .8, grass.g * sh * .8, grass.b * sh * .8, grass.r * c1 * 1.25, grass.g * c1 * 1.2, grass.b * c1 * .9);
        ind.push(v, v + 2, v + 1);
      }
    }
  };
  for (let x = cx * CS; x < Math.min(W, cx * CS + CS); x++) for (let y = cy * CS; y < Math.min(H, cy * CS + CS); y++) for (let z = cz * CS; z < Math.min(D, cz * CS + CS); z++) {
    if (!world.shown(x, y, z)) continue;
    const unk = world.unknown(x, y, z), m = unk ? CLAY : world.vox[world.idx(x, y, z)];
    for (const f of FACES) {
      const nx = x + f.n[0], ny = y + f.n[1], nz = z + f.n[2];
      if (world.shown(nx, ny, nz)) continue;
      if (ny < 0) continue;
      const v0 = pos.length / 3;
      const surfTop = f.n[1] === 1 && m === TOP && !world.solid(x, y + 1, z) && y >= world.surf[x + W * z] - 1;
      tmpC.copy(surfTop ? grass : base[m]); if (unk) tmpC.multiplyScalar(.97);
      const cut = world.slice !== null && f.n[2] === 1 && z === world.slice;
      const under = y < world.surf[x + W * z] - 1;
      // tunnel walls get a warm, lighter tint; the cut face is darker so holes in it read clearly
      const wall = !cut && under && ny < world.surf[nx + W * Math.max(0, Math.min(D - 1, nz))] && !world.solid(nx, ny, nz);
      if (wall) tmpC.lerp(TUNNEL, .45);
      const sh = (cut ? .58 : f.s) * (0.92 + hash(x, y, z) * 0.16) * (wall ? 1.25 : under && !cut ? 0.8 : 1);
      for (const c of f.c) { pos.push(x + c[0], y + c[1], z + c[2]); nor.push(...f.n); col.push(tmpC.r * sh, tmpC.g * sh, tmpC.b * sh); }
      ind.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
      if (surfTop && hash(z, x, y) < .45 && world.wet(x, y + 1, z) < .05) tuft(x, y + 1, z, sh);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ind);
  return g;
}

export function buildWater(world) {
  const pos = [], ind = [];
  const wtr = world.water, quad = (a, b, c, d) => { const v = pos.length / 3; pos.push(...a, ...b, ...c, ...d); ind.push(v, v + 1, v + 2, v, v + 2, v + 3); };
  for (let i = 0; i < world.N; i++) {
    const w = wtr[i]; if (w < 0.04) continue;
    const y = (i / LAYER) | 0, x = i % W, z = ((i / W) | 0) % D;
    if (world.slice !== null && z > world.slice) continue;
    if (world.unknown(x, y, z)) continue;
    const above = y < H - 1 ? wtr[i + LAYER] : 0, h = above > 0.04 ? 1 : Math.min(1, w);
    if (above < 0.04) quad([x, y + h, z + 1], [x + 1, y + h, z + 1], [x + 1, y + h, z], [x, y + h, z]);
    const side = (nx, nz) => { if (nx < 0 || nz < 0 || nx >= W || nz >= D) return true; if (world.slice !== null && nz > world.slice) return true; const j = world.idx(nx, y, nz); return world.vox[j] === AIR && wtr[j] < 0.04; };
    if (side(x + 1, z)) quad([x + 1, y, z], [x + 1, y + h, z], [x + 1, y + h, z + 1], [x + 1, y, z + 1]);
    if (side(x - 1, z)) quad([x, y, z + 1], [x, y + h, z + 1], [x, y + h, z], [x, y, z]);
    if (side(x, z + 1)) quad([x + 1, y, z + 1], [x + 1, y + h, z + 1], [x, y + h, z + 1], [x, y, z + 1]);
    if (side(x, z - 1)) quad([x, y, z], [x, y + h, z], [x + 1, y + h, z], [x + 1, y, z]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ind); g.computeVertexNormals();
  return g;
}

// Tunnels as shapes: the walls of every underground air pocket, for the X-ray view.
export function buildTunnels(world) {
  const pos = [], nor = [], col = [], ind = [];
  const warm = new THREE.Color(0xffb35c), deep = new THREE.Color(0xff7a3a), c = new THREE.Color();
  for (let y = 1; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = world.idx(x, y, z);
    if (world.vox[i] !== AIR || y >= world.surf[x + W * z]) continue;
    if (world.slice !== null && z > world.slice) continue;
    if (world.unknown(x, y, z)) continue;
    c.copy(warm).lerp(deep, Math.min(1, (world.surf[x + W * z] - y) / 14));
    for (const f of FACES) {
      const nx = x + f.n[0], ny = y + f.n[1], nz = z + f.n[2];
      if (!(world.solid(nx, ny, nz) || world.unknown(nx, ny, nz)) || (ny < 0)) continue;
      // face on the boundary toward the solid neighbour, facing into the tunnel
      const v0 = pos.length / 3, sh = .7 + .3 * f.s;
      for (const k of f.c) { pos.push(x + k[0], y + k[1], z + k[2]); nor.push(-f.n[0], -f.n[1], -f.n[2]); col.push(c.r * sh, c.g * sh, c.b * sh); }
      ind.push(v0, v0 + 2, v0 + 1, v0, v0 + 3, v0 + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ind);
  return g;
}
