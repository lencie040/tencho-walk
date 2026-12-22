import test from 'node:test';
import assert from 'node:assert/strict';
import { bearing, distance, local, move, tileOf } from '../js/geo.js';
import { WalkMeter } from '../js/walk.js';
import { spawnsNear } from '../js/spawns.js';
const tokyo = { lon: 139.7671, lat: 35.6812 };
const walk = (m, { v, sec, acc = 10, step = 5, jitter = 0, t0 = 0 }) => { let p = tokyo, s = 0; for (let t = 0; t <= sec; t += step) { const q = move(p, (t * 97) % 360, jitter); s += m.push({ ...q, acc, t: (t0 + t) * 1000 }); p = move(p, 90, v * step); } return s; };

test('距離・方角・タイル', () => {
  const chiba = { lon: 140.1134, lat: 35.6131 };
  assert.ok(Math.abs(distance(tokyo, chiba) - 32200) < 500);
  assert.ok(Math.abs(bearing(tokyo, move(tokyo, 90, 500)) - 90) < 0.5);
  assert.ok(Math.abs(distance(tokyo, move(tokyo, 200, 300)) - 300) < 2);
  assert.deepEqual(tileOf(tokyo, 11), { x: 1819, y: 806 });
  assert.ok(Math.abs(local(tokyo, move(tokyo, 0, 100)).y - 100) < 0.5);
});
test('歩けば数え、立ち止まりと乗り物は数えない', () => {
  assert.ok(Math.abs(walk(new WalkMeter(), { v: 1.3, sec: 600 }) - 780) < 40);
  assert.ok(walk(new WalkMeter(), { v: 0, sec: 1800, jitter: 4 }) < 30);
  assert.ok(walk(new WalkMeter(), { v: 16, sec: 600 }) < 100);
  assert.equal(walk(new WalkMeter(), { v: 1.3, sec: 300, acc: 200 }), 0);
});
test('画面を閉じて歩いた分は直線距離で入り、電車移動は入らない', () => {
  const m = new WalkMeter(); m.push({ ...tokyo, acc: 10, t: 0 });
  assert.ok(Math.abs(m.push({ ...move(tokyo, 90, 900), acc: 10, t: 900e3 }) - 900) < 5);
  assert.equal(m.push({ ...move(tokyo, 90, 20000), acc: 10, t: 2400e3 }), 0);
});
test('敵の出現は同じ場所・時刻なら同じで、ほどよい数', () => {
  const t = Date.UTC(2026, 11, 22, 3), a = spawnsNear(tokyo, t), b = spawnsNear(move(tokyo, 45, 60), t);
  assert.ok(a.length >= 3 && a.length <= 14, String(a.length));
  const ids = new Map(b.map((s) => [s.id, s]));
  const shared = a.filter((s) => ids.has(s.id)); assert.ok(shared.length > 0);
  for (const s of shared) assert.deepEqual(s, ids.get(s.id));
});
