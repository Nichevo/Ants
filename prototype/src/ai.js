// Enemy colony brain. It plays by the same rules as you (same ant types, same costs, same digging),
// with one openly stated bonus (food per second, by difficulty). It knows where your nest is (it "smells" it).
import { TYPES } from './game.js';
import { nearestWalkable } from './path.js';
import { W } from './world.js';

export class EnemyAI {
  constructor(game, team = 1, opts = {}) {
    this.g = game; this.team = team; this.t = 0; this.think = 0;
    this.bonus = opts.bonus ?? 0.2;
    this.armyEvery = opts.armyEvery ?? 14;        // seconds between army hatches (slows its build-up)
    this.maxWorkers = opts.maxWorkers ?? 13;
    this.lastArmy = -99;
    this.maxArmy = opts.maxArmy ?? 42;           // army ants it keeps at most
    this.raidSquads = []; this.maxTowers = opts.maxTowers ?? 2; this.extraRooms = opts.extraRooms; this.harass = opts.harass;
    this.firstAttack = opts.firstAttack ?? 210;   // seconds before it may launch its first raid
    this.raidSize = opts.raidSize ?? 12;
    this.waveGrowth = opts.waveGrowth ?? 4;          // army ants needed to raid
    this.dugChamber = false; this.wave = 0; this.raiding = false;
  }
  // counter what it has seen: soldiers -> shieldheads, gunners -> leapers or soldiers, shieldheads -> gunners, and so on
  pickType(squads) {
    const n = t => squads.filter(q => q.type === t).length;
    if (this.harass !== false && this.t > 60 && !n('scout')) return 'scout';
    if (this.t < 100 && !n('guard')) return 'guard';
    if (this.seen.tower >= 2 && !n('sapper') && this.t > 150) return 'sapper';
    if (this.t > 240 && !n('honeypot') && squads.length >= 5) return 'honeypot';
    if (this.t > 200 && !n('bridger') && this.extraRooms !== false) return 'bridger';
    const s = this.seen, top = ['soldier', 'gunner', 'shield', 'leaper', 'guard', 'sapper', 'honeypot'].sort((a, b) => s[b] - s[a])[0];
    if (s[top] >= 4) {
      const counter = { soldier: 'shield', gunner: n('leaper') < n('soldier') ? 'leaper' : 'soldier', shield: 'gunner', leaper: 'guard', guard: 'soldier', sapper: 'soldier', honeypot: 'leaper' }[top];
      this.lastCounter = counter; return counter;
    }
    return n('soldier') > n('gunner') ? 'gunner' : n('soldier') > 2 * n('leaper') + 1 ? 'leaper' : 'soldier';
  }
  update(dt) {
    const g = this.g, c = g.colonies[this.team];
    if (g.over) return;
    c.food += this.bonus * dt;
    this.t += dt; this.think -= dt;
    if (this.think > 0) return;
    this.think = 1;
    const mine = g.units.filter(u => u.team === this.team);
    const workers = mine.filter(u => u.type === 'worker').length;
    const army = mine.filter(u => u.squad && u.type !== 'scout' && u.type !== 'bridger' && u.type !== 'honeypot');
    // what it has seen of your army (it has the same limited sight as you), remembered for a while
    this.seen ||= { soldier: 0, gunner: 0, shield: 0, leaper: 0, guard: 0, sapper: 0, honeypot: 0, tower: 0 };
    for (const k in this.seen) this.seen[k] *= .97;
    const spotted = {}; for (const e of g.units) { if (e.team !== 1 - this.team || !this.seen.hasOwnProperty(e.type)) continue; if (mine.some(m => m.pos.distanceToSquared(e.pos) < 121)) spotted[e.type] = (spotted[e.type] || 0) + 1; }
    for (const k in spotted) this.seen[k] = Math.max(this.seen[k], spotted[k]);
    const squads = g.squads.filter(s => s.team === this.team);

    // economy: keep 12-16 workers, then build army
    if (c.queue.length < 2) {
      if (workers < Math.min(this.maxWorkers, 9 + this.t / 40)) g.hatch(this.team, 'worker');
      else if (this.t - this.lastArmy >= this.armyEvery && army.length < this.maxArmy) { if (g.hatch(this.team, this.pickType(squads))) this.lastArmy = this.t; }
    }
    // after a while, dig a second chamber (so its workers haul soil like yours do)
    if (!this.dugChamber && this.t > 40) {
      this.dugChamber = true; c.digShare = .3;
      const r = c.nest.royal, w = g.world;
      const cells = []; for (let x = -3; x <= 3; x++) for (let y = 0; y <= 2; y++) for (let z = -2; z <= 2; z++) cells.push([r[0] + x, r[1] + y, r[2] - 9 + z]);
      g.planRoom(this.team, 'barracks', cells);
      for (let k = 0; k <= 6; k++) for (let y = 0; y <= 1; y++) g.addJob(this.team, r[0], r[1] + y, r[2] - 3 - k);
    }
    // later: a second barracks and a nursery beside the first one
    if (this.dugChamber && !this.dug2 && this.t > 150 && this.extraRooms !== false) {
      this.dug2 = true; const r = c.nest.royal, sx = r[0] < W / 2 ? 1 : -1;
      for (const [k, type] of [[1, 'barracks'], [2, 'nursery']]) {
        const cx = r[0] + sx * 8 * k, cells = []; for (let x = -3; x <= 3; x++) for (let y = 0; y <= 2; y++) for (let z = -2; z <= 2; z++) cells.push([cx + x, r[1] + y, r[2] - 9 + z]);
        g.planRoom(this.team, type, cells);
        for (let x = 0; x <= 8; x++) for (let y = 0; y <= 1; y++) g.addJob(this.team, cx - sx * x, r[1] + y, r[2] - 9);
      }
    }
    // a couple of spitter towers guarding its entrance (paid for like yours)
    const towers = mine.filter(u => u.type === 'tower').length;
    if (this.t > 70 && towers < (this.maxTowers ?? 2) && c.food > 90 && this.t - (this.lastTower || 0) > 40) {
      const e = c.nest.entrance, w = g.world;
      for (let k = 0; k < 12; k++) {
        const x = e[0] + Math.round((Math.random() - .3) * 8) * -1, z = e[2] + Math.round((Math.random() - .5) * 10), y = w.top(x, z) + 1;
        if (!g.build(this.team, 'tower', [x, y, z])) { this.lastTower = this.t; break; }
      }
    }
    // defend: any of your army near its nest gets attacked by idle squads
    const home = c.nest.royal, ent = c.nest.entrance;
    const intruder = g.units.find(u => u.team !== this.team && u.type !== 'worker' && u.type !== 'tower' && (dist(u.cell, home) < 16 || dist(u.cell, ent) < 12));
    if (intruder && !this.raiding) {
      for (const s of squads) if (s.type !== 'bridger' && s.type !== 'honeypot' && !s.units.some(u => u.order && u.order.kind === 'attack')) g.orderSquad(s, { kind: 'attack', target: intruder });
      return;
    }
    // harass: scouts go after your foragers at the aphid plants and crumb piles
    if (this.harass !== false && this.t > 90 && this.t - (this.lastHarass || 0) > 45) {
      const scouts = squads.filter(q => q.type === 'scout' && q.units.every(u => !u.order));
      if (scouts.length) {
        this.lastHarass = this.t;
        const foodSpots = g.world.food.filter(f => f.amount > 0).sort((a, b) => Math.hypot(a.x - home[0], a.z - home[2]) - Math.hypot(b.x - home[0], b.z - home[2]));
        const spot = foodSpots[Math.floor(Math.random() * Math.min(4, foodSpots.length))];
        if (spot) for (const q of scouts) g.orderSquad(q, { kind: 'amove', cell: nearestWalkable(g.world, spot.x, spot.y, spot.z, 3) || [spot.x, spot.y, spot.z] });
      }
    }
    // hold the aphid plant nearest its nest with one squad
    if (this.t > 60 && !this.raiding) {
      const plant = g.world.food.filter(f => f.aphid).sort((a, b) => Math.hypot(a.x - home[0], a.z - home[2]) - Math.hypot(b.x - home[0], b.z - home[2]))[0];
      if (plant && (!this.guard || !this.guard.units.length)) this.guard = squads.find(q => q.type === 'guard' && !this.raidSquads.includes(q)) || squads.find(q => !['scout', 'bridger', 'honeypot', 'sapper'].includes(q.type) && !this.raidSquads.includes(q));
      if (plant && this.guard && this.guard.units.every(u => !u.order) && Math.hypot(this.guard.units[0].cell[0] - plant.x, this.guard.units[0].cell[2] - plant.z) > 5)
        g.orderSquad(this.guard, { kind: 'amove', cell: nearestWalkable(g.world, plant.x + 2, plant.y, plant.z + 2, 3) || [plant.x, plant.y, plant.z] });
    }
    // bridgers: lay a living bridge across the pond, on the straight line to your nest
    const br = squads.find(q => q.type === 'bridger' && q.units.every(u => !u.order));
    if (br && !br.placed) {
      br.placed = true; const w = g.world, a = c.nest.entrance, b = g.colonies[1 - this.team].nest.entrance; const wet = [];
      for (let k = 0; k <= 40; k++) { const x = Math.round(a[0] + (b[0] - a[0]) * k / 40), z = Math.round(a[2] + (b[2] - a[2]) * k / 40), y = w.top(x, z) + 1; if (w.wet(x, y, z) > .5) wet.push([x, y, z]); }
      // stand at the far edge of the water: the chain strings back toward its own side
      const best = wet[wet.length - 1];
      if (best) g.orderSquad(br, { kind: 'move', cell: best });
    }
    // raid: once big enough, send everything at your queen
    if (!this.raiding && this.t > this.firstAttack && army.length >= this.raidSize + this.wave * this.waveGrowth) {
      this.raiding = true; this.wave++;
      g.say('Enemy raid incoming! (wave ' + this.wave + ')');
      const q = g.colonies[1 - this.team].queen, w = g.world;
      const tgt = nearestWalkable(w, q.cell[0], q.cell[1], q.cell[2], 4) || g.colonies[1 - this.team].nest.entrance;
      // send only as many squads as the wave needs; the rest stay home
      const need = this.raidSize + (this.wave - 1) * this.waveGrowth; let sent = 0; this.raidSquads = [];
      for (const s of squads) { if (s === this.guard || s.type === 'scout' || s.type === 'bridger') continue; if (sent >= need) break; g.orderSquad(s, { kind: 'amove', cell: tgt }); this.raidSquads.push(s); sent += s.units.length; }
      this.raidStart = this.t;
    }
    if (this.raiding) {
      // re-issue the push now and then; call it off when the army is mostly dead
      const raiders = this.raidSquads.filter(s => s.units.length);
      const hp = raiders.reduce((a, s) => a + s.units.reduce((b, u) => b + u.hp, 0), 0), mx = raiders.reduce((a, s) => a + s.units.reduce((b, u) => b + u.max, 0), 0) || 1;
      // fall back when the raid is going badly instead of fighting to the last ant
      if (raiders.reduce((a, s) => a + s.units.length, 0) < 4 || hp / mx < .2 || this.t - this.raidStart > 180) { if (hp / mx < .2) g.say('The enemy raid is falling back.'); this.raiding = false; for (const s of raiders) g.orderSquad(s, { kind: 'amove', cell: nearestWalkable(g.world, ent[0] - 5, ent[1] + 1, ent[2], 5) || ent }); }
      else if (Math.floor(this.t) % 10 === 0) {
        const q = g.colonies[1 - this.team].queen;
        const tgt = nearestWalkable(g.world, q.cell[0], q.cell[1], q.cell[2], 4);
        for (const s of raiders) if (s.units.every(u => !u.order)) g.orderSquad(s, { kind: 'amove', cell: tgt });
      }
    }
  }
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
