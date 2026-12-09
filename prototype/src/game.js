// Game rules: colonies, units, workers, squads, combat, hatching.
import * as THREE from 'three';
import { World, W, D, H, SX, SZ, diggable } from './world.js';
import { findPath, nearestWalkable, spreadCells } from './path.js';

export const TYPES = {
  worker: { hp: 16, spd: 4.08, dmg: 0, range: 0, cd: 1, cost: 10, time: 4, squad: 1, s: .8, head: 1, gaster: .9, label: 'Worker' },
  soldier: { hp: 80, spd: 3.36, dmg: 6, range: 1.6, cd: .9, cost: 60, time: 12, squad: 6, s: 1, head: 1.55, gaster: 1.05, label: 'Soldier squad' },
  gunner: { hp: 44, spd: 3.0, dmg: 5, range: 6, cd: 1.4, cost: 75, time: 14, squad: 6, s: .95, head: .95, gaster: 1.55, label: 'Acid gunner squad' },
  shield: { hp: 260, spd: 2.28, dmg: 3, range: 1.5, cd: 1, cost: 70, time: 14, squad: 3, s: 1.12, head: 1.9, gaster: 1, label: 'Shieldhead squad' },
  scout: { hp: 26, spd: 6.24, dmg: 2, range: 1.4, cd: .8, cost: 30, time: 6, squad: 2, s: .72, head: .9, gaster: .75, label: 'Scout pair', sight: 20 },
  guard: { hp: 44, spd: 4.2, dmg: 3.5, range: 1.4, cd: .7, cost: 35, time: 8, squad: 6, s: .85, head: 1.15, gaster: .9, label: 'Guard squad' },
  leaper: { hp: 64, spd: 3.96, dmg: 6, range: 1.5, cd: 1, cost: 65, time: 13, squad: 3, s: .95, head: 1.2, gaster: .85, label: 'Leaper squad', leap: 9 },
  sapper: { hp: 90, spd: 2.88, dmg: 4, range: 1.5, cd: 1, cost: 60, time: 12, squad: 3, s: 1, head: 1.3, gaster: 1.1, label: 'Sapper squad' },
  bridger: { hp: 46, spd: 4.32, dmg: 2.5, range: 1.4, cd: .9, cost: 40, time: 9, squad: 6, s: .9, head: .9, gaster: .9, label: 'Bridger squad', legs: 1.5 },
  honeypot: { hp: 110, spd: 2.64, dmg: 0, range: 0, cd: 1, cost: 70, time: 14, squad: 2, s: 1, head: .9, gaster: 2.1, label: 'Honeypot pair' },
  tower: { hp: 200, spd: 0, dmg: 6, range: 8, cd: 1.5, cost: 50, s: 1, label: 'Spitter tower', sight: 10, food: 0 },
  beetle: { hp: 300, spd: 1.8, dmg: 9, range: 2.2, cd: 1.3, s: 2.3, label: 'Beetle', food: 40, color: 0x2e6a52 },
  spider: { hp: 170, spd: 4.08, dmg: 11, range: 2.2, cd: 1.1, s: 2, label: 'Wolf spider', food: 25, color: 0x6e5a44 },
  queen: { hp: 420, spd: 0, dmg: 0, range: 0, cd: 1, s: 1.5, head: 1.2, gaster: 2.5, label: 'Queen' },
};
export const TEAM_COLORS = [0x2b231e, 0xb3301c, 0x777777];
export const WILD = 2;
export const ROOMS = {
  nursery: { label: 'Nursery', note: 'eggs hatch 25% faster (up to 2)' },
  granary: { label: 'Granary', note: '+250 food storage' },
  barracks: { label: 'Barracks', note: '+3 squads' },
};
export const TRAP_COST = 20;
// Who beats whom. Damage multipliers by attacker type, then defender type.
export const COUNTERS = {
  soldier: { gunner: 1.7, shield: .5, worker: 1.2, guard: 1.5, leaper: 1.3 },
  gunner: { shield: 2, soldier: .9, guard: 1.6, leaper: .6 },
  shield: { soldier: 1.7, scout: 1.3, leaper: 1.8, sapper: .6 },
  scout: { worker: 3, gunner: 1.2, shield: .4, honeypot: 1.5 },
  guard: { scout: 2, leaper: 1.6, sapper: 1.4, beetle: 1.5, spider: 1.5 },
  leaper: { gunner: 1.6, honeypot: 2,  queen: 1.5, worker: 1.3, shield: .5 },
  sapper: { tower: 5, queen: 1.5 },
};
export const STRONG = { soldier: 'acid gunners and guards', gunner: 'shieldheads and guards', shield: 'soldiers and leapers', scout: 'workers', guard: 'scouts, leapers and insects, best at home', leaper: 'gunners and honeypots', sapper: 'towers and traps', bridger: 'nothing, but they float your ants across water', honeypot: 'nothing, but they heal ants nearby' };
export const WEAK = { soldier: 'shieldheads', gunner: 'soldiers and leapers', shield: 'acid gunners', scout: 'everything else', guard: 'soldiers and gunners', leaper: 'shieldheads and guards', sapper: 'open fights', bridger: 'any fight', honeypot: 'leapers and scouts' };
// How each army type shows up on screen: badge icon, short name and an accent colour (also painted on the ant's back).
export const LOOK = {
  soldier: { icon: '⚔\uFE0E', name: 'Soldiers', color: '#e8553a' },
  gunner: { icon: '✺', name: 'Gunners', color: '#a6e22e' },
  shield: { icon: '⛨\uFE0E', name: 'Shieldheads', color: '#6fa8dc' },
  scout: { icon: '◉', name: 'Scouts', color: '#f4d03f' },
  guard: { icon: '♜', name: 'Guards', color: '#3cc6b0' },
  leaper: { icon: '➚', name: 'Leapers', color: '#b07ce8' },
  sapper: { icon: '⛏\uFE0E', name: 'Sappers', color: '#d9893b' },
  bridger: { icon: '≋', name: 'Bridgers', color: '#5fd3f0' },
  honeypot: { icon: '✚', name: 'Honeypots', color: '#ffb340' },
};
// Formations: where each ant of a squad stands relative to the squad's spot, facing the way it moved.
export const FORMS = ['line', 'wedge', 'ring'];
const FRONT = ['shield', 'soldier', 'guard', 'leaper', 'sapper'];
function formOffsets(form, n) {
  const out = [];
  for (let k = 0; k < n; k++) {
    if (form === 'wedge') { const row = Math.ceil(k / 2), side = k % 2 ? 1 : -1; out.push([k ? side * row * 1.1 : 0, 1 - row * 1.1]); }
    else if (form === 'ring') { const a = 2 * Math.PI * k / n, r = Math.max(1.2, n * .28); out.push([Math.cos(a) * r, Math.sin(a) * r]); }
    else out.push([(k - (n - 1) / 2) * 1.25, 0]);
  }
  return out;
}
export const ARMY_TYPES = ['soldier', 'gunner', 'scout', 'shield', 'guard', 'leaper', 'sapper', 'bridger', 'honeypot'];

