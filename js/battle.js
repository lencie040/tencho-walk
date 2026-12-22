// ターン制バトルの計算。画面には触らず「何が起きたか」のリストを返す（テスト・オート・ウォークモードで共用）
import { ENEMIES, charById, elementRate, gearById, gearPower, growth } from './data.js';
import { rng } from './geo.js';

const alive = (u) => u.hp > 0;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// loadout: { id, lv, w: [武器id, Lv, +], a: [防具id, Lv, +] }
export function charUnit(o, uid, side) {
  const c = charById(o.id), g = growth(o.lv);
  const w = o.w && gearById(o.w[0]), a = o.a && gearById(o.a[0]);
  const add = { atk: 0, def: 0, hp: 0, spd: 0 };
  for (const [gear, slot] of [[w, o.w], [a, o.a]]) if (gear) {
    const k = gearPower(gear, slot[1], slot[2]);
    for (const s in add) add[s] += gear[s] * (s === 'spd' ? 1 : k);
  }
  const mhp = Math.round((95 + c.stats.hp + add.hp) * g);
  return base({
    uid, side, kind: 'char', ref: c.id, name: c.short, lv: o.lv, g, mhp,
    mmp: Math.round(24 + c.stats.int * 0.42), atk: 45 + c.stats.atk + add.atk, def: 45 + c.stats.def + add.def,
    spd: 25 + c.stats.spd + add.spd, com: c.stats.com, el: c.el, kit: c.kit, wskill: w ? { ...w.skill, el: w.el } : null, voice: c.voice,
  });
}
// 役割ごとの強さ（3人で挑む前提）。数値は tests/battle.test.mjs の勝率で合わせてある
const ROLE = { normal: { hp: 1, atk: 1.4 }, gold: { hp: 1.6, atk: 1.3 }, big: { hp: 2.4, atk: 1.9 }, guard: { hp: 1.9, atk: 2.3 }, boss: { hp: 1, atk: 1.55 } };
export function mobUnit(id, lv, uid, side, role = 'normal') {
  const e = ENEMIES[id], g = growth(Math.max(1, lv)), k = ROLE[e.boss ? 'boss' : role];
  return base({
    uid, side, kind: 'mob', ref: id, name: e.name, lv: Math.max(1, lv), g, mhp: Math.round(163 * e.hp * k.hp * g), mmp: 0,
    atk: 92 * e.atk * k.atk, def: e.boss ? 105 : 88, spd: 25 + e.spd, com: 0, el: e.el, boss: !!e.boss, big: role === 'big', skill: e.skill,
  });
}
const base = (u) => ({
  ...u, hp: u.mhp, mp: u.mmp, gauge: 0, items: 0, depth: 0, usedActive: false,
  st: { stun: 0, blind: 0, float: 0, evade: 0, haste: 0, recoil: 0, guard: 0 }, reserve: 0,
});

export function createBattle(allies, foes, seed = Math.random() * 2 ** 32) {
  const b = { units: [...allies, ...foes], turn: 0, r: rng(typeof seed === 'string' ? seed : seed >>> 0), over: null, potions: 0 };
  // 同じ名前の敵にA・B・C
  const names = {};
  for (const u of foes) (names[u.name] ??= []).push(u);
  for (const l of Object.values(names)) if (l.length > 1) l.forEach((u, i) => { u.name += 'ABCDE'[i]; });
  return b;
}
export const side = (b, s) => b.units.filter((u) => u.side === s);
export const living = (b, s) => side(b, s).filter(alive);
export const unit = (b, uid) => b.units.find((u) => u.uid === uid);

