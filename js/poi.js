// 駅・モール・公園。GitHub Actions が毎月作る data/ から、近くの分だけ読む
import { distance, tileOf } from './geo.js';
const KINDS = { s: 'station', m: 'mall', p: 'park' };
export class Places {
  constructor(root = 'data/') { this.root = root; this.index = null; this.chunks = new Map(); this.byId = new Map(); this.have = new Set(); this.prefs = new Map(); }
  async init() {
    const r = await fetch(this.root + 'index.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('場所のデータを読み込めません');
    this.index = await r.json(); this.have = new Set(this.index.chunks);
  }
  get(url) { return fetch(`${this.root}${url}?v=${this.index.date}`).then((r) => { if (!r.ok) throw new Error(url); return r.json(); }); }
  make(kind, [id, x, y, name, pref, size]) { return { id, kind, lon: x / 1e5, lat: y / 1e5, name: name || '名もなき公園', pref, size }; }
  // pos のまわり radius m を含むチャンクを読む。新しく読めたら true
  async ensure(pos, radius = 1800) {
    if (!this.index) return false;
    const z = this.index.zoom, dLat = radius / 110950, dLon = radius / (111320 * Math.cos((pos.lat * Math.PI) / 180));
    const a = tileOf({ lon: pos.lon - dLon, lat: pos.lat + dLat }, z), b = tileOf({ lon: pos.lon + dLon, lat: pos.lat - dLat }, z);
    const jobs = [];
    for (let x = a.x; x <= b.x; x++) for (let y = a.y; y <= b.y; y++) {
      const k = `${x}_${y}`;
      if (this.chunks.has(k) || !this.have.has(k)) continue;
      this.chunks.set(k, []);
      jobs.push(this.get(`c/${k}.json`).then((d) => {
        const list = [];
        for (const kind of ['s', 'm', 'p']) for (const row of d[kind]) { const p = this.make(kind, row); list.push(p); this.byId.set(p.id, p); }
        this.chunks.set(k, list);
      }).catch(() => { this.chunks.delete(k); }));
    }
    await Promise.all(jobs);
    if (this.chunks.size > 60) for (const k of [...this.chunks.keys()].slice(0, 20)) { for (const p of this.chunks.get(k)) this.byId.delete(p.id); this.chunks.delete(k); }
    return jobs.length > 0;
  }
  near(pos, radius, kinds = 'smp') {
    const dLat = radius / 110950, dLon = radius / (111320 * Math.cos((pos.lat * Math.PI) / 180)), out = [];
    for (const list of this.chunks.values()) for (const p of list) {
      if (Math.abs(p.lat - pos.lat) > dLat || Math.abs(p.lon - pos.lon) > dLon || !kinds.includes(p.kind)) continue;
      const d = distance(pos, p); if (d <= radius) out.push({ p, d });
    }
    return out.sort((a, b) => a.d - b.d);
  }
  async pref(code) {
    if (!this.prefs.has(code)) {
      const d = await this.get(`pref/${code}.json`);
      const conv = (kind) => d[kind].map(([id, x, y, name, size]) => this.make(kind, [id, x, y, name, code, size]));
      this.prefs.set(code, { s: conv('s'), m: conv('m') });
    }
    return this.prefs.get(code);
  }
}
export const kindName = (p) => ({ station: '駅', mall: 'モール', park: '公園' })[KINDS[p.kind]];
