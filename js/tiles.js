// 道路・建物の地図データ（OpenFreeMap）。1度取ったタイルは端末に保存し、30日たったら取り直す
import { addProtocol } from '../lib/maplibre-gl.mjs';
const STORE = 'tw-tiles-v1', LIFE = 30 * 86400e3, MAX = 500;
const TILEJSON = 'https://tiles.openfreemap.org/planet';
let source = null; // いま配られている版のURL（週ごとに変わる）
const cacheP = globalThis.caches?.open(STORE).catch(() => null) ?? Promise.resolve(null);

async function template(fresh) {
  if (!source || fresh) source = fetch(TILEJSON, fresh ? { cache: 'reload' } : {}).then((r) => { if (!r.ok) throw new Error('tilejson ' + r.status); return r.json(); }).then((j) => j.tiles[0]);
  try { return await source; } catch (e) { source = null; throw e; }
}
async function download(z, x, y, signal) {
  for (const fresh of [false, true]) {
    const url = (await template(fresh)).replace('{z}', z).replace('{x}', x).replace('{y}', y);
    const r = await fetch(url, { signal });
    if (r.status === 204) return new ArrayBuffer(0);
    if (r.ok) return r.arrayBuffer();
    if (!(r.status === 404 && !fresh)) throw new Error('tile ' + r.status); // 版が変わっていたらURLを取り直してもう1回
  }
  throw new Error('tile 404');
}
export const tileStats = { hit: 0, net: 0, stale: 0 };
export function installTiles() {
  addProtocol('tw', async ({ url }, abort) => {
    const [z, x, y] = url.slice(5).split('/'), key = new URL(`__tiles/${z}/${x}/${y}`, location.href).href;
    const cache = await cacheP, old = await cache?.match(key).catch(() => null);
    if (old && Date.now() - Number(old.headers.get('x-saved')) < LIFE) { tileStats.hit++; return { data: await old.arrayBuffer() }; }
    try {
      const data = await download(z, x, y, abort.signal); tileStats.net++;
      cache?.put(key, new Response(data.slice(0), { headers: { 'x-saved': String(Date.now()) } })).catch(() => {});
      return { data };
    } catch (e) {
      if (old && !abort.signal.aborted) { tileStats.stale++; return { data: await old.arrayBuffer() }; } // 圏外なら古い地図でも出す
      throw e;
    }
  });
  setTimeout(prune, 20000);
}
async function prune() {
  const cache = await cacheP; if (!cache) return;
  const keys = await cache.keys(); // 入れた順
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX))) await cache.delete(k);
}
export async function clearTiles() { await globalThis.caches?.delete(STORE); }
