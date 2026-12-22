// 天鳥界のアイコン。64角の共通座標、濃い輪郭と面ごとのハイライト。
// HTML・ミニマップ・3Dの看板は同じ絵を使う。
const ink = '#382859', white = '#fffdf7';
const palette = {
  gold: ['#fff5aa', '#ffb22f', '#d86a31'], sky: ['#c9fdff', '#63c4ff', '#5862db'],
  night: ['#af97ff', '#6951c9', '#35256c'], rose: ['#ffded9', '#ff7aa7', '#c63377'],
  mint: ['#c4ffe0', '#54dfa7', '#0f939a'], paper: ['#fffef2', '#ffe9ac', '#eeaa6b'],
  pearl: ['#ffffff', '#e0eeff', '#98a1dc'], red: ['#ffd186', '#ff6e56', '#c63357'],
  leather: ['#ffce8e', '#c27957', '#854265'], green: ['#efffa5', '#9bde67', '#329f74'],
};
const paint = c => palette[c] ? 'url(#' + c + ')' : c;
const path = (d, c, stroke = ink, w = 3.4) =>
  `<path d="${d}" fill="${paint(c)}" stroke="${stroke}" stroke-width="${w}"/>`;
const line = (d, c = ink, w = 3) => path(d, 'none', c, w);
const fill = (d, c) => path(d, c, 'none');
const dot = (x,y,r,c,stroke = 'none', w = 3) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${paint(c)}" stroke="${stroke}" stroke-width="${w}"/>`;
const group = (transform, art) => `<g transform="${transform}">${art}</g>`;
const mirror = art => art + group('translate(64 0) scale(-1 1)', art);
const glint = (x,y,r,c = white) => group(`translate(${x} ${y}) scale(${r / 10})`,
  fill('M0-11Q1-1 9 0Q1 1 0 11Q-1 1-9 0Q-1-1 0-11', c));
const star = (x,y,r,c = 'gold') => group(`translate(${x} ${y}) scale(${r / 27})`,
  path('M0-27L8-10 27-7 13 6 16 25 0 16-16 25-13 6-27-7-8-10Z', c, ink, 4)
  + fill('M0-21L0 3-19-5-6-7Z','#fffbd4') + fill('M0 3L19-5 10 5 12 19Z','#fff8'));
const heart = path('M32 56C22 48 5 37 5 22C5 7 24 4 32 18C40 4 59 7 59 22C59 37 42 48 32 56Z','rose') + line('M13 24Q13 16 20 16',white,4);
const moon = path('M42 5A27 27 0 1 0 59 43C31 55 13 21 42 5Z','gold') + line('M13 32Q12 20 23 14',white,3.5);
const bolt = path('M30 4H52L38 25H54L19 61 26 36H10Z','gold') + fill('M32 8H43L29 27H22Z',white);
const wing = path('M6 53Q11 34 23 27Q43 17 58 6Q61 20 49 28L55 27Q52 39 38 43L43 45Q33 55 18 52L11 59Z','pearl')
  + line('M14 49Q26 34 44 26M23 42L36 39','#6474ca',3);
const cross = path('M26 12H38V26H52V38H38V52H26V38H12V26H26Z','pearl',ink,3);
const gem = c => path('M4 24L16 9H48L60 24 32 56Z',c)
  + fill('M7 24L19 23 32 52Z','#fff8') + fill('M21 23L32 11 43 23Z',white)
  + fill('M32 52L44 24H57Z','#33207755') + line('M6 24H58M17 10L22 24 32 54 43 24 47 10',ink,2);
const vial = (c,strong) => path('M23 6H41L38 19H26Z','leather')
  + path('M22 14Q18 19 24 21V25C1 35 10 59 27 59H37C54 59 63 35 40 25V21Q46 19 42 14Z','pearl')
  + fill('M16 37C24 31 32 42 48 35Q56 55 32 56Q12 56 16 37',c)
  + line('M24 21H40M24 15H40',ink,2.6) + line('M18 34L23 30',white,4)
  + group('translate(12 23) scale(.63)',cross) + (strong ? star(47,16,13) : glint(49,23,8));
