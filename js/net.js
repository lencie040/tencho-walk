// PeerJS の P2P 通信（天鳥界オンラインの net.js をもとにしたもの）
// しくみ：最初に来た人が決まった部屋IDで待ち受けて“ホスト”になり、後から来た人はホストにつなぐ。
// ホストは占領の記録を中継するだけ。ホストが抜けたら残った誰かが引き継ぐ。
const ROOM_PREFIX = 'tencho-walk-v1-';
const MAX_CONNS = 40, MAX_PER_SECOND = 300;

function peerOptions() {
  const q = new URLSearchParams(location.search);
  const o = { debug: 0 };
  if (q.get('peerhost')) {
    o.host = q.get('peerhost');
    o.port = Number(q.get('peerport') || 9000);
    o.path = q.get('peerpath') || '/';
    o.secure = q.get('peersecure') === '1';
  }
  return o;
}

export class Net {
  constructor(handlers) {
    this.h = handlers;        // { onHostData(msg, pid, conn), onClientData(msg), onBecomeHost(), onBecomeClient(), onLeave(pid), status(text) }
    this.mode = 'solo';       // solo | connecting | host | client
    this.enabled = true;
    this.peer = null;
    this.hostConn = null;
    this.conns = new Map();   // conn.peer -> { conn, pid }
    this.token = 0;
    this.mapId = null;
    this.retryTimer = null;
    this.fails = 0;
    this.lastHostMsg = 0;
    this.lostFn = null;
    this.hidden = false;      // 画面がうらに回っている
    this.suspended = false;   // うらに回ったので部屋を空けている
    this.hiddenTimer = null;
    // ホストから何秒も連絡がなければ、落ちたとみなして引き継ぐ
    setInterval(() => {
      if (this.mode === 'client' && this.hostConn && Date.now() - this.lastHostMsg > 35000) this.lostFn?.();
    }, 1000).unref?.(); // unref はテスト（Node）用
  }

  get authority() { return this.mode !== 'client'; }
  get count() { return this.mode === 'host' ? this.conns.size + 1 : this.mode === 'client' ? (this.h.remoteCount?.() || 0) + 1 : 1; }

  join(mapId) {
    this.leave();
    this.mapId = mapId;
    this.suspended = false;
    this.fails = 0;
    if (!this.enabled || typeof window.Peer !== 'function') { this.setMode('solo'); this.h.status('オフライン'); return; }
    this.claim(++this.token);
  }

  leave() {
    this.token++;
    clearTimeout(this.retryTimer);
    try { this.hostConn?.close(); } catch { /* */ }
    for (const { conn } of this.conns.values()) { try { conn.close(); } catch { /* */ } }
    try { this.peer?.destroy(); } catch { /* */ }
    this.peer = null; this.hostConn = null; this.lostFn = null; this.conns.clear();
    this.setMode('solo');
  }

  setMode(m) { this.mode = m; this.h.modeChanged?.(m); }

  roomId() { return ROOM_PREFIX + this.mapId; }

  // 返事がないまま「接続中」で止まらないように見張る
  watch(p, token, ms, giveUp) {
    return setTimeout(() => { if (token === this.token && this.peer === p && this.mode === 'connecting') giveUp(); }, ms);
  }
  // 1つの壊れたデータで全体を止めない
  deliver(fn) {
    try { fn(); } catch (err) { console.warn('よくわからないデータを読みとばしました', err); }
  }

