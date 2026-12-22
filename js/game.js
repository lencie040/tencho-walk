// 進行とセーブ。ごほうびの計算はすべてここ（画面には触らない）
import { CHARACTERS, ENEMIES, GACHA, GEAR, MAX_GEAR_LV, MAX_LV, MAX_PLUS, PARK_COOLDOWN, expNeed, gearById, gearCost, TEAM } from './data.js';
import { dayKey, rng, tileOf } from './geo.js';
import { charUnit } from './battle.js';

export const MILES = [[500, 10], [1000, 20], [2000, 30], [3000, 40], [5000, 60], [8000, 80], [12000, 120]];
const CELL_Z = 17;
const MISSIONS = [
  { key: 'dist', text: (n) => `${n / 1000}km 歩く`, n: [1000, 1500, 2000], gem: 40 },
  { key: 'parks', text: (n) => `公園を${n}か所めぐる`, n: [2, 3, 4], gem: 40 },
  { key: 'stops', text: (n) => `駅かモールに${n}か所立ち寄る`, n: [1, 2], gem: 40 },
  { key: 'kills', text: (n) => `敵を${n}体たおす`, n: [8, 12, 16], gem: 30 },
  { key: 'cells', text: (n) => `はじめての道を${n}マス歩く`, n: [3, 5, 8], gem: 50 },
  { key: 'dest', text: () => 'きょうの目的地に着く', n: [1], gem: 50 },
];

export const blank = () => ({
  v: 1, id: null, name: '', country: null, online: false, order: CHARACTERS.map((c) => c.id),
  members: Object.fromEntries(CHARACTERS.map((c) => [c.id, { lv: 1, exp: 0, w: null, a: null }])),
  gear: [], nextGear: 1, gems: 300, shards: 30, potions: 5, pity: 0, dist: 0, day: null, streak: { n: 0, last: '' },
  stops: {}, parks: {}, zukan: {}, cells: [], wins: 0, taken: 0, dead: {}, home: [], pos: null, last: null,
  set: { bgm: 0.4, sfx: 0.7, mute: false, eco: false, quality: 'normal', speed: 1, auto: true },
});

export class Game {
  constructor(key, store = globalThis.localStorage) {
    this.key = key; this.store = store; this.listeners = []; this.dirty = false;
    let raw = null;
    try { raw = JSON.parse(store?.getItem(key) || 'null'); } catch { /* こわれたセーブ */ }
    this.s = this.repair(raw);
    this.cells = new Set(this.s.cells);
  }
  // 一部がこわれていても読める部分を残す
  repair(raw) {
    const s = blank();
    if (!raw || typeof raw !== 'object') return s;
    for (const k in s) if (raw[k] !== undefined && raw[k] !== null && (s[k] === null || (typeof raw[k] === typeof s[k] && Array.isArray(raw[k]) === Array.isArray(s[k])))) s[k] = raw[k];
    for (const k of ['gems', 'shards', 'potions', 'pity', 'dist', 'wins', 'taken']) if (!(Number.isFinite(s[k]) && s[k] >= 0)) s[k] = 0;
    s.set = { ...blank().set, ...s.set };
    s.gear = s.gear.filter((g) => gearById(g?.id) && Number.isInteger(g.u));
    s.nextGear = Math.max(1, ...s.gear.map((g) => g.u + 1));
    for (const c of CHARACTERS) {
      const m = { ...blank().members[c.id], ...s.members[c.id] };
      m.lv = Math.min(MAX_LV, Math.max(1, Math.floor(m.lv) || 1)); m.exp = Math.max(0, m.exp || 0);
      for (const k of ['w', 'a']) if (!s.gear.some((g) => g.u === m[k] && gearById(g.id).kind === k)) m[k] = null;
      s.members[c.id] = m;
      if (!s.order.includes(c.id)) s.order.push(c.id);
    }
    s.order = [...new Set(s.order)].filter((id) => CHARACTERS.some((c) => c.id === id));
    if (![0, 1, 2].includes(s.country)) s.country = null;
    return s;
  }
  on(fn) { this.listeners.push(fn); }
  emit(type, data) { this.dirty = true; for (const f of this.listeners) f(type, data); }
  save(force) {
    if (!this.dirty && !force) return true;
    this.s.cells = [...this.cells];
    try { this.store?.setItem(this.key, JSON.stringify(this.s)); this.dirty = false; return true; } catch { return false; }
  }