function check(b) {
  if (!b.over) b.over = !living(b, 1).length ? 'win' : !living(b, 0).length ? 'lose' : b.turn >= 60 ? 'lose' : null;
  return b.over;
}
function heal(ev, u, v) {
  if (!alive(u)) return;
  const n = Math.min(u.mhp - u.hp, Math.round(v));
  if (n > 0) { u.hp += n; ev.push({ k: 'heal', t: u.uid, v: n, hp: u.hp }); }
}
function hit(b, ev, u, t, power, el, fx) {
  if (!alive(t) || !alive(u)) return false;
  if (u.st.blind > 0 && b.r() < 0.5) { ev.push({ k: 'miss', t: t.uid, why: '暗闇' }); return false; }
  if (t.st.float > 0) { ev.push({ k: 'miss', t: t.uid, why: '浮いている' }); return false; }
  if (t.st.evade > 0) { t.st.evade--; ev.push({ k: 'miss', t: t.uid, why: 'かわした' }); return false; }
  if (b.r() < clamp((t.spd - 60) / 900, 0, 0.12)) { ev.push({ k: 'miss', t: t.uid, why: 'かわした' }); return false; }
  const rate = elementRate(el, t.el), crit = b.r() < 0.06;
  const depth = 1 + u.depth * 0.1;
  let v = power * u.g * (u.atk / t.def) * rate * depth * (crit ? 1.6 : 1) * (0.92 + b.r() * 0.16);
  if (t.st.guard) v *= 0.5;
  v = Math.max(1, Math.round(v));
  t.hp = Math.max(0, t.hp - v);
  t.gauge = Math.min(100, t.gauge + 9);
  ev.push({ k: 'dmg', t: t.uid, v, crit, rate, hp: t.hp, fx, el });
  if (t.hp <= 0) {
    if (t.reserve > 0) {
      t.hp = Math.round(t.mhp * t.reserve); t.reserve = 0;
      ev.push({ k: 'revive', t: t.uid, hp: t.hp });
    } else {
      ev.push({ k: 'ko', t: t.uid });
      // ごみごーみ: 敵を倒して資源が手に入ると回復
      for (const a of living(b, u.side)) if (a.kit?.passive.loot) heal(ev, a, a.kit.passive.loot * a.g);
    }
  }
  return true;
}
function targets(b, u, s, tid) {
  const foes = living(b, 1 - u.side);
  if (s.target === 'all') return foes;
  const t = tid != null && unit(b, tid);
  return t && alive(t) && t.side !== u.side ? [t] : foes.slice(0, 1);
}
function perform(b, ev, u, s, tid) {
  const list = targets(b, u, s, tid);
  let landed = false;
  for (let n = 0; n < (s.hits || 1); n++) for (const t of list) {
    if (s.power) landed = hit(b, ev, u, t, s.power, s.el || u.el[0], s.fx) || landed;
    else if (s.stun || s.blind) landed = true;
    if (!alive(t)) continue;
    const stun = s.stun && (s.stun >= 1 ? (t.boss ? 0.5 : 1) : s.stun);
    if (stun && n === 0) {
      if (t.kit?.passive.nostun) ev.push({ k: 'miss', t: t.uid, why: 'スタン無効' });
      else if (b.r() < stun) { t.st.stun = Math.max(t.st.stun, 1); ev.push({ k: 'status', t: t.uid, s: 'スタン' }); }
      else if (s.stun >= 1) ev.push({ k: 'miss', t: t.uid, why: 'スタンに耐えた' });
    }
    if (s.blind && n === 0) { t.st.blind = Math.max(t.st.blind, s.blind); ev.push({ k: 'status', t: t.uid, s: '暗闇' }); }
  }
  if (landed && s.power && u.kit?.passive.heal) heal(ev, u, u.kit.passive.heal * u.g);
}

// 専用武器：ターンを使わない使い切り
export function useWeapon(b, uid, tid) {
  const u = unit(b, uid), s = u.kit?.weapon, ev = [];
  if (!s || u.items < 1 || !alive(u) || b.over) return ev;
  u.items--;
  ev.push({ k: 'act', u: uid, name: s.name, sort: 'weapon', fx: s.fx || 'field', target: s.target });
  if (s.party) for (const a of living(b, u.side)) {
    a.st.haste = s.party.haste; a.reserve = Math.max(a.reserve, s.party.revive);
    ev.push({ k: 'status', t: a.uid, s: '加速・復活予約', good: true });
  } else perform(b, ev, u, s, tid);
  check(b);
  return ev;
}

