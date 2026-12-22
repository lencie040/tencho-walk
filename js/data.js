// 天鳥界さんぽのゲームデータ。キャラを増やすときは CHARACTERS に1件足し、img/ にイラストを置く。

export const ELEMENTS = {
  氷: { color: '#5bb8ff', icon: '❄' }, 飛: { color: '#a78bfa', icon: '🪽' }, 電: { color: '#f5b800', icon: '⚡' },
  草: { color: '#3dbb74', icon: '🌿' }, 火: { color: '#ff6b4a', icon: '🔥' }, 水: { color: '#2f8fff', icon: '💧' },
  光: { color: '#e8a800', icon: '✦' }, 闇: { color: '#7a55d8', icon: '🌙' },
};
// 攻撃側 → 防御側の倍率（天鳥界オンラインと同じ。書いていない組は1倍、同じ属性は0.85倍）
const CHART = {
  氷: { 草: 1.5, 飛: 1.5 }, 電: { 飛: 1.5, 水: 1.5 }, 草: { 電: 1.5, 水: 1.5 }, 飛: { 草: 1.5 },
  火: { 氷: 1.5, 草: 1.5 }, 水: { 火: 1.5 }, 光: { 闇: 1.5 }, 闇: { 光: 1.5 },
};
export function elementRate(atk, defs) {
  let r = 1;
  for (const d of defs) r *= CHART[atk]?.[d] ?? (atk === d ? 0.85 : 1);
  return r;
}

export const COUNTRIES = [
  { key: 'fl', name: 'フルリーア国', short: 'フルリーア', color: '#3f9bf0', light: '#bfe4ff', chara: 1, text: '氷と空の国。雲わたの草原にかこまれた、ちいさな姫の国。' },
  { key: 'ray', name: 'レー国', short: 'レー', color: '#a2304f', light: '#ffc9d6', chara: 3, text: '月影の王都がある国。夜の舞踏会と、夢の列車が走る。' },
  { key: 'bb', name: 'バボ国', short: 'バボ', color: '#1f9f73', light: '#bff3dc', chara: 2, text: '翠晶と雷の国。クロネ星にある、にぎやかな村の国。' },
];