  // ---- 日付ごとの記録 ----
  today(now = Date.now()) {
    const k = dayKey(now);
    if (this.s.day?.k !== k) {
      const r = rng('m' + k + (this.s.id?.pub || '')), pool = MISSIONS.map((_, i) => i), pick = [];
      while (pick.length < 3) pick.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
      this.s.day = { k, dist: 0, parks: 0, stops: 0, kills: 0, cells: 0, dest: 0, mile: 0, done: [], bonus: false, held: false, seen: [], visit: [], goal: null, m: pick.map((i) => [MISSIONS[i].key, MISSIONS[i].n[Math.floor(r() * MISSIONS[i].n.length)]]) };
      this.emit('day');
    }
    return this.s.day;
  }
  missions() {
    const d = this.today();
    return d.m.map(([key, n], i) => { const m = MISSIONS.find((x) => x.key === key); return { i, text: m.text(n), now: Math.min(n, d[key]), n, gem: m.gem, done: d[key] >= n, got: d.done.includes(i) }; });
  }
  claimMission(i) {
    const d = this.today(), m = this.missions()[i];
    if (!m?.done || m.got) return null;
    d.done.push(i); this.s.gems += m.gem;
    let all = 0;
    if (d.done.length === 3 && !d.bonus) { d.bonus = true; all = 100; this.s.gems += all; }
    this.emit('gems'); return { gem: m.gem, all };
  }
  count(key, n = 1) {
    const before = this.missions().filter((m) => m.done).length;
    this.today()[key] += n;
    if (this.missions().filter((m) => m.done).length > before) this.emit('mission');
  }

  // ---- 歩く ----
  walk(m, now = Date.now()) {
    if (!(m > 0)) return;
    const s = this.s, d = this.today(now);
    s.dist += m; this.count('dist', m);
    this.exp(m * 0.12, true);
    if (d.dist >= 500 && s.streak.last !== d.k) {
      const y = dayKey(now - 86400e3);
      s.streak = { n: s.streak.last === y ? s.streak.n + 1 : 1, last: d.k };
      const gem = Math.min(50, 10 + s.streak.n * 5); s.gems += gem;
      this.emit('streak', { n: s.streak.n, gem });
    }
    while (d.mile < MILES.length && d.dist >= MILES[d.mile][0]) {
      const [dist, gem] = MILES[d.mile++]; s.gems += gem; this.emit('mile', { dist, gem });
    }
    this.emit('walk', m);
  }
  stepOn(pos) { // はじめて来たマス（約250m四方）
    const t = tileOf(pos, CELL_Z), k = t.x * 131072 + t.y;
    if (this.cells.has(k)) return false;
    this.cells.add(k); this.count('cells'); this.emit('cell', k);
    return true;
  }

