// 敵の出現。場所と時刻だけで決まるので、同じ場所にいる人には同じ敵が見える（画面に依存しない）
import { ENEMIES } from './data.js';
import { distance, rng, tileCorner, tileOf } from './geo.js';
const Z = 18, BUCKET = 15 * 60e3;
const COMMON = Object.entries(ENEMIES).filter(([, e]) => !e.boss);

export const isNight = (t) => { const h = new Date(t).getHours(); return h >= 18 || h < 5; };

export function pickEnemy(r, night, near) {
  const list = COMMON.map(([id, e]) => [id, e.w * (e.when ? ((e.when === 'night') === night ? 2.2 : 0.15) : 1) * (e.near && near === e.near ? 3 : 1)]);
  let x = r() * list.reduce((s, [, w]) => s + w, 0);
  for (const [id, w] of list) if ((x -= w) <= 0) return id;
  return list[0][0];
}

export function spawnsNear(pos, t, radius = 230, placeKind = () => null) {
  const out = [], c = tileOf(pos, Z), span = Math.ceil(radius / 110) + 1;
  for (let dx = -span; dx <= span; dx++) for (let dy = -span; dy <= span; dy++) {
    const x = c.x + dx, y = c.y + dy;
    const cell = rng(`${x}/${y}`), shift = cell() * BUCKET;
    const n = Math.floor((t + shift) / BUCKET);
    const r = rng(`${x}/${y}/${n}`);
    if (r() > 0.55) continue;
    const a = tileCorner(x, y, Z), b = tileCorner(x + 1, y + 1, Z);
    const p = { lon: a.lon + (b.lon - a.lon) * (0.12 + r() * 0.76), lat: a.lat + (b.lat - a.lat) * (0.12 + r() * 0.76) };
    if (distance(pos, p) > radius) continue;
    const k = r(), kind = k < 0.05 ? 'gold' : k < 0.12 ? 'big' : 'normal';
    const main = pickEnemy(r, isNight(n * BUCKET - shift), placeKind(p));
    const count = kind === 'big' ? 1 : kind === 'gold' ? 1 : 1 + Math.floor(r() * 3);
    const foes = [main];
    while (foes.length < count) foes.push(r() < 0.5 ? main : pickEnemy(r, isNight(n * BUCKET - shift), null));
    out.push({ id: `${x}.${y}.${n}`, ...p, kind, foes, level: Math.floor(r() * 4) - 1, until: (n + 1) * BUCKET - shift });
  }
  return out;
}
