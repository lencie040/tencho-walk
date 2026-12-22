// 画面の部品（シート・トースト・各メニュー）。状態は main.js の app から読む
import { COUNTRIES, ELEMENTS, ENEMIES, GACHA, GEAR, MAX_GEAR_LV, MAX_LV, charById, expNeed, gearById, gearCost, gearPower, TEAM } from './data.js';
import { MILES } from './game.js';
import { distance, fmtDist } from './geo.js';
import { icon } from './icons.js';
import { audio } from './audio.js';
import { enemyImg } from './battle-ui.js';
import { cleanText, vigor } from './claims.js';

export const $ = (q, r = document) => r.querySelector(q);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const face = (id) => `<img class="face" alt="${charById(id).short}" src="img/${charById(id).img}f.webp">`;
const el = (list) => list.map((e) => `<i class="el" style="--c:${ELEMENTS[e].color}">${e}</i>`).join('');
const stars = (n) => `<span class="stars s${n}">${'★'.repeat(n)}</span>`;
const bar = (v, max, cls = '') => `<span class="bar ${cls}"><i style="width:${Math.min(100, (v / max) * 100)}%"></i></span>`;
export const gem = (n) => `<span class="cost">${icon('bond')}${n}</span>`;
export const shard = (n) => `<span class="cost">${icon('spark')}${n}</span>`;
export const flag = (c) => `<i class="flag" style="--c:${COUNTRIES[c]?.color || '#a79fbd'}"></i>`;

export function toast(html, cls = '') {
  const t = document.createElement('div'); t.className = 'toast ' + cls; t.innerHTML = html; $('#toasts').append(t);
  while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 3400);
}
let onClose = null;
export function sheet(title, html, o = {}) {
  const s = $('#sheet'), fresh = s.hidden || o.fresh;
  s.className = o.cls || ''; s.innerHTML = `<header><h2>${title}</h2><button class="x" data-act="close" aria-label="とじる">${icon('close')}</button></header><div class="body">${html}</div>`;
  s.hidden = $('#shade').hidden = false; onClose = o.onClose || null;
  if (fresh) { s.classList.add('in'); audio.sfx('open'); } else if (o.keep != null) $('.body', s).scrollTop = o.keep;
}
export function closeSheet(quiet) { const s = $('#sheet'); if (s.hidden) return; s.hidden = $('#shade').hidden = true; if (!quiet) audio.sfx('close'); const f = onClose; onClose = null; f?.(); }
export const sheetOpen = () => !$('#sheet').hidden;
export const scrollPos = () => $('#sheet .body')?.scrollTop || 0;

// ---- 地図の上の表示 ----
export function hud(app) {
  const g = app.game, s = g.s, d = g.today(), lv = g.level(), lead = s.members[s.order[0]];
  const next = MILES[d.mile], prev = d.mile ? MILES[d.mile - 1][0] : 0, ready = g.missions().filter((m) => m.done && !m.got).length;
  $('#me').innerHTML = `${face(s.order[0])}<span><b>${esc(s.name || 'たびびと')}</b><small>${flag(s.country)}Lv${lv}</small>${bar(lead.exp, expNeed(lead.lv), 'xp')}</span>`;
  $('#me').style.setProperty('--c', COUNTRIES[s.country]?.color || '#888');
  $('#gems').innerHTML = `${icon('bond')}<b>${s.gems}</b>`;
  $('#net').innerHTML = app.demo ? '<i class="dot demo"></i>おためし' : s.online ? `<i class="dot ${app.online?.linked ? 'on' : ''}"></i>${app.online?.linked ? `${app.online.people}人` : 'ひとり'}` : '<i class="dot"></i>オフライン';
  $('#walk').innerHTML = `<b>${fmtKm(d.dist)}</b><span class="bar"><i style="width:${next ? ((d.dist - prev) / (next[0] - prev)) * 100 : 100}%"></i></span><small>${next ? `あと${fmtDist(next[0] - d.dist)}で ${icon('bond')}${next[1]}` : 'きょうの節目はぜんぶ達成！'}</small>${ready ? `<em>${ready}</em>` : ''}`;
  const dock = [['party', 'chara', 'なかま'], ['gacha', 'charm', '泉'], ['missions', 'journal', 'おでかけ', ready], ['stamps', 'medal', '制覇帳'], ['menu', 'settings', 'メニュー']];
  const h = dock.map(([a, i, n, c]) => `<button data-act="${a}">${icon(i)}<span>${n}</span>${c ? `<em>${c}</em>` : ''}</button>`).join('');
  if ($('#dock').dataset.h !== String(ready)) { $('#dock').innerHTML = h; $('#dock').dataset.h = String(ready); }
}
const fmtKm = (m) => `${(m / 1000).toFixed(2)}<small>km</small>`;

