// Voxel antarium: soil grid, generation, meshing, digging, soil drops and water flow.
import * as THREE from 'three';

export const W = 144, D = 96, H = 36, CS = 16;
// the map was laid out on a 96 x 64 grid; these stretch that layout to the current size
export const SX = W / 96, SZ = D / 64;
const X_ = x => Math.round(x * SX), Z_ = z => Math.round(z * SZ);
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
    this.dirty = new Set();
    this.bridge = new Set();      // water-surface cells held up by bridgers       // chunk keys to rebuild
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
  // the layer just above deep water: bridgers swim there, and a settled bridger chain makes it walkable for everyone
  floats(x, y, z) { if (!this.inb(x, y, z) || y === 0) return false; const i = this.idx(x, y, z); return this.vox[i] === AIR && this.water[i] <= .5 && this.water[i - W * D] > .5; }
  walkable(x, y, z) {
    if (!this.inb(x, y, z)) return false;
    const i = this.idx(x, y, z);
    if (this.vox[i] !== AIR || this.water[i] > 0.5) return false;
    if (this.bridge.has(i)) return true;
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
    this.surf = new Int16Array(W * D); this.surfF = new Float32Array(W * D);
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
      const u = x / SX, v = z / SZ;   // layout coordinates: hills scale with the map
      let h = 21 + 2 * Math.sin(u * .09 + ph[0]) * Math.cos(v * .11 + ph[1]) + 1.3 * Math.sin(u * .21 + v * .13 + ph[2]) + .6 * Math.sin(x * .25 + ph[3]) * Math.sin(z * .27 + ph[4]);
      const d = Math.hypot((u - 48) / 9, (v - 34) / 6.5);
      if (d < 1) h -= 6.5 * (1 - d * d);
      this.surfF[x + W * z] = h; h = Math.round(h); this.surf[x + W * z] = h;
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
    [[34, 10, 20], [62, 8, 44], [48, 12, 14], [30, 9, 50], [66, 11, 18], [20, 8, 14], [76, 9, 50]].forEach(([x, y, z]) => blob(X_(x), y, Z_(z), (3 + r() * 2) * SX, 2 + r(), (3 + r() * 2) * SZ, ROCK));
    [[36, 22], [60, 48], [52, 14], [42, 52], [24, 42], [72, 20]].forEach(([x, z]) => { x = X_(x); z = Z_(z); const h = this.surf[x + W * z]; blob(x, h + 1, z, 3.6, 3, 3.2, ROCK); });
    // pond, filled with water up to its rim
    for (let x = X_(36); x < X_(61); x++) for (let z = Z_(24); z < Z_(45); z++) {
      if (Math.hypot((x / SX - 48) / 9, (z / SZ - 34) / 6.5) >= 1) continue;
      for (let y = this.surf[x + W * z]; y < 19; y++) { const i = this.idx(x, y, z); if (this.vox[i] === AIR) { this.water[i] = 1; this.wActive.add(i); } }
    }
    // a blurred copy of the ground height, used to paint smooth soil layers
    this.surfS = new Float32Array(W * D);
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) { let t = 0, n = 0; for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) { const X = x + dx, Z = z + dz; if (X >= 0 && Z >= 0 && X < W && Z < D) { t += this.surf[X + W * Z]; n++; } } this.surfS[x + W * z] = t / n; }
    // food piles (crumbs)
    [[30, 12], [24, 50], [66, 52], [72, 12], [48, 6], [48, 58], [18, 30], [78, 34], [12, 8], [84, 56], [36, 32], [60, 34]].forEach(([x, z]) => {
      x = X_(x); z = Z_(z); const y = this.top(x, z) + 1; this.food.push({ x, y, z, amount: 30 });
    });
    // aphid plants: honeydew regrows, so these are a steady (contested) food source
    [[34, 44], [62, 22]].forEach(([x, z]) => { x = X_(x); z = Z_(z); const y = this.top(x, z) + 1; this.food.push({ x, y, z, amount: 6, aphid: true, max: 10, owner: null }); });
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

