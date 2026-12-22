// 駅・モールの占領記録。P2Pで交換しても食い違わないように「時刻が新しいほうを採用」し、
// 記録ごとに電子署名を付けて、なりすましや中継中の書き換えを弾く（画面に依存しない）
import { CHARACTERS, COUNTRIES, MAX_GEAR_LV, MAX_LV, MAX_PLUS, gearById, TEAM } from './data.js';

export const CLAIM_LIFE = 14 * 86400e3; // 2週間で自然にもとの守り手へ戻る
const SKEW = 90e3;                      // 相手の時計のずれをゆるす幅
const KEY = { name: 'ECDSA', namedCurve: 'P-256' }, SIGN = { name: 'ECDSA', hash: 'SHA-256' };
const enc = new TextEncoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export const cleanText = (v, max) => (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069<>&"']/g, '').trim().slice(0, max);

export async function newIdentity() {
  const pair = await crypto.subtle.generateKey(KEY, true, ['sign', 'verify']);
  return { pub: b64(await crypto.subtle.exportKey('raw', pair.publicKey)), jwk: await crypto.subtle.exportKey('jwk', pair.privateKey) };
}
const signKeys = new Map(), verifyKeys = new Map();
const once = (map, k, make) => { if (!map.has(k)) { if (map.size > 500) map.clear(); map.set(k, make()); } return map.get(k); };
const body = (c) => enc.encode(JSON.stringify(['tw1', c.s, c.t, c.k, c.n, c.c, c.p]));

export async function makeClaim(identity, { place, name, country, party, prev = 0, now = Date.now() }) {
  const c = { s: place, t: Math.max(now, prev + 1), k: identity.pub, n: cleanText(name, 12) || 'たびびと', c: country, p: party };
  const key = await once(signKeys, identity.pub, () => crypto.subtle.importKey('jwk', identity.jwk, KEY, false, ['sign']));
  return { ...c, g: b64(await crypto.subtle.sign(SIGN, key, body(c))) };
}

const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const gearOk = (g, kind) => g === null || (Array.isArray(g) && g.length === 3 && gearById(g[0])?.kind === kind && int(g[1], 1, MAX_GEAR_LV) && int(g[2], 0, MAX_PLUS));
// 形・範囲の点検。p は [キャラID, Lv, 武器|null, 防具|null] の配列
export function validShape(c, now = Date.now()) {
  return !!c && typeof c === 'object' && typeof c.s === 'string' && /^[sm][0-9a-z-]{1,16}$/.test(c.s)
    && Number.isSafeInteger(c.t) && c.t <= now + SKEW && c.t > now - CLAIM_LIFE
    && typeof c.k === 'string' && /^[\w-]{87}$/.test(c.k) && typeof c.g === 'string' && /^[\w-]{86}$/.test(c.g)
    && typeof c.n === 'string' && c.n.length > 0 && c.n === cleanText(c.n, 12) && int(c.c, 0, COUNTRIES.length - 1)
    && Array.isArray(c.p) && c.p.length >= 1 && c.p.length <= TEAM && new Set(c.p.map((m) => m?.[0])).size === c.p.length
    && c.p.every((m) => Array.isArray(m) && m.length === 4 && CHARACTERS.some((x) => x.id === m[0]) && int(m[1], 1, MAX_LV) && gearOk(m[2], 'w') && gearOk(m[3], 'a'));
}
export async function verify(c) {
  try {
    const key = await once(verifyKeys, c.k, () => crypto.subtle.importKey('raw', unb64(c.k), KEY, false, ['verify']));
    return await crypto.subtle.verify(SIGN, key, unb64(c.g), body(c));
  } catch { return false; }
}
// 新しいほうが勝つ。同時刻なら鍵の文字順（どの端末でも同じ答えになる）
export const newer = (a, b) => !b || a.t > b.t || (a.t === b.t && a.k > b.k);
export const loadout = (m) => ({ id: m[0], lv: m[1], w: m[2], a: m[3] });
// 守り手の元気。占領してから日がたつほど下がり、いつまでも守り切れないようにする
export const vigor = (c, now = Date.now()) => Math.max(0.35, 1 - ((now - c.t) / 86400e3) * 0.08);

export class ClaimBook {
  constructor(list = []) { this.map = new Map(); for (const c of list) if (validShape(c) && newer(c, this.map.get(c.s))) this.map.set(c.s, c); }
  get(id, now = Date.now()) { const c = this.map.get(id); return c && c.t > now - CLAIM_LIFE ? c : null; }
  list(now = Date.now()) { return [...this.map.values()].filter((c) => c.t > now - CLAIM_LIFE); }
  put(c) { const old = this.map.get(c.s) || null; if (!newer(c, old)) return null; this.map.set(c.s, c); return { old, claim: c }; }
  // 受け取った記録を確かめて取りこむ。新しくなった分だけ返す
  async merge(list) {
    const out = [];
    for (const c of Array.isArray(list) ? list.slice(0, 60) : []) {
      if (!validShape(c) || !newer(c, this.map.get(c.s)) || !(await verify(c))) continue;
      const clean = { s: c.s, t: c.t, k: c.k, n: c.n, c: c.c, p: c.p, g: c.g };
      const r = this.put(clean);
      if (r) out.push(r);
    }
    return out;
  }
  // priv: 自分が「知らせない」にした占領。端末の中だけに置き、一覧にも出さない
  open() { return this.list().filter((c) => !c.priv); }
  digest() { return this.open().map((c) => [c.s, c.t]); }
  missing(digest) { // 相手が持っていない・古いもの
    const theirs = new Map(digest);
    return this.open().filter((c) => !(theirs.get(c.s) >= c.t));
  }
}