// ---- なかま ----
export function partyPage(app, id) {
  const g = app.game, s = g.s;
  if (!id) {
    const n = g.team().length, row = (list, from) => `<div class="cards">${list.map((c, i) => memberCard(g, c, `data-act="chara" data-id="${c}"`, from + i === 0 ? '<em>先頭</em>' : '')).join('')}</div>`;
    return sheet('なかま', `<h3>出撃する${n}人</h3>${row(s.order.slice(0, n), 0)}<button class="btn wide gold" data-act="team">編成をかえる</button>
      ${s.order.length > n ? `<h3>控え</h3>${row(s.order.slice(n), n)}` : ''}<button class="btn wide ghost" data-act="autoequip">さいきょう装備にする</button><p class="note">歩いた経験値は全員に入ります。バトルの経験値は、控えには半分入ります。</p>`);
  }
  const m = s.members[id], ch = charById(id), slot = (k, name) => { const x = s.gear.find((y) => y.u === m[k]); return `<button class="slot" data-act="slot" data-id="${id}" data-k="${k}"><small>${name}</small>${x ? gearLine(x) : '<b>そうびなし</b>'}</button>`; };
  const u = g.unitOf(id), k = ch.kit, inTeam = g.team().includes(id);
  sheet(ch.name, `<div class="hero" style="--c:${COUNTRIES.find((x) => x.name === ch.country).light}"><img alt="" src="img/${ch.img}.webp"><div><span class="rank">${ch.rank}</span> ${el(ch.el)}<p>${ch.country}</p><p><b class="lv">Lv${m.lv}</b>${m.lv < MAX_LV ? `<small>つぎまで ${Math.ceil(expNeed(m.lv) - m.exp)}</small>${bar(m.exp, expNeed(m.lv), 'xp')}` : ''}</p>
    <dl><dt>体力</dt><dd>${u.mhp}</dd><dt>MP</dt><dd>${u.mmp}</dd><dt>攻撃</dt><dd>${Math.round(u.atk * u.g)}</dd><dt>防御</dt><dd>${Math.round(u.def * u.g)}</dd><dt>素早さ</dt><dd>${u.spd}</dd><dt>コミュ力</dt><dd>${u.com}</dd></dl></div></div>
    <div class="slots">${slot('w', '武器')}${slot('a', '防具')}</div>
    <ul class="skills">${[['アクティブ', k.active], ['パッシブ', k.passive], ['スペシャル', k.special], ['専用武器', k.weapon]].filter((x) => x[1]).map(([t, x]) => `<li><small>${t}</small><b>「${x.name}」</b><p>${x.text}</p></li>`).join('')}</ul>
    <div class="row">${s.order[0] === id ? '' : inTeam ? `<button class="btn" data-act="lead" data-id="${id}">先頭にする</button>` : `<button class="btn" data-act="team">出撃メンバーに入れる</button>`}<button class="btn ghost" data-act="party">一覧へ</button></div>`);
}
function memberCard(g, c, attr, badge = '', cls = '') {
  const m = g.s.members[c], ch = charById(c);
  return `<button class="ccard ${cls}" ${attr} style="--c:${COUNTRIES.find((x) => x.name === ch.country).color}"><img class="full" alt="" src="img/${ch.img}.webp"><span class="rank">${ch.rank}</span><b>${ch.short}</b><span class="els">${el(ch.el)}</span><small>Lv${m.lv}　強さ ${g.power(c)}</small>${badge}</button>`;
}
// 出撃メンバーを選ぶ。押した順に並び、1人目が先頭
let picks = [];
export function teamPage(app, tap) {
  const g = app.game, s = g.s, max = Math.min(TEAM, s.order.length);
  if (tap == null) picks = g.team(); else if (picks.includes(tap)) picks = picks.filter((x) => x !== tap); else if (picks.length < max) picks.push(tap);
  const left = max - picks.length;
  sheet('編成', `<p class="note">出撃する${max}人を選びます。押した順に並び、1人目が先頭（地図で操作するキャラ）です。もう一度押すと外れます。</p>
    <div class="cards">${[...s.order].sort((a, b) => a - b).map((c) => { const i = picks.indexOf(c); return memberCard(g, c, `data-act="pick" data-id="${c}" aria-pressed="${i >= 0}"`, i >= 0 ? `<em class="no">${i + 1}</em>` : '', i >= 0 ? 'on' : left ? '' : 'off'); }).join('')}</div>
    <div class="btns"><button class="btn ghost" data-act="party">やめる</button><button class="btn gold" data-act="teamok" ${left ? 'disabled' : ''}>${left ? `あと${left}人えらぶ` : `この${max}人で出撃`}</button></div>`, { keep: tap == null ? 0 : scrollPos() });
}
export const teamPicks = () => picks;
function gearLine(x) { const d = gearById(x.id), k = gearPower(d, x.lv, x.plus), v = [d.atk && `攻撃+${Math.round(d.atk * k)}`, d.def && `防御+${Math.round(d.def * k)}`, d.hp && `体力+${Math.round(d.hp * k)}`, d.spd && `素早さ+${d.spd}`].filter(Boolean).join('　'); return `<b>${d.name}${x.plus ? `<i class="plus">+${x.plus}</i>` : ''}</b>${stars(d.star)}<small>Lv${x.lv}　${v}</small>${d.skill ? `<small>${el([d.el])}${d.skill.name}（MP${d.skill.mp}・${d.skill.target === 'all' ? '全体' : '1体'}・威力${d.skill.power}）</small>` : ''}`; }
export function gearPage(app, id, k) {
  const s = app.game.s, list = s.gear.filter((g) => gearById(g.id).kind === k).sort((a, b) => gearById(b.id).star - gearById(a.id).star || b.lv - a.lv), who = Object.fromEntries(Object.entries(s.members).filter(([, m]) => m[k]).map(([c, m]) => [m[k], +c]));
  sheet(`${charById(id).short}の${k === 'w' ? '武器' : '防具'}`, `<p class="note">強化には ${shard('')} 星のかけらを使います。いま <b>${s.shards}</b></p>${list.length ? `<ul class="gear">${list.map((x) => { const c = gearCost(gearById(x.id), x.lv), max = x.lv >= MAX_GEAR_LV; return `<li class="s${gearById(x.id).star}">${who[x.u] ? face(who[x.u]) : ''}<div>${gearLine(x)}</div><div class="ops">${who[x.u] === id ? `<button class="btn sm ghost" data-act="equip" data-id="${id}" data-k="${k}" data-u="">はずす</button>` : `<button class="btn sm" data-act="equip" data-id="${id}" data-k="${k}" data-u="${x.u}">そうび</button>`}<button class="btn sm gold" data-act="enhance" data-id="${id}" data-k="${k}" data-u="${x.u}" ${max || s.shards < c ? 'disabled' : ''}>${max ? '最大' : `強化 ${shard(c)}`}</button></div></li>`; }).join('')}</ul>` : '<p class="empty">まだありません。「泉」で手に入ります。</p>'}<button class="btn ghost" data-act="chara" data-id="${id}">もどる</button>`, { keep: scrollPos() });
}

