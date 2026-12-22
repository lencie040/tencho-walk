import test from 'node:test';
import assert from 'node:assert/strict';
import { ClaimBook, makeClaim, newIdentity, validShape, verify, vigor } from '../js/claims.js';
const party = [[1, 10, ['w31', 1, 0], null], [4, 8, null, ['a31', 2, 1]]];
const mk = (id, o = {}) => makeClaim(id, { place: 's1abc', name: 'テスト', country: 0, party, ...o });

test('署名つきの記録は通り、書き換えると弾かれる', async () => {
  const me = await newIdentity(), c = await mk(me);
  assert.ok(validShape(c)); assert.ok(await verify(c));
  const book = new ClaimBook();
  for (const bad of [{ ...c, n: 'べつの人' }, { ...c, t: c.t + 1 }, { ...c, c: 1 }, { ...c, p: [[1, 60, null, null]] }]) assert.equal((await book.merge([bad])).length, 0);
  assert.equal((await book.merge([c])).length, 1);
});
test('他人の鍵を名乗れない', async () => {
  const a = await newIdentity(), b = await newIdentity(), c = await mk(a);
  assert.equal(await verify({ ...c, k: b.pub }), false);
});
test('届く順番がちがっても同じ結果になる', async () => {
  const ids = await Promise.all([newIdentity(), newIdentity(), newIdentity()]), now = Date.now();
  const list = await Promise.all(ids.map((id, i) => mk(id, { now: now - [5, 5, 9][i] * 1000 })));
  const res = [];
  for (const o of [[0, 1, 2], [2, 1, 0], [1, 0, 2]]) { const b = new ClaimBook(); for (const i of o) await b.merge([list[i]]); res.push(b.get('s1abc').k); }
  assert.equal(new Set(res).size, 1);
});
test('未来の時刻・期限切れ・変な値は受け取らない', async () => {
  const me = await newIdentity(), now = Date.now();
  for (const o of [{ now: now + 600e3 }, { now: now - 15 * 86400e3 }, { place: 'p1abc' }, { party: [[1, 99, null, null]] }, { party: [[1, 5, ['a31', 1, 0], null]] }, { party: [[1, 5, null, null], [1, 5, null, null]] }, { party: [1, 2, 3, 4].map((i) => [i, 5, null, null]) }, { party: [] }, { country: 9 }]) assert.equal(validShape(await mk(me, o)), false, JSON.stringify(o));
  for (const x of [null, 1, 'a', {}, { s: {} }]) assert.equal(validShape(x), false);
});
test('時計が遅れていても、奪い返した記録が負けない', async () => {
  const a = await newIdentity(), b = await newIdentity(), now = Date.now();
  const first = await mk(a, { now: now + 60e3 }), book = new ClaimBook([first]);
  assert.ok(book.put(await mk(b, { prev: book.get('s1abc').t })));
});
test('持っていない分だけを送る', async () => {
  const me = await newIdentity(), now = Date.now();
  const A = new ClaimBook(), B = new ClaimBook();
  A.put(await mk(me, { place: 's1', now })); A.put(await mk(me, { place: 's2', now })); B.put(await mk(me, { place: 's2', now })); B.put(await mk(me, { place: 's3', now }));
  assert.deepEqual(A.missing(B.digest()).map((c) => c.s), ['s1']);
  assert.equal(vigor({ t: now }, now), 1); assert.equal(vigor({ t: now - 13 * 86400e3 }, now), 0.35);
});
test('「知らせない」にした占領は、ほかの人へ送る一覧にも出ない', async () => {
  const me = await newIdentity(), b = new ClaimBook(); b.put({ ...(await mk(me)), priv: true });
  assert.equal(b.list().length, 1); assert.deepEqual(b.digest(), []); assert.deepEqual(b.missing([]), []);
});
