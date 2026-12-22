import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { gearById } from '../js/data.js';
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m }; };

test('最初から5人全員がパーティーにいる', () => { assert.equal(new Game('t', mem()).party().length, 5); });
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
  const g = new Game('t', st); assert.equal(g.party().length, 5); assert.equal(g.s.members[1].lv, 60); assert.equal(g.s.country, null);
  st.setItem('t', '{oops'); assert.equal(new Game('t', st).s.gems, 300);
});