// Smooth meshing (surface nets): one vertex per cube of 8 neighbouring cell centres, placed at the
// average of the crossings on its edges, then relaxed. The game still runs on cells underneath.
function nets(sample, x0, x1, y0, y1, z0, z1, colorAt, adjust = null) {
  // sample(x,y,z) -> 1 solid / 0 empty, for cell centres; cube (x,y,z) spans centres x..x+1 etc.
  const pos = [], nor = [], col = [], ind = [], vid = new Map();
  const PX = x1 - x0 + 3, PY = y1 - y0 + 3, PZ = z1 - z0 + 3;
  const S = new Uint8Array(PX * PY * PZ);
  const si = (x, y, z) => (x - x0 + 1) + PX * ((y - y0 + 1) + PY * (z - z0 + 1));
  for (let z = z0 - 1; z <= z1 + 1; z++) for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) S[si(x, y, z)] = sample(x, y, z);
  const g = (x, y, z) => S[si(x, y, z)];
  const vert = (x, y, z) => {
    const key = x + ',' + y + ',' + z; let v = vid.get(key); if (v !== undefined) return v;
    // average of edge midpoints where solid meets empty
    let sx = 0, sy = 0, sz = 0, n = 0, gx = 0, gy = 0, gz = 0;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      if (g(x, y + a, z + b) !== g(x + 1, y + a, z + b)) { sx += .5; sy += a; sz += b; n++; }
      if (g(x + a, y, z + b) !== g(x + a, y + 1, z + b)) { sx += a; sy += .5; sz += b; n++; }
      if (g(x + a, y + b, z) !== g(x + a, y + b, z + 1)) { sx += a; sy += b; sz += .5; n++; }
      gx += g(x + 1, y + a, z + b) - g(x, y + a, z + b); gy += g(x + a, y + 1, z + b) - g(x + a, y, z + b); gz += g(x + a, y + b, z + 1) - g(x + a, y + b, z);
    }
    if (!n) { sx = sy = sz = .5; n = 1; }
    const px = x + .5 + sx / n, pz = z + .5 + sz / n; let py = y + .5 + sy / n;
    let l = Math.hypot(gx, gy, gz); if (l < 1e-6) { gx = 0; gy = -1; gz = 0; l = 1; }
    if (adjust) py = adjust(x, y, z, px, py, pz, -gy / l);
    v = pos.length / 3; pos.push(px, py, pz); nor.push(-gx / l, -gy / l, -gz / l);
    const c = colorAt(x, y, z, -gx / l, -gy / l, -gz / l); col.push(c.r, c.g, c.b);
    vid.set(key, v); return v;
  };
  const quad = (a, b, c, d, flip) => { if (flip) ind.push(a, c, b, a, d, c); else ind.push(a, b, c, a, c, d); };
  for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const s0 = g(x, y, z);
    if (s0 !== g(x + 1, y, z)) quad(vert(x, y - 1, z - 1), vert(x, y, z - 1), vert(x, y, z), vert(x, y - 1, z), !s0);
    if (s0 !== g(x, y + 1, z)) quad(vert(x - 1, y, z - 1), vert(x - 1, y, z), vert(x, y, z), vert(x, y, z - 1), !s0);
    if (s0 !== g(x, y, z + 1)) quad(vert(x - 1, y - 1, z), vert(x, y - 1, z), vert(x, y, z), vert(x - 1, y, z), !s0);
  }
  if (adjust) {
    // vertices moved: shade from the real faces (area-weighted), blended with the field gradient
    const acc = new Float32Array(nor.length);
    for (let t = 0; t < ind.length; t += 3) {
      const a = ind[t] * 3, b = ind[t + 1] * 3, c = ind[t + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const k of [a, b, c]) { acc[k] += nx; acc[k + 1] += ny; acc[k + 2] += nz; }
    }
    for (let k = 0; k < nor.length; k += 3) { const l = Math.hypot(acc[k], acc[k + 1], acc[k + 2]); if (l > 1e-6 && (acc[k] * nor[k] + acc[k + 1] * nor[k + 1] + acc[k + 2] * nor[k + 2]) > 0) { nor[k] = acc[k] / l; nor[k + 1] = acc[k + 1] / l; nor[k + 2] = acc[k + 2] / l; } }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(ind);
  return { geo, pos, nor, col, ind };
}