// ---- 祈りの泉（装備ガチャ。課金なし） ----
export function gachaPage(app, res) {
  const s = app.game.s;
  const got = res && `<div class="pulls">${res.map((r, i) => { const d = gearById(r.id); return `<div class="pull s${d.star}" style="--i:${i}">${icon(d.kind === 'w' ? { 氷: 'snow', 電: 'bolt', 闇: 'moon', 光: 'comet', 草: 'herb', 火: 'fire', 飛: 'wing', 水: 'water' }[d.el] : 'charm')}${stars(d.star)}<b>${d.name}</b><small>${r.fresh ? 'NEW' : r.shard ? `星のかけら+${r.shard}` : `+${r.plus}に成長`}</small></div>`; }).join('')}</div>`;
  sheet('祈りの泉', `${got || `<div class="spring"><img alt="" src="img/0001.webp"><p>歩いて集めた <b>絆の結晶</b> を泉に投げると、装備が浮かんできます。</p></div>`}
    <div class="row"><button class="btn big" data-act="pull" data-n="1" ${s.gems < GACHA.cost ? 'disabled' : ''}>1回 ${gem(GACHA.cost)}</button><button class="btn big gold" data-act="pull" data-n="10" ${s.gems < GACHA.ten ? 'disabled' : ''}>10回 ${gem(GACHA.ten)}</button></div>
    <p class="note">もっている結晶 <b>${s.gems}</b>　／　★5確定まであと <b>${GACHA.pity - s.pity}回</b><br>★5 ${GACHA.rate[5] * 100}%・★4 ${GACHA.rate[4] * 100}%・★3 ${GACHA.rate[3] * 100}%（同じ★の中では同じ確率）。10回まとめると★4以上が1つ以上出ます。同じ装備は＋5まで成長し、そのあとは星のかけらになります。お金を使う要素はありません。</p>
    <p class="note">集めた装備 ${s.gear.length}／${GEAR.length}</p>`, { fresh: !!res });
}