// 数値とスキルはスプレッドシート「天鳥界」のとおり。kit はターン制に置きかえた動き。
export const CHARACTERS = [
  {
    id: 1, name: 'ちいさな姫 フルリーア', short: 'フルリーア', rank: 'SS', cost: 4.5, country: 'フルリーア国',
    stats: { hp: 45, atk: 35, def: 29, com: 44, spd: 107, int: 37 }, el: ['氷', '飛'], img: '0001', h: 1, model: true,
    voice: { hello: 'なのです！', win: 'なのです！', hurt: 'はわわ...', far: 'ふえぇぇぇ' },
    kit: {
      active: { name: 'ふえぇぇぇ', mp: 10, target: 'all', power: 30, evade: 1, fx: 'star', text: '敵全体に威力30の弾幕。次の敵の攻撃を1回かわす。' },
      passive: { name: 'はわわ...', heal: 30, text: '攻撃が当たると自分のHPを30回復。' },
      special: { name: 'なのです！', grant: 1, text: '専用武器「なにするのです！？」を1つ手にいれる。' },
      weapon: { name: 'なにするのです！？', party: { haste: 3, revive: 0.3 }, text: '3ターン、味方全員の素早さ1.7倍。さらに復活予約（HP30%）。' },
    },
  },
  {
    id: 2, name: '翠晶覚醒 ばぼちゃん', short: 'ばぼちゃん', rank: 'S', cost: 4.0, country: 'バボ国',
    stats: { hp: 125, atk: 80, def: 125, com: 100, spd: 50, int: 120 }, el: ['電', '草'], img: '0002', h: 0.62, model: { side: 0.15, w: 2 },
    voice: { hello: '301', win: 'ホライゾン', hurt: '...！', far: 'ネメシス' },
    kit: {
      active: { name: '301', mp: 14, target: 'one', power: 50, hits: 2, recoil: 1, fx: 'bolt', text: '敵1体に威力50の雷を2回。次のターンは動けない。' },
      passive: { name: 'ネメシス', again: 0.3, text: 'アクティブスキルが30%の確率でもう一回発動する。' },
      special: { name: 'ホライゾン', target: 'all', stun: 1, power: 0, fx: 'wave', text: '敵全体をスタンさせ、1ターン動けなくする。' },
    },
  },
  {
    id: 3, name: '闇夜の舞踏会 グラムシェー', short: 'グラムシェー', rank: 'SS', cost: 4.3, country: 'レー国',
    stats: { hp: 75, atk: 73, def: 45, com: 67, spd: 42, int: 180 }, el: ['闇', '飛'], img: '0003', h: 1, model: { side: -0.25 },
    voice: { hello: '暗がりの城へ', win: '真宵の深度', hurt: '...っ', far: '御伽噺の闇' },
    kit: {
      active: { name: '暗がりの城', mp: 12, target: 'all', power: 0, blind: 2, fx: 'moon', text: '敵全体を2ターン暗闇にする（攻撃が半分はずれる）。' },
      passive: { name: '真宵の深度', depth: true, text: 'アクティブを使うたび攻撃力×1.1〜1.5。使わないターンに1段階下がる。' },
      special: { name: 'ナイト・オブ・ルチノー・ビヨンド', grant: 2, text: '専用武器「御伽噺の闇」を2つ手にいれる。' },
      weapon: { name: '御伽噺の闇', target: 'all', power: 10, hits: 2, fx: 'moon', text: '敵全体に威力10の大きな弾幕を2発。' },
    },
  },
  {
    id: 4, name: '緑青の精霊 ドギミゴ', short: 'ドギミゴ', rank: 'C', cost: 1.7, country: 'フルリーア国',
    stats: { hp: 107, atk: 85, def: 54, com: 7, spd: 2, int: 15 }, el: ['草'], img: '0004', h: 0.6, flip: true, model: { side: -0.9, w: 2 },
    voice: { hello: 'おきみこ', win: 'ごみごーみ', hurt: 'ご...', far: '浮黄身' },
    kit: {
      active: { name: 'おきみこ', mp: 5, target: 'all', power: 15, fx: 'leaf', text: '突進して敵全体に威力15。' },
      passive: { name: 'ごみごーみ', loot: 45, text: '敵を倒して資源が手に入るたび、自分のHPを45回復。' },
      special: { name: '浮黄身', float: 2, text: '2ターン宙に浮いてダメージを受けない。妨害効果は受ける。' },
    },
  },
  {
    id: 5, name: 'ちいさな車掌 ミルキキシェー', short: 'ミルキキシェー', rank: 'SS', cost: 4.4, country: 'レー国',
    stats: { hp: 35, atk: 140, def: 55, com: 33, spd: 41, int: 33 }, el: ['光', '飛'], img: '0005', h: 1, model: true,
    voice: { hello: 'しゅっぱーつ！', win: 'ポッポー！', hurt: 'ふあぁぁ...', far: 'ふあぁぁ...' },
    kit: {
      active: { name: 'しゅっぱーつ！', mp: 12, target: 'all', power: 30, fx: 'train', text: '夢の列車を走らせ、敵全体に威力30。' },
      passive: { name: 'ふあぁぁ...', nostun: true, text: 'スタンを受けない。' },
      special: { name: 'ポッポー！', target: 'all', power: 50, fx: 'train', text: '夢の列車に乗って、敵全体に威力50。' },
    },
  },
];
// 戦いに出る人数。仲間（CHARACTERS）が増えてもこの人数を選んで出撃する
export const TEAM = 3;
export const charById = (id) => CHARACTERS.find((c) => c.id === id);