export function canUse(u, type) {
  if (type === 'active') return u.mp >= u.kit.active.mp;
  if (type === 'gear') return !!u.wskill && u.mp >= u.wskill.mp;
  if (type === 'special') return u.gauge >= 100;
  return true;
}

function act(b, ev, u, cmd) {
  if (u.st.stun > 0) { ev.push({ k: 'skip', u: u.uid, why: 'スタンで動けない' }); return; }
  if (u.st.recoil > 0) { ev.push({ k: 'skip', u: u.uid, why: '反動で動けない' }); return; }
  if (u.kind === 'mob') {
    const foes = living(b, 1 - u.side), t = foes[Math.floor(b.r() * foes.length)];
    if (u.skill && (b.turn + u.uid.length) % 3 === 0) {
      ev.push({ k: 'act', u: u.uid, name: u.skill.name, sort: 'active', target: u.skill.target, el: u.el[0] });
      perform(b, ev, u, u.skill, t.uid);
    } else {
      const n = u.boss ? 2 : 1;
      for (let i = 0; i < n && living(b, 1 - u.side).length; i++) {
        const l = living(b, 1 - u.side), x = l[Math.floor(b.r() * l.length)];
        ev.push({ k: 'act', u: u.uid, name: '', sort: 'attack', target: 'one' });
        hit(b, ev, u, x, u.boss ? 21 : u.big ? 23 : 18, u.el[0], 'hit');
      }
    }
    return;
  }
  let type = cmd?.type || 'attack';
  if (!canUse(u, type)) type = 'attack';
  if (type === 'guard') { u.st.guard = 1; u.gauge = Math.min(100, u.gauge + 15); ev.push({ k: 'act', u: u.uid, name: 'ぼうぎょ', sort: 'guard' }); return; }
  if (type === 'item') {
    if (b.potions > 0) {
      b.potions--;
      const t = (cmd.target && unit(b, cmd.target)) || u;
      ev.push({ k: 'act', u: u.uid, name: '星草のくすり', sort: 'item' });
      heal(ev, alive(t) ? t : u, (alive(t) ? t : u).mhp * 0.6);
      return;
    }
    type = 'attack';
  }
  if (type === 'attack') {
    ev.push({ k: 'act', u: u.uid, name: '', sort: 'attack', target: 'one' });
    const [t] = targets(b, u, { target: 'one' }, cmd?.target);
    if (t) perform(b, ev, u, { target: 'one', power: 17, fx: 'hit' }, t.uid);
    u.gauge = Math.min(100, u.gauge + 24);
    return;
  }
  if (type === 'special') {
    const s = u.kit.special;
    u.gauge = 0;
    ev.push({ k: 'act', u: u.uid, name: s.name, sort: 'special', fx: s.fx, target: s.target });
    if (s.grant) { u.items += s.grant; ev.push({ k: 'status', t: u.uid, s: `${u.kit.weapon.name} +${s.grant}`, good: true }); }
    if (s.float) { u.st.float = s.float; ev.push({ k: 'status', t: u.uid, s: 'うかんだ', good: true }); }
    if (s.target) perform(b, ev, u, s, cmd?.target);
    return;
  }
  const s = type === 'gear' ? u.wskill : u.kit.active;
  u.mp -= s.mp;
  u.gauge = Math.min(100, u.gauge + 18);
  const times = type === 'active' && u.kit.passive.again && b.r() < u.kit.passive.again ? 2 : 1;
  for (let i = 0; i < times && living(b, 1 - u.side).length; i++) {
    if (type === 'active' && u.kit.passive.depth) { u.depth = Math.min(5, u.depth + 1); u.usedActive = true; }
    ev.push({ k: 'act', u: u.uid, name: s.name, sort: type, fx: s.fx || 'wave', el: s.el || u.el[0], target: s.target, again: i > 0 });
    perform(b, ev, u, s, cmd?.target);
  }
  if (type === 'active') {
    if (s.evade) u.st.evade = s.evade;
    if (s.recoil) u.st.recoil = s.recoil + 1; // 次のターンに動けないよう、このターンの終わりで1減る分を足す
  }
}

