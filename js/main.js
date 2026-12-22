// 天鳥界さんぽ：全体の進行
import { GACHA, BOSSES, COUNTRIES, ENEMIES, REACH, TITLE, charById } from './data.js';
import { bearing, distance, fmtDist, local, move, rng, tileCorner } from './geo.js';
import { Game } from './game.js';
import { Gait, WalkMeter } from './walk.js';
import { spawnsNear } from './spawns.js';
import { Places, kindName } from './poi.js';
import { Gps, Stroll } from './gps.js';
import { Field, phase } from './map.js';
import { World } from './world.js';
import { ClaimBook, loadout, makeClaim, newIdentity, validShape, vigor } from './claims.js';
import { ClaimStore, Online } from './online.js';
import { autoBattle, charUnit, createBattle, mobUnit } from './battle.js';
import { runBattle } from './battle-ui.js';
import { audio } from './audio.js';
import { icon } from './icons.js';
import { tileStats } from './tiles.js';
import * as ui from './ui.js';

const { $, esc, toast, sheet, closeSheet } = ui;
const STARTS = [['東京駅', 139.7671, 35.6812], ['上野', 139.7745, 35.7122], ['千葉駅', 140.1134, 35.6131], ['海浜幕張', 140.0415, 35.6484], ['柏の葉', 139.9525, 35.8937]];
const SPAWN_REACH = 95;

