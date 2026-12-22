import test from 'node:test';
import assert from 'node:assert/strict';
import { autoBattle, charUnit, createBattle, mobUnit, resolveTurn, unit, useWeapon } from '../js/battle.js';
import { BOSSES, CHARACTERS, ENEMIES, GEAR, TEAM, elementRate } from '../js/data.js';

const make = (list, lv, gear, side = 0) => list.map((c, i) => charUnit({ id: c.id, lv, ...(gear && { w: [gear.w[CHARACTERS.indexOf(c) % gear.w.length], gear.lv, 0], a: [gear.a[i % gear.a.length], gear.lv, 0] }) }, (side ? 'e' : 'a') + i, side));
const party = (lv, gear) => make(CHARACTERS, lv, gear);
const g3 = { w: ['w31', 'w32', 'w33', 'w34', 'w35'], a: ['a31', 'a32', 'a33'], lv: 1 };
const commons = Object.keys(ENEMIES).filter((k) => !ENEMIES[k].boss);
// 出撃メンバーの組み合わせ全部
const teams = CHARACTERS.flatMap((_, m) => [m]).reduce((acc, m) => acc.concat(acc.filter((t) => t.length < TEAM).map((t) => [...t, m])), [[]]).filter((t) => t.length === TEAM).map((t) => t.map((m) => CHARACTERS[m]));
// 組み合わせごとに勝率を出し、平均・いちばん弱い組・平均ターン数を返す
const rate = (mk, n = 40) => {
  let turns = 0;
  const r = teams.map((t, k) => { let w = 0; for (let i = 0; i < n; i++) { const b = mk(i, t, k); if (autoBattle(b) === 'win') w++; turns += b.turn; } return w / n; });
  return [r.reduce((a, b) => a + b, 0) / r.length, Math.min(...r), turns / n / r.length];
};
const mobs = (n, lv, role) => (i) => Array.from({ length: n }, (_, k) => mobUnit(commons[(i * 5 + k * 3) % commons.length], lv, 'e' + k, 1, role));
const show = (...a) => console.log(...a.map((x) => (typeof x === 'number' ? +x.toFixed(2) : x)));

test('3人の組み合わせは10通り', () => { assert.equal(TEAM, 3); assert.equal(teams.length, 10); });
test('ふつうの敵には、装備なしのLv1でもどの組でもほぼ勝てて長引かない', () => {
  const [w, low, t] = rate((i, m) => createBattle(make(m, 1), mobs(1 + (i % 3), 1)(i), i));
  show('通常', w, low, t); assert.ok(low > 0.95); assert.ok(t < 6);
});
test('駅の守り手は同じレベルならどの組でも勝てるが、高レベル相手は負けやすい', () => {
  const [w, low, t] = rate((i, m) => createBattle(make(m, 10, g3), mobs(3, 10, 'guard')(i), i)), [h] = rate((i, m) => createBattle(make(m, 10, g3), mobs(3, 22, 'guard')(i), i));
  const [w0, low0] = rate((i, m) => createBattle(make(m, 3), mobs(2, 3, 'guard')(i), i));
  show('駅', w, low, t, '格上', h, '序盤', w0, low0); assert.ok(w > 0.9 && low > 0.8); assert.ok(h < 0.7); assert.ok(low0 > 0.7);
});
test('ボスは装備をそろえれば勝てる手ごたえで、組み合わせで差が出る', () => {
  for (const boss of BOSSES) {
    const [w, low, t] = rate((i, m) => createBattle(make(m, 15, g3), [mobUnit(boss, 15, 'e0', 1)], i)), [w5, low5] = rate((i, m) => createBattle(make(m, 15, { ...g3, lv: 10 }), [mobUnit(boss, 15, 'e0', 1)], i));
    show(boss, w, low, t, '装備Lv10', w5, low5); assert.ok(w > 0.6 && w < 0.98, boss); assert.ok(w5 > w); assert.ok(t > 3 && t < 22);
  }
});
test('同じ強さのプレイヤー同士は攻める側と守る側で大差がつかない', () => {
  const [w, , t] = rate((i, m, k) => createBattle(make(m, 20, g3), make(teams[(k + i) % teams.length], 20, g3, 1), i));
  show('対人', w, t); assert.ok(w > 0.35 && w < 0.65);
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
