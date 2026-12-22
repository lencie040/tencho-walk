import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { gearById } from '../js/data.js';
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m }; };

test('5人とも最初から仲間で、そのうち3人が出撃する', () => {
  const g = new Game('t', mem()); assert.equal(g.s.order.length, 5); assert.deepEqual(g.party().map((u) => u.ref), [1, 2, 3]); assert.equal(g.snapshot().length, 3);
});
test('編成を変えて保存でき、足りない・重なった選び方は受けつけない', () => {
  const st = mem(), g = new Game('t', st);
  assert.equal(g.setTeam([5, 4]), false); assert.equal(g.setTeam([5, 5, 4]), false); assert.equal(g.setTeam([5, 99, 4]), false); assert.deepEqual(g.team(), [1, 2, 3]);
  assert.ok(g.setTeam([5, 1, 4])); g.save(); const h = new Game('t', st);
  assert.deepEqual(h.team(), [5, 1, 4]); assert.deepEqual([...h.s.order].sort(), [1, 2, 3, 4, 5]);
});
test('歩いた経験値は全員、バトルの経験値は控えに半分', () => {
  const g = new Game('t', mem()), e = (id) => g.s.members[id].exp;
  g.exp(8); assert.equal(e(1), 8); assert.equal(e(5), 8); g.exp(6, false, 0.5); assert.equal(e(1), 14); assert.equal(e(5), 11);
});
test('さいきょう装備は出撃する3人に先に配る', () => {
  const g = new Game('t', mem()); for (const id of ['w51', 'w41', 'w31']) g.addGear(id); g.setTeam([2, 4, 5]); g.autoEquip();
  for (const id of [2, 4, 5]) assert.ok(g.s.members[id].w); for (const id of [1, 3]) assert.equal(g.s.members[id].w, null);
});
test('歩くと節目ごとに石が入り、保存して読み戻せる', () => {
  const st = mem(), g = new Game('t', st), before = g.s.gems;
  for (let i = 0; i < 21; i++) g.walk(50);
  assert.equal(g.s.gems - before, 10 + 20 + 15); // 500m・1kmの節目 + 連続おでかけ1日目
  assert.ok(g.save()); const h = new Game('t', st); assert.equal(Math.round(h.s.dist), 1050); assert.equal(h.s.streak.n, 1);
});
test('公園は5分待ち、駅のスタンプは1日1回', () => {
  const g = new Game('t', mem()), p = { id: 'p1', size: 2 }, now = Date.now();
  assert.ok(g.visitPark(p, now).first); assert.equal(g.visitPark(p, now + 60e3), null); assert.equal(g.visitPark(p, now + 301e3).first, false);
  assert.ok(g.stampStop({ id: 's1', size: 1 })); assert.equal(g.stampStop({ id: 's1', size: 1 }), null);
});
test('10連は★4以上が必ず1つ、60回以内に必ず★5', () => {
  const g = new Game('t', mem()); g.s.gems = 3000; let five = 0;
  for (let i = 0; i < 6; i++) { const r = g.pull(10, () => 0.95); assert.ok(r.some((x) => gearById(x.id).star >= 4)); five += r.filter((x) => gearById(x.id).star === 5).length; }
  assert.equal(five, 1); assert.equal(g.s.gems, 0); assert.equal(g.pull(1), null);
});
test('装備は1つを2人で使えず、さいきょう装備も重複しない', () => {
  const g = new Game('t', mem()); g.addGear('w51'); g.addGear('a51'); g.addGear('w31');
  g.equip(1, 'w', 1); g.equip(2, 'w', 1); assert.equal(g.s.members[1].w, null); assert.equal(g.s.members[2].w, 1);
  g.autoEquip(); const w = Object.values(g.s.members).map((m) => m.w).filter(Boolean); assert.equal(new Set(w).size, w.length); assert.equal(w.length, 2);
});
test('こわれたセーブでも起動する', () => {
  const st = mem(); st.setItem('t', JSON.stringify({ gems: 'x', order: [1, 1, 99], members: { 1: { lv: 999, w: 5 } }, gear: [{ id: 'zz' }, null], country: 7, dist: -4 }));
  const g = new Game('t', st); assert.equal(g.party().length, 3); assert.equal(g.s.order.length, 5); assert.equal(g.s.members[1].lv, 60); assert.equal(g.s.country, null);
  st.setItem('t', '{oops'); assert.equal(new Game('t', st).s.gems, 300);
});