const app = {
  demo: false, game: null, places: new Places(), book: new ClaimBook(), store: null, online: null, pos: null, fix: null, busy: false, spawns: [], tileStats, gpsState: '',
  goalDistance: () => (app.pos && app.game.today().goal ? distance(app.pos, app.game.today().goal) : 0),
  myClaims: () => app.book.list().filter((c) => c.k === app.game.s.id?.pub),
  suggest() {
    if (!app.pos) return [];
    const d = app.game.today(), used = new Set([...d.seen, ...d.visit]), r = rng(d.k + Math.round(app.pos.lon * 80) + '/' + Math.round(app.pos.lat * 80));
    const list = app.places.near(app.pos, 1700).filter((x) => x.d > 350 && !used.has(x.p.id) && (x.p.kind !== 'p' || x.p.name !== '名もなき公園' || x.p.size > 1))
      .map((x) => ({ ...x.p, d: x.d, fresh: !app.game.s.parks[x.p.id] && !app.game.s.stops[x.p.id] })).map((p) => [r() + (p.fresh ? 0.5 : 0) + p.size * 0.12, p]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
    const stop = list.find((p) => p.kind !== 'p');
    return [...list.filter((p) => p.kind === 'p').slice(0, stop ? 2 : 3), ...(stop ? [stop] : [])].sort((a, b) => a.d - b.d);
  },
};
globalThis.app = app; // 動作確認用

let field, world, gps, stroll, meter = new WalkMeter(), gait = new Gait(), cur = null, target = null, trail = [], stand = null, walking = 0, walkMode = null, lock = null, booted = false;

// ---------- 起動 ----------
const saveKey = (demo) => (demo ? 'tencho-walk.demo' : 'tencho-walk.save');
function titleScreen() {
  const g = new Game(saveKey(false)), known = g.s.country !== null;
  $('#title').innerHTML = `<div class="t-sky"></div><div class="t-cast">${[5, 2, 1, 4, 3].map((id) => `<img alt="" src="img/${charById(id).img}.webp" style="--h:${charById(id).h}">`).join('')}</div>
    <div class="t-box"><h1><small>日本全国おでかけRPG</small>${TITLE}</h1><button class="btn big gold" data-t="play">${known ? 'つづきから' : 'はじめる'}</button><button class="btn ghost" data-t="demo">おためし散歩（家やPC用）</button><p>${known ? '' : '位置情報を使って、近くの駅・モール・公園をめぐります。'}</p></div>`;
  $('#title').onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; audio.unlock(); audio.sfx('open'); b.dataset.t === 'demo' ? begin(true) : begin(false); };
}
async function begin(demo) {
  app.demo = demo; app.game = new Game(saveKey(demo));
  audio.applySettings(app.game.s.set);
  if (app.game.s.country === null) await intro();
  app.game.s.id ??= await newIdentity().catch(() => null);
  app.game.save(true);
  app.store = new ClaimStore(demo ? 'tencho-walk-demo' : 'tencho-walk');
  app.book = new ClaimBook((await app.store.all()).filter((c) => validShape(c)));
  $('#title').remove(); $('#hud').hidden = false; document.body.classList.add('playing');
  $('#b-free').innerHTML = icon('map'); $('#b-north').innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 2l5 11h-10z" fill="#ff6b81"/><path d="M12 22l-5-9h10z" fill="#c9c3dd"/></svg>'; $('#b-walk').innerHTML = `${icon('wing')}<span>ウォーク</span>`;
  navigator.storage?.persist?.().catch(() => {});
  app.game.on(onGame);
  try { await app.places.init(); } catch { toast('場所のデータを読み込めませんでした。電波のよい所で開き直してください', 'bad'); }
  audio.music('town');
  if (demo) startDemo(); else startGps();
  if (!demo && app.game.s.online) goOnline(true);
  ui.hud(app);
}
function intro() {
  return new Promise((ok) => {
    let country = 0;
    const s = app.game.s;
    const draw = () => {
      $('#title').onclick = null;
      $('#title').innerHTML = `<div class="t-sky"></div><div class="t-box wide"><h2>旅のしたく</h2><label class="field"><b>なまえ</b><input id="i-name" maxlength="12" placeholder="たびびと" value="${esc(s.name)}" autocomplete="off"></label>
        <h3>所属する国</h3><div class="nations">${COUNTRIES.map((c, i) => `<button data-n="${i}" class="${i === country ? 'on' : ''}" style="--c:${c.color};--l:${c.light}"><img alt="" src="img/${charById(c.chara).img}f.webp"><b>${c.name}</b></button>`).join('')}</div><p class="n-text">${COUNTRIES[country].text}<br><small>5人とも最初から仲間です。出撃する3人は「なかま」でいつでも変えられます。国は、占領した駅の旗の色になります。</small></p>
        ${app.demo ? '' : `<label class="tg"><span><b>みんなで駅を取り合う</b><small>占領した駅・時刻・なまえ・国・守りの編成がほかの人に伝わります。通信はP2Pなので、つながった相手には技術的にIPアドレスが見えます。現在地そのものは送りません。あとから変えられます。</small></span><input type="checkbox" id="i-online"><i></i></label>`}
        <p class="note warn">歩きながらの画面の見つめすぎ、運転中のプレイ、立ち入り禁止の場所に注意してください。</p><button class="btn big gold" data-go>出発する</button></div>`;
    };
    draw();
    $('#title').onchange = (e) => { if (e.target.id === 'i-name') s.name = e.target.value; if (e.target.id === 'i-online') s.online = e.target.checked; };
    $('#title').addEventListener('click', function f(e) {
      const n = e.target.closest('[data-n]');
      if (n) { country = +n.dataset.n; s.name = $('#i-name').value; const on = $('#i-online')?.checked; draw(); if (on) $('#i-online').checked = true; audio.sfx('click'); }
      if (e.target.closest('[data-go]')) { s.name = ($('#i-name').value || 'たびびと').replace(/[<>&"']/g, '').trim().slice(0, 12) || 'たびびと'; s.online = !!$('#i-online')?.checked; s.country = country; this.removeEventListener('click', f); audio.sfx('warp'); ok(); }
    });
  });
}
function startGps() {
  message('gps', `<b>現在地をさがしています…</b><p>位置情報の利用を「許可」してください。</p>`);
  gps = new Gps(onFix, (why) => {
    app.gpsState = why;
    if (app.fix && why !== 'denied') return; // 一時的にとぎれただけ
    message('gps', { denied: '<b>位置情報が許可されていません</b><p>iPhone：設定 → プライバシーとセキュリティ → 位置情報サービス → ブラウザを「使用中のみ許可」<br>Android：ブラウザのサイト設定 → 位置情報を許可</p>', nogps: '<b>このブラウザでは現在地が使えません</b>', unavailable: '<b>現在地がわかりません</b><p>空の見える所で少し待ってみてください。</p>', timeout: '<b>現在地をさがしています…</b><p>時間がかかっています。空の見える所だと早く見つかります。</p>' }[why] + '<div class="row"><button class="btn sm" data-act="retry">もう一度</button><button class="btn sm ghost" data-act="todemo">おためし散歩にする</button></div>');
  });
  gps.start();
}
function message(id, html) { let m = $('#msg'); if (!html) { m?.remove(); return; } if (!m) { m = document.createElement('div'); m.id = 'msg'; document.body.append(m); } m.innerHTML = html; }
function startDemo() {
  const p = app.game.s.pos || { lon: STARTS[0][1], lat: STARTS[0][2] };
  stroll = new Stroll(onFix, p); stroll.start();
  const st = $('#stick'), knob = $('#stick i'); st.hidden = false;
  let on = null;
  const set = (e) => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = 1 - (e.clientY - r.top) / r.height * 2; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stroll.vec = { x, y }; knob.style.transform = `translate(${x * 34}px,${-y * 34}px)`; };
  st.addEventListener('pointerdown', (e) => { on = e.pointerId; st.setPointerCapture(on); set(e); e.stopPropagation(); });
  st.addEventListener('pointermove', (e) => { if (e.pointerId === on) set(e); });
  const up = () => { on = null; stroll.vec = { x: 0, y: 0 }; knob.style.transform = ''; };
  st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  const keys = new Set(), map = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  const apply = () => { const v = { x: 0, y: 0 }; for (const k of keys) { v.x += map[k][0]; v.y += map[k][1]; } stroll.vec = v; };
  addEventListener('keydown', (e) => { if (!map[e.code] || e.target.closest('input')) return; stroll.fast = e.shiftKey; keys.add(e.code); apply(); e.preventDefault(); });
  addEventListener('keyup', (e) => { if (keys.delete(e.code)) apply(); stroll.fast = e.shiftKey; });
  addEventListener('blur', () => { keys.clear(); apply(); });
  toast(`おためし散歩です。${matchMedia('(pointer:fine)').matches ? '矢印キーかWASD（Shiftで早足）' : '左下のスティック'}で歩けます`);
}

// ---------- 現在地 ----------
async function onFix(fix) {
  app.fix = fix; app.pos = { lon: fix.lon, lat: fix.lat };
  if (fix.lon < 122 || fix.lon > 154.5 || fix.lat < 20 || fix.lat > 46) { message('gps', '<b>いまは日本の中だけで遊べます</b><div class="row"><button class="btn sm" data-act="todemo">おためし散歩にする</button></div>'); return; }
  message('gps', null);
  if (fix.acc > 150 && booted) return;
  target = app.pos; gait.push(fix);
  if (fix.demo) app.game.s.pos = app.pos;
  // 前回アプリを閉じた場所からの直線距離も、歩ける速さなら数える
  if (!booted && !fix.demo && app.game.s.last) meter.push(app.game.s.last);
  const m = fix.demo ? demoWalk(fix) : meter.push(fix);
  if (!fix.demo && fix.acc <= 45) app.game.s.last = { lon: fix.lon, lat: fix.lat, acc: fix.acc, t: fix.t };
  if (m > 0) app.game.walk(m);
  if (fix.acc <= 60 && !meter.vehicle) app.game.stepOn(app.pos);
  if (!booted) { booted = true; await openWorld(); }
}
let lastDemo = null;
function demoWalk(f) { const d = lastDemo ? distance(lastDemo, f) : 0; lastDemo = f; return d < 60 ? d : 0; }

async function openWorld() {
  cur = { ...target };
  field = new Field($('#map'), cur); world = new World(field); app.field = field; app.world = world;
  field.onTap = tap; world.onFrame = frame;
  field.look(cur); world.setOrigin(cur);
  await field.ready;
  field.map.addLayer(world.layer, 'far');
  field.map.on('moveend', () => { if (field.free) freeView(); });
  field.map.on('click', (e) => { if (!field.free) return; const f = field.map.queryRenderedFeatures([[e.point.x - 14, e.point.y - 14], [e.point.x + 14, e.point.y + 14]], { layers: ['far'] })[0], p = f && app.places.byId.get(f.properties.id); if (p) placeSheet(p); });
  setInterval(tick, 1000); setInterval(() => app.game.save(), 5000); setInterval(() => field.repaintTheme(), 60000);
  drawCells(); loop(); await app.places.ensure(app.pos); tick();
}

// ---------- 毎フレーム ----------
let lastPaint = 0;
function loop(t = 0) {
  requestAnimationFrame(loop);
  if (document.hidden || app.busy || walkMode || !field) return;
  if (t - lastPaint < (app.game.s.set.eco ? 60 : 30)) return; // 30コマで十分なめらか。電池を節約
  const dt = Math.min(0.2, (t - lastPaint) / 1000); lastPaint = t;
  if (target && !field.free) {
    const d = distance(cur, target), k = d > 400 ? 1 : 1 - Math.exp(-dt * (app.demo ? 9 : 2.6));
    const nx = { lon: cur.lon + (target.lon - cur.lon) * k, lat: cur.lat + (target.lat - cur.lat) * k }, step = distance(cur, nx);
    walking = gait.on() ? 1 : 0;
    if (walking) face(gait.heading);
    if (step > 0.02) { if (step >= 60) trail = []; cur = nx; }
    if (distance(world.origin, cur) > 1500) { world.setOrigin(cur); trail = []; }
    field.look(cur);
    if (stroll) stroll.bearing = field.bearing;
    $('#b-north svg').style.transform = `rotate(${-field.bearing}deg)`;
  }
  field.map.triggerRepaint();
}
function face(deg) { const turn = Math.sin(((deg - field.bearing) * Math.PI) / 180); if (Math.abs(turn) > 0.3) for (const g of world.party) g.userData.dir = (turn > 0 ? -1 : 1) * (charById(+g.userData.key.slice(1)).flip ? 1 : -1); }
function frame(dt, unit) {
  const at = (q) => { const l = local(world.origin, q); return { x: l.x, z: -l.y }; }, p = at(cur);
  // 仲間は、先頭が最後に歩いた場所から後ろに並ぶ。道のりはゆれをならした位置で記録し、GPSがふらついても寄ってこないようにする
  if (walking || !trail.length) stand = p;
  if (!trail.length) { const b = ((field.bearing + 180 + 66) * Math.PI) / 180; trail = [p, { x: p.x + Math.sin(b) * unit * 220, z: p.z - Math.cos(b) * unit * 220 }]; }
  else if (walking) { const q = app.demo ? p : at(gait.tail); if (Math.hypot(trail[0].x - q.x, trail[0].z - q.z) > unit * 2) { trail.unshift(q); if (trail.length > 160) trail.pop(); } }
  world.placeParty(app.game.s.order, p, [stand, ...trail], unit, walking, Math.sin((field.map.getPitch() * Math.PI) / 180), gait.heading);
}

// ---------- 毎秒 ----------
const reach = (p) => REACH[p.kind][p.size] + Math.min(40, app.fix?.acc || 0);
const near = (p) => app.pos && distance(app.pos, p) <= reach(p);
let ringAt = null, ticking = false, rangeKey = '';
async function tick() {
  if (!app.pos || ticking || !booted) return;
  ticking = true;
  try {
    const g = app.game; g.today();
    if (!document.hidden) await app.places.ensure(app.pos);
    const spots = app.places.near(app.pos, 700), now = Date.now();
    // 敵
    const around = spots.slice(0, 60);
    app.spawns = meter.vehicle ? [] : spawnsNear(app.pos, now, 230, (p) => { const s = around.find((x) => distance(x.p, p) < (x.p.kind === 'p' ? 90 : 170)); return s && (s.p.kind === 'p' ? 'park' : 'station'); }).filter((s) => !g.s.dead[s.id]);
    if (!field.free && !app.busy && !walkMode) {
      const stops = spots.filter((x) => x.p.kind !== 'p').slice(0, 14), parks = spots.filter((x) => x.p.kind === 'p').slice(0, 46);
      world.sync([
        ...stops.map(({ p }) => { const c = app.book.get(p.id); return { ...p, owner: c ? c.c : 3, leader: c?.p[0][0], place: p }; }),
        ...parks.map(({ p }) => ({ ...p, state: g.parkWait(p.id) > 0 ? 'wait' : g.s.parks[p.id] ? 'ready' : 'fresh', place: p })),
        ...app.spawns.map((s) => ({ ...s, kind: 'e', state: s.kind, spawn: s })),
      ]);
      const key = `${Math.round(app.pos.lon * 2e4)},${Math.round(app.pos.lat * 2e4)}`;
      if (key !== rangeKey) {
        rangeKey = key;
        const ring = []; for (let i = 0; i <= 48; i++) { const q = move(app.pos, i * 7.5, SPAWN_REACH); ring.push([q.lon, q.lat]); }
        field.data('range', [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } }, { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [app.pos.lon, app.pos.lat] } }]);
        if (!ringAt || distance(ringAt, app.pos) > 250) { ringAt = app.pos; await app.places.ensure(app.pos, 2500); farData(app.pos, 2500); }
      }
    }
    // 立ち寄りスタンプは近づくだけで押される（電車で通過しただけでは押さない）
    if (!meter.vehicle && app.fix.acc <= 100) for (const { p, d } of spots) if (p.kind !== 'p' && d <= reach(p)) {
      const r = g.stampStop(p); if (r) { toast(`${icon(p.kind === 'm' ? 'shop' : 'train')}<div><b>${esc(p.name)}</b>${r.first ? 'にはじめて立ち寄った！' : 'に立ち寄った'} ${ui.gem('+' + r.gem)}</div>`); audio.sfx('coin'); }
    }
    const goal = g.today().goal; world.goal = goal;
    if (goal && distance(app.pos, goal) <= Math.min(reach(goal), 130)) { const r = g.reachGoal(goal); if (r) { toast(`${icon('comet')}<div><b>目的地「${esc(goal.name)}」に着いた！</b> ${ui.gem('+' + r.gem)} ${ui.shard('+' + r.shard)}</div>`, 'good'); audio.sfx('unlock'); } }
    if (walkMode) autoWalk(spots);
    nearCard(spots); goalChip();
    ui.hud(app);
  } catch (e) { console.warn(e); } finally { ticking = false; }
}
const ownerColor = (id) => { const c = app.book.get(id); return c ? COUNTRIES[c.c].color : '#a79fbd'; };
function farData(center, r, max = 700) {
  const list = app.places.near(center, r), stops = list.filter((x) => x.p.kind !== 'p').slice(0, max), parks = field.free ? list.filter((x) => x.p.kind === 'p').slice(0, max * 2) : [];
  field.data('far', [...parks, ...stops].map(({ p }) => ({ type: 'Feature', properties: { id: p.id, kind: p.kind, name: p.name, color: p.kind === 'p' ? (app.game.s.parks[p.id] ? '#3dbb74' : '#8fe0a6') : ownerColor(p.id) }, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } })));
}
async function freeView() {
  const c = field.map.getCenter(), b = field.map.getBounds(), z = field.map.getZoom(), pos = { lon: c.lng, lat: c.lat }, r = Math.min(z > 11.5 ? 22000 : 9000, distance(pos, { lon: b.getEast(), lat: b.getNorth() }));
  if (z < 10.5) return;
  await app.places.ensure(pos, r); if (field.free) farData(pos, r, 1200);
}
function drawCells() {
  field.data('cells', [...app.game.cells].slice(-6000).map((k) => { const y = k % 131072, x = (k - y) / 131072, a = tileCorner(x, y, 17), b = tileCorner(x + 1, y + 1, 17); return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[a.lon, a.lat], [b.lon, a.lat], [b.lon, b.lat], [a.lon, b.lat], [a.lon, a.lat]]] } }; }));
}
let nearId = '';
function nearCard(spots) {
  const x = field.free ? null : spots.find(({ p, d }) => p.kind !== 'p' && d <= reach(p)), c = x && app.book.get(x.p.id), id = x ? x.p.id + (c?.t || '') + app.game.conquered(x.p.id) : '';
  if (id === nearId) return; nearId = id;
  $('#near').innerHTML = x ? `<button data-act="place" data-id="${x.p.id}" style="--c:${c ? COUNTRIES[c.c].color : '#a79fbd'}">${icon(x.p.kind === 'm' ? 'shop' : 'train')}<span><small>${c ? `${COUNTRIES[c.c].name}が占領中` : '守り手がいる'}</small><b>${esc(x.p.name)}</b></span><em>${c?.k === app.game.s.id?.pub ? '見る' : 'いどむ'}</em></button>` : '';
}
function goalChip() {
  const g = app.game.today().goal, e = $('#goal'); e.hidden = !g || field.free; if (e.hidden) return;
  e.innerHTML = `<svg viewBox="0 0 24 24" style="transform:rotate(${bearing(app.pos, g) - field.bearing}deg)"><path d="M12 2l7 18-7-4-7 4z"/></svg><b>${esc(g.name)}</b><small>${fmtDist(distance(app.pos, g))}</small>`;
}
function onGame(type, d) {
  if (type === 'mile') { toast(`${icon('paw')}<div><b>きょう ${d.dist / 1000}km 達成！</b> ${ui.gem('+' + d.gem)}</div>`, 'good'); audio.sfx('levelup'); }
  if (type === 'streak') toast(`${icon('comet')}<div><b>${d.n}日連続のおでかけ</b> ${ui.gem('+' + d.gem)}</div>`, 'good');
  if (type === 'levelup') { for (const [id, lv] of d.slice(-5)) if (!walkMode) toast(`${ui.face(id)}<div><b>${charById(id).short}</b> Lv${lv}！</div>`, 'good'); audio.sfx('levelup'); }
  if (type === 'mission') { toast(`${icon('journal')}<div><b>おねがい達成！</b>「おでかけ」で受け取れます</div>`, 'good'); audio.sfx('unlock'); }
  if (type === 'cell' && field?.map.getSource('cells')) drawCells();
}

