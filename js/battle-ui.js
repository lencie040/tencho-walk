// 戦闘の画面。計算は battle.js、ここは見せ方と操作だけ
import { autoCommand, canUse, createBattle, living, resolveTurn, unit, useWeapon } from './battle.js';
import { ELEMENTS, ENEMIES, charById } from './data.js';
import { enemyTexture } from './sprites.js';
import { audio } from './audio.js';

const faces = new Map();
export function enemyImg(id, gold) { const k = id + (gold ? '!' : ''); if (!faces.has(k)) faces.set(k, enemyTexture(id, ENEMIES[id], gold).image.toDataURL()); return faces.get(k); }
const imgOf = (u, gold) => (u.kind === 'mob' ? enemyImg(u.ref, gold) : `img/${charById(u.ref).img}.webp`);
export const elTag = (el) => el.map((e) => `<i class="el" style="--c:${ELEMENTS[e].color}">${e}</i>`).join('');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// 技の演出（キャンバスに粒をちらす）
class Sparks {
  constructor(cv) { this.cv = cv; this.g = cv.getContext('2d'); this.list = []; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.fit(); this.run = true; const loop = () => { if (!this.run) return; this.draw(); requestAnimationFrame(loop); }; loop(); }
  fit() { const r = this.cv.getBoundingClientRect(), k = Math.min(2, devicePixelRatio); this.cv.width = r.width * k; this.cv.height = r.height * k; this.g.setTransform(k, 0, 0, k, 0, 0); this.w = r.width; this.h = r.height; }
  add(o) { if (this.list.length < 260) this.list.push({ a: 0, vx: 0, vy: 0, g: 0, life: 0.6, s: 8, rot: 0, vr: 0, ...o }); }
  burst(kind, x, y, color) {
    const n = this.calm ? 4 : 16;
    for (let i = 0; i < n; i++) { const t = Math.random() * 6.28, v = 60 + Math.random() * 190; this.add({ kind: kind === 'leaf' ? 'leaf' : kind === 'bolt' ? 'line' : 'star', x, y, vx: Math.cos(t) * v, vy: Math.sin(t) * v, g: 160, color, s: 5 + Math.random() * 8, vr: 6, life: 0.4 + Math.random() * 0.35 }); }
    if (kind === 'bolt') this.add({ kind: 'bolt', x, y, color: '#ffe04a', life: 0.28 });
    if (kind === 'moon' || kind === 'wave') this.add({ kind: 'ring', x, y, color, life: 0.5 });
  }
  train(y) { if (!this.calm) this.add({ kind: 'train', x: -260, y, vx: this.w * 1.9 + 300, life: 0.85, a: 0 }); }
  draw() {
    const g = this.g, now = performance.now() / 1000, dt = Math.min(0.05, now - (this.t || now)); this.t = now;
    g.clearRect(0, 0, this.w, this.h);
    this.list = this.list.filter((p) => (p.a += dt) < p.life);
    for (const p of this.list) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.rot += p.vr * dt; const k = 1 - p.a / p.life;
      g.save(); g.translate(p.x, p.y); g.globalAlpha = Math.min(1, k * 1.6); g.fillStyle = g.strokeStyle = p.color || '#fff';
      if (p.kind === 'star') { g.rotate(p.rot); g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? p.s * 0.38 : p.s; g.lineTo(Math.cos(i * 0.785) * r, Math.sin(i * 0.785) * r); } g.fill(); }
      else if (p.kind === 'leaf') { g.rotate(p.rot); g.beginPath(); g.ellipse(0, 0, p.s, p.s * 0.45, 0, 0, 6.3); g.fill(); }
      else if (p.kind === 'line') { g.rotate(p.rot); g.fillRect(-p.s, -1.5, p.s * 2, 3); }
      else if (p.kind === 'ring') { g.lineWidth = 10 * k; g.beginPath(); g.arc(0, 0, 20 + (1 - k) * 110, 0, 6.3); g.stroke(); }
      else if (p.kind === 'bolt') { g.lineWidth = 9; g.lineJoin = 'round'; g.beginPath(); g.moveTo(24, -p.y - 10); g.lineTo(-14, -90); g.lineTo(18, -80); g.lineTo(-6, 0); g.stroke(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); }
      else if (p.kind === 'train') {
        g.globalAlpha = 1; for (let i = 0; i < 3; i++) { const x = -i * 118; g.fillStyle = ['#ffb7da', '#b9e3ff', '#fff2a8'][i]; g.strokeStyle = '#382859'; g.lineWidth = 4; g.beginPath(); g.roundRect(x, -58, 108, 58, i ? 12 : [12, 34, 12, 12]); g.fill(); g.stroke(); g.fillStyle = '#fffdf4'; for (let w = 0; w < 3; w++) { g.beginPath(); g.roundRect(x + 12 + w * 30, -44, 22, 20, 5); g.fill(); g.stroke(); } g.fillStyle = '#ffd45e'; for (const w of [24, 84]) { g.beginPath(); g.arc(x + w, 2, 11, 0, 6.3); g.fill(); g.stroke(); } }
        if (Math.random() < 0.7) this.add({ kind: 'star', x: p.x - 240, y: p.y - 30 * Math.random(), vx: -40, color: ['#ffd45e', '#ff9cc8', '#9fd2ff'][Math.floor(Math.random() * 3)], s: 9, life: 0.6 });
      }
      g.restore();
    }
  }
}