const orb = c => dot(32,32,25,c,ink,3.7) + line('M13 29Q14 17 26 13',white,3.6);
const wand = line('M10 55L40 25',ink,11) + line('M10 55L40 25','#ff8dbc',5)
  + dot(10,54,5,'gold',ink) + star(41,22,20) + glint(13,18,8,'#7e81ef') + glint(47,49,9,'#f582ac');
const crown = path('M12 47L5 17 21 29 32 9 43 29 59 17 52 47Z','gold')
  + path('M13 43H51L53 52H11Z','paper') + dot(32,34,5,'rose',ink,2)
  + [6,32,58].map(x=>dot(x,x===32?9:17,4,'gold',ink,2.5)).join('');
const castle = mirror(path('M6 28H21V55H6Z','night') + path('M4 28L14 11 24 28Z','rose')
  + line('M13 35V41','#fff099',4)) + path('M20 23H44V56H20Z','pearl')
  + path('M17 24L32 3 47 24Z','night') + path('M26 56V44Q32 32 38 44V56Z','night') + dot(32,30,3,'gold',ink,2);
const book = path('M7 9Q21 6 32 14Q43 6 57 9L60 51Q43 48 32 56Q21 48 4 51Z','night')
  + mirror(path('M32 47Q23 40 10 43L12 5Q24 4 32 12Z','paper',ink,2.6));
const sword = path('M14 39L41 9 59 5 55 23 25 50Z','sky') + fill('M20 38L44 12 54 10 23 43Z',white)
  + path('M6 53L18 39 25 46 12 59Z','night') + path('M6 37L12 30 34 52 27 58Z','gold')
  + dot(20,44,5,'rose',ink,2.5);
const ring = (c, w=4) => dot(32,32,24,'none',c,w);
const snow = Array.from({ length: 6 }, (_,i) => group('rotate('+i*60+' 32 32)',
  line('M32 32V6M24 12L32 19 40 12','#405aa0',7) + line('M32 32V6M24 12L32 19 40 12','#bffaff',3.2))).join('') + dot(32,32,7,'pearl',ink,2);
const fin = (color, crest, tail = 'gold') => path('M40 32L59 16V48Z',tail)
  + path('M4 32Q25 1 49 31Q28 61 4 32Z',color) + dot(17,29,4,ink) + dot(16,28,1.5,white)
  + line('M24 23Q30 33 24 40',white,2) + group('translate(20 -1) scale(.5)',crest);
const bowl = color => path('M9 33Q30 3 55 33Z',color) + path('M5 31H59Q55 56 32 56Q9 54 5 31Z','pearl')
  + line('M15 41Q32 50 49 41', '#8053b3',4) + line('M25 17Q19 12 26 6M37 16Q31 11 38 5');
