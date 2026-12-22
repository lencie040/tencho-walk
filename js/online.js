// 占領の記録をP2Pで配る。つながったら互いの「一覧（場所と時刻だけ）」を見せ合い、足りない分だけ送る。
// 位置情報は送らない。送るのは署名つきの占領記録（駅・時刻・ニックネーム・国・守りの編成）だけ。
import { Net } from './net.js';
const BATCH = 22, DIGEST = 400; // PeerJSのJSONは1通16KBまで
const slices = (l, n) => { const o = []; for (let i = 0; i < l.length; i += n) o.push(l.slice(i, i + n)); return o; };

export class Online {
  constructor(book, h) {
    this.book = book; this.h = h; this.pid = Math.random().toString(36).slice(2, 12); this.people = 1; this.inbox = new Map(); this.on = false; this.wait = null;
    this.net = new Net({
      localPid: this.pid, status: (text) => { this.text = text; h.status(this); }, modeChanged: () => { this.people = this.net?.count || 1; h.status(this); },
      onBecomeHost: () => { this.people = 1; h.status(this); },
      onBecomeClient: (conn) => { this.net.sendTo(conn, { t: 'hello', pid: this.pid }); this.sendDigest(conn); },
      onHostData: (d, pid, conn) => { if (d.t === 'hello') { this.sendDigest(conn); this.tellCount(); } else if (pid) this.receive(d, conn); },
      onClientData: (d) => { if (d.t === 'n') { this.people = Math.min(99, Math.max(1, d.n | 0)); h.status(this); } else this.receive(d, this.net.hostConn); },
      onLeave: () => this.tellCount(), remoteCount: () => this.people - 1,
    });
    setInterval(() => { if (this.net.mode === 'host') this.tellCount(); }, 10000).unref?.();
  }
  start() { this.on = true; this.net.enabled = true; this.net.join('japan'); }
  stop() { this.on = false; this.net.leave(); this.text = 'オフライン'; this.h.status(this); }
  get linked() { return this.on && (this.net.mode === 'client' || (this.net.mode === 'host' && this.net.conns.size > 0)); }
  tellCount() { this.people = this.net.conns.size + 1; this.net.broadcast({ t: 'n', n: this.people }); this.h.status(this); }
  sendDigest(conn) { const parts = slices(this.book.digest(), DIGEST); (parts.length ? parts : [[]]).forEach((d, i, a) => this.net.sendTo(conn, { t: 'digest', d, end: i === a.length - 1 })); }
  sendClaims(conn, list) { for (const c of slices(list, BATCH)) this.net.sendTo(conn, { t: 'claims', c }); }
  async receive(d, conn) {
    if (!conn || !d) return;
    if (d.t === 'digest' && Array.isArray(d.d)) {
      const got = this.inbox.get(conn) || [];
      for (const x of d.d.slice(0, DIGEST)) if (Array.isArray(x) && typeof x[0] === 'string' && Number.isFinite(x[1])) got.push([x[0], x[1]]);
      if (!d.end && got.length < 30000) { this.inbox.set(conn, got); return; }
      this.inbox.delete(conn); this.sendClaims(conn, this.book.missing(got));
    } else if (d.t === 'claims') {
      const fresh = await this.book.merge(d.c);
      if (!fresh.length) return;
      if (this.net.mode === 'host') this.spread(fresh.map((f) => f.claim), conn);
      this.h.claims(fresh);
    }
  }
  spread(list, except) { for (const c of slices(list, BATCH)) this.net.broadcast({ t: 'claims', c }, except); }
  publish(claim) { if (this.net.mode === 'host') this.spread([claim]); else this.net.toHost({ t: 'claims', c: [claim] }); }
}

// 占領の記録は件数が増えるので IndexedDB に置く
export class ClaimStore {
  constructor(name) { this.db = new Promise((ok) => { try { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore('c', { keyPath: 's' }); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } }); }
  async all() { const db = await this.db; if (!db) return []; return new Promise((ok) => { const q = db.transaction('c').objectStore('c').getAll(); q.onsuccess = () => ok(q.result); q.onerror = () => ok([]); }); }
  async put(list) { const db = await this.db; if (!db) return; const s = db.transaction('c', 'readwrite').objectStore('c'); for (const c of list) s.put(c); }
}