// ---- おでかけ ----
export function missionPage(app) {
  const g = app.game, d = g.today(), s = g.s, ms = g.missions(), goal = d.goal;
  sheet('おでかけ', `<div class="today"><div><small>きょう</small><b>${fmtKm(d.dist)}</b></div><div><small>ぜんぶで</small><b>${fmtKm(s.dist)}</b></div><div><small>連続おでかけ</small><b>${s.streak.n}<small>日</small></b></div></div>
    <ol class="miles">${MILES.map(([m, n], i) => `<li class="${i < d.mile ? 'done' : ''}"><b>${m / 1000}km</b><small>${icon('bond')}${n}</small></li>`).join('')}</ol>
    <h3>きょうのおねがい</h3><ul class="missions">${ms.map((m) => `<li class="${m.got ? 'got' : ''}"><div><b>${m.text}</b>${bar(m.now, m.n)}<small>${m.n >= 500 ? `${fmtDist(m.now)} / ${fmtDist(m.n)}` : `${m.now} / ${m.n}`}</small></div>${m.got ? '<span class="ok">達成</span>' : `<button class="btn sm gold" data-act="claim" data-i="${m.i}" ${m.done ? '' : 'disabled'}>${gem(m.gem)}</button>`}</li>`).join('')}</ul><p class="note">3つそろえると、さらに ${gem(100)}</p>
    <h3>きょうの目的地<small>あと${Math.max(0, 3 - d.dest)}回</small></h3>
    ${goal ? `<div class="place"><b>${esc(goal.name)}</b><small>${app.pos ? `あと${fmtDist(app.goalDistance())}` : ''}</small><button class="btn sm ghost" data-act="ungoal">やめる</button></div>` : d.dest >= 3 ? '<p class="empty">きょうの分は全部めぐりました。おつかれさま！</p>' : (app.suggest().map((p) => `<button class="place" data-act="goal" data-id="${p.id}">${icon({ s: 'train', m: 'shop', p: 'park' }[p.kind])}<b>${esc(p.name)}</b><small>${fmtDist(p.d)}・${p.fresh ? 'はじめて' : '行ったことがある'}</small><span>ここへ行く</span></button>`).join('') || '<p class="empty">近くに候補が見つかりません。地図が読み込まれてから開いてください。</p>')}
    <p class="note">まわりに注意して、立ち入りできない場所や夜道は無理をしないでください。</p>`);
}