  // ---- 公園・駅・モール ----
  communication() { return this.team().reduce((n, id) => n + CHARACTERS.find((c) => c.id === id).stats.com, 0) / 1000; }
  parkWait(id, now = Date.now()) { return Math.max(0, (this.s.parks[id]?.[1] || 0) + PARK_COOLDOWN - now); }
  visitPark(p, now = Date.now()) {
    if (this.parkWait(p.id, now) > 0) return null;
    const s = this.s, d = this.today(now), first = !s.parks[p.id], daily = !d.seen.includes(p.id), up = 1 + this.communication();
    s.parks[p.id] = [(s.parks[p.id]?.[0] || 0) + 1, now];
    const r = { first, daily, gem: Math.round(((first ? 12 : daily ? 6 : 2) + p.size) * up), shard: Math.round((1 + Math.random() * 3 + p.size) * up), potion: Math.random() < 0.35 ? 1 : 0, exp: 12 + p.size * 6 };
    if (daily) { d.seen.push(p.id); this.count('parks'); }
    s.gems += r.gem; s.shards += r.shard; s.potions = Math.min(30, s.potions + r.potion); r.up = this.exp(r.exp);
    this.emit('park', p); return r;
  }
  // 駅・モールへの立ち寄り（1日1回のスタンプ）
  stampStop(p, now = Date.now()) {
    const d = this.today(now), first = !this.s.stops[p.id];
    if (d.visit.includes(p.id)) return null;
    d.visit.push(p.id);
    const e = this.entry(p); e[0]++;
    this.count('stops');
    const r = { first, gem: first ? 30 : 10, exp: first ? 40 : 15 };
    this.s.gems += r.gem; r.up = this.exp(r.exp);
    this.emit('stop', p); return r;
  }
  entry(p) { const e = (this.s.stops[p.id] ??= [0, 0]); e[2] = p.pref; e[3] = p.name; return e; } // [立ち寄り, 勝利, 県, 名前]
  conquered(id) { return (this.s.stops[id]?.[1] || 0) > 0; }
  takeStop(p) {
    const e = this.entry(p), first = !e[1];
    e[1]++; this.s.taken++;
    const r = { first, gem: first ? 20 + p.size * 6 : 8, shard: 6 + p.size * 3 };
    this.s.gems += r.gem; this.s.shards += r.shard; this.emit('take', p); return r;
  }
  heldReward(n) { // 占領中の駅の数に応じた1日1回のごほうび
    const d = this.today();
    if (d.held || !n) return 0;
    d.held = true; const gem = Math.min(100, n * 5); this.s.gems += gem; this.emit('gems'); return gem;
  }
  reachGoal(p) {
    const d = this.today(); if (d.dest >= 3) return null;
    this.count('dest'); d.goal = null;
    const gem = 40 + Math.round(Math.min(40, (p.from || 0) / 40)); this.s.gems += gem; this.s.shards += 12;
    const up = this.exp(60); this.emit('goal'); return { gem, shard: 12, up };
  }

  // ---- 戦い ----
  // order の先頭3人が出撃メンバー、残りは控え
  team() { return this.s.order.slice(0, TEAM); }
  setTeam(ids) {
    const pick = [...new Set(ids)].filter((id) => this.s.order.includes(id)).slice(0, TEAM);
    if (pick.length < Math.min(TEAM, this.s.order.length)) return false;
    this.s.order = [...pick, ...this.s.order.filter((id) => !pick.includes(id))]; this.emit('team'); return true;
  }
  level() { const l = this.team().map((id) => this.s.members[id].lv); return Math.round(l.reduce((a, b) => a + b, 0) / l.length); }
  loadout(id) {
    const m = this.s.members[id], g = (u) => { const x = this.s.gear.find((y) => y.u === u); return x ? [x.id, x.lv, x.plus] : null; };
    return { id, lv: m.lv, w: g(m.w), a: g(m.a) };
  }
  unitOf(id, uid = 'x') { return charUnit(this.loadout(id), uid, 0); }
  party() { return this.team().map((id, i) => this.unitOf(id, 'a' + i)); }
  snapshot() { return this.team().map((id) => { const l = this.loadout(id); return [l.id, l.lv, l.w, l.a]; }); }
  power(id) { const u = this.unitOf(id); return Math.round((u.mhp + (u.atk + u.def) * u.g * 1.2 + u.spd) / 3); }
  // 歩いた分は全員に同じだけ、戦った分は控えに半分
  exp(n, quiet, bench = 1) {
    const ups = [], team = this.team();
    for (const id of this.s.order) {
      const m = this.s.members[id]; if (m.lv >= MAX_LV) continue;
      m.exp += team.includes(id) ? n : n * bench;
      while (m.lv < MAX_LV && m.exp >= expNeed(m.lv)) { m.exp -= expNeed(m.lv); m.lv++; ups.push([id, m.lv]); }
      if (m.lv >= MAX_LV) m.exp = 0;
    }
    if (ups.length) this.emit('levelup', ups); else if (!quiet) this.dirty = true;
    return ups;
  }
  winMob(spawn, foes) {
    const s = this.s, k = spawn.kind === 'gold' ? 3 : spawn.kind === 'big' ? 2.5 : 1, up = 1 + this.communication();
    let exp = 0;
    for (const f of foes) { exp += (9 + f.lv * 3.2) * ENEMIES[f.ref].hp; s.zukan[f.ref] = (s.zukan[f.ref] || 0) + 1; }
    const r = { exp: Math.round(exp * k), shard: Math.round((1 + foes.length * 0.8) * k * up), gem: spawn.kind === 'gold' ? 12 : spawn.kind === 'big' ? 6 : Math.random() < 0.3 ? 1 : 0, potion: Math.random() < 0.12 ? 1 : 0 };
    s.shards += r.shard; s.gems += r.gem; s.potions = Math.min(30, s.potions + r.potion); s.wins++;
    if (spawn.id) this.kill(spawn.id, spawn.until);
    this.count('kills', foes.length); r.up = this.exp(r.exp, false, 0.5); this.emit('win'); return r;
  }
  winStop(foes) { const n = Math.round(foes.reduce((t, f) => t + 14 + f.lv * 4, 0)); for (const f of foes) if (f.kind === 'mob') this.s.zukan[f.ref] = (this.s.zukan[f.ref] || 0) + 1; this.s.wins++; return { exp: n, up: this.exp(n, false, 0.5) }; }
  kill(id, until) { const now = Date.now(); for (const k in this.s.dead) if (this.s.dead[k] < now) delete this.s.dead[k]; this.s.dead[id] = until; }

