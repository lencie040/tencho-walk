// 通信のかわりに、その場でつながる偽の PeerJS で3台分の同期を確かめる
import test from 'node:test';
import assert from 'node:assert/strict';
const peers = new Map();
class Emitter { constructor() { this.f = {}; } on(k, f) { (this.f[k] ??= []).push(f); } fire(k, ...a) { for (const f of this.f[k] || []) f(...a); } }
class Conn extends Emitter {
  constructor(peer) { super(); this.peer = peer; }
  send(d) { const s = JSON.stringify(d); assert.ok(s.length < 16300, '1通が大きすぎる ' + s.length); setTimeout(() => this.other.fire('data', JSON.parse(s)), 1); }
  close() { if (this.closed) return; this.closed = true; this.other.closed = true; setTimeout(() => { this.fire('close'); this.other.fire('close'); }, 1); }
}
class Peer extends Emitter {
  constructor(id) {
    super(); this.id = id || 'x' + Math.random(); this.conns = [];
    setTimeout(() => { if (peers.has(this.id)) this.fire('error', { type: 'unavailable-id' }); else if (!this.destroyed) { peers.set(this.id, this); this.fire('open'); } }, 1);
  }
  connect(id) {
    const a = new Conn(id), b = new Conn(this.id), t = peers.get(id); a.other = b; b.other = a; this.conns.push(a);
    setTimeout(() => { if (!t) { this.fire('error', { type: 'peer-unavailable' }); return; } t.conns.push(b); t.fire('connection', b); a.fire('open'); b.fire('open'); }, 1); return a;
  }
  destroy() { if (this.destroyed) return; this.destroyed = true; if (peers.get(this.id) === this) peers.delete(this.id); for (const c of this.conns) c.close(); }
}
globalThis.window = { Peer }; globalThis.location = { search: '' };
const { Online } = await import('../js/online.js');
const { ClaimBook, makeClaim, newIdentity } = await import('../js/claims.js');
const wait = async (f, ms = 8000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('時間切れ'); await new Promise((r) => setTimeout(r, 15)); } };
const party = [1, 2, 3, 4, 5].map((id) => [id, 60, ['w51', 20, 5], ['a51', 20, 5]]);
const mk = (id, place, now) => makeClaim(id, { place, name: 'あいうえおかきくけこさし', country: 1, party, now });
const node = () => { const b = new ClaimBook(), got = []; return { b, got, o: new Online(b, { status() {}, claims: (l) => got.push(...l) }) }; };

test('記録の交換・中継・ホスト交代', async () => {
  const id = await newIdentity(), now = Date.now(), [A, B, C] = [node(), node(), node()];
  for (let i = 0; i < 60; i++) A.b.put(await mk(id, 's' + i.toString(36), now - 1000));
  B.b.put(await mk(id, 'm9', now - 1000));
  A.o.start(); await wait(() => A.o.net.mode === 'host');
  B.o.start(); C.o.start();
  await wait(() => [A, B, C].every((n) => n.b.list().length === 61));
  assert.equal(A.o.people, 3); await wait(() => C.o.people === 3);
  const c = await mk(id, 's0', now); B.b.put(c); B.o.publish(c);          // Bの占領がA(ホスト)経由でCへ届く
  await wait(() => C.b.get('s0').t === now); assert.equal(C.got.at(-1).old.t, now - 1000);
  A.o.stop(); await wait(() => [B, C].some((n) => n.o.net.mode === 'host') && [B, C].some((n) => n.o.net.mode === 'client'));
  const d = await mk(id, 'mz', now); C.b.put(d); C.o.publish(d); await wait(() => B.b.get('mz'));
  B.o.stop(); C.o.stop(); setTimeout(() => process.exit(), 50);
});