// ---- 制覇帳 ----
export async function stampPage(app, code) {
  const s = app.game.s, idx = app.places.index;
  if (!idx) { sheet('制覇帳', '<p class="empty">場所のデータを読み込めていません。電波のよい所で開き直してください。</p>'); return; }
  const won = {}; for (const [id, e] of Object.entries(s.stops)) if (e[1]) { const w = (won[e[2]] ??= { s: 0, m: 0 }); w[id[0]]++; }
  if (!code) {
    const all = Object.values(won).reduce((n, w) => n + w.s + w.m, 0);
    sheet('制覇帳', `<div class="today"><div><small>制覇した駅・モール</small><b>${all}</b></div><div><small>めぐった公園</small><b>${Object.keys(s.parks).length}</b></div><div><small>歩いたマス</small><b>${app.game.cells.size}</b></div></div>
      <ul class="prefs">${idx.prefs.map(([n, a, b], i) => [n, a, b, i + 1, won[i + 1] || { s: 0, m: 0 }]).sort((x, y) => y[4].s + y[4].m - x[4].s - x[4].m || x[3] - y[3]).map(([n, a, b, c, w]) => `<li><button data-act="pref" data-id="${c}"><b>${n}</b><span>駅 ${w.s}/${a}　モール ${w.m}/${b}</span>${bar(w.s + w.m, a + b, 'gold')}</button></li>`).join('')}</ul>
      <p class="note">全国の駅 ${idx.total.s.toLocaleString()}・モール ${idx.total.m.toLocaleString()}・公園 ${idx.total.p.toLocaleString()}（${idx.date} 更新）</p>`);
    return;
  }
  sheet(idx.prefs[code - 1][0], '<p class="empty">読み込み中…</p>');
  try {
    const d = await app.places.pref(code), rank = (p) => { const e = s.stops[p.id]; return e?.[1] ? 0 : e ? 1 : 2; }, near = (l) => l.map((p) => [rank(p), app.pos ? distance(app.pos, p) : 0, p]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]), row = (p) => { const e = s.stops[p.id]; return `<li class="${e?.[1] ? 'won' : e ? 'been' : ''}">${esc(p.name)}</li>`; };
    sheet(idx.prefs[code - 1][0], `<button class="btn sm ghost" data-act="stamps">一覧へ</button><p class="note"><i class="k won"></i>制覇　<i class="k been"></i>立ち寄り　<i class="k"></i>まだ（近い順）</p>${[['駅', near(d.s)], ['モール', near(d.m)]].map(([t, l]) => `<h3>${t}<small>${l.filter((p) => s.stops[p.id]?.[1]).length} / ${l.length}</small></h3><ul class="chips">${l.map(row).join('')}</ul>`).join('')}`, { cls: 'tall' });
  } catch { sheet('制覇帳', '<p class="empty">読み込めませんでした。電波のよい所でもう一度開いてください。</p>'); }
}

