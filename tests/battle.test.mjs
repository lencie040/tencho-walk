import test from 'node:test';
import assert from 'node:assert/strict';
import { autoBattle, charUnit, createBattle, mobUnit, resolveTurn, unit, useWeapon } from '../js/battle.js';
import { BOSSES, CHARACTERS, ENEMIES, GEAR, elementRate } from '../js/data.js';

const party = (lv, gear) => CHARACTERS.map((c, i) => charUnit({ id: c.id, lv, ...(gear && { w: [gear.w[i % gear.w.length], gear.lv, 0], a: [gear.a[i % gear.a.length], gear.lv, 0] }) }, 'a' + i, 0));
const g3 = { w: ['w31', 'w32', 'w33', 'w35', 'w34'], a: ['a31', 'a32', 'a33'], lv: 1 };
const rate = (mk, n = 150) => { let w = 0, t = 0; for (let i = 0; i < n; i++) { const b = mk(i); if (autoBattle(b) === 'win') w++; t += b.turn; } return [w / n, t / n]; };
const commons = Object.keys(ENEMIES).filter((k) => !ENEMIES[k].boss);

test('ふつうの敵には、装備なしのLv1でもほぼ勝てて長引かない', () => {
  const [w, t] = rate((i) => createBattle(party(1), [0, 1, 2].slice(0, 1 + (i % 3)).map((n) => mobUnit(commons[(i * 7 + n) % commons.length], 1, 'e' + n, 1)), i));
  console.log('通常', w, t.toFixed(1)); assert.ok(w > 0.97); assert.ok(t < 6);
});
test('駅の守り手は同じレベルなら勝てるが、高レベル相手は負けやすい', () => {
  const mk = (lv, foe) => (i) => createBattle(party(lv, g3), [0, 1, 2, 3].map((n) => mobUnit(commons[(i * 5 + n * 3) % commons.length], foe, 'e' + n, 1, 'guard')), i);
  const [w, t] = rate(mk(10, 10)), [h] = rate(mk(10, 24));
  console.log('駅', w, t.toFixed(1), '格上', h); assert.ok(w > 0.85); assert.ok(h < 0.75 && h < w);
});
test('ボスは装備をそろえれば勝てる手ごたえ', () => {
  for (const boss of BOSSES) {
    const [w, t] = rate((i) => createBattle(party(15, { ...g3, lv: 5 }), [mobUnit(boss, 15, 'e0', 1)], i));
    console.log(boss, w, t.toFixed(1)); assert.ok(w > 0.55, boss); assert.ok(t > 3 && t < 22);
  }
});
test('同じ強さのプレイヤー同士は攻める側と守る側で大差がつかない', () => {
  const [w, t] = rate((i) => createBattle(party(20, g3), party(20, g3).map((u, n) => ({ ...u, uid: 'e' + n, side: 1, kit: u.kit })), i));
  console.log('対人', w, t.toFixed(1)); assert.ok(w > 0.3 && w < 0.7);
});
test('301のあとは1ターンだけ動けない', () => {
  const b = createBattle(party(10), [mobUnit('raishoking', 10, 'e0', 1)], 3);
  const c = { a1: { type: 'active' } };
  resolveTurn(b, c);
  const e2 = resolveTurn(b, c), e3 = resolveTurn(b, c);
  const did = (ev) => ev.some((e) => e.k === 'act' && e.u === 'a1'), skip = (ev) => ev.some((e) => e.k === 'skip' && e.u === 'a1' && /反動/.test(e.why));
  assert.ok(skip(e2) && !did(e2)); assert.ok(!skip(e3));
});
test('専用武器はスペシャルで手に入り、ターンを使わず消費する', () => {
  const b = createBattle(party(10), [mobUnit('raishoking', 10, 'e0', 1)], 4), u = unit(b, 'a0');
  u.gauge = 100; resolveTurn(b, { a0: { type: 'special' } });
  assert.equal(u.items, 1); const turn = b.turn;
  useWeapon(b, 'a0'); assert.equal(u.items, 0); assert.equal(b.turn, turn);
  assert.ok(unit(b, 'a1').reserve === 0.3 || unit(b, 'a1').hp <= 0);
});
test('ミルキキシェーはスタンしない', () => {
  const foe = charUnit({ id: 2, lv: 10 }, 'e0', 1); foe.gauge = 100;
  const b = createBattle(party(10), [foe], 5);
  const ev = resolveTurn(b, { e0: { type: 'special' } });
  assert.ok(!ev.some((e) => e.k === 'status' && e.t === 'a4' && e.s === 'スタン'));
});
test('装備データと相性', () => {
  assert.equal(new Set(GEAR.map((g) => g.id)).size, GEAR.length);
  assert.equal(elementRate('氷', ['草', '飛']), 2.25);
});