  // つなぎ直しの予約はいつも1つだけ。二重に走ると、自分の古い接続とぶつかって入れなくなる
  reclaim(token, ms) {
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => { if (token === this.token) this.claim(token); }, ms);
  }

  // 部屋IDを取りに行く（取れたらホスト）
  claim(token) {
    clearTimeout(this.retryTimer);
    const old = this.peer;
    this.peer = null;
    try { old?.destroy(); } catch { /* */ }
    this.setMode('connecting');
    this.h.status('接続中…');
    let p;
    try { p = new window.Peer(this.roomId(), peerOptions()); } catch { this.goSolo(token); return; }
    this.peer = p;
    const timer = this.watch(p, token, 15000, () => this.goSolo(token));
    p.on('open', () => {
      clearTimeout(timer);
      if (token !== this.token) { p.destroy(); return; }
      if (this.mode === 'connecting') this.becomeHost(p, token); // host のときは中継サーバーへの再接続
    });
    p.on('error', (err) => {
      if (token !== this.token || this.peer !== p) return;
      clearTimeout(timer);
      if (err.type === 'unavailable-id') {
        // 切れている間に別の人がホストになっていたら、そちらへ合流する
        if (this.mode === 'host') { this.conns.clear(); this.setMode('connecting'); }
        p.destroy(); this.connectAsClient(token);
      } else if (this.mode === 'host') { /* 個別の接続エラーは無視 */ }
      else { p.destroy(); this.goSolo(token); }
    });
  }

  goSolo(token) {
    if (token !== this.token) return;
    try { this.peer?.destroy(); } catch { /* */ }
    this.peer = null;
    this.setMode('solo');
    this.h.status('オフライン（つながりません）');
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => { if (token === this.token && this.mode === 'solo') this.claim(token); }, 25000);
  }

  becomeHost(p, token) {
    if (this.hidden) { this.suspend(); return; }
    this.peer = p;
    this.conns.clear();
    this.setMode('host');
    this.fails = 0;
    this.h.status('オンライン');
    p.on('connection', (conn) => {
      conn.on('open', () => { if (token !== this.token || this.conns.size >= MAX_CONNS) { conn.close(); return; } this.conns.set(conn.peer, { conn, pid: null, count: 0, since: 0 }); });
      conn.on('data', (d) => {
        if (token !== this.token) return;
        const c = this.conns.get(conn.peer);
        if (!c || c.conn !== conn || !d) return;
        // 送りすぎる相手の分は読みとばす
        const now = Date.now();
        if (now - c.since > 1000) { c.since = now; c.count = 0; }
        if (++c.count > MAX_PER_SECOND) return;
        if (d.t === 'hello') {
          if (c.pid) return;
          if (typeof d.pid !== 'string' || !/^[a-z0-9]{1,12}$/.test(d.pid) || d.pid === this.h.localPid ||
              [...this.conns.values()].some(other => other.pid === d.pid)) { conn.close(); return; }
          c.pid = d.pid;
        }
        this.deliver(() => this.h.onHostData(d, c.pid, conn));
      });
      const drop = () => {
        const c = this.conns.get(conn.peer);
        if (c?.conn !== conn) return;
        this.conns.delete(conn.peer);
        if (c?.pid && token === this.token) { this.h.onLeave(c.pid); this.broadcast({ t: 'leave', pid: c.pid }); }
      };
      conn.on('close', drop);
      conn.on('error', drop);
    });
    p.on('disconnected', () => {
      setTimeout(() => { if (token === this.token && this.peer === p && !p.destroyed) { try { p.reconnect(); } catch { /* */ } } }, 2000);
    });
    this.h.onBecomeHost();
  }

  connectAsClient(token) {
    let p;
    try { p = new window.Peer(undefined, peerOptions()); } catch { this.goSolo(token); return; }
    this.peer = p;
    let timer = null;
    const failed = () => {
      clearTimeout(timer);
      if (token === this.token && this.peer === p && this.mode === 'connecting') this.retry(token);
    };
    timer = this.watch(p, token, 15000, failed);
    p.on('open', () => {
      if (token !== this.token || this.peer !== p) { p.destroy(); return; }
      if (this.mode === 'client') return;
      const conn = p.connect(this.roomId(), { reliable: true, serialization: 'json' });
      clearTimeout(timer);
      timer = this.watch(p, token, 8000, failed);
      conn.on('open', () => {
        if (token !== this.token || this.peer !== p) { conn.close(); return; }
        clearTimeout(timer);
        this.lastHostMsg = Date.now();
        this.hostConn = conn;
        this.fails = 0;
        this.setMode('client');
        this.h.status('オンライン');
        this.h.onBecomeClient(conn);
      });
      conn.on('data', (d) => { if (token === this.token && this.hostConn === conn) { this.lastHostMsg = Date.now(); this.deliver(() => this.h.onClientData(d)); } });
      const lost = () => {
        if (token !== this.token) return;
        if (this.hostConn !== conn) { failed(); return; }
        this.hostConn = null; this.peer = null; // ここで手放すので、下の片付けで届く close には反応しない
        // ホストがいなくなった → 引き継ぎ
        this.h.status('ホスト交代中…');
        this.setMode('connecting');
        try { p.destroy(); } catch { /* */ }
        this.reclaim(token, 200 + Math.random() * 1500);
      };
      conn.on('close', lost);
      conn.on('error', lost);
      this.lastHostMsg = Date.now();
      this.lostFn = lost;
    });
    p.on('error', failed); // つながったあとの中継サーバーのエラーは関係ない
  }

  retry(token) {
    if (token !== this.token) return;
    try { this.peer?.destroy(); } catch { /* */ }
    this.peer = null;
    this.fails++;
    if (this.fails > 3) { this.goSolo(token); return; }
    this.reclaim(token, 300 + Math.random() * 1200);
  }

  // うらに回ると画面の更新が止まり、ホストのままでは部屋じゅうの敵が動かなくなる。
  // 少し待ってから部屋を空けて、残った人か次に来た人にまかせる。戻ってきたら入り直す。
  setHidden(hidden) {
    this.hidden = hidden;
    clearTimeout(this.hiddenTimer);
    if (hidden) this.hiddenTimer = setTimeout(() => { if (this.mode === 'host') this.suspend(); }, 4000);
    else if (this.suspended) this.join(this.mapId);
  }
  suspend() {
    this.leave();
    this.suspended = true;
    this.h.status('お休み中');
  }

  broadcast(msg, except) {
    if (this.mode !== 'host') return;
    for (const { conn, pid } of this.conns.values()) {
      if (!pid || conn === except) continue;
      try { conn.send(msg); } catch { /* */ }
    }
  }
  sendTo(conn, msg) { try { conn.send(msg); } catch { /* */ } }
  toHost(msg) { if (this.mode === 'client' && this.hostConn) { try { this.hostConn.send(msg); } catch { /* */ } } }
}