const art = {
  sproutRush: line('M5 20H21M3 31H14M5 43H19',ink,4)
    + path('M12 52L34 32 21 13 56 27Q64 31 57 37L36 51 38 41Z','green')
    + line('M35 24L50 30',white,3) + glint(48,11,9,'#ffc444'),
  harvestHeart: group('translate(13 15) scale(.76)',heart)
    + path('M32 29Q9 27 8 9Q31 7 32 29Z','green') + path('M32 29Q34 7 56 6Q53 24 32 29Z','mint')
    + line('M32 29V20',ink,3) + glint(11,40,8,'#ffd554'),
  dreamTrain: line('M3 57H61',ink,5) + line('M3 57H61','#ffd554',2)
    + path('M7 20H27V49H7Z','mint') + path('M4 13H30V21H4Z','sky') + path('M12 26H22V36H12Z','gold',ink,2.5)
    + path('M27 28H50Q57 28 57 38Q57 49 50 49H27Z','mint') + path('M39 28L37 15H49L47 28Z','rose')
    + [15,31,47].map(x=>dot(x,51,6.5,'night') + dot(x,51,2.2,'#ffd554')).join('') + star(47,38,8) + glint(56,10,8),
  trainWhistle: path('M8 24H40V14H57V26Q59 53 36 54Q17 54 15 38H8Z','gold') + dot(36,39,9,'night')
    + line('M8 31H23',white,3) + path('M20 24V16H31V24Z','sky') + line('M13 10L9 4M23 8V2M33 10L38 4',ink,3.5) + glint(53,8,7,'#ffb1d2'),
  sleepyGuard: path('M32 4L56 13V31Q55 51 32 60Q9 51 8 31V13Z','sky') + path('M32 11L50 18V31Q49 46 32 53Q15 46 14 31V18Z','pearl',ink,2.5)
    + line('M19 29Q23 34 28 29M36 29Q41 34 45 29',ink,3.2) + dot(32,40,4.2,'rose',ink,2.5) + line('M45 5H57L46 16H58','#7b63d8',4),
  yolk: mirror(path('M26 30Q16 25 4 13Q1 25 10 32L6 33Q11 43 24 43Z','pearl'))
    + dot(32,29,15,'gold',ink,3.5) + dot(27,23,4,white)
    + line('M19 53Q32 58 45 53','#368b71',4) + glint(48,9,8,'#ffb22f'),
  life: path('M8 29H56L51 56H13Z','leather') + line('M17 30Q17 0 32 8Q47 8 47 30',ink,6)
    + dot(20,26,11,'rose',ink) + path('M30 28Q30 9 59 6Q56 29 30 28Z','mint') + path('M6 29H58V38H6Z','paper') + star(32,43,12),
  fishing: fin('sky',star(32,24,19)),
  cloudFin: fin('sky',wing), iceFin: fin('pearl',wing), moonFin: fin('gold',moon),
  roseFin: fin('rose',moon), jadeFin: fin('mint',bolt), boltFin: fin('night',bolt),
  carrot: path('M7 56Q12 8 36 20Q55 36 7 56Z','gold') + path('M34 22Q25 2 43 6L44 16Q61 5 58 24L42 30Z','green') + line('M16 32L24 37M22 44L28 47'),
  berry: path('M9 26Q12 11 32 17Q65 9 51 41Q32 75 13 41Z','rose') + path('M30 17L19 5L36 11L48 6L43 18L55 23L33 22L19 28Z','mint') + dot(22,34,2,white)+dot(37,31,2,white)+dot(32,44,2,white),
  rice: line('M10 58Q34 37 39 14','#468466',5)+[0,1,2].map(i=>group('translate('+(-i*7)+' '+(i*11)+')',dot(46,13,8,'paper',ink)+dot(30,10,7,'pearl',ink))).join(''),
  soup: bowl('gold'), stew: bowl('green'),
  sushi: path('M6 43Q7 22 30 24Q59 23 58 46Q36 61 6 49Z','pearl') + path('M3 37Q7 4 51 17L60 37Q25 28 3 37Z','red') + path('M26 15H37V53H26Z','night'),
  tart: path('M5 31L58 26L53 48Q28 57 10 51Z','gold')+path('M5 31L31 13L58 26Q33 43 5 31Z','paper') + dot(30,19,11,'rose',ink)+glint(27,15,6),
  // メニューと町の施設
  chara: path('M9 56Q9 36 32 36Q55 36 55 56Q32 63 9 56Z','night')
    + path('M14 43L22 36 32 42 42 36 50 43 36 52H28Z','pearl')
    + dot(32,24,16,'paper',ink,3.5) + path('M12 29Q7 8 28 6Q35 0 48 9Q59 16 52 33L43 26 38 17Q32 29 23 27L26 21Q22 26 12 29Z','sky')
    + dot(26,31,2.1,ink) + dot(38,31,2.1,ink) + star(32,49,10) + glint(44,15,6),
  bag: line('M22 15Q22-3 42 15',ink,5) + path('M10 26Q10 12 32 12Q54 12 54 26L58 50Q58 58 48 58H16Q6 58 6 50Z','leather')
    + path('M13 22H51V54H13Z','rose') + path('M15 36H49V53Q32 58 15 53Z','paper')
    + path('M9 24Q8 12 18 12H46Q56 12 55 24L51 32Q32 40 13 32Z','rose')
    + line('M17 19H34','#fff1eb',3.5) + line('M21 45H43','#ad6444',3) + star(32,34,11),
  map: path('M5 14L22 7 41 15 57 8 60 49 42 57 22 50 4 57Z','paper')
    + fill('M22 10L40 17 42 53 22 47Z','#8ee7c4') + line('M22 10V48M41 16L42 54','#925572',2.5)
    + line('M11 43L15 36M23 33L28 34M31 41L36 43','#705bb4',4)
    + path('M43 42C39 36 28 26 28 17A15 15 0 0 1 58 17C58 26 48 36 43 42Z','red')
    + dot(43,17,6,white,ink,2.5),
  chat: path('M56 32Q66 41 56 50L58 60 46 55H32Q24 55 19 45Z','rose')
    + path('M6 27Q5 7 30 7Q54 7 54 26Q54 45 28 45L11 54 13 40Q6 36 6 27Z','sky')
    + line('M13 21Q15 15 23 14',white,3.5) + [19,30,41].map(x=>dot(x,28,3.4,ink)).join(''),
  help: orb('gold') + dot(32,32,20,'paper',ink,2)
    + line('M23 26C23 14 42 14 42 25C42 32 32 31 32 38','#70378e',6) + dot(32,46,3.5,'#70378e'),
  settings: path('M25 4H39L41 12 47 15 54 12 61 24 54 30V35L61 40 54 52 46 49 40 52 39 60H25L23 52 17 49 10 52 3 40 10 35V29L3 24 10 12 18 15 23 12Z','pearl')
    + dot(32,32,15,'night',ink) + dot(32,32,9,'sky',ink,2) + glint(29,29,4),
  craft: path('M8 49L38 19 46 27 16 57Q6 59 8 49Z','leather')
    + group('translate(1 6) scale(.92) rotate(44 38 20)',path('M17 9H50V31H17Z','pearl') + path('M46 6H57V34H46Z','sky')
    + path('M15 8H24V32H15Z','sky')) + glint(15,18,9,'#ffa927') + glint(47,50,10,'#ffab29'),
  shop: path('M10 22H54V55H10Z','paper') + path('M18 35H31V55H18Z','leather') + path('M38 35H49V47H38Z','sky')
    + [0,1,2,3].map(i=>path(`M${12+i*10} 9h10L${18+i*14} 24q-7 13-14 0Z`,i%2?'paper':'rose',ink,2.6)).join('')
    + line('M8 56H56',ink,4),
  bank: path('M6 28Q5 12 18 12H46Q59 12 58 28V53H6Z','leather') + path('M6 25H58V34H6Z','gold')
    + mirror(path('M12 13H18V52H12Z','gold',ink,2.5)) + path('M24 27H40V40L32 46 24 40Z','gold')
    + dot(32,34,3,ink),
  guide: orb('gold') + dot(32,32,19,'night',ink,2) + path('M49 12L39 39 15 52 25 25Z','red',ink,2.8)
    + fill('M18 49L26 27 37 38Z',white) + dot(32,32,4,'gold',ink,2),
  silver: orb('pearl') + dot(32,32,19,'sky','#625995',2.6) + star(32,31,16,'pearl') + glint(48,14,8),
  gate: orb('night') + ring('#ffd26a',3) + line('M18 38C12 23 33 13 42 22C57 37 31 51 26 37Q23 30 34 30',white,4) + glint(49,14,10,'#ffe578'),
  dungeon: path('M4 54V29C4-1 60-1 60 29V54Z','night') + path('M16 54V30Q32 6 48 30V54Z',ink)
    + path('M23 55L41 37M23 37L41 55','none','#ff93ae',4) + star(32,15,10),
  lutinoFeather: path('M9 53Q9 39 17 28L22 30L21 23Q33 7 57 5Q60 20 52 32L41 34L48 37Q44 44 32 48L29 45L29 50Q20 54 9 53Z','gold')
    + fill('M11 51Q19 24 53 9Q33 28 11 51','#fffbe1')
    + line('M6 59Q25 34 49 15',ink,4) + line('M6 59Q25 34 49 15','#fff3bd',1.7)
    + glint(14,13,9,'#ffb543') + glint(52,50,7,'#b681ff'),
  crown, castle, book, sword, wand, moon, bolt, wing, heart, snow,
  // 技、武器、状態
  shot: dot(31,33,23,'rose',ink) + dot(31,33,15,white,ink,2) + dot(31,33,8,'red',ink,2)
    + line('M31 33L51 13',ink,7) + line('M31 33L51 13','#fff4af',3)
    + path('M44 20V11L54 3V11H62L53 20Z','gold',ink,2.5),
  darkShot: line('M5 37L25 17M14 52L32 34M29 57L49 37','#7351c3',5)
    + dot(38,25,20,'night',ink) + group('translate(21 8) scale(.51)',moon)
    + glint(46,18,7) + glint(13,47,9,'#ffae35'),
  blizzard: line('M6 33L23 16M13 45L39 19M20 56L39 37','#6677db',5)
    + group('translate(16 -1) scale(.76)',snow) + star(16,43,11) + glint(49,48,10,'#668ff1'),
  miracle: mirror(path('M23 24Q11 21 3 15Q3 30 13 32L7 33Q10 46 26 46Z','pearl'))
    + group('translate(9 13) scale(.72)',heart) + group('translate(23 25) scale(.28)',cross)
    + group('translate(13 -1) scale(.6)',crown),
  ray: line('M5 36L17 24M40 52L55 37M16 51L46 13','#33ab97',4)
    + group('rotate(12 32 32)',bolt) + glint(50,13,9,white) + glint(13,44,7,'#efff91'),
  horizon: path('M6 16Q34 8 54 35L27 58Q26 35 6 16Z','mint')
    + path('M6 16Q43-1 61 26L54 35Q35 12 6 16Z','gold') + line('M15 20Q33 26 43 46',white,3)
    + glint(16,45,11,'#509c8d') + glint(49,14,7),
  blind: orb('night') + group('translate(9 8) scale(.8)',castle)
    + fill('M3 39Q19 51 34 42Q52 30 62 42Q46 38 41 49Q20 67 3 39','#b093ff')
    + glint(48,12,10,'#fff2a9'),
  otogi: orb('night') + group('translate(7 7) scale(.77)',moon)
    + group('rotate(-30 32 32)',line('M7 26C-12 43 77 43 57 26','#ff95cb',4)) + star(44,19,10),
  depth: moon + dot(40,23,14,'night',ink) + line('M40 14V23L47 26',white,3) + glint(48,42,8,'#ff88c2'),
  recast: line('M7 27C10 10 29 1 45 11M57 37C54 54 35 63 19 53','#426c79',6)
    + path('M39 18L54 17 49 3Z M25 46L10 47 15 61Z','mint',ink,2.6) + group('translate(12 10) scale(.64)',bolt),
  spark: star(28,35,22) + glint(49,12,12,'#ffb734') + glint(52,45,8,'#ff7a85'),
  stun: group('rotate(-18 32 32)',line('M6 31C6 13 58 13 58 31S6 49 6 31',ink,6)
    + line('M6 31C6 13 58 13 58 31S6 49 6 31','#ffca5e',3)) + star(20,22,14) + star(46,40,13),
  lock: line('M17 29V19C17 0 47 0 47 19V29',ink,10) + line('M17 29V19C17 0 47 0 47 19V29','#c7caf7',4)
    + path('M12 24H52Q56 24 56 30V52Q56 58 50 58H14Q8 58 8 52V30Q8 24 12 24Z','gold')
    + dot(32,37,6,ink) + line('M32 38V47',ink,6),
  warning: path('M27 9Q32 2 37 9L60 50Q63 57 55 57H9Q1 57 4 50Z','gold')
    + line('M32 22V36',ink,6) + dot(32,46,3.5,ink),
  // 採取物と消耗品
  potion: vial('mint',false), potion2: vial('rose',true), nanisuru: wand,
  cotton: path('M16 51C-1 49 0 27 14 26C13 10 33 4 41 17C53 13 60 25 55 34C66 46 50 56 41 51Q31 59 21 51Z','pearl')
    + line('M16 30Q28 26 25 38M34 27Q37 21 44 25','#9694d3',3) + glint(41,11,8,'#8dd6ff'),
  herb: path('M29 52Q4 53 5 21Q30 23 31 44Z','green') + path('M28 45Q28 13 58 15Q57 46 28 49Z','mint')
    + line('M19 58L47 27M29 46L15 33','#255d60',4) + star(26,14,11),
  stone: path('M5 43L13 21 36 10 55 23 60 42 41 55 17 53Z','pearl') + fill('M7 42L22 32 42 35 40 53 18 51Z','#9288bd')
    + fill('M42 35L54 25 58 41 41 53Z','#615884') + fill('M16 22L35 13 24 29Z',white) + glint(43,30,9),
  wood: path('M6 37L38 9Q52 4 58 23L27 55Z','leather') + line('M17 35L43 13M27 41L51 20','#90504e',3)
    + dot(19,44,14,'paper',ink) + dot(19,44,7,'none','#b16945',2.7) + path('M35 21Q20 21 24 6Q38 7 35 21Z','green',ink,2.8),
  ice: path('M12 46L21 12 39 4 47 23 38 57Z','sky') + fill('M23 14L36 8 32 25 17 43Z',white)
    + path('M29 55L43 30 57 24 55 45 40 58Z','sky') + fill('M45 32L54 28 36 51Z','#cefbff')
    + glint(14,21,9,'#729aff') + glint(34,26,8),
  jade: gem('mint') + glint(49,18,9), starshard: star(32,32,27),
  thunder: group('translate(4 4) scale(.87)',bolt) + glint(11,15,8,'#ef882a') + glint(48,49,10,'#ef882a'),
  bond: gem('night') + group('translate(14 9) scale(.56)',heart) + glint(51,18,9),
  aurora: path('M10 57Q8 28 27 13Q42 2 57 6Q59 25 44 40Q31 51 17 50Z','mint') + fill('M18 47Q22 26 40 14Q54 9 55 9Q52 28 38 39Z','#b79dff99')
    + line('M11 57Q26 34 47 16M24 39L20 26M33 29L31 17M29 38L41 37',white,3) + glint(49,45,9) + glint(13,17,7,'#8dffd8'),
  pearl: path('M6 34Q6 11 32 9Q58 11 58 34L51 45H13Z','rose') + line('M32 11V36M19 14L25 37M45 14L39 37',ink,2)
    + path('M8 42Q32 34 56 42Q54 58 32 58Q10 58 8 42Z','rose') + dot(32,41,11,'pearl',ink,2.8) + dot(28,37,3.2,white) + glint(53,12,9),
  ember: path('M7 44L15 21 34 9 54 24 58 44 40 56 17 54Z','night') + fill('M15 21L34 9 29 28 14 40Z','#8a5f9d')
    + line('M29 28L22 41 32 47 30 55M29 28L43 34 57 43M43 34L41 21',ink,7) + line('M29 28L22 41 32 47 30 55M29 28L43 34 57 43M43 34L41 21','#ffb13d',3.6) + glint(48,13,9,'#ffd36b'),
  // 日誌と新しい遊び
  journal: path('M9 9Q9 5 13 5H49Q55 5 55 11V54Q55 59 50 59H14Q9 59 9 54Z','leather') + path('M17 9H50V50H17Z','paper',ink,2.6)
    + star(33,24,11) + line('M23 40H44M23 46H38','#b98a6a',3) + path('M42 5H49V22L45.5 18 42 22Z','rose',ink,2.4),
  chest: path('M7 30Q7 10 23 10H41Q57 10 57 30Z','leather') + path('M7 29H57V55H7Z','leather') + line('M17 12V54M47 12V54','#ffd35c',5)
    + line('M7 30H57',ink,4) + path('M25 24H39V40H25Z','gold') + dot(32,31,3,ink) + line('M32 32V36',ink,3) + glint(53,12,9),
  charm: path('M17 19H47L51 54Q32 62 13 54Z','rose') + path('M17 19Q32 27 47 19L45 13H19Z','gold') + line('M26 13Q32 1 38 13',ink,5) + line('M26 13Q32 1 38 13','#ffe18a',2.4)
    + star(32,39,12),
  comet: line('M4 58L30 32M5 42L24 26M22 59L40 42','#8fd8ff',5) + star(41,23,20) + glint(12,12,8),
  medal: path('M18 3H30L36 24H24Z','sky') + path('M46 3H34L28 24H40Z','rose') + dot(32,40,20,'gold',ink,3.4) + star(32,40,12,'pearl'),
  paw: dot(16,25,7,'rose',ink) + dot(27,14,7,'rose',ink) + dot(41,14,7,'rose',ink) + dot(51,26,7,'rose',ink)
    + path('M33 28C46 28 54 42 49 51Q44 57 33 53Q22 57 16 51C11 42 20 28 33 28Z','rose'),
  planet: orb('sky') + group('rotate(-25 32 32)',line('M9 24C-18 44 82 44 55 24',ink,8)
    + line('M9 24C-18 44 82 44 55 24','#ffdb82',4)) + glint(43,12,9),
  galaxy: orb('night') + line('M18 43C4 21 42 16 37 31Q34 39 27 33M46 21C60 43 22 48 27 33','#ffc0ef',3.5)
    + glint(44,12,10,'#ffed95') + glint(17,45,7),
  fire: path('M27 4Q47 14 44 32L53 22C74 65 1 73 9 34Q10 28 16 21L20 30Q32 20 27 4Z','red')
    + fill('M32 54Q18 52 28 38L32 31Q47 49 32 54','#fff89c'),
  water: path('M32 4C26 15 10 28 10 40A22 20 0 0 0 54 40C54 28 38 15 32 4Z','sky') + line('M19 36Q16 43 24 48',white,4),
  train: path('M14 12Q32 2 50 12V46Q50 52 44 52H20Q14 52 14 46Z','sky') + path('M20 18H44V32H20Z','#fffdf4') + line('M32 18V32') + dot(22,42,3.6,'gold',ink,2.6) + dot(42,42,3.6,'gold',ink,2.6) + line('M20 53L13 61M44 53L51 61M18 58H46',ink,3.4) + line('M20 13Q32 7 44 13',white,3),
  park: path('M28 38H36V58H28Z','leather') + path('M32 4C44 4 48 14 46 18C56 20 58 34 48 39C42 45 22 45 16 39C6 34 8 20 18 18C16 14 20 4 32 4Z','green') + line('M22 20Q23 11 31 10',white,3.5) + dot(38,26,3,'rose') + dot(25,31,3,'gold') + line('M14 58H50',ink,3.4),
  plus: line('M10 32H54M32 10V54',ink,8), minus: line('M10 32H54',ink,8),
  close: line('M14 14L50 50M14 50L50 14',ink,8),
};