  // ---- 装備 ----
  addGear(id) {
    const same = this.s.gear.filter((g) => g.id === id).sort((a, b) => b.plus - a.plus)[0], star = gearById(id).star;
    if (same && same.plus < MAX_PLUS) { same.plus++; return { id, plus: same.plus }; }
    if (same) { const shard = [0, 0, 0, 10, 40, 150][star]; this.s.shards += shard; return { id, shard }; }
    this.s.gear.push({ u: this.s.nextGear++, id, lv: 1, plus: 0 }); return { id, fresh: true };
  }
  pull(n, r = Math.random) {
    const cost = n === 10 ? GACHA.ten : GACHA.cost * n;
    if (this.s.gems < cost) return null;
    this.s.gems -= cost;
    const out = [];
    for (let i = 0; i < n; i++) {
      this.s.pity++;
      const x = r(); let star = x < GACHA.rate[5] ? 5 : x < GACHA.rate[5] + GACHA.rate[4] ? 4 : 3;
      if (this.s.pity >= GACHA.pity) star = 5;
      if (n === 10 && i === 9 && star === 3 && out.every((o) => gearById(o.id).star === 3)) star = 4;
      if (star === 5) this.s.pity = 0;
      const list = GEAR.filter((g) => g.star === star);
      out.push(this.addGear(list[Math.floor(r() * list.length)].id));
    }
    this.emit('gems'); return out;
  }
  enhance(u) {
    const g = this.s.gear.find((x) => x.u === u); if (!g || g.lv >= MAX_GEAR_LV) return false;
    const c = gearCost(gearById(g.id), g.lv); if (this.s.shards < c) return false;
    this.s.shards -= c; g.lv++; this.emit('gear'); return true;
  }
  equip(id, slot, u) {
    for (const k in this.s.members) if (u != null && this.s.members[k][slot] === u) this.s.members[k][slot] = this.s.members[id][slot];
    this.s.members[id][slot] = u; this.emit('gear');
  }
  // 属性が合う武器を優先して、出撃する3人から強い順に配る
  autoEquip() {
    const val = (g, c) => { const d = gearById(g.id), k = (1 + 0.04 * (g.lv - 1)) * (1 + 0.1 * g.plus); return (d.kind === 'w' ? d.atk + (c.el.includes(d.el) ? 6 : 0) : d.def + d.hp * 0.6 + d.atk) * k; };
    for (const slot of ['w', 'a']) {
      const pool = this.s.gear.filter((g) => gearById(g.id).kind === slot), pairs = [];
      for (const id of this.s.order) { this.s.members[id][slot] = null; for (const g of pool) pairs.push([val(g, CHARACTERS.find((c) => c.id === id)) , id, g.u]); }
      const team = this.team(); pairs.sort((a, b) => team.includes(b[1]) - team.includes(a[1]) || b[0] - a[0]); const used = new Set();
      for (const [, id, u] of pairs) if (this.s.members[id][slot] == null && !used.has(u)) { this.s.members[id][slot] = u; used.add(u); }
    }
    this.emit('gear');
  }
}