// ---------- タップ ----------
function tap(pt) {
  if (app.busy || ui.sheetOpen()) return;
  const it = world.pick(pt); if (!it) return;
  audio.sfx('tap');
  if (it.spawn) { distance(app.pos, it.spawn) <= SPAWN_REACH + Math.min(30, app.fix.acc) ? fightSpawn(it.spawn) : toast(`${ENEMIES[it.spawn.foes[0]].name}は遠い。白い輪の中まで近づこう`); return; }
  placeSheet(it.place);
}
function guardians(p) { // だれも占領していない場所の守り手
  const r = rng(p.id + Math.floor(Date.now() / (7 * 86400e3))), base = app.game.level();
  const lv = Math.max(1, Math.round(base * (0.8 + p.size * 0.06) + (p.size - 1) * Math.min(1, base / 12)));
  if (p.kind === 'm') return [mobUnit(BOSSES[Math.floor(r() * BOSSES.length)], lv, 'e0', 1)];
  const pool = Object.keys(ENEMIES).filter((k) => !ENEMIES[k].boss), n = base < 4 ? 2 : 3;
  return Array.from({ length: n }, (_, i) => mobUnit(pool[Math.floor(r() * pool.length)], lv, 'e' + i, 1, 'guard'));
}
function defenders(c) { const v = vigor(c); return c.p.map((m, i) => { const u = charUnit(loadout(m), 'e' + i, 1); u.mhp = u.hp = Math.round(u.mhp * v); u.gauge = 30; return u; }); }
function placeSheet(p, o) {
  const g = app.game, d = distance(app.pos, p), ok = near(p), st = g.s.stops[p.id], go = d > 250 && g.today().goal?.id !== p.id && g.today().dest < 3 ? `<button class="btn ghost" data-act="goal" data-id="${p.id}">ここを目的地にする</button>` : '';
  const pref = app.places.index.prefs[p.pref - 1][0], head = `<p class="where">${pref}・${kindName(p)}${'<i class="sz"></i>'.repeat(p.size)}<span>${d < 1e6 ? fmtDist(d) : ''}</span></p>`;
  if (p.kind === 'p') {
    const w = g.parkWait(p.id), n = g.s.parks[p.id]?.[0] || 0;
    return sheet(esc(p.name), `${head}<button class="crystal ${ok && !w ? 'on' : ''}" data-act="park" data-id="${p.id}" ${ok && !w ? '' : 'disabled'}>${icon('bond')}</button><p class="center">${!ok ? `あと${fmtDist(Math.max(10, d - reach(p)))}近づくと、さわれます` : w ? `結晶はお休み中（あと${Math.ceil(w / 60000)}分）` : '結晶をタップ！'}</p><p class="note center">${n ? `${n}回来ました` : 'はじめての公園です'}</p>${go}`, o);
  }
  const c = app.book.get(p.id), mine = c?.k === g.s.id?.pub, ally = c && !mine && c.c === g.s.country, foes = c ? defenders(c) : guardians(p);
  const v = c ? vigor(c) : 1, priv = g.s.home.includes(p.id);
  sheet(esc(p.name), `${head}<div class="hold" style="--c:${c ? COUNTRIES[c.c].color : '#8f86a8'};--l:${c ? COUNTRIES[c.c].light : '#e8e3f2'}"><small>${c ? `${COUNTRIES[c.c].name}　${mine ? 'あなた' : esc(c.n) + ' さん'}の占領` : p.kind === 'm' ? 'モールの奥にひそむボス' : 'この駅の守り手'}</small>
      <div class="guards">${foes.map((u) => `<span>${u.kind === 'char' ? ui.face(u.ref) : `<img class="mob" alt="" src="${ui.enemySrc(u.ref)}">`}<b>${u.name}</b><small>Lv${u.lv}</small></span>`).join('')}</div>${c ? `<small>守り手の元気 ${Math.round(v * 100)}%</small>${ui.bar(v, 1, 'vig')}` : ''}</div>
    <p class="note center">${st?.[1] ? `制覇済み（${st[1]}勝）` : 'まだ制覇していません'}　立ち寄り ${st?.[0] || 0}日</p>
    ${ok ? mine ? '<button class="btn wide big" data-act="regard" data-id="' + p.id + '">いまの3人に守りを入れかえる</button>' : `<button class="btn wide big gold" data-act="fight" data-id="${p.id}">${ally ? '仲間と手合わせする' : 'いどむ'}</button>` : `<p class="center">あと${fmtDist(Math.max(10, d - reach(p)))}近づくと、いどめます</p>`}
    ${ally ? '<p class="note center">同じ国の占領はそのままで、勝てば制覇になります。</p>' : ''}
    ${app.demo || !g.s.online ? '' : `<label class="tg"><span><b>ここの占領は知らせない</b><small>自宅の最寄り駅などに。この端末の中だけに記録します</small></span><input type="checkbox" data-home="${p.id}" ${priv ? 'checked' : ''}><i></i></label>`}${go}`, o);
}
const prize = (r, extra = '') => `<div class="prize">${r.exp ? `<span>経験値 <b>+${r.exp}</b></span>` : ''}${r.gem ? `<span>${icon('bond')}<b>+${r.gem}</b></span>` : ''}${r.shard ? `<span>${icon('spark')}<b>+${r.shard}</b></span>` : ''}${r.potion ? `<span>${icon('potion')}<b>+${r.potion}</b></span>` : ''}${extra}</div>`;

