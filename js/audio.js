import { songs, scoreStep } from './score.js';
// 効果音とBGM。音声ファイルは使わず、WebAudio でその場で合成する
// （最初にクリックかキーを押したときに音が出せるようになる＝ブラウザのきまり）

let ac = null, master = null, sfxBus = null, bgmBus = null, verbIn = null, noiseBuf = null;
const vol = { sfx: 0.8, bgm: 0.45, mute: false };
const lastPlay = new Map();
let hidden = false;

function ensure() {
  if (ac) return ac;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ac = new AC();
  master = ac.createGain(); master.gain.value = vol.mute ? 0 : 1;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
  master.connect(comp).connect(ac.destination);
  sfxBus = ac.createGain(); sfxBus.gain.value = vol.sfx; sfxBus.connect(master);
  bgmBus = ac.createGain(); bgmBus.gain.value = 0; bgmBus.connect(master);
  // 残響（ノイズを減衰させたインパルス）
  const len = Math.floor(ac.sampleRate * 1.8);
  const ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  const verb = ac.createConvolver(); verb.buffer = ir;
  const wet = ac.createGain(); wet.gain.value = 0.28;
  verbIn = ac.createGain(); verbIn.connect(verb).connect(wet).connect(master);
  const room = ac.createGain(); room.gain.value = .26;
  bgmBus.connect(room).connect(verbIn);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  return ac;
}

// ---------------------------------------------------------------------
//  音の部品
// ---------------------------------------------------------------------
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
function env(g, t, a, peak, d, sus = 0) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sus || 0.0001), t + a + d);
}
function tone(o) {
  const t = ac.currentTime + (o.delay || 0);
  const osc = ac.createOscillator(); osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(o.f, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.slide || o.dur));
  if (o.detune) osc.detune.value = o.detune;
  const g = ac.createGain();
  env(g, t, o.a ?? 0.005, o.g ?? 0.2, o.dur);
  let node = osc.connect(g);
  if (o.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; node = node.connect(f); }
  node.connect(o.bus || sfxBus);
  if (o.verb) { const s = ac.createGain(); s.gain.value = o.verb; node.connect(s).connect(verbIn); }
  osc.start(t); osc.stop(t + (o.a ?? 0.005) + o.dur + 0.05);
}
function noise(o) {
  const t = ac.currentTime + (o.delay || 0);
  const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const f = ac.createBiquadFilter(); f.type = o.ft || 'bandpass'; f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(o.f, t);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
  const g = ac.createGain();
  env(g, t, o.a ?? 0.004, o.g ?? 0.2, o.dur);
  src.connect(f).connect(g).connect(o.bus || sfxBus);
  if (o.verb) { const s = ac.createGain(); s.gain.value = o.verb; g.connect(s).connect(verbIn); }
  src.start(t, Math.random() * 0.5); src.stop(t + (o.a ?? 0.004) + o.dur + 0.05);
}
const chime = (notes, step = 0.07, o = {}) => notes.forEach((m, i) => {
  tone({ f: mtof(m), dur: o.dur || 0.5, g: o.g || 0.12, type: o.type || 'triangle', delay: i * step, verb: 0.5 });
  tone({ f: mtof(m + 12), dur: (o.dur || 0.5) * 0.6, g: (o.g || 0.12) * 0.35, type: 'sine', delay: i * step + 0.005 });
});

const ELEM_PITCH = { 氷: 84, 飛: 79, 電: 76, 草: 72, 火: 67, 水: 74, 光: 88, 闇: 60 };