let NEXT = 1;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export class Game {
  constructor(seed = 7) {
    this.world = new World(seed);
    this.units = []; this.squads = []; this.shots = []; this.time = 0; this.log = [];
    this.over = null; this.wAcc = 0;
    const w = this.world;
    this.colonies = [0, 1].map(team => {
      const nest = team === 0 ? w.makeNest(Math.round(14 * SX), Math.round(32 * SZ), 1) : w.makeNest(Math.round(81 * SX), Math.round(32 * SZ), -1);
      return { team, nest, food: 120, jobs: new Map(), drop: { x: team === 0 ? nest.entrance[0] - 3 : nest.entrance[0] + 3, z: nest.entrance[2] - 4 }, digShare: .5, queue: [], carriedSoil: 0, dug: 0, queen: null, attacking: false, nextArmy: 0 };
    });
    for (const c of this.colonies) { const g = c.nest.granary; c.rooms = [{ type: 'granary', cells: [], center: [g[0], g[1] + 1, g[2]], done: true, start: true }]; }
    for (let x = 0; x < W; x += 16) for (let y = 0; y < H; y += 16) for (let z = 0; z < D; z += 16) w.dirty.add((x / 16) + ',' + (y / 16) + ',' + (z / 16));
    for (const c of this.colonies) {
      c.queen = this.spawn(c.team, 'queen', c.nest.royal);
      for (let i = 0; i < 8; i++) this.spawn(c.team, 'worker', c.nest.royal);
      this.spawnSquad(c.team, 'soldier');
    }
    this.traps = []; this.rafts = []; this.wildT = 40;
    this.spawnWild('beetle'); this.spawnWild('spider');
  }
  // wild insects arrive at the middle of the tank, away from both nests
  spawnWild(type) {
    const w = this.world, x = Math.round((40 + Math.random() * 16) * SX), z = Math.round((Math.random() < .5 ? 8 + Math.random() * 8 : 48 + Math.random() * 8) * SZ);
    const c = nearestWalkable(w, x, w.top(x, z) + 1, z, 4); if (!c) return null;
    const u = this.spawn(WILD, type, c); u.home = c.slice(); return u;
  }
  // defenses: towers are units that never move; traps are hidden spikes that fire once
  build(team, kind, cell) {
    const c = this.colonies[team], w = this.world;
    if (!w.walkable(...cell) || !w.solid(cell[0], cell[1] - 1, cell[2])) return 'Needs flat ground.';
    if (kind === 'tower') {
      if (c.food < TYPES.tower.cost) return 'Not enough food for a spitter tower (50).';
      if (this.units.some(u => u.type === 'tower' && dist(u.cell, cell) < 3)) return 'Too close to another tower.';
      c.food -= TYPES.tower.cost; const t = this.spawn(team, 'tower', cell); t.cell = cell.slice(); t.pos.set(cell[0] + .5, cell[1], cell[2] + .5); return null;
    }
    if (kind === 'trap') {
      if (c.food < TRAP_COST) return 'Not enough food for a pit trap (20).';
      if (this.traps.some(t => dist(t.cell, cell) < 1.5)) return 'A trap is already there.';
      c.food -= TRAP_COST; this.traps.push({ team, cell: cell.slice(), armed: true }); return null;
    }
  }
  say(msg) { this.log.unshift({ msg, t: this.time }); if (this.log.length > 5) this.log.pop(); }

  spawn(team, type, near) {
    const w = this.world, T = TYPES[type];
    const c = nearestWalkable(w, near[0], near[1], near[2], 5) || near;
    const u = { id: NEXT++, team, type, hp: T.hp, max: T.hp, cell: c.slice(), pos: new THREE.Vector3(c[0] + .5, c[1] + .05, c[2] + .5), up: new THREE.Vector3(0, 1, 0), fwd: new THREE.Vector3(team ? -1 : 1, 0, 0), path: null, pi: 0, task: null, carry: null, squad: null, order: null, cd: 0, think: Math.random() * .5, work: 0, phase: Math.random(), moving: false, repath: 0 };
    this.units.push(u); return u;
  }
  spawnSquad(team, type) {
    const c = this.colonies[team], T = TYPES[type];
    const sq = { id: NEXT++, team, type, units: [], form: type === 'honeypot' ? 'ring' : 'line', stance: 'engage' };
    for (let i = 0; i < T.squad; i++) { const u = this.spawn(team, type, c.nest.royal); u.squad = sq; sq.units.push(u); }
    this.squads.push(sq);
    const e = c.nest.entrance, rally = nearestWalkable(this.world, e[0] + (team ? -5 : 5), e[1] + 1, e[2] + (this.squads.filter(s => s.team === team).length % 3 - 1) * 5, 5);
    if (rally) this.orderSquad(sq, { kind: 'move', cell: rally });
    return sq;
  }
  floatCell(x, z) { const w = this.world; for (let y = w.top(x, z) + 1; y < H; y++) { if (w.floats(x, y, z)) return [x, y, z]; if (w.wet(x, y, z) <= .5) return null; } return null; }
  // ---- hive: what finished chambers give ----
  roomCount(team, type) { return this.colonies[team].rooms.filter(r => r.done && r.type === type).length; }
  foodCap(team) { return 250 + 250 * this.roomCount(team, 'granary'); }
  squadCap(team) { return 6 + 3 * this.roomCount(team, 'barracks'); }
  squadCount(team) { return this.squads.filter(s => s.team === team).length + this.colonies[team].queue.filter(q => TYPES[q.type].squad > 1).length; }
  hatchSpeed(team) { return 1 / (1 - .25 * Math.min(2, this.roomCount(team, 'nursery'))); }
  // a planned chamber with a purpose; it starts working once every cell is dug out
  planRoom(team, type, cells) {
    const w = this.world, c = this.colonies[team], ids = [];
    for (const [x, y, z] of cells) { if (!w.inb(x, y, z)) continue; const m = w.vox[w.idx(x, y, z)]; if (diggable(m)) { this.addJob(team, x, y, z); ids.push(w.idx(x, y, z)); } }
    if (!ids.length) return null;
    const n = cells.length, ctr = cells.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n, a[2] + p[2] / n], [0, 0, 0]).map(Math.round);
    const r = { type, cells: ids, center: ctr, done: false, total: ids.length }; c.rooms.push(r); return r;
  }
  roomProgress(r) { if (r.done) return 1; const w = this.world; return r.cells.filter(i => w.vox[i] === 0).length / r.total; }
  hatchBlock(team, type) {
    const c = this.colonies[team], T = TYPES[type];
    if (c.queue.length >= 5) return 'The queen is busy (5 eggs queued).';
    if (c.food < T.cost) return 'Not enough food for ' + T.label.toLowerCase() + '.';
    if (T.squad > 1 && this.squadCount(team) >= this.squadCap(team)) return 'Squad limit reached (' + this.squadCap(team) + '). Dig a barracks for +3.';
    return null;
  }
  hatch(team, type) {
    const c = this.colonies[team], T = TYPES[type];
    if (this.hatchBlock(team, type)) return false;
    c.food -= T.cost; c.queue.push({ type, t: 0, total: T.time }); return true;
  }

  // ---- player commands ----
  orderSquad(sq, order) {
    if (order.kind === 'move' || order.kind === 'amove') {
      let cells = this.formationCells(sq, order.cell, order.dir);
      // bridgers sent into water string out in a chain back toward where they came from: a living bridge
      if (sq.type === 'bridger' && this.floatCell(order.cell[0], order.cell[2]) && sq.units.length) {
        const w = this.world, t = order.cell, c = sq.units.reduce((a, u) => [a[0] + u.cell[0], a[1] + u.cell[2]], [0, 0]).map(v => v / sq.units.length);
        let dx = c[0] - t[0], dz = c[1] - t[2]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        cells = sq.units.map((_, k) => { const x = Math.round(t[0] + dx * k * 3.5), z = Math.round(t[2] + dz * k * 3.5); return this.floatCell(x, z) || nearestWalkable(w, x, w.top(x, z) + 1, z, 2) || t; });
      }
      sq.anchor = order.cell.slice();
      sq.units.forEach((u, i) => { u.order = { kind: order.kind, cell: cells[i] || order.cell }; u.slot = u.order.cell; u.tries = 0; if (!this.go(u, u.order.cell, 0)) this.go(u, u.order.cell, 1.5); });
    } else sq.units.forEach(u => { if (order.target && u.noreach && u.noreach.t === order.target && u.noreach.until > this.time) return; u.order = order; u.path = null; u.repath = 0; });
  }
  // the cells a squad's ants stand on at spot c, facing dir; ants are matched to slots left to right so they don't cross
  formationCells(sq, c, dir) {
    const w = this.world, n = sq.units.length; if (!n) return [];
    if (!dir) { const m = sq.units.reduce((a, u) => [a[0] + u.cell[0] / n, a[1] + u.cell[2] / n], [0, 0]); dir = [c[0] - m[0], c[2] - m[1]]; }
    let l = Math.hypot(dir[0], dir[1]); const f = l > .5 ? [dir[0] / l, dir[1] / l] : [1, 0], r = [-f[1], f[0]];
    sq.dir = f;
    const used = new Set(), slots = [];
    for (const [lat, fw] of formOffsets(sq.form, n)) {
      const x = Math.round(c[0] + r[0] * lat + f[0] * fw), z = Math.round(c[2] + r[1] * lat + f[1] * fw);
      let p = nearestWalkable(w, x, c[1], z, 2); if (p && (used.has(p.join()) || Math.abs(p[1] - c[1]) > 3)) p = null;
      if (p) used.add(p.join()); slots.push({ p, lat });
    }
    const spare = spreadCells(w, c, n * 2).filter(p => !used.has(p.join()));
    for (const s of slots) if (!s.p) { s.p = spare.shift() || c.slice(); used.add(s.p.join()); }
    // left-to-right matching
    const side = u => (u.cell[0] - c[0]) * r[0] + (u.cell[2] - c[2]) * r[1];
    const order = sq.units.map((u, i) => i).sort((a, b) => side(sq.units[a]) - side(sq.units[b]));
    const sorted = slots.slice().sort((a, b) => a.lat - b.lat), out = [];
    order.forEach((ui, k) => { out[ui] = sorted[k].p; });
    return out;
  }
  // several squads at once: melee squads in front, gunners, scouts and honeypots behind, side by side
  orderGroup(squads, c, kind) {
    if (squads.length === 1) { this.orderSquad(squads[0], { kind, cell: c }); return; }
    const all = squads.flatMap(s => s.units); if (!all.length) return;
    const m = all.reduce((a, u) => [a[0] + u.cell[0] / all.length, a[1] + u.cell[2] / all.length], [0, 0]);
    let f = [c[0] - m[0], c[2] - m[1]]; const l = Math.hypot(...f); f = l > .5 ? [f[0] / l, f[1] / l] : [1, 0]; const r = [-f[1], f[0]];
    const front = squads.filter(s => FRONT.includes(s.type)), back = squads.filter(s => !FRONT.includes(s.type));
    const width = s => s.form === 'line' ? s.units.length * 1.25 + 1 : 3.8;
    const place = (row, fw) => {
      const total = row.reduce((a, s) => a + width(s), 0); let x = -total / 2;
      for (const s of row) {
        const lat = x + width(s) / 2; x += width(s);
        const p = [Math.round(c[0] + r[0] * lat + f[0] * fw), c[1], Math.round(c[2] + r[1] * lat + f[1] * fw)];
        this.orderSquad(s, { kind, cell: nearestWalkable(this.world, p[0], p[1], p[2], 3) || c, dir: f });
      }
    };
    place(front, 0); place(back, front.length ? -3.5 : 0);
  }
  addJob(team, x, y, z) {
    const w = this.world; if (!w.inb(x, y, z) || !diggable(w.vox[w.idx(x, y, z)])) return;
    const c = this.colonies[team], i = w.idx(x, y, z); if (!c.jobs.has(i)) c.jobs.set(i, { x, y, z, claim: null, fail: 0 });
  }
  removeJob(team, x, y, z) { this.colonies[team].jobs.delete(this.world.idx(x, y, z)); }

  go(u, target, near) {
    // search effort grows with distance, so an unreachable target fails fast instead of flooding the map
    const far = Math.hypot(u.cell[0] - target[0], u.cell[1] - target[1], u.cell[2] - target[2]);
    // long trips search greedily (straight toward the goal first): far quicker, paths only slightly less direct
    const p = findPath(this.world, u.cell, target, Math.min(60000, 4000 + far * 500), near, u.type === 'bridger', far > 25 ? 3 : 1.4);
    u.path = p; u.pi = 1; return !!p;
  }

  update(dt) {
    if (this.over) return;
    this.time += dt;
    const w = this.world;
    // fresh crumbs fall into the antarium now and then, so food never fully runs out
    this.feedT = (this.feedT || 0) + dt;
    this.aphT = (this.aphT || 0) + dt;
    if (this.aphT > 1.5) {
      this.aphT = 0;
      for (const f of w.food) if (f.aphid) {
        if (f.amount < f.max) f.amount++;
        // whoever has more army ants near the plant controls its aphids
        const n = [0, 0]; for (const u of this.units) if (u.squad && u.team < 2 && Math.hypot(u.cell[0] - f.x, u.cell[2] - f.z) < 7) n[u.team]++;
        const owner = n[0] > n[1] ? 0 : n[1] > n[0] ? 1 : f.owner ?? null;
        if (owner !== f.owner) { f.owner = owner; if (owner !== null) this.say((owner === 0 ? 'You hold' : 'The enemy holds') + ' an aphid plant.'); }
      }
    }
    if (this.feedT > 15) { this.feedT = 0; const f = w.food[Math.floor(Math.random() * w.food.length)]; if (f && !f.aphid) f.amount = Math.min(40, f.amount + 8); }
    this.wAcc += dt; while (this.wAcc > .1) { w.stepWater(); this.wAcc -= .1; }
    for (const c of this.colonies) {
      const q = c.queue[0];
      if (q) { q.t += dt * this.hatchSpeed(c.team); if (q.t >= q.total) { c.queue.shift(); if (TYPES[q.type].squad > 1) { this.spawnSquad(c.team, q.type); if (c.team === 0) this.say(TYPES[q.type].label + ' hatched'); } else this.spawn(c.team, q.type, c.nest.royal); } }
      for (const [i, j] of c.jobs) if (!diggable(w.vox[i])) c.jobs.delete(i);
      for (const r of c.rooms) if (!r.done && this.roomProgress(r) >= 1) { r.done = true; if (c.team === 0) this.say(ROOMS[r.type].label + ' finished: ' + ROOMS[r.type].note + '.'); }
      c.food = Math.min(c.food, this.foodCap(c.team));
    }
    // bridgers floating still on deep water link up: the surface around each one becomes walkable ground
    this.rafts = this.units.filter(u => u.type === 'bridger' && !u.moving && w.floats(...u.cell));
    w.bridge.clear();
    for (const b of this.rafts) { const [x, y, z] = b.cell; for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = -1; dy <= 1; dy++) if (w.floats(x + dx, y + dy, z + dz)) w.bridge.add(w.idx(x + dx, y + dy, z + dz)); }
    for (const u of this.units) this.tickUnit(u, dt);
    // traps spring on the first enemy ant or insect that walks over them
    for (const t of this.traps) {
      if (!t.armed) continue;
      const sap = this.units.find(u => u.type === 'sapper' && u.team !== t.team && dist(u.cell, t.cell) < 2.5);
      if (sap) { t.armed = false; t.sprung = -99; if (sap.team === 0) this.say('Your sappers disarmed a pit trap.'); else if (t.team === 0) this.say('Enemy sappers disarmed one of your traps.'); continue; }
      for (const u of this.units) if (u.team !== t.team && u.type !== 'tower' && Math.abs(u.cell[0] - t.cell[0]) <= 1 && Math.abs(u.cell[1] - t.cell[1]) <= 1 && Math.abs(u.cell[2] - t.cell[2]) <= 1) {
        t.armed = false; t.sprung = this.time;
        for (const v of this.units) if (v.team !== t.team && v.type !== 'tower' && dist(v.cell, t.cell) < 2.6) { this.hurt(v, 50, null); v.stun = this.time + 3; }
        if (t.team === 0) this.say('Pit trap sprung!'); break;
      }
    }
    this.traps = this.traps.filter(t => t.armed || this.time - t.sprung < 4);
    this.wildT -= dt;
    if (this.wildT <= 0) { this.wildT = 75; const n = this.units.filter(u => u.team === WILD).length; if (n < 3) this.spawnWild(Math.random() < .5 ? 'beetle' : 'spider'); }
    // projectiles
    for (const s of this.shots) { const tp = s.target.pos, d = tp.clone().sub(s.p), l = d.length(); if (l < .4 || s.target.hp <= 0) { if (s.target.hp > 0) this.hurt(s.target, s.dmg, s.src); s.done = true; } else s.p.addScaledVector(d, Math.min(1, 14 * dt / l)); }
    this.shots = this.shots.filter(s => !s.done);
    // deaths
    const dead = this.units.filter(u => u.hp <= 0);
    if (dead.length) {
      for (const u of dead) {
        if (u.task && u.task.job) u.task.job.claim = null;
        if (u.type === 'tower' && u.killedBy === 'sapper') this.caveIn(u);
        const fd = TYPES[u.type].food ?? (u.type === 'queen' ? 20 : u.type === 'worker' ? 0 : 2); if (fd) this.addFood(u.cell, fd);
        if (u.team === WILD && u.killer === 0) this.say(TYPES[u.type].label + ' killed! It left ' + fd + ' food.');
        if (u.squad) u.squad.units = u.squad.units.filter(x => x !== u);
      }
      this.units = this.units.filter(u => u.hp > 0);
      this.squads = this.squads.filter(s => s.units.length);
    }
    for (const c of this.colonies) if (c.queen.hp <= 0 && !this.over) this.over = c.team === 0 ? 'lose' : 'win';
  }
  // sappers undermine a tower: the ground under it collapses and hurts the defenders around it
  caveIn(t) {
    const w = this.world, [x, y, z] = t.cell;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let dy = 1; dy <= 2; dy++) if (w.inb(x + dx, y - dy, z + dz) && diggable(w.vox[w.idx(x + dx, y - dy, z + dz)])) w.dig(x + dx, y - dy, z + dz);
    for (const v of this.units) if (v.team === t.team && v !== t && v.type !== 'queen' && dist(v.cell, t.cell) < 3.5) { this.hurt(v, 45, null); v.stun = this.time + 2; }
    this.say(t.team === 0 ? 'Enemy sappers caved in one of your towers!' : 'Your sappers caved in an enemy tower!');
  }
  // bridgers swim, and ants on a bridge are carried over the water
  bridged(u) { return u.type === 'bridger' || this.world.bridge.has(this.world.idx(...u.cell)); }
  addFood(cell, amount) {
    const w = this.world, near = w.food.find(f => Math.hypot(f.x - cell[0], f.y - cell[1], f.z - cell[2]) < 2.5);
    if (near) near.amount += amount; else w.food.push({ x: cell[0], y: cell[1], z: cell[2], amount });
  }
  // fighting on your own ground: +25% damage dealt, -20% damage taken near your royal chamber or entrance
  atHome(u) { const c = this.colonies[u.team]; if (!c) return false; const n = c.nest; return dist(u.cell, n.royal) < 16 || dist(u.cell, n.entrance) < 12; }
  hurt(u, dmg, src) {
    if (src) { dmg *= (COUNTERS[src.type] && COUNTERS[src.type][u.type]) || 1; if (this.atHome(src)) dmg *= src.type === 'guard' ? 1.5 : 1.15; }
    if (this.atHome(u) && u.type !== 'queen') dmg *= .9;
    u.hp -= dmg; u.hitT = this.time; if (src) { u.killer = src.team; u.killedBy = src.type; if (u.team === WILD) u.aggro = src; }
    if (u.type === 'queen' && u.team === 0 && (!this.lastQ || this.time - this.lastQ > 8)) { this.lastQ = this.time; this.say('Your queen is under attack!'); }
    // the hit unit and its squad fight back
    if (src && src.hp > 0 && u.type !== 'worker' && u.type !== 'queen' && u.type !== 'honeypot' && (!u.order || u.order.kind !== 'move')) {
      if (u.squad && u.squad.stance !== 'hold') u.squad.units.forEach(m => { if (m.type === 'honeypot' || m.leap || (m.type === 'bridger' && this.world.floats(...m.cell))) return; if (!m.order || m.order.kind !== 'move') m.order = { kind: 'attack', target: src, resume: m.order && m.order.kind === 'amove' ? m.order : (m.order && m.order.resume) || null }; });
    }
  }

  enemiesNear(u, r) {
    let best = null, bd = r;
    const nr = u.noreach && u.noreach.until > this.time ? u.noreach.t : null;
    for (const o of this.units) { if (o.team === u.team || o.hp <= 0 || o === nr) continue; const d = u.pos.distanceTo(o.pos); if (d < bd) { bd = d; best = o; } }
    return best;
  }

  tickUnit(u, dt) {
    const T = TYPES[u.type], w = this.world, col = this.colonies[u.team];
    u.cd -= dt; u.think -= dt; u.repath -= dt;
    // drowning
    if (u.leap) { this.leapStep(u, dt); return; }
    // the bridge broke up under this ant: it gets dunked and scrambles to the nearest footing
    if (u.type !== 'tower' && u.type !== 'queen' && !w.walkable(...u.cell) && !(u.type === 'bridger' && w.floats(...u.cell))) {
      const nw = nearestWalkable(w, u.cell[0], u.cell[1], u.cell[2], 4); if (nw) { if (w.floats(...u.cell)) this.hurt(u, 4, null); u.cell = nw; u.pos.set(nw[0] + .5, nw[1] + .05, nw[2] + .5); u.path = null; u.repath = 0; }
    }
    if (w.wet(...u.cell) > 0.5 && !this.bridged(u)) { u.hp -= 4 * dt; if (u.type !== 'queen') { const up = nearestWalkable(w, u.cell[0], u.cell[1] + 1, u.cell[2], 2); if (up) { u.cell = up; u.path = null; } } }
    if (u.type === 'queen') {
      // the queen bites ants that reach her
      if (u.cd <= 0) { const e = this.enemiesNear(u, 2.2); if (e) { u.cd = 1; this.hurt(e, 5, u); } }
      return;
    }
    if (u.type === 'tower') { if (u.cd <= 0) { const e = this.enemiesNear(u, T.range); if (e) { u.cd = T.cd; u.fwd.copy(e.pos).sub(u.pos).setY(0).normalize(); this.shots.push({ p: u.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), target: e, dmg: T.dmg, src: u }); } } return; }
    if (u.stun && this.time < u.stun) { u.moving = false; return; }
    if (u.type === 'honeypot') this.honeypotThink(u, col, dt);
    else if (u.type === 'worker') this.workerThink(u, col, dt);
    else if (u.team === WILD) this.wildThink(u, T, dt);
    else this.armyThink(u, T, dt);
    this.move(u, T, dt);
  }

  move(u, T, dt) {
    const w = this.world;
    u.moving = false;
    if (!u.path || u.pi >= u.path.length) return;
    const nx = u.path[u.pi];
    if (!w.walkable(...nx) && !(u.type === 'bridger' && w.floats(...nx))) { u.path = null; return; }
    const n = w.surfaceNormal(nx[0], nx[1], nx[2], new THREE.Vector3());
    const tgt = new THREE.Vector3(nx[0] + .5 - n.x * .45, nx[1] + .5 - n.y * .45, nx[2] + .5 - n.z * .45);
    const d = tgt.clone().sub(u.pos), l = d.length(), spd = T.spd * (w.wet(...nx) > .1 && !this.bridged(u) ? .5 : 1);
    if (l < .05 || l < spd * dt) { u.pos.copy(tgt); u.cell = nx.slice(); u.pi++; }
    else { u.pos.addScaledVector(d, spd * dt / l); }
    if (l > .01) u.fwd.lerp(d.normalize(), Math.min(1, dt * 10));
    u.up.lerp(n, Math.min(1, dt * 8));
    u.moving = true; u.phase = (u.phase + dt * spd * 1.6) % 1;
  }

  // ---- workers: automatic ----
  workerThink(u, c, dt) {
    const w = this.world;
    const t = u.task;
    if (t && t.kind === 'dig' && u.work > 0) {
      u.work -= dt;
      if (u.work <= 0) { const j = t.job; const m = w.dig(j.x, j.y, j.z); c.jobs.delete(w.idx(j.x, j.y, j.z)); if (m) { u.carry = 'soil'; u.load = (u.load || 0) + 1; c.carriedSoil++; c.dug++; if (c.team !== 0) (this.pings ||= []).push({ x: j.x, y: j.y, z: j.z, t: this.time }); } u.task = null;
        // a worker carries two pellets: grab a second marked cell within reach before hauling
        if (u.load < 2) { for (const k of c.jobs.values()) { if (k.claim && k.claim !== u && k.claim.hp > 0 && k.claim.task && k.claim.task.job === k) continue; if (dist(u.cell, [k.x, k.y, k.z]) < 1.9 && diggable(w.vox[w.idx(k.x, k.y, k.z)])) { k.claim = u; u.task = { kind: 'dig', job: k }; u.work = .45; break; } } }
      }
      return;
    }
    if (t && (!u.path || u.pi >= u.path.length)) {
      // arrived (or path ended)
      const at = u.path ? true : false; u.path = null;
      if (t.kind === 'dig') { const j = t.job; if (at && dist(u.cell, [j.x, j.y, j.z]) < 2.2 && diggable(w.vox[w.idx(j.x, j.y, j.z)])) { u.work = .55; return; } j.claim = null; if (!at) j.fail = this.time + 4; }
      else if (t.kind === 'drop' && at && u.carry === 'soil') { let n = u.load || 1, ok = 0; while (n-- > 0) if (w.drop(t.x, t.z)) ok++; if (ok) { c.carriedSoil -= u.load || 1; u.carry = null; u.load = 0; const nw = nearestWalkable(w, u.cell[0], u.cell[1], u.cell[2], 2); if (nw) { u.cell = nw; u.pos.set(nw[0] + .5, nw[1] + .05, nw[2] + .5); } } }
      else if (t.kind === 'forage' && at && !u.carry && t.pile.amount > 0 && !(t.pile.aphid && t.pile.owner != null && t.pile.owner !== u.team)) { t.pile.amount--; u.carry = t.pile.aphid ? 'dew' : 'food'; }
      else if (t.kind === 'home' && at && (u.carry === 'food' || u.carry === 'dew')) { c.food += u.carry === 'dew' ? 6 : 5; u.carry = null; }
      u.task = null; u.think = 0;
    }
    if (u.task || u.think > 0) return;
    u.think = .4 + Math.random() * .3;
    if (u.carry === 'soil') {
      const x = c.drop.x + Math.round((Math.random() - .5) * 4), z = c.drop.z + Math.round((Math.random() - .5) * 4), y = w.top(x, z) + 1;
      if (this.go(u, [x, y, z], 2.2)) u.task = { kind: 'drop', x, z };
      return;
    }
    if (u.carry === 'food' || u.carry === 'dew') { const g = c.nest.granary; if (this.go(u, g, 2.5)) u.task = { kind: 'home' }; return; }
    const digger = (u.id % 10) < c.digShare * 10;
    if (digger && c.jobs.size) {
      let best = null, bd = Infinity, n = 0;
      for (const j of c.jobs.values()) {
        if (n++ > 400) break;
        if ((j.claim && j.claim.hp > 0 && j.claim.task && j.claim.task.job === j) || j.fail > this.time) continue;
        if (!this.exposed(j)) continue;
        const d = dist(u.cell, [j.x, j.y, j.z]); if (d < bd) { bd = d; best = j; }
      }
      if (best) { if (this.go(u, [best.x, best.y, best.z], 1.8)) { best.claim = u; u.task = { kind: 'dig', job: best }; } else { best.fail = this.time + 4; u.think = 1.5; } return; }
    }
    // forage nearest food
    let pile = null, pd = Infinity;
    for (const f of w.food) { if (f.amount <= 0 || (f.aphid && f.owner != null && f.owner !== u.team)) continue; const d = dist(u.cell, [f.x, f.y, f.z]) + (f.claims || 0) * 3; if (d < pd) { pd = d; pile = f; } }
    if (pile && this.go(u, [pile.x, pile.y, pile.z], 1.6)) u.task = { kind: 'forage', pile };
  }
  exposed(j) { const w = this.world; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) if (w.walkable(j.x + dx, j.y + dy, j.z + dz)) return true; return false; }

  // ---- wild insects: beetles graze and fight back; spiders hunt ants on the surface ----
  wildThink(u, T, dt) {
    const w = this.world;
    let tgt = u.aggro && u.aggro.hp > 0 && u.pos.distanceTo(u.aggro.pos) < 14 ? u.aggro : null;
    if (!tgt && u.type === 'spider') {
      let bd = 13;
      for (const o of this.units) { if (o.team === WILD || o.type === 'tower' || o.type === 'queen') continue; if (o.cell[1] < w.surf[o.cell[0] + W * o.cell[2]] - 2) continue; const d = u.pos.distanceTo(o.pos); if (d < bd) { bd = d; tgt = o; } }
    }
    if (tgt) {
      const d = u.pos.distanceTo(tgt.pos);
      if (d <= T.range) { u.path = null; u.fwd.lerp(tgt.pos.clone().sub(u.pos).normalize(), .3); if (u.cd <= 0) { u.cd = T.cd; this.hurt(tgt, T.dmg, u); } }
      else if (u.repath <= 0) { u.repath = 1; if (!this.go(u, tgt.cell, T.range * .7)) { u.repath = 5; u.aggro = null; } }
      return;
    }
    u.aggro = null;
    if ((!u.path || u.pi >= u.path.length) && u.think <= 0) {
      u.think = 3 + Math.random() * 5;
      const x = Math.max(2, Math.min(W - 3, u.home[0] + Math.round((Math.random() - .5) * 26))), z = Math.max(2, Math.min(D - 3, u.home[2] + Math.round((Math.random() - .5) * 20)));
      const c = nearestWalkable(w, x, w.top(x, z) + 1, z, 3); if (c && w.wet(...c) < .1) this.go(u, c, 1);
    }
  }

  // ---- honeypots: heal hurt ants nearby (paid from the colony's food) and tag along behind the army ----
  honeypotThink(u, c, dt) {
    u.heal = (u.heal || 0) - dt;
    if (u.heal <= 0) {
      u.heal = 1; u.healing = false;
      for (const v of this.units) if (v.team === u.team && v.hp < v.max && v.hp > 0 && v.type !== 'tower' && v.pos.distanceToSquared(u.pos) < 20 && c.food >= 1) { const h = Math.min(5, v.max - v.hp); v.hp += h; c.food -= h * .2; u.healing = true; v.healT = this.time; }
    }
    if (u.order) { const o = u.order; if (o.kind === 'attack') u.order = null; else if ((!u.path || u.pi >= u.path.length) && dist(u.cell, o.cell) < 2.5) u.order = null; else if ((!u.path || u.pi >= u.path.length) && u.repath <= 0) { u.repath = 2; this.go(u, o.cell, 1.5); } return; }
    // no orders: follow the nearest friendly army ant within 18 cells, staying a couple of cells behind
    if (u.repath > 0) return; u.repath = 1.5;
    let best = null, bd = 18; for (const v of this.units) { if (v.team !== u.team || !v.squad || v.type === 'honeypot' || v.type === 'scout') continue; const d = v.pos.distanceTo(u.pos); if (d < bd) { bd = d; best = v; } }
    if (best && bd > 3) this.go(u, best.cell, 2.5);
  }
  // ---- leapers: a jumping pounce onto a target up to 9 cells away, over gaps and water ----
  canLeap(u, t) {
    const w = this.world, d = u.pos.distanceTo(t.pos);
    if (d < 2.5 || d > TYPES.leaper.leap || Math.abs(t.pos.y - u.pos.y) > 4 || (u.leapCd || 0) > this.time) return false;
    const a = u.pos.clone().add(new THREE.Vector3(0, .6, 0)), b = t.pos.clone().add(new THREE.Vector3(0, .6, 0)), n = Math.ceil(d * 2);
    for (let k = 1; k < n; k++) { const p = a.clone().lerp(b, k / n); p.y += Math.sin(Math.PI * k / n) * (1 + d * .15); if (w.solid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))) return false; }
    return true;
  }
  leapStep(u, dt) {
    const L = u.leap; L.t += dt / L.dur; const k = Math.min(1, L.t);
    u.pos.copy(L.a).lerp(L.b, k); u.pos.y += Math.sin(Math.PI * k) * L.h; u.moving = false;
    if (k < 1) return;
    u.leap = null; const c = nearestWalkable(this.world, Math.floor(L.b.x), Math.floor(L.b.y + .3), Math.floor(L.b.z), 3);
    if (c) { u.cell = c; u.pos.set(c[0] + .5, c[1] + .05, c[2] + .5); }
    u.path = null; u.repath = 0; u.cd = 0;
    if (L.target.hp > 0 && L.target.pos.distanceTo(u.pos) < 2.5) { this.hurt(L.target, 12, u); if (L.target.type !== 'queen') L.target.stun = this.time + .8; }
  }
  // leapers go for the back line: gunners, honeypots and the queen first
  pickTarget(u, r) {
    if (u.type !== 'leaper') return this.enemiesNear(u, r);
    let best = null, bs = Infinity;
    const nr = u.noreach && u.noreach.until > this.time ? u.noreach.t : null;
    for (const o of this.units) { if (o.team === u.team || o.hp <= 0 || o === nr) continue; const d = u.pos.distanceTo(o.pos); if (d > r + 3) continue; const sc = d - (o.type === 'gunner' || o.type === 'honeypot' ? 6 : o.type === 'queen' ? 4 : 0); if (sc < bs) { bs = sc; best = o; } }
    return best;
  }
  // ---- sappers: with no orders they dig your marked cells five times faster than workers, packing the soil into the walls ----
  sapperDig(u, c, dt) {
    const w = this.world, t = u.task;
    if (t && t.kind === 'dig') {
      if (u.work > 0) { u.work -= dt; if (u.work <= 0) { const j = t.job; w.dig(j.x, j.y, j.z); c.jobs.delete(w.idx(j.x, j.y, j.z)); c.dug++; u.task = null; } return true; }
      if (!u.path || u.pi >= u.path.length) { const j = t.job; if (dist(u.cell, [j.x, j.y, j.z]) < 2.2 && diggable(w.vox[w.idx(j.x, j.y, j.z)])) { u.work = .11; return true; } j.claim = null; j.fail = this.time + 4; u.task = null; }
      return true;
    }
    if (!c.jobs.size || u.think > 0) return false;
    u.think = .5;
    let best = null, bd = 30, n = 0;
    for (const j of c.jobs.values()) { if (n++ > 400) break; if ((j.claim && j.claim.hp > 0 && j.claim.task && j.claim.task.job === j) || j.fail > this.time || !this.exposed(j)) continue; const d = dist(u.cell, [j.x, j.y, j.z]); if (d < bd) { bd = d; best = j; } }
    if (best && this.go(u, [best.x, best.y, best.z], 1.8)) { best.claim = u; u.task = { kind: 'dig', job: best }; return true; }
    return false;
  }

  // ---- army: squads follow orders, then fight what is near ----
  armyThink(u, T, dt) {
    const o = u.order;
    if (o && o.kind === 'attack' && o.target.hp <= 0) { u.order = o.resume || null; if (u.order) { u.path = null; u.repath = 0; } }
    let target = null;
    if (u.order && u.order.kind === 'attack') target = u.order.target;
    else if (u.type === 'bridger' && !u.order && this.world.floats(...u.cell)) target = null;   // a bridge holds its place
    else if (!u.order && u.squad && u.squad.stance === 'hold') {
      // holding: only fight what comes within reach of its place, never chase
      const t = this.pickTarget(u, T.range + 1.5), home = u.slot || u.cell;
      target = t && dist(t.cell, home) < T.range + 2.5 ? t : null;
    }
    else if (!u.order || u.order.kind === 'amove') target = this.pickTarget(u, u.order ? 9 : 6.5);
    if (target && u.task) { if (u.task.job) u.task.job.claim = null; u.task = null; u.work = 0; }
    if (target) {
      const d = u.pos.distanceTo(target.pos);
      if (u.type === 'leaper' && d > T.range && this.canLeap(u, target)) { u.leap = { a: u.pos.clone(), b: target.pos.clone(), t: 0, dur: .35 + d * .04, h: 1 + d * .15, target }; u.leapCd = this.time + 7; u.fwd.copy(target.pos).sub(u.pos).setY(0).normalize(); return; }
      if (d <= T.range) {
        u.path = null; u.fwd.lerp(target.pos.clone().sub(u.pos).normalize(), .3);
        if (u.cd <= 0) { u.cd = T.cd; if (u.type === 'gunner') this.shots.push({ p: u.pos.clone().add(u.up.clone().multiplyScalar(.6)), target, dmg: T.dmg, src: u }); else this.hurt(target, T.dmg, u); }
      } else if (u.repath <= 0) { u.repath = .8 + Math.random() * .4; if (!this.go(u, target.cell, Math.max(1, T.range * .8))) { u.repath = 4; u.noreach = { t: target, until: this.time + 8 }; if (u.order && u.order.kind === 'attack') u.order = u.order.resume || null; } }
      return;
    }
    if (o && u.task) { if (u.task.job) u.task.job.claim = null; u.task = null; u.work = 0; }
    if (!o && u.type === 'sapper' && this.sapperDig(u, this.colonies[u.team], dt)) return;
    if (o && (o.kind === 'move' || o.kind === 'amove')) {
      if (!u.path || u.pi >= u.path.length) {
        const d = dist(u.cell, o.cell);
        if (d < 1.3 || (d < 2.5 && u.tries > 1)) u.order = null;
        else if (u.repath <= 0) { u.repath = 1.5; u.tries = (u.tries || 0) + 1; if (u.tries > 4) u.order = null; else if (!this.go(u, o.cell, 0)) this.go(u, o.cell, 1.5); }
      }
    } else if (!o && u.slot && (!u.path || u.pi >= u.path.length) && u.repath <= 0 && dist(u.cell, u.slot) > 1.5) {
      // after a fight, drift back to its place in the formation
      u.repath = 2; if (!this.go(u, u.slot, 0)) this.go(u, u.slot, 1.5);
    }
  }
}