export function buildChunk(world, cx, cy, cz) {
  const base = {}; for (const k in BASE) base[k] = new THREE.Color(BASE[k]);
  const grass = new THREE.Color(GRASS), c = new THREE.Color();
  const x0 = cx * CS - (cx === 0 ? 1 : 0), x1 = Math.min(W, cx * CS + CS) - 1;
  const y0 = cy * CS - (cy === 0 ? 1 : 0), y1 = Math.min(H, cy * CS + CS) - 1;
  const z0 = cz * CS - (cz === 0 ? 1 : 0), z1 = Math.min(D, cz * CS + CS) - 1;
  const sample = (x, y, z) => (x < 0 || z < 0 || x >= W || z >= D || y >= H) ? 0 : world.shown(x, Math.max(0, y), z) ? 1 : 0;
  const colorAt = (x, y, z, nx, ny, nz) => {
    // material from the solid cells of this cube; grass on top of surface soil
    let m = 0, top = false, deep = true, cut = false;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let d = 0; d < 2; d++) {
      const X = x + a, Y = y + b, Z = z + d; if (!world.inb(X, Y, Z) || !sample(X, Y, Z)) continue;
      const mm = world.unknown(X, Y, Z) ? CLAY : world.vox[world.idx(X, Y, Z)];
      if (!m || mm === TOP || (mm === DUMP && m !== TOP)) m = mm;
      if (mm === TOP && !world.solid(X, Y + 1, Z) && Y >= world.surf[X + W * Z] - 1) top = true;
      if (Y >= world.surf[X + W * Z] - 1) deep = false;
      if (world.slice !== null && Z === world.slice) cut = true;
    }
    if (!m) m = SAND;
    if (top && ny > .35) c.copy(grass);
    else if (m === ROCK || m === DUMP) c.copy(base[m]);
    else {
      // soil strata as smooth bands by depth (wavy), so cut faces read as layers, not pixels
      const X = Math.max(0, Math.min(W - 1, x + 1)), Z = Math.max(0, Math.min(D - 1, z + 1));
      const d = world.surfS[X + W * Z] - (y + 1) + .9 * Math.sin(x * .31 + z * .17) + .5 * Math.sin(x * .9 - y * .4);
      const st = (a, b, t) => Math.min(1, Math.max(0, (t - a) / (b - a)));
      c.copy(base[TOP]).lerp(base[SAND], st(2, 4, d)).lerp(base[CLAY], st(7.5, 10, d));
    }
    let sh = 0.95 + 0.05 * Math.sin(x * .7 + z * .45) * Math.cos(y * .6 - z * .3);
    if (cut && nz > .6) sh *= .62;                  // the cut face of the slice reads darker, so holes pop
    else if (deep && !cut) { c.lerp(TUNNEL, .3); sh *= 1.05; }  // tunnel walls get a warm tint
    return c.multiplyScalar(sh);
  };
  // undisturbed ground follows the smooth generated height instead of whole-cell steps (no terraces)
  const adjust = (x, y, z, px, py, pz, ny) => {
    if (ny < .5) return py;
    const fx = Math.max(0, Math.min(W - 1.001, px - .5)), fz = Math.max(0, Math.min(D - 1.001, pz - .5)), ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz;
    for (const [a, b] of [[ix, iz], [ix + 1, iz], [ix, iz + 1], [ix + 1, iz + 1]]) { const X = Math.min(W - 1, a), Z = Math.min(D - 1, b); if (world.top(X, Z) + 1 !== world.surf[X + W * Z]) return py; }
    const F = world.surfF, i = ix + W * iz, i2 = Math.min(ix + 1, W - 1) + W * iz, i3 = ix + W * Math.min(iz + 1, D - 1), i4 = Math.min(ix + 1, W - 1) + W * Math.min(iz + 1, D - 1);
    const h = (F[i] * (1 - tx) + F[i2] * tx) * (1 - tz) + (F[i3] * (1 - tx) + F[i4] * tx) * tz;
    if (Math.abs(h - py) > 1) return py;
    return Math.max(y + .5, Math.min(y + 1.5, h));
  };
  const { geo, pos, nor, col, ind } = nets(sample, x0, x1, y0, y1, z0, z1, colorAt, adjust);
  // grass tufts on flat surface soil (owned cells only)
  const tuft = (x, y, z) => {
    for (let k = 0; k < 3; k++) {
      const hx = x + .2 + hash(x + k, z, 7) * .6, hz = z + .2 + hash(z, x + k, 9) * .6, ht = .3 + hash(x, z, k) * .4, r = .065;
      const tx = hx + (hash(k, x, z) - .5) * .4, tz = hz + (hash(z, k, x) - .5) * .4;
      const b3 = [[hx - r, y, hz - r], [hx + r, y, hz - r], [hx, y, hz + r]], tip = [tx, y + ht, tz], c1 = .75 + hash(x, k, z) * .35;
      for (let e = 0; e < 3; e++) {
        const a = b3[e], b = b3[(e + 1) % 3], v = pos.length / 3, nx = (b[2] - a[2]), nz = -(b[0] - a[0]), nl = Math.hypot(nx, nz) || 1;
        pos.push(...a, ...b, ...tip); for (let q = 0; q < 3; q++) nor.push(nx / nl, .4, nz / nl);
        col.push(grass.r * .8, grass.g * .8, grass.b * .8, grass.r * .8, grass.g * .8, grass.b * .8, grass.r * c1 * 1.25, grass.g * c1 * 1.2, grass.b * c1 * .9);
        ind.push(v, v + 2, v + 1);
      }
    }
  };
  for (let x = cx * CS; x < Math.min(W, cx * CS + CS); x++) for (let z = cz * CS; z < Math.min(D, cz * CS + CS); z++) {
    const y = world.top(x, z); if (y < cy * CS || y >= cy * CS + CS) continue;
    if (!world.shown(x, y, z) || world.vox[world.idx(x, y, z)] !== TOP || y < world.surf[x + W * z] - 1) continue;
    if (hash(z, x, y) >= .45 || world.wet(x, y + 1, z) >= .05) continue;
    let flat = true; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (x + dx >= 0 && z + dz >= 0 && x + dx < W && z + dz < D && world.top(x + dx, z + dz) !== y) flat = false;
    if (flat) tuft(x, world.top(x, z) + 1 === world.surf[x + W * z] ? Math.max(y + .5, Math.min(y + 1.5, world.surfF[x + W * z])) : y + 1, z);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(ind);
  return geo;
}

