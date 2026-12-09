// A* over walkable cells. Ants can walk on floors, walls and ceilings, so moves are in 3D (26 neighbours).
import { W, D, H } from './world.js';

const N = W * D * H;
const g = new Float32Array(N), from = new Int32Array(N), seen = new Uint32Array(N);
let gen = 0;
const DIRS = [];
for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) if (dx || dy || dz) DIRS.push([dx, dy, dz, Math.hypot(dx, dy, dz)]);

class Heap {
  constructor() { this.a = []; this.f = []; }
  push(i, f) { const a = this.a, F = this.f; a.push(i); F.push(f); let k = a.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (F[p] <= F[k]) break; [a[p], a[k]] = [a[k], a[p]]; [F[p], F[k]] = [F[k], F[p]]; k = p; } }
  pop() { const a = this.a, F = this.f, top = a[0], la = a.pop(), lf = F.pop(); if (a.length) { a[0] = la; F[0] = lf; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < a.length && F[l] < F[m]) m = l; if (r < a.length && F[r] < F[m]) m = r; if (m === k) break; [a[m], a[k]] = [a[k], a[m]]; [F[m], F[k]] = [F[k], F[m]]; k = m; } } return top; }
  get size() { return this.a.length; }
}

function clear(world, x, y, z, dx, dy, dz) {
  // Diagonal steps are fine over a ledge (one corner open) but not through a crack between two solid corners.
  let n = 0, solid = 0;
  for (let a = 0; a <= (dx ? 1 : 0); a++) for (let b = 0; b <= (dy ? 1 : 0); b++) for (let c = 0; c <= (dz ? 1 : 0); c++) {
    if ((a === 0 && b === 0 && c === 0) || (a === (dx ? 1 : 0) && b === (dy ? 1 : 0) && c === (dz ? 1 : 0))) continue;
    n++; if (world.solid(x + a * dx, y + b * dy, z + c * dz)) solid++;
  }
  return n === 2 ? solid < 2 : solid <= 3;
}

// Returns an array of [x,y,z] cells from start to goal, or null. goalTest lets callers accept "any cell near the target".
// float: this ant can swim on the water surface (bridgers).
export function findPath(world, s, t, maxNodes = 30000, near = 0, float = false, greed = 1.4) {
  s = s.map(Math.round); t = t.map(Math.round);
  if (!world.walkable(t[0], t[1], t[2]) && !(float && world.floats(t[0], t[1], t[2])) && near === 0) return null;
  gen++;
  const si = world.idx(...s), ti = world.idx(...t);
  const h = (x, y, z) => Math.hypot(x - t[0], y - t[1], z - t[2]);
  const open = new Heap();
  g[si] = 0; from[si] = -1; seen[si] = gen; open.push(si, h(...s));
  let n = 0, best = si, bestH = Infinity;
  while (open.size && n++ < maxNodes) {
    const i = open.pop();
    const y = (i / (W * D)) | 0, x = i % W, z = ((i / W) | 0) % D;
    const hh = h(x, y, z);
    if (i === ti || hh <= near) { best = i; bestH = 0; break; }
    if (hh < bestH) { bestH = hh; best = i; }
    for (const [dx, dy, dz, c] of DIRS) {
      const nx = x + dx, ny = y + dy, nz = z + dz;
      if (!world.walkable(nx, ny, nz) && !(float && world.floats(nx, ny, nz))) continue;
      if ((dx !== 0) + (dy !== 0) + (dz !== 0) > 1 && !clear(world, x, y, z, dx, dy, dz)) continue;
      const j = world.idx(nx, ny, nz), ng = g[i] + c + (world.water[j] > 0.1 ? 2 : 0);
      if (seen[j] === gen && ng >= g[j]) continue;
      seen[j] = gen; g[j] = ng; from[j] = i; open.push(j, ng + h(nx, ny, nz) * greed);
    }
  }
  if (bestH > Math.max(near, 0.01)) return null;
  const out = [];
  for (let i = best; i !== -1; i = from[i]) out.push([i % W, (i / (W * D)) | 0, ((i / W) | 0) % D]);
  return out.reverse();
}

// Nearest walkable cell to (x,y,z), searching outward a little.
export function nearestWalkable(world, x, y, z, r = 4) {
  x = Math.round(x); y = Math.round(y); z = Math.round(z);
  let best = null, bd = Infinity;
  for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
    const d = dx * dx + dy * dy * 1.5 + dz * dz; if (d >= bd) continue;
    if (world.walkable(x + dx, y + dy, z + dz)) { bd = d; best = [x + dx, y + dy, z + dz]; }
  }
  return best;
}

// A spread of walkable cells around a point, for squad formations.
export function spreadCells(world, c, count) {
  c = c.map(Math.round);
  const out = [], seenK = new Set(), q = [c];
  seenK.add(c.join(','));
  while (q.length && out.length < count * 3) {
    const p = q.shift(); out.push(p);
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0], [1, 1, 0], [-1, 1, 0], [0, 1, 1], [0, 1, -1], [1, -1, 0], [-1, -1, 0], [0, -1, 1], [0, -1, -1]]) {
      const n = [p[0] + dx, p[1] + dy, p[2] + dz], k = n.join(',');
      if (seenK.has(k) || !world.walkable(...n)) continue; seenK.add(k); q.push(n);
    }
  }
  return out.filter((_, i) => i % 2 === 0).slice(0, count).concat(out).slice(0, count);
}