async function fight(o) {
  if (app.busy) return null; app.busy = true; closeSheet(true);
  const s = app.game.s;
  try {
    const r = await runBattle({ allies: app.game.party(), phase: phase(), potions: s.potions, set: s.set, ...o });
    s.potions = r.b.potions; app.game.dirty = true; return r;
  } finally { app.busy = false; audio.music('town'); }
}
async function fightSpawn(sp) {
  const base = Math.max(1, app.game.level() + sp.level), role = sp.kind === 'normal' ? 'normal' : sp.kind, foes = sp.foes.map((f, i) => mobUnit(f, base, 'e' + i, 1, role));
  const r = await fight({ foes, gold: sp.kind === 'gold', title: sp.kind === 'gold' ? 'きらめき個体があらわれた！' : sp.kind === 'big' ? '大物があらわれた！' : `${ENEMIES[sp.foes[0]].name}があらわれた！`, music: 'field' });
  if (r?.result === 'win') { const x = app.game.winMob(sp, foes); toast(prize(x), 'good'); } else if (r?.result === 'lose') toast('まけてしまった... HPは戻っているので、また挑めます');
  tick();
}
async function claim(p) {
  const s = app.game.s; if (!s.id) return;
  const priv = app.demo || !s.online || s.home.includes(p.id);
  const c = await makeClaim(s.id, { place: p.id, name: s.name, country: s.country, party: app.game.snapshot(), prev: app.book.get(p.id)?.t || 0 });
  if (priv) c.priv = true;
  app.book.put(c); await app.store.put([c]);
  if (!priv) app.online?.publish(c);
}
async function fightPlace(p) {
  if (!near(p)) return;
  const c = app.book.get(p.id), ally = c && c.c === app.game.s.country, foes = c ? defenders(c) : guardians(p);
  const r = await fight({ foes, title: p.name.replace(/[<>&]/g, ''), sub: c ? `${COUNTRIES[c.c].name}　${esc(c.n)} さんの守り` : p.kind === 'm' ? 'モールのボス' : '駅の守り手', music: foes[0].boss ? 'boss' : 'danger' });
  if (r?.result === 'win') {
    const a = app.game.winStop(foes), b = app.game.takeStop(p);
    // 戦っている間に同じ国の人が占領していたら、そのまま譲る
    const nowC = app.book.get(p.id), keep = ally || (nowC && nowC.c === app.game.s.country && nowC.k !== app.game.s.id?.pub);
    if (!keep) await claim(p);
    ringAt = null; rangeKey = ''; nearId = '';
    sheet(keep ? '手合わせに勝った！' : '占領した！', `<div class="hero win" style="--c:${COUNTRIES[app.game.s.country].light}"><img alt="" src="img/${charById(app.game.s.order[0]).img}.webp"><div><p class="say">「${charById(app.game.s.order[0]).voice.win}」</p><h3>${esc(p.name)}</h3><p>${b.first ? 'はじめて制覇しました' : '制覇しました'}</p>${prize({ ...b, exp: a.exp })}</div></div><button class="btn wide" data-act="close">とじる</button>`, { fresh: true });
    audio.sfx('unlock');
  } else if (r?.result === 'lose') {
    const g = app.game, lv = Math.max(...foes.map((f) => f.lv || 1)), can = g.s.gems >= GACHA.cost;
    sheet('まけてしまった...', `<div class="hero"><img alt="" src="img/${charById(g.s.order[0]).img}.webp"><div><h3>${esc(p.name)}</h3><p>相手は Lv${lv}、こちらは Lv${g.level()}。HPは戻っているので、いつでも挑み直せます。</p><p class="note">レベルは歩いたりマップの敵を倒すと上がります。${can ? '結晶があるので、泉で装備を増やすのもおすすめです。' : ''}相手の属性に合わせて編成を変えるのも手です。</p></div></div>
      <div class="btns"><button class="btn gold" data-act="fight" data-id="${p.id}">もう一度いどむ</button><button class="btn" data-act="party">編成と装備をみる</button>${can ? '<button class="btn ghost" data-act="gacha">泉へ</button>' : ''}</div>`, { fresh: true });
  }
  app.game.save(); tick();
}
function usePark(p) {
  if (!near(p)) return;
  const r = app.game.visitPark(p); if (!r) return;
  audio.sfx('gather'); audio.sfx('coin'); toast(`${icon('park')}<div><b>${esc(p.name)}</b>${r.first ? '（はじめて！）' : ''}${prize(r)}</div>`, 'good'); placeSheet(p, {}); tick();
}