export function buildWater(world) {
  const sample = (x, y, z) => {
    if (x < 0 || z < 0 || x >= W || z >= D || y < 0 || y >= H) return 0;
    if (world.slice !== null && z > world.slice) return 0;
    if (world.unknown(x, y, z)) return 0;
    return world.water[world.idx(x, y, z)] > .3 ? 1 : 0;
  };
  const c = new THREE.Color(0x3f86b0);
  // water hugs the soil: lower its top a touch so the surface sits inside the basin, not above it
  const g = nets(sample, -1, W - 1, 0, H - 1, -1, D - 1, () => c).geo;
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - .15);
  return g;
}

// Tunnels as shapes: the walls of every underground air pocket, for the X-ray view.
export function buildTunnels(world) {
  const warm = new THREE.Color(0xffb35c), deep = new THREE.Color(0xff7a3a), c = new THREE.Color();
  const sample = (x, y, z) => {
    if (!world.inb(x, y, z) || y < 1) return 0;
    if (world.vox[world.idx(x, y, z)] !== AIR || y >= world.surf[x + W * z]) return 0;
    if (world.slice !== null && z > world.slice) return 0;
    return world.unknown(x, y, z) ? 0 : 1;
  };
  const colorAt = (x, y, z) => c.copy(warm).lerp(deep, Math.min(1, Math.max(0, (world.surf[Math.max(0, Math.min(W - 1, x)) + W * Math.max(0, Math.min(D - 1, z))] - y) / 14)));
  return nets(sample, -1, W - 1, 0, H - 1, -1, D - 1, colorAt).geo;
}