// cmds: { uid: {type, target} }。指定のないキャラはオートで決める
export function resolveTurn(b, cmds = {}) {
  const ev = [];
  if (b.over) return ev;
  b.turn++;
  ev.push({ k: 'turn', n: b.turn });
  for (const s of [0, 1]) for (const u of living(b, s)) if (u.kit && !cmds[u.uid]) {
    if (u.items > 0 && (u.kit.weapon.party ? u.st.haste <= 1 : true)) ev.push(...useWeapon(b, u.uid));
    if (b.over) return ev;
  }
  const order = b.units.filter(alive).map((u) => [u, (cmds[u.uid]?.type === 'guard' ? 1e4 : 0) + u.spd * (u.st.haste > 0 ? 1.7 : 1) * (0.85 + b.r() * 0.3)]).sort((x, y) => y[1] - x[1]);
  for (const [u] of order) {
    if (!alive(u)) continue;
    act(b, ev, u, u.kit ? cmds[u.uid] || autoCommand(b, u) : null);
    if (check(b)) break;
  }
  for (const u of b.units) {
    for (const k in u.st) if (k !== 'evade' && u.st[k] > 0) u.st[k]--;
    if (u.kit && alive(u)) {
      u.mp = Math.min(u.mmp, u.mp + 3 + Math.round(u.mmp * 0.03));
      if (u.kit.passive.depth) { if (!u.usedActive) u.depth = Math.max(0, u.depth - 1); u.usedActive = false; }
    }
  }
  // コミュ力: みんなをはげまして少し回復
  for (const s of [0, 1]) {
    const l = living(b, s).filter((u) => u.kit), hurt = l.filter((u) => u.hp < u.mhp * 0.6).sort((x, y) => x.hp / x.mhp - y.hp / y.mhp)[0];
    const c = l.filter((u) => u !== hurt).sort((x, y) => y.com - x.com)[0];
    if (!b.over && hurt && c && b.r() < c.com / 250) { ev.push({ k: 'cheer', u: c.uid, t: hurt.uid }); heal(ev, hurt, hurt.mhp * 0.12); }
  }
  check(b);
  ev.push({ k: 'end' });
  return ev;
}

export function autoCommand(b, u) {
  const foes = living(b, 1 - u.side), n = foes.length;
  if (!n) return { type: 'attack' };
  const score = (t, el) => elementRate(el, t.el) * (1.4 - 0.4 * (t.hp / t.mhp));
  const best = (el) => foes.slice().sort((x, y) => score(y, el) - score(x, el))[0];
  const friends = living(b, u.side), k = u.kit;
  if (u.side === 0 && b.potions > 0 && u.hp < u.mhp * 0.3 && u.gauge < 100) return { type: 'item', target: u.uid };
  if (u.gauge >= 100) return { type: 'special', target: best(u.el[0]).uid };
  const total = foes.reduce((s, t) => s + t.hp, 0), hard = total > u.mhp * 0.9;
  const val = (s) => (s?.power || 0) * (s?.hits || 1) * (s?.target === 'all' ? n : 1) * (s ? elementRate(s.el || u.el[0], best(s.el || u.el[0]).el) : 0) / (s?.recoil ? 1.5 : 1);
  const opt = [['attack', 17]];
  if (canUse(u, 'active')) opt.push(['active', k.active.blind ? (hard && foes.some((t) => !t.st.blind) && friends.length ? 40 : 0) : val(k.active)]);
  if (canUse(u, 'gear')) opt.push(['gear', val(u.wskill)]);
  opt.sort((x, y) => y[1] - x[1]);
  // ひと押しで倒せる相手しかいなければMPを温存
  const type = !hard && n === 1 && foes[0].hp < 15 * u.g ? 'attack' : opt[0][0];
  return { type, target: best(type === 'gear' ? u.wskill.el : u.el[0]).uid };
}

// 最後まで自動で戦わせる（ウォークモード・テスト用）
export function autoBattle(b) {
  while (!b.over) resolveTurn(b);
  return b.over;
}