// ---------- ウォークモード ----------
let walkLog = [];
async function startWalk() {
  if (field.free) toggleFree();
  closeSheet(true); walkMode = { t: Date.now(), d: app.game.today().dist, win: 0, park: 0, gem: app.game.s.gems }; walkLog = [];
  const w = document.createElement('div'); w.id = 'walkmode'; w.innerHTML = '<div class="w-main"></div><ul class="w-log"></ul><p>敵と公園には自動でさわります。画面は見なくて大丈夫。</p><button class="btn ghost big" data-act="walkend">おわる</button>'; document.body.append(w);
  try { lock = await navigator.wakeLock?.request('screen'); } catch { /* 電池節約中など */ }
  drawWalk(); tick();
}
function autoWalk(spots) {
  const g = app.game;
  for (const { p, d } of spots) if (p.kind === 'p' && d <= reach(p) && !g.today().seen.includes(p.id) && !meter.vehicle) { const r = g.visitPark(p); if (r) { walkMode.park++; walkLog.unshift(`${esc(p.name)}の結晶にさわった`); audio.sfx('gather'); break; } }
  const sp = app.spawns.find((s) => distance(app.pos, s) <= SPAWN_REACH);
  if (sp && Date.now() - (walkMode.last || 0) > 4000) {
    walkMode.last = Date.now();
    const lv = Math.max(1, g.level() + sp.level), foes = sp.foes.map((f, i) => mobUnit(f, lv, 'e' + i, 1, sp.kind)), b = createBattle(g.party(), foes);
    if (autoBattle(b) === 'win') { const r = g.winMob(sp, foes); walkMode.win++; walkLog.unshift(`${foes[0].name}${foes.length > 1 ? 'たち' : ''}に勝った（経験値+${r.exp}）`); audio.sfx('kill'); } else { g.kill(sp.id, sp.until); walkLog.unshift(`${foes[0].name}から逃げた`); }
  }
  walkLog.length = Math.min(walkLog.length, 5); drawWalk();
}
function drawWalk() {
  const w = $('#walkmode'); if (!w) return; const d = app.game.today().dist - walkMode.d, lead = charById(app.game.s.order[0]);
  $('.w-main', w).innerHTML = `<img alt="" src="img/${lead.img}.webp"><b>${(d / 1000).toFixed(2)}<small>km</small></b><span>${Math.floor((Date.now() - walkMode.t) / 60000)}分　たおした ${walkMode.win}組　公園 ${walkMode.park}　結晶 +${Math.max(0, app.game.s.gems - walkMode.gem)}</span>${app.game.today().goal ? `<em>${esc(app.game.today().goal.name)}まで ${fmtDist(app.goalDistance())}</em>` : ''}`;
  $('.w-log', w).innerHTML = walkLog.map((x) => `<li>${x}</li>`).join('');
}
function endWalk() { walkMode = null; $('#walkmode')?.remove(); lock?.release?.().catch(() => {}); lock = null; app.game.save(); tick(); }