// ---------------------------------------------------------------------
//  効果音
// ---------------------------------------------------------------------
const SFX = {
  tap: () => tone({ f: 1046, dur: 0.05, g: 0.06, type: 'sine' }),
  click: () => { tone({ f: 880, dur: 0.05, g: 0.08 }); tone({ f: 1320, dur: 0.06, g: 0.05, delay: 0.025 }); },
  open: () => { tone({ f: 660, dur: 0.08, g: 0.07, type: 'triangle' }); tone({ f: 990, dur: 0.12, g: 0.07, type: 'triangle', delay: 0.05, verb: 0.3 }); },
  close: () => { tone({ f: 880, dur: 0.06, g: 0.06, type: 'triangle' }); tone({ f: 587, dur: 0.1, g: 0.06, type: 'triangle', delay: 0.04 }); },
  target: () => { tone({ f: 1200, to: 1700, dur: 0.06, g: 0.06, type: 'square', lp: 3000 }); },
  shoot: (el) => { const p = mtof(ELEM_PITCH[el] || 79); tone({ f: p, to: p * 1.5, dur: 0.07, g: 0.05, type: 'sine' }); noise({ f: 3000, dur: 0.04, g: 0.03, q: 2 }); },
  swing: () => noise({ f: 700, to: 2600, dur: 0.12, g: 0.12, q: 1.5 }),
  hit: (el) => {
    noise({ f: 1800, dur: 0.06, g: 0.16, q: 1.2 });
    tone({ f: 240, to: 90, dur: 0.09, g: 0.14, type: 'square', lp: 1200 });
    if (el === '氷') tone({ f: 2637, dur: 0.12, g: 0.05, verb: 0.4 });
    else if (el === '電') noise({ f: 5000, dur: 0.08, g: 0.07, ft: 'highpass', delay: 0.01 });
    else if (el === '火') noise({ f: 500, dur: 0.15, g: 0.1, ft: 'lowpass' });
  },
  crit: (el) => { SFX.hit(el); tone({ f: 1568, dur: 0.18, g: 0.08, type: 'triangle', verb: 0.5 }); tone({ f: 2093, dur: 0.22, g: 0.06, delay: 0.04, verb: 0.5 }); },
  hurt: () => { tone({ f: 220, to: 80, dur: 0.18, g: 0.2, type: 'triangle' }); noise({ f: 600, dur: 0.12, g: 0.14, ft: 'lowpass' }); },
  cast: (el) => {
    const b = ELEM_PITCH[el] || 76;
    [0, 4, 7, 12].forEach((s, i) => tone({ f: mtof(b + s), dur: 0.22, g: 0.06, type: 'sine', delay: i * 0.035, verb: 0.6 }));
    noise({ f: 400, to: 3000, dur: 0.25, g: 0.07, q: 0.8 });
  },
  leap: () => noise({ f: 300, to: 1800, dur: 0.25, g: 0.12, q: 1.2 }),
  // 汽笛「ポッポー」と、走りだす音
  train: () => {
    for (const [delay, dur] of [[0, 0.14], [0.2, 0.5]]) for (const [f, g] of [[740, 0.07], [932, 0.055], [1109, 0.035]]) tone({ f, to: f * 0.985, dur, g, type: 'triangle', delay, verb: 0.5 });
    for (let i = 0; i < 9; i++) noise({ f: 900, to: 350, dur: 0.09, g: 0.07, q: 0.8, delay: 0.1 + i * 0.16 });
  },
  beam: () => { tone({ f: 110, dur: 1.2, g: 0.08, type: 'sawtooth', lp: 900 }); noise({ f: 4000, dur: 1.2, g: 0.05, ft: 'highpass' }); },
  boom: () => { tone({ f: 120, to: 40, dur: 0.35, g: 0.28, type: 'sine' }); noise({ f: 300, to: 80, dur: 0.35, g: 0.2, ft: 'lowpass' }); },
  stun: () => { tone({ f: 1400, to: 700, dur: 0.2, g: 0.06, type: 'square', lp: 2500 }); tone({ f: 1800, to: 900, dur: 0.2, g: 0.04, type: 'square', lp: 2500, delay: 0.08 }); },
  field: () => chime([72, 76, 79, 84, 88], 0.06, { g: 0.08, dur: 0.6 }),
  grant: () => chime([79, 83, 86, 91], 0.06, { g: 0.1 }),
  heal: () => { tone({ f: 523, to: 784, dur: 0.25, g: 0.08, type: 'sine', verb: 0.5 }); tone({ f: 1568, dur: 0.3, g: 0.04, delay: 0.12, verb: 0.6 }); },
  potion: () => { for (let i = 0; i < 4; i++) tone({ f: 500 + i * 140, dur: 0.05, g: 0.06, delay: i * 0.05 }); SFX.heal(); },
  kill: () => { tone({ f: 300, to: 900, dur: 0.1, g: 0.12, type: 'sine' }); noise({ f: 1200, dur: 0.15, g: 0.08, q: 0.7 }); tone({ f: 1760, dur: 0.2, g: 0.04, delay: 0.06, verb: 0.5 }); },
  coin: () => { tone({ f: 1976, dur: 0.07, g: 0.06, type: 'square', lp: 4000 }); tone({ f: 2637, dur: 0.22, g: 0.06, type: 'square', lp: 4000, delay: 0.07 }); },
  gather: () => { tone({ f: 660, dur: 0.12, g: 0.1, type: 'triangle' }); tone({ f: 990, dur: 0.2, g: 0.07, type: 'triangle', delay: 0.06, verb: 0.4 }); },
  pickup: () => tone({ f: 700, to: 1400, dur: 0.08, g: 0.07 }),
  levelup: () => { chime([72, 76, 79, 84], 0.09, { g: 0.13, dur: 0.6 }); chime([88, 91, 96], 0.08, { g: 0.07, dur: 1.0 }); },
  unlock: () => { chime([67, 72, 76, 79, 84, 88], 0.08, { g: 0.12, dur: 0.8 }); },
  warp: () => { noise({ f: 200, to: 4000, dur: 0.5, g: 0.1, q: 0.8 }); [84, 88, 91, 96].forEach((m, i) => tone({ f: mtof(m), dur: 0.3, g: 0.04, delay: 0.1 + i * 0.05, verb: 0.7 })); },
  death: () => { [69, 65, 62, 57].forEach((m, i) => tone({ f: mtof(m), dur: 0.5, g: 0.1, type: 'triangle', delay: i * 0.16, verb: 0.6 })); },
  revive: () => chime([60, 64, 67, 72, 76], 0.07, { g: 0.1, dur: 0.7 }),
  error: () => { tone({ f: 180, dur: 0.07, g: 0.1, type: 'square', lp: 900 }); tone({ f: 150, dur: 0.09, g: 0.1, type: 'square', lp: 900, delay: 0.09 }); },
  alert: () => { tone({ f: 988, dur: 0.06, g: 0.08, type: 'square', lp: 2500 }); tone({ f: 1318, dur: 0.1, g: 0.08, type: 'square', lp: 2500, delay: 0.07 }); },
  boss: () => { tone({ f: 55, dur: 1.2, g: 0.3, type: 'sine' }); [45, 48, 52].forEach((m) => tone({ f: mtof(m), dur: 1.4, g: 0.06, type: 'sawtooth', lp: 700, verb: 0.6 })); },
  ready: () => tone({ f: 1568, dur: 0.08, g: 0.035, type: 'sine' }),
  heart: () => { tone({ f: 70, dur: 0.1, g: 0.2 }); tone({ f: 62, dur: 0.12, g: 0.16, delay: 0.16 }); },
};
const GAP = { hit: 0.05, crit: 0.08, shoot: 0.06, swing: 0.08, tap: 0.04, gather: 0.1, coin: 0.12, pickup: 0.06, kill: 0.08, ready: 0.15, hurt: 0.08, boom: 0.1, heart: 0.5 };