// 自前のSVGだけを登録。外部の文字列をSVGやURLとして埋め込まない。
const urls = new Map();
function url(key) {
  if (!Object.hasOwn(art, key)) key = 'spark';
  if (!urls.has(key)) {
    const body = art[key];
    const defs = Object.entries(palette).filter(([name]) => body.includes('url(#' + name + ')'))
      .map(([name, [a,b,c]]) => `<linearGradient id="${name}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64" stroke-linecap="round" stroke-linejoin="round"><defs>${defs}</defs>${body}</svg>`;
    urls.set(key, 'data:image/svg+xml,' + encodeURIComponent(svg));
  }
  return urls.get(key);
}

export const icon = key => `<img class="glyph" alt="" aria-hidden="true" draggable="false" src="${url(key)}">`;
const images = new Map();
export async function initIcons(keys) {
  for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon);
  const favicon = document.createElement('link');
  favicon.rel = 'icon'; favicon.href = url('wing'); document.head.append(favicon);
  await Promise.all([...new Set(keys)].map(async key => {
    const image = new Image();
    image.src = url(key);
    try { await image.decode(); images.set(key, image); } catch { /* 古い環境で画像が使えなくても起動は続ける */ }
  }));
}
export function drawIcon(ctx, key, x, y, size) {
  const image = images.get(key);
  if (image) ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
}

export const elements = { 氷: 'snow', 飛: 'wing', 電: 'bolt', 草: 'herb', 火: 'fire', 水: 'water', 光: 'spark', 闇: 'moon' };