// 敵（絵と名前は天鳥界オンラインから）。when: よく出る時間帯  near: 出やすい場所
export const ENEMIES = {
  kumopoko: { name: 'くもぽこ', el: ['氷'], look: 'cloud', color: '#ffffff', accent: '#9fd2ff', hp: 1.0, atk: 1.0, spd: 45, w: 10 },
  kotorin: { name: 'ことりん', el: ['飛'], look: 'bird', color: '#ffd27a', accent: '#ff9cc8', hp: 0.8, atk: 0.95, spd: 70, w: 10, when: 'day' },
  hoshimushi: { name: 'ほしむし', el: ['草'], look: 'bug', color: '#9be37f', accent: '#fff27a', hp: 1.1, atk: 1.0, spd: 50, w: 8, near: 'park' },
  nemutake: { name: 'ねむたけ', el: ['草'], look: 'mushroom', color: '#f5a3c7', accent: '#fff', hp: 1.35, atk: 1.0, spd: 20, w: 7, near: 'park' },
  hyorin: { name: 'ひょうりん', el: ['氷'], look: 'fox', color: '#cdeeff', accent: '#7cc8ff', hp: 1.15, atk: 1.15, spd: 75, w: 5 },
  yukidaman: { name: 'ゆきだまん', el: ['氷'], look: 'snowman', color: '#f4fbff', accent: '#ff9cc8', hp: 1.45, atk: 1.05, spd: 18, w: 5 },
  denden: { name: 'でんでん', el: ['電'], look: 'spark', color: '#fff07a', accent: '#ffb02e', hp: 1.0, atk: 1.1, spd: 62, w: 7, near: 'station' },
  happara: { name: 'はっぱら', el: ['草'], look: 'leaf', color: '#6fd39b', accent: '#c7ff9a', hp: 1.0, atk: 1.05, spd: 48, w: 8, when: 'day' },
  raicho: { name: 'らいちょう', el: ['電', '飛'], look: 'bird', color: '#fff3a6', accent: '#7aa8ff', hp: 1.1, atk: 1.2, spd: 80, w: 4, near: 'station' },
  shogolem: { name: 'しょうゴーレム', el: ['草', '電'], look: 'golem', color: '#7fe3b8', accent: '#3fbf8a', hp: 2.0, atk: 1.25, spd: 12, w: 3 },
  yoibane: { name: 'よいばね', el: ['飛'], look: 'moth', color: '#b099ff', accent: '#fff1a7', hp: 0.9, atk: 1.0, spd: 58, w: 9, when: 'night' },
  tomoribi: { name: 'ともりび', el: ['光'], look: 'lantern', color: '#ff986e', accent: '#fff3a0', hp: 1.15, atk: 1.1, spd: 35, w: 8, when: 'night' },
  akabane: { name: 'あかばね', el: ['火', '飛'], look: 'moth', color: '#fb567c', accent: '#ffd593', hp: 1.3, atk: 1.2, spd: 66, w: 4, when: 'night' },
  kyokuko: { name: 'きょくこ', el: ['光', '氷'], look: 'fox', color: '#bff7e2', accent: '#a48bff', hp: 1.3, atk: 1.2, spd: 78, w: 2, when: 'night' },
  yukifuku: { name: 'ゆきふく', el: ['飛', '氷'], look: 'owl', color: '#eaf4ff', accent: '#7f9be8', hp: 1.2, atk: 1.15, spd: 55, w: 4, when: 'night' },
  tsukikurage: { name: 'つきくらげ', el: ['水', '光'], look: 'jelly', color: '#a9d8ff', accent: '#ffb3e2', hp: 1.3, atk: 1.15, spd: 30, w: 3, when: 'night' },
  hoshitatsu: { name: 'ほしたつ', el: ['水'], look: 'seahorse', color: '#6fd6cf', accent: '#ffe08a', hp: 1.3, atk: 1.15, spd: 60, w: 5 },
  okibin: { name: 'おきびん', el: ['火'], look: 'coal', color: '#6a4152', accent: '#ff9a3d', hp: 1.15, atk: 1.15, spd: 52, w: 5 },
  homurage: { name: 'ほむらげ', el: ['火'], look: 'lizard', color: '#ff7a4d', accent: '#ffd36b', hp: 1.3, atk: 1.2, spd: 57, w: 4, when: 'day' },
  nox: { name: '仮面公ノクス', el: ['飛', '闇'], look: 'moth', color: '#7533ac', accent: '#ffbf83', hp: 9, atk: 1.3, spd: 48, boss: true, skill: { name: '金の針', power: 17, target: 'all', blind: 1 } },
  oogumo: { name: 'おおぐもドリ', el: ['飛', '氷'], look: 'bird', color: '#ffffff', accent: '#9fd2ff', hp: 8.4, atk: 1.3, spd: 65, boss: true, skill: { name: '翼風', power: 19, target: 'all' } },
  fenix: { name: '緋冠のフェネクス', el: ['火', '飛'], look: 'phoenix', color: '#ff6a3d', accent: '#ffd45e', hp: 8.6, atk: 1.2, spd: 62, boss: true, skill: { name: '十字の火柱', power: 18, target: 'all' } },
  raishoking: { name: '雷晶キング', el: ['電', '草'], look: 'golem', color: '#9ff0c8', accent: '#ffd93b', hp: 9.6, atk: 1.35, spd: 25, boss: true, skill: { name: '翠晶の落雷', power: 16, target: 'all', stun: 0.2 } },
};
export const BOSSES = Object.keys(ENEMIES).filter((k) => ENEMIES[k].boss);