// ---------------------------------------------------------------------
//  BGM：譜面の演奏。長めの音は減衰の前に音量を保ち、ベルには倍音を重ねる。
// ---------------------------------------------------------------------
let song = null, songName = '', step = 0, nextT = 0, timer = null;
const timbres = {
  pad:   ['sawtooth', 740, .22, .48],
  pluck: ['triangle', 2100,.006,.02],
  bass:  ['triangle', 500,.013,.32],
  bell:  ['sine',0,.006,.06],
  flute: ['sine',0,.055,.65],
  reed:  ['triangle',1950,.029,.55],
  bow:   ['sawtooth',1450,.045,.52],
};
function schedule() {
  if (!ac || !song || ac.state !== 'running') return;
  const spb = 30 / song.bpm;
  // バックグラウンド復帰時に過去の音を一斉に発音しない。
  if (nextT < ac.currentTime - .15) nextT = ac.currentTime + .02;
  while (nextT < ac.currentTime + .25) {
    const swing = ['lilt','skip','sway'].includes(song.groove) && step%2 ? .13*spb : 0;
    const t = nextT + swing;
    for (const {part,midi,length,gain} of scoreStep(song,step)) {
      if (part === 'drum') drum(t,gain);
      else if (part === 'hat') hat(t,gain);
      else {
        voice(t,midi,spb*length,gain,timbres[part]);
        if (part === 'bell') voice(t,midi+12,spb*.94,gain*.26,timbres.bell);
      }
    }
    step++;
    nextT += spb;
  }
}
function voice(t, midi, duration, gain, [wave, cutoff, attack, sustain]) {
  const osc = ac.createOscillator();
  osc.type = wave;
  osc.frequency.value = mtof(midi);
  const amp = ac.createGain();
  amp.gain.setValueAtTime(.0001,t);
  amp.gain.linearRampToValueAtTime(gain,t+attack);
  amp.gain.linearRampToValueAtTime(gain*.72,t+attack+duration*sustain);
  amp.gain.exponentialRampToValueAtTime(.0001,t+attack+duration);
  let node = osc.connect(amp);
  if (cutoff) {
    const filter = ac.createBiquadFilter();
    filter.type='lowpass'; filter.frequency.value=cutoff;
    node = node.connect(filter);
  }
  node.connect(bgmBus);
  osc.start(t); osc.stop(t+attack+duration+.04);
}
function drum(t, g0) {
  const osc = ac.createOscillator(); osc.frequency.setValueAtTime(130, t); osc.frequency.exponentialRampToValueAtTime(42, t + 0.18);
  const g = ac.createGain(); g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
  osc.connect(g).connect(bgmBus); osc.start(t); osc.stop(t + 0.3);
}
function hat(t, g0) {
  const src = ac.createBufferSource(); src.buffer = noiseBuf;
  const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
  const g = ac.createGain(); g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  src.connect(f).connect(g).connect(bgmBus); src.start(t, Math.random() * 0.5); src.stop(t + 0.07);
}