// opt: { allies, foes, title, sub, phase, gold, potions, set, music }  戻り値 { result, b }
export function runBattle(opt) {
  return new Promise((done) => {
    const b = createBattle(opt.allies, opt.foes); b.potions = opt.potions || 0;
    const root = document.createElement('div'); root.className = `battle ${opt.phase}`;
    const set = opt.set, many = opt.foes.length > 3;
    root.innerHTML = `
      <div class="b-sky"><b></b><b></b><b></b></div>
      <header class="b-top"><div><small>${opt.sub || ''}</small><h2>${opt.title}</h2></div><button data-b="flee" class="btn ghost sm">にげる</button></header>
      <div class="b-foes ${many ? 'many' : ''}">${opt.foes.map((u) => `<button class="foe ${u.boss ? 'boss' : ''} ${u.big ? 'big' : ''}" data-foe="${u.uid}" id="u-${u.uid}"><span class="f-tags"></span><img alt="" src="${imgOf(u, opt.gold)}" class="${u.kind === 'char' ? 'chara' : ''}"><span class="f-name">${u.name}<small>Lv${u.lv}</small>${elTag(u.el)}</span><span class="bar hp"><i></i></span></button>`).join('')}</div>
      <canvas class="b-fx"></canvas><div class="b-call" aria-live="polite"></div>
      <div class="b-bottom"><div class="b-party">${opt.allies.map((u) => `<button class="mate" data-mate="${u.uid}" id="u-${u.uid}"><span class="m-face"><img alt="" src="img/${charById(u.ref).img}f.webp"><em></em></span><span class="m-name">${u.name}</span><span class="bar hp"><i></i></span><span class="bar mp"><i></i></span><span class="m-num"></span></button>`).join('')}</div>
      <div class="b-cmd"></div>
      <div class="b-mode"><button data-b="auto" class="btn sm"></button><button data-b="speed" class="btn sm ghost"></button><span class="b-turn"></span></div></div>`;
    document.body.append(root);
    const $ = (q) => root.querySelector(q), el = (uid) => root.querySelector('#u-' + uid), cmdBox = $('.b-cmd'), fx = new Sparks($('.b-fx'));
    const onSize = () => fx.fit(); addEventListener('resize', onSize);
    let target = opt.foes[0].uid, picker = null, ended = false;
    const speed = () => [1, 1, 0.55, 0.28][set.speed] || 1;
    const nap = (ms) => wait(ms * speed());

    function refresh() {
      for (const u of b.units) {
        const e = el(u.uid); e.querySelector('.hp i').style.width = `${(u.hp / u.mhp) * 100}%`; e.querySelector('.hp').classList.toggle('low', u.hp < u.mhp * 0.3); e.classList.toggle('ko', u.hp <= 0);
        if (u.side === 0) { e.querySelector('.mp i').style.width = `${(u.mp / u.mmp) * 100}%`; e.querySelector('.m-num').textContent = u.hp; e.querySelector('.m-face').style.setProperty('--g', u.gauge); e.classList.toggle('full', u.gauge >= 100); e.querySelector('em').textContent = u.items || ''; }
        const tags = [u.st.stun && 'スタン', u.st.blind && '暗闇', u.st.float && '浮遊', u.reserve && '復活予約', u.depth && `深度${u.depth}`].filter(Boolean);
        if (u.side) e.querySelector('.f-tags').textContent = tags.join('・'); else e.title = tags.join('・');
        if (u.side) e.classList.toggle('aim', u.uid === target && !set.auto);
      }
      if (unit(b, target).hp <= 0) { const l = living(b, 1)[0]; if (l) { target = l.uid; el(target).classList.toggle('aim', !set.auto); } }
      $('[data-b=auto]').textContent = set.auto ? 'オート中' : 'オートにする'; $('[data-b=auto]').classList.toggle('on', set.auto); $('[data-b=speed]').textContent = `はやさ ×${set.speed}`; $('.b-turn').textContent = b.potions ? `くすり ${b.potions}` : '';
    }
    function float(uid, text, kind) { const e = el(uid), s = document.createElement('span'); s.className = 'pop ' + kind; s.textContent = text; s.style.setProperty('--x', `${Math.round(Math.random() * 30 - 15)}px`); e.append(s); setTimeout(() => s.remove(), 900); }
    const center = (uid) => { const r = el(uid).getBoundingClientRect(), o = root.getBoundingClientRect(); return [r.left + r.width / 2 - o.left, r.top + r.height * 0.45 - o.top]; };
    const kick = (e, c) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); };
    async function play(ev) {
      let color = '#fff', kind = 'hit';
      for (let i = 0; i < ev.length; i++) {
        const e = ev[i], next = ev[i + 1];
        if (e.k === 'act') {
          const u = unit(b, e.u); color = ELEMENTS[e.el || u.el[0]].color; kind = e.fx || 'hit'; kick(el(e.u), 'act');
          if (e.name) { const c = $('.b-call'); c.innerHTML = `<span style="--c:${color}">${u.kind === 'char' ? `<img alt="" src="img/${charById(u.ref).img}f.webp">` : ''}<b>${u.kind === 'char' ? '「' + e.name + '」' : e.name}</b>${e.again ? '<i>もう一回</i>' : ''}</span>`; kick(c, 'show'); audio.sfx(e.fx === 'train' ? 'train' : e.fx === 'bolt' ? 'beam' : e.sort === 'special' ? 'grant' : 'cast', e.el || u.el[0]); if (e.fx === 'train') fx.train(center(u.side ? opt.allies[0].uid : opt.foes[0].uid)[1] + 40); await nap(430); } else await nap(110);
        } else if (e.k === 'dmg') {
          const t = el(e.t); fx.burst(kind, ...center(e.t), color); kick(t, 'hit'); float(e.t, e.v, e.crit ? 'crit' : e.rate > 1 ? 'weak' : e.rate < 1 ? 'res' : unit(b, e.t).side ? '' : 'hurt');
          t.querySelector('.hp i').style.width = `${(e.hp / unit(b, e.t).mhp) * 100}%`; const n = t.querySelector('.m-num'); if (n) n.textContent = e.hp;
          audio.sfx(unit(b, e.t).side ? (e.crit ? 'crit' : 'hit') : 'hurt', e.el); await nap(next?.k === 'dmg' || next?.k === 'miss' ? 70 : 260);
        } else if (e.k === 'heal') { float(e.t, '+' + e.v, 'heal'); el(e.t).querySelector('.hp i').style.width = `${(e.hp / unit(b, e.t).mhp) * 100}%`; const n = el(e.t).querySelector('.m-num'); if (n) n.textContent = e.hp; audio.sfx('heal'); await nap(120); }
        else if (e.k === 'miss') { float(e.t, e.why, 'miss'); await nap(140); }
        else if (e.k === 'ko') { el(e.t).classList.add('ko'); audio.sfx(unit(b, e.t).side ? 'kill' : 'death'); await nap(180); }
        else if (e.k === 'revive') { float(e.t, '復活！', 'heal'); el(e.t).classList.remove('ko'); audio.sfx('revive'); await nap(350); }
        else if (e.k === 'status') { float(e.t, e.s, e.good ? 'heal' : 'miss'); fx.burst(e.good ? 'star' : 'moon', ...center(e.t), e.good ? '#ffd45e' : '#9a7cff'); await nap(150); }
        else if (e.k === 'skip') { float(e.u, e.why, 'miss'); await nap(180); }
        else if (e.k === 'cheer') { float(e.u, 'がんばれ！', 'heal'); await nap(120); }
        if (ended) return;
      }
      refresh();
    }
    // 1人ずつ行動を選ぶ。オートに切り替えたら null を返す
    function ask(u, back) {
      return new Promise((ok) => {
        picker = ok;
        const k = u.kit, bt = (type, name, note, on, cls = '') => `<button data-c="${type}" class="cmd ${cls}" ${on ? '' : 'disabled'}><b>${name}</b><small>${note}</small></button>`;
        cmdBox.innerHTML = `<div class="c-who"><b>${u.name}</b>はどうする？${back ? '<button data-c="back" class="btn ghost sm">もどる</button>' : ''}</div><div class="c-grid">
          ${bt('attack', 'こうげき', 'ゲージ+24', true)}${bt('active', k.active.name, `MP${k.active.mp}`, canUse(u, 'active'), 'act')}
          ${u.wskill ? bt('gear', u.wskill.name, `MP${u.wskill.mp}・${u.wskill.el}`, canUse(u, 'gear'), 'gear') : bt('guard', 'ぼうぎょ', 'ダメージ半分', true)}
          ${bt('special', k.special.name, u.gauge >= 100 ? '使える！' : `ゲージ ${u.gauge}%`, u.gauge >= 100, 'sp')}
          ${k.weapon ? bt('weapon', k.weapon.name, `専用武器 ×${u.items}`, u.items > 0, 'wp') : u.wskill ? bt('guard', 'ぼうぎょ', 'ダメージ半分', true) : ''}
          ${bt('item', 'くすり', `のこり${b.potions}`, b.potions > 0)}</div>`;
        for (const m of root.querySelectorAll('.mate')) m.classList.toggle('turn', m.dataset.mate === u.uid);
      });
    }
    async function choose() {
      const cmds = {}, list = living(b, 0).filter((u) => !u.st.stun && !u.st.recoil);
      for (const u of living(b, 0)) if (!list.includes(u)) cmds[u.uid] = { type: 'attack' }; // 動けない人の専用武器を勝手に使わない
      for (let i = 0; i < list.length;) {
        const u = list[i], a = await ask(u, i > 0);
        if (ended) return null;
        if (a === null) { for (const x of list.slice(i)) cmds[x.uid] = autoCommand(b, x); break; }
        if (a === 'back') { i--; delete cmds[list[i].uid]; continue; }
        if (a === 'weapon') { cmdBox.innerHTML = ''; await play(useWeapon(b, u.uid, target)); if (b.over) return cmds; continue; }
        cmds[u.uid] = { type: a, target: a === 'item' ? living(b, 0).sort((x, y) => x.hp / x.mhp - y.hp / y.mhp)[0].uid : target }; i++;
      }
      picker = null; cmdBox.innerHTML = ''; for (const m of root.querySelectorAll('.mate')) m.classList.remove('turn');
      return cmds;
    }
    function finish(result) {
      if (ended) return; ended = true; picker?.(null); fx.run = false; removeEventListener('resize', onSize);
      root.classList.add('out'); setTimeout(() => root.remove(), 260); done({ result, b });
    }
    root.addEventListener('click', (e) => {
      const f = e.target.closest('[data-foe]'), c = e.target.closest('[data-c]'), m = e.target.closest('[data-b]');
      if (f && unit(b, f.dataset.foe).hp > 0) { target = f.dataset.foe; audio.sfx('target'); refresh(); }
      if (c && picker) { const p = picker; picker = null; audio.sfx('click'); p(c.dataset.c); }
      if (m?.dataset.b === 'auto') { set.auto = !set.auto; if (set.auto && picker) { const p = picker; picker = null; p(null); } refresh(); }
      if (m?.dataset.b === 'speed') { set.speed = (set.speed % 3) + 1; refresh(); }
      if (m?.dataset.b === 'flee') finish('flee');
    });
    (async () => {
      refresh(); audio.music(opt.music || 'danger'); if (opt.foes.some((f) => f.boss)) audio.sfx('boss');
      await wait(650);
      while (!b.over && !ended) {
        const cmds = set.auto ? {} : await choose(); if (ended) return;
        if (!b.over) await play(resolveTurn(b, cmds));
        await nap(160);
      }
      if (ended) return;
      const c = $('.b-call'); c.innerHTML = `<span class="end">${b.over === 'win' ? '勝利！' : 'まけてしまった...'}</span>`; kick(c, 'show'); audio.sfx(b.over === 'win' ? 'levelup' : 'death');
      await wait(850); finish(b.over);
    })();
  });
}