// ---------- オンライン ----------
function goOnline(on) {
  app.game.s.online = on;
  if (!on) { app.online?.stop(); ui.hud(app); return; }
  if (typeof window.Peer !== 'function') { toast('通信の部品を読み込めませんでした', 'bad'); return; }
  app.online ??= new Online(app.book, {
    status: () => { if (app.game) ui.hud(app); },
    claims: async (fresh) => {
      await app.store.put(fresh.map((f) => f.claim));
      const me = app.game.s.id?.pub, lost = fresh.filter((f) => f.old?.k === me && f.claim.k !== me);
      for (const f of lost.slice(0, 3)) toast(`${ui.flag(f.claim.c)}<div><b>${esc(app.game.s.stops[f.claim.s]?.[3] || '駅')}</b>が${esc(f.claim.n)}さん（${COUNTRIES[f.claim.c].name}）に奪われた！</div>`, 'bad');
      if (lost.length > 3) toast(`ほかに${lost.length - 3}か所が奪われた`, 'bad');
      if (lost.length) audio.sfx('alert');
      ringAt = null; rangeKey = ''; nearId = ''; tick();
    },
  });
  app.online.start();
}

// ---------- ボタン ----------
function toggleFree() { field.setFree(!field.free); document.body.classList.toggle('free', field.free); $('#b-free').innerHTML = icon(field.free ? 'paw' : 'map'); if (field.free) freeView(); else { ringAt = null; rangeKey = ''; } nearId = '-'; tick(); }
function setGoal(p) { app.game.today().goal = { id: p.id, kind: p.kind, size: p.size, lon: p.lon, lat: p.lat, name: p.name, from: Math.round(distance(app.pos, p)) }; app.game.dirty = true; closeSheet(); if (field.free) toggleFree(); toast(`${icon('comet')}<div>目的地を<b>${esc(p.name)}</b>にした</div>`); tick(); }
function exportSave() {
  app.game.save(true); const blob = new Blob([JSON.stringify({ app: 'tencho-walk', demo: app.demo, save: app.game.s })], { type: 'application/json' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `tencho-walk-${app.game.today().k}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function importSave() {
  const f = document.createElement('input'); f.type = 'file'; f.accept = 'application/json,.json';
  f.onchange = async () => { try { const j = JSON.parse(await f.files[0].text()); if (j.app !== 'tencho-walk' || !j.save) throw new Error(); if (!confirm('いまのセーブを、読み込んだ内容で置きかえます。よいですか？')) return; localStorage.setItem(saveKey(app.demo), JSON.stringify(j.save)); app.game.dirty = false; app.game.save = () => true; location.reload(); } catch { toast('このゲームのセーブではないようです', 'bad'); } };
  f.click();
}
const restart = (to) => { app.game.save(true); app.game.save = () => true; sessionStorage.setItem('tw-open', to); location.reload(); };
const ACT = {
  close: () => closeSheet(), party: () => ui.partyPage(app), chara: (d) => ui.partyPage(app, +d.id), gacha: () => ui.gachaPage(app), missions: () => ui.missionPage(app), stamps: () => ui.stampPage(app), pref: (d) => ui.stampPage(app, +d.id),
  menu: () => ui.menuPage(app), war: () => ui.warPage(app), zukan: () => ui.zukanPage(app), help: () => ui.helpPage(), settings: () => ui.settingsPage(app),
  slot: (d) => ui.gearPage(app, +d.id, d.k), equip: (d) => { app.game.equip(+d.id, d.k, d.u ? +d.u : null); audio.sfx('click'); ui.gearPage(app, +d.id, d.k); }, enhance: (d) => { if (app.game.enhance(+d.u)) audio.sfx('levelup'); ui.gearPage(app, +d.id, d.k); },
  lead: (d) => { const o = app.game.s.order; o.splice(o.indexOf(+d.id), 1); o.unshift(+d.id); app.game.dirty = true; toast(`${ui.face(+d.id)}<div>「${charById(+d.id).voice.hello}」</div>`); ui.partyPage(app); ui.hud(app); },
  team: () => ui.teamPage(app), pick: (d) => { audio.sfx('click'); ui.teamPage(app, +d.id); },
  teamok: () => { if (app.game.setTeam(ui.teamPicks())) { const c = app.game.s.order[0]; audio.sfx('grant'); toast(`${ui.face(c)}<div>「${charById(c).voice.hello}」</div>`); app.game.save(); ui.partyPage(app); ui.hud(app); } },
  autoequip: () => { app.game.autoEquip(); audio.sfx('grant'); toast('さいきょう装備にした'); ui.partyPage(app); },
  pull: (d) => { const r = app.game.pull(+d.n); if (r) { audio.sfx('unlock'); ui.gachaPage(app, r); ui.hud(app); } },
  claim: (d) => { const r = app.game.claimMission(+d.i); if (r) { audio.sfx('coin'); toast(`${ui.gem('+' + r.gem)}${r.all ? ` 3つ達成のごほうび ${ui.gem('+' + r.all)}` : ''}`, 'good'); } ui.missionPage(app); ui.hud(app); },
  held: () => { const n = app.game.heldReward(app.myClaims().length); if (n) { toast(`貢ぎもの ${ui.gem('+' + n)}`, 'good'); audio.sfx('coin'); } ui.warPage(app); ui.hud(app); },
  goal: (d) => setGoal(app.places.byId.get(d.id)), ungoal: () => { app.game.today().goal = null; app.game.dirty = true; goalChip(); ui.missionPage(app); },
  place: (d) => placeSheet(app.places.byId.get(d.id)), park: (d) => usePark(app.places.byId.get(d.id)), fight: (d) => fightPlace(app.places.byId.get(d.id)),
  regard: async (d) => { const p = app.places.byId.get(d.id); if (near(p)) { await claim(p); toast('守りを入れかえた。元気も回復！', 'good'); audio.sfx('grant'); placeSheet(p, {}); } },
  free: toggleFree, north: () => { field.bearing = 0; field.look(); }, walkmode: startWalk, walkend: endWalk,
  retry: () => { gps.stop(); gps.start(); }, todemo: () => restart('demo'), switch: () => restart(app.demo ? 'play' : 'demo'), export: exportSave, import: importSave,
  wipe: () => { if (confirm(`${app.demo ? 'おためし散歩の' : ''}セーブをすべて消します。元には戻せません。よいですか？`)) { localStorage.removeItem(saveKey(app.demo)); app.game.save = () => true; location.reload(); } },
};
document.addEventListener('click', (e) => { audio.unlock(); const b = e.target.closest('[data-act]'); if (!b || b.disabled || app.busy) return; if (b.closest('#dock,#me,.grid')) audio.sfx('click'); ACT[b.dataset.act]?.(b.dataset); });
document.addEventListener('change', (e) => {
  const k = e.target.dataset?.set, v = e.target.dataset?.vol, h = e.target.dataset?.home;
  if (k === 'online') { goOnline(e.target.checked); ui.settingsPage(app); } else if (k) app.game.s.set[k] = e.target.checked;
  if (v) app.game.s.set[v] = +e.target.value;
  if (h) { app.game.s.home = app.game.s.home.filter((x) => x !== h); if (e.target.checked) app.game.s.home.push(h); }
  if (k || v || h) { audio.applySettings(app.game.s.set); app.game.save(true); }
});
$('#shade').addEventListener('click', () => closeSheet());
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
document.addEventListener('visibilitychange', async () => {
  audio.setHidden(document.hidden); app.online?.net.setHidden(document.hidden); app.game?.save();
  if (!document.hidden) { if (walkMode) { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* */ } } if (gps && !app.demo && app.game) { gps.stop(); gps.start(); } tick(); }
});
addEventListener('pagehide', () => app.game?.save());
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

titleScreen();
const reopen = sessionStorage.getItem('tw-open'); sessionStorage.removeItem('tw-open');
if (reopen) begin(reopen === 'demo');