function bgmTarget() { return vol.mute ? 0 : vol.bgm * 0.9; }

// ---------------------------------------------------------------------
export const audio = {
  unlock() {
    if (!ensure()) return;
    if (ac.state !== 'running' && !hidden) ac.resume()?.catch?.(() => {}); // iOSでは電話のあとなどに interrupted になる
    if (!timer) timer = setInterval(schedule, 60);
    if (pendingSong) { const s = pendingSong; pendingSong = null; this.music(s); }
  },
  sfx(name, arg) {
    if (!ac || ac.state !== 'running' || vol.mute || vol.sfx <= 0) return;
    const now = ac.currentTime;
    const gap = GAP[name] || 0.02;
    if ((lastPlay.get(name) || -1) > now - gap) return;
    lastPlay.set(name, now);
    try { SFX[name]?.(arg); } catch { /* 古いブラウザ */ }
  },
  music(name) {
    if (!ac) { pendingSong = name; return; }
    if (name === songName) return;
    songName = name;
    const t = ac.currentTime;
    bgmBus.gain.cancelScheduledValues(t);
    bgmBus.gain.setValueAtTime(bgmBus.gain.value, t);
    bgmBus.gain.linearRampToValueAtTime(0.0001, t + 0.7);
    setTimeout(() => {
      if (songName !== name) return;
      song = songs[name] || null; step = 0; nextT = ac.currentTime + 0.05;
      const t2 = ac.currentTime;
      bgmBus.gain.cancelScheduledValues(t2);
      bgmBus.gain.setValueAtTime(0.0001, t2);
      bgmBus.gain.linearRampToValueAtTime(bgmTarget(), t2 + 1.2);
    }, 750);
  },
  applySettings(s) {
    vol.sfx = s.sfx ?? vol.sfx; vol.bgm = s.bgm ?? vol.bgm; vol.mute = !!s.mute;
    if (!ac) return;
    sfxBus.gain.value = vol.sfx;
    master.gain.setTargetAtTime(vol.mute ? 0 : 1, ac.currentTime, 0.05);
    if (song) {
      // 曲のフェードイン中でも、設定した音量を優先する。
      const t = ac.currentTime, gain = bgmBus.gain;
      const current = gain.value;
      gain.cancelScheduledValues(t);
      gain.setValueAtTime(current, t);
      gain.linearRampToValueAtTime(bgmTarget(), t + .12);
    }
  },
  // うらに回ったら音も止める。戻ったら続きから。
  setHidden(h) {
    hidden = h;
    if (!ac) return;
    (h ? ac.suspend() : ac.resume())?.catch?.(() => {});
  },
  get ready() { return !!ac && ac.state === 'running'; },
};
let pendingSong = null;