// ---- 勢力図・図鑑・メニュー ----
export function warPage(app) {
  const list = app.book.list(), n = COUNTRIES.map((_, i) => list.filter((c) => c.c === i).length), max = Math.max(1, ...n), mine = app.myClaims();
  sheet('勢力図', `<p class="note">この端末に届いている占領の記録です。占領は2週間で元の守り手に戻ります。</p><ul class="war">${COUNTRIES.map((c, i) => `<li style="--c:${c.color}"><b>${c.name}</b>${bar(n[i], max, 'war')}<span>${n[i]}か所</span></li>`).join('')}</ul>
    <h3>あなたの占領<small>${mine.length}か所</small></h3>${mine.length ? `<button class="btn wide gold" data-act="held" ${app.game.today().held ? 'disabled' : ''}>${app.game.today().held ? 'きょうの貢ぎものは受け取りました' : `きょうの貢ぎものを受け取る ${gem(Math.min(100, mine.length * 5))}`}</button><ul class="missions">${mine.map((c) => `<li><div><b>${esc(app.game.s.stops[c.s]?.[3] || '駅')}</b>${bar(vigor(c), 1, 'vig')}<small>守り手の元気 ${Math.round(vigor(c) * 100)}%${c.priv ? '・知らせていない' : ''}</small></div></li>`).join('')}</ul>` : '<p class="empty">駅やモールの守り手に勝つと、あなたの国のものになります。</p>'}`);
}
export function zukanPage(app) {
  const z = app.game.s.zukan, all = Object.keys(ENEMIES);
  sheet('いきもの図鑑', `<p class="note">見つけた数 ${all.filter((k) => z[k]).length}／${all.length}</p><div class="zukan">${all.map((k) => `<div class="${z[k] ? '' : 'yet'}"><img alt="" src="${enemyImg(k)}"><b>${z[k] ? ENEMIES[k].name : '？？？'}</b><small>${z[k] ? `${el(ENEMIES[k].el)} ${z[k]}体` : ENEMIES[k].when === 'night' ? '夜に出やすい' : ENEMIES[k].boss ? 'モールの奥に…' : ENEMIES[k].near === 'park' ? '公園の近く' : ENEMIES[k].near === 'station' ? '駅の近く' : ''}</small></div>`).join('')}</div>`, { cls: 'tall' });
}
export function menuPage(app) {
  sheet('メニュー', `<div class="grid">${[['war', 'comet', '勢力図'], ['zukan', 'paw', '図鑑'], ['help', 'help', 'あそびかた'], ['settings', 'settings', 'せってい']].map(([a, i, n]) => `<button data-act="${a}">${icon(i)}<b>${n}</b></button>`).join('')}</div>`);
}
export function settingsPage(app) {
  const s = app.game.s, t = (k, name, note, on) => `<label class="tg"><span><b>${name}</b><small>${note}</small></span><input type="checkbox" data-set="${k}" ${on ? 'checked' : ''}><i></i></label>`;
  sheet('せってい', `<label class="field"><b>なまえ</b><input id="f-name" maxlength="12" value="${esc(s.name)}" autocomplete="off"></label>
    ${app.demo ? '<p class="note">おためし散歩では、オンラインの取り合いは使えません。</p>' : t('online', 'みんなで取り合う', app.online?.on ? `いま：${esc(app.online.text || '')}` : 'ほかの人と占領の記録を交換します', s.online)}
    ${t('mute', '音を消す', '効果音とBGM', s.set.mute)}<label class="field"><b>BGM</b><input type="range" min="0" max="1" step="0.05" value="${s.set.bgm}" data-vol="bgm"></label><label class="field"><b>効果音</b><input type="range" min="0" max="1" step="0.05" value="${s.set.sfx}" data-vol="sfx"></label>
    ${t('eco', '省エネ', '画面のなめらかさを下げて電池を節約', s.set.eco)}
    <h3>セーブ</h3><p class="note">セーブはこのブラウザの中だけにあります。機種変更やブラウザのデータ消去にそなえて、ときどき書き出してください。</p>
    <div class="row"><button class="btn sm" data-act="export">書き出す</button><button class="btn sm ghost" data-act="import">読み込む</button></div>
    <h3>あそぶモード</h3><div class="row"><button class="btn sm ghost" data-act="switch">${app.demo ? 'ほんとうの散歩にもどる' : 'おためし散歩（家やPC用）'}</button><button class="btn sm danger" data-act="wipe">このセーブを消す</button></div>
    <h3>データについて</h3><p class="note">現在地はこの端末の中だけで使います。ただし、地図を表示するために近くの地図データを OpenFreeMap から取得します。取得した地図は30日間この端末に保存します（保存済み ${app.tileStats.hit}回／取得 ${app.tileStats.net}回）。駅・モール・公園は OpenStreetMap をもとに毎月更新しています${app.places.index ? `（${app.places.index.date} 更新）` : ''}。<br>© OpenStreetMap contributors（ODbL）</p>`);
  $('#f-name').onchange = (e) => { s.name = cleanText(e.target.value, 12) || 'たびびと'; app.game.save(true); hud(app); };
}
export function helpPage() {
  sheet('あそびかた', `<ul class="help">
    <li>${icon('paw')}<div><b>歩くと強くなる</b><p>距離に応じて経験値、節目で絆の結晶がもらえます。画面を閉じて歩いた分も、次に開いたとき直線距離で数えます（乗り物は数えません）。</p></div></li>
    <li>${icon('park')}<div><b>公園の結晶</b><p>近づいてタップすると、絆の結晶や薬が手に入ります。5分たつとまた使えます。</p></div></li>
    <li>${icon('train')}<div><b>駅の浮島とモールの城</b><p>守り手に勝つと制覇です。オンラインなら、ほかの人が占領した場所を奪い合えます。</p></div></li>
    <li>${icon('sword')}<div><b>バトル</b><p>5人の中から3人を選んで出撃します。オートでもコマンドでも戦えます。属性の相性で1.5倍。スペシャルはゲージが100%で使えます。</p></div></li>
    <li>${icon('moon')}<div><b>ウォークモード</b><p>近くの敵や公園に自動でさわります。画面を見ずに歩けるので、散歩中はこれがおすすめです。</p></div></li></ul>
    <p class="note warn">歩きながら画面を見つめないでください。運転中は遊ばないでください。線路・私有地・閉園した公園には入らないでください。</p>`);
}
export { face, bar, enemyImg as enemySrc };
