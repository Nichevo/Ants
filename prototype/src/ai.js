// Enemy colony brain. It plays by the same rules as you (same ant types, same costs, same digging),
// with one openly stated bonus (food per second, by difficulty). It knows where your nest is (it "smells" it).
import { TYPES } from './game.js';
import { nearestWalkable } from './path.js';

export class EnemyAI {
  constructor(game, team = 1, opts = {}) {
    this.g = game; this.team = team; this.t = 0; this.think = 0;
    this.bonus = opts.bonus ?? 0.2;
    this.armyEvery = opts.armyEvery ?? 14;        // seconds between army hatches (slows its build-up)
    this.maxWorkers = opts.maxWorkers ?? 13;
    this.lastArmy = -99;
    this.maxArmy = opts.maxArmy ?? 42;           // army ants it keeps at most
    this.raidSquads = []; this.maxTowers = opts.maxTowers ?? 2; this.extraRooms = opts.extraRooms;
    this.firstAttack = opts.firstAttack ?? 210;   // seconds before it may launch its first raid
    this.raidSize = opts.raidSize ?? 12;
    this.waveGrowth = opts.waveGrowth ?? 4;          // army ants needed to raid
    this.dugChamber = false; this.wave = 0; this.raiding = false;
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
    const army = mine.filter(u => u.type === 'soldier' || u.type === 'gunner');
    const squads = g.squads.filter(s => s.team === this.team);

    // economy: keep 12-16 workers, then build army
    if (c.queue.length < 2) {
      if (workers < Math.min(this.maxWorkers, 9 + this.t / 40)) g.hatch(this.team, 'worker');
      else if (this.t - this.lastArmy >= this.armyEvery && army.length < this.maxArmy) { if (g.hatch(this.team, army.filter(u => u.type === 'soldier').length > army.filter(u => u.type === 'gunner').length * 1.5 ? 'gunner' : 'soldier')) this.lastArmy = this.t; }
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
      this.dug2 = true; const r = c.nest.royal, sx = r[0] < 48 ? 1 : -1;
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
      for (const s of squads) if (!s.units.some(u => u.order && u.order.kind === 'attack')) g.orderSquad(s, { kind: 'attack', target: intruder });
      return;
    }
    // raid: once big enough, send everything at your queen
    if (!this.raiding && this.t > this.firstAttack && army.length >= this.raidSize + this.wave * this.waveGrowth) {
      this.raiding = true; this.wave++;
      g.say('Enemy raid incoming! (wave ' + this.wave + ')');
      const q = g.colonies[1 - this.team].queen, w = g.world;
      const tgt = nearestWalkable(w, q.cell[0], q.cell[1], q.cell[2], 4) || g.colonies[1 - this.team].nest.entrance;
      // send only as many squads as the wave needs; the rest stay home
      const need = this.raidSize + (this.wave - 1) * this.waveGrowth; let sent = 0; this.raidSquads = [];
      for (const s of squads) { if (sent >= need) break; g.orderSquad(s, { kind: 'amove', cell: tgt }); this.raidSquads.push(s); sent += s.units.length; }
      this.raidStart = this.t;
    }
    if (this.raiding) {
      // re-issue the push now and then; call it off when the army is mostly dead
      const raiders = this.raidSquads.filter(s => s.units.length);
      if (raiders.reduce((a, s) => a + s.units.length, 0) < 4 || this.t - this.raidStart > 120) { this.raiding = false; for (const s of raiders) g.orderSquad(s, { kind: 'amove', cell: nearestWalkable(g.world, ent[0] - 5, ent[1] + 1, ent[2], 5) || ent }); }
      else if (Math.floor(this.t) % 10 === 0) {
        const q = g.colonies[1 - this.team].queen;
        const tgt = nearestWalkable(g.world, q.cell[0], q.cell[1], q.cell[2], 4);
        for (const s of raiders) if (s.units.every(u => !u.order)) g.orderSquad(s, { kind: 'amove', cell: tgt });
      }
    }
  }
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