// 装備。武器は「武器技」つき。★が高いほど強い
const W = (id, star, name, el, atk, skill, extra = {}) => ({ id, kind: 'w', star, name, el, atk, hp: 0, def: 0, spd: 0, skill, ...extra });
const A = (id, star, name, def, hp, extra = {}) => ({ id, kind: 'a', star, name, def, hp, atk: 0, spd: 0, ...extra });
export const GEAR = [
  W('w51', 5, '白夜の氷笛', '氷', 46, { name: '白夜の吹雪', mp: 14, target: 'all', power: 27 }),
  W('w52', 5, '天雷の旗槍', '電', 52, { name: '天雷つらぬき', mp: 13, target: 'one', power: 64 }),
  W('w53', 5, '月蝕の舞扇', '闇', 48, { name: '月蝕のワルツ', mp: 14, target: 'all', power: 27 }),
  W('w54', 5, '夢列車の信号灯', '光', 50, { name: '終点のきらめき', mp: 13, target: 'one', power: 64 }),
  W('w55', 5, '翠晶の大杖', '草', 45, { name: '翠晶の森', mp: 14, target: 'all', power: 27 }),
  W('w56', 5, '緋冠の炎剣', '火', 52, { name: '緋冠一閃', mp: 13, target: 'one', power: 64 }),
  W('w57', 5, '雲海の羽弓', '飛', 47, { name: '雲海わたり', mp: 14, target: 'all', power: 27 }),
  W('w58', 5, '沈月の三叉', '水', 49, { name: '沈月の大波', mp: 14, target: 'all', power: 27 }),
  W('w41', 4, '氷晶のステッキ', '氷', 32, { name: '氷晶シュート', mp: 9, target: 'one', power: 44 }),
  W('w42', 4, '若雷のバチ', '電', 34, { name: '若雷うち', mp: 9, target: 'one', power: 44 }),
  W('w43', 4, '宵星のナイフ', '闇', 33, { name: '宵のひとさし', mp: 9, target: 'one', power: 44 }),
  W('w44', 4, '灯籠のつえ', '光', 32, { name: '灯籠ながし', mp: 10, target: 'all', power: 20 }),
  W('w45', 4, '木もれびの弓', '草', 33, { name: '木もれびの矢', mp: 9, target: 'one', power: 44 }),
  W('w46', 4, '熾火のハンマー', '火', 35, { name: '熾火おとし', mp: 9, target: 'one', power: 44 }),
  W('w47', 4, '風車のやいば', '飛', 32, { name: '風車まわし', mp: 10, target: 'all', power: 20 }),
  W('w48', 4, '珊瑚のもり', '水', 33, { name: '珊瑚つき', mp: 9, target: 'one', power: 44 }),
  W('w31', 3, 'つららの棒', '氷', 20, { name: 'つららとばし', mp: 6, target: 'one', power: 32 }),
  W('w32', 3, 'まめでんきの剣', '電', 21, { name: 'びりっと斬り', mp: 6, target: 'one', power: 32 }),
  W('w33', 3, 'かげぼうしの針', '闇', 20, { name: 'かげぬい', mp: 6, target: 'one', power: 32 }),
  W('w34', 3, 'ほしくずの棒', '光', 20, { name: 'ほしくず打ち', mp: 6, target: 'one', power: 32 }),
  W('w35', 3, 'わかばの剣', '草', 20, { name: 'わかば斬り', mp: 6, target: 'one', power: 32 }),
  W('w36', 3, 'たいまつの剣', '火', 21, { name: 'たいまつ斬り', mp: 6, target: 'one', power: 32 }),
  W('w37', 3, 'はねペンの槍', '飛', 20, { name: 'はねつき', mp: 6, target: 'one', power: 32 }),
  W('w38', 3, 'しずくの剣', '水', 20, { name: 'しずく斬り', mp: 6, target: 'one', power: 32 }),
  A('a51', 5, '天鳥の羽衣', 42, 46, { spd: 14 }), A('a52', 5, '星守の大外套', 56, 60), A('a53', 5, '王都の礼装', 46, 52, { atk: 12 }),
  A('a41', 4, '雲わたのケープ', 28, 30, { spd: 8 }), A('a42', 4, '石畳のよろい', 38, 40), A('a43', 4, '車掌のコート', 30, 32, { atk: 7 }),
  A('a31', 3, 'くもぽこマフラー', 17, 18, { spd: 5 }), A('a32', 3, 'たびびとの服', 22, 24), A('a33', 3, 'はっぱのマント', 18, 20, { atk: 4 }),
];
export const gearById = (id) => GEAR.find((g) => g.id === id);
export const GACHA = { cost: 50, ten: 500, rate: { 5: 0.06, 4: 0.24, 3: 0.7 }, pity: 60 };
export const MAX_LV = 60, MAX_GEAR_LV = 20, MAX_PLUS = 5;

export const expNeed = (lv) => Math.round(40 * Math.pow(lv, 1.55));
export const growth = (lv) => 1 + 0.06 * (lv - 1);
export const gearPower = (g, lv, plus) => (1 + 0.04 * (lv - 1)) * (1 + 0.1 * plus);
export const gearCost = (g, lv) => Math.round((g.star - 1) * (4 + lv * 1.6));

// 地点の大きさ → さわれる距離(m)。大きな公園は中心から入口まで遠いので広めにする
export const REACH = {
  s: [0, 170, 200, 230, 270, 320], m: [0, 170, 200, 230, 280, 350], p: [0, 70, 100, 180, 450],
};
export const PARK_COOLDOWN = 5 * 60e3;
export const TITLE = '天鳥界さんぽ';
