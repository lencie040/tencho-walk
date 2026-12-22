// 数字は音階上の位置。0が主音、7は1オクターブ上。空白は休符、- は前の音を伸ばす。
// 4小節の動機と返答を、和音・リズム・楽器を入れ替えながら32小節に展開する。
const major = [0,2,4,5,7,9,11], minor = [0,2,3,5,7,8,10], dorian = [0,2,3,5,7,9,10];
function tune(bpm, root, scale, chords, theme, reply, voice, groove) {
  return { bpm, root, scale, chords, bars:[...theme.split('|'), ...reply.split('|')], voice, groove };
}
export const songs = {
  town: tune(88,60,major,'0543414002534154',
    '2-4-7--6|5--42-  |3-5-7-5-|4--- 1-2','4--6724-|2--102-4|1-3-5-31|0-----  ','bell','lilt'),
  village: tune(104,62,major,'0304504102143504',
    '0 2 4- 2|3-5- 32 |0 2-42-0|1---  21','5-72 42 |0-4-7--6|4 1-32-1|0----   ','reed','skip'),
  moon: tune(74,58,minor,'0356204305612540',
    '7--- 542|3--5  76|5-7-- 52|6--- 46-','2--46-7-|9--87-  |6-4-1--2|0----   ','flute','sway'),
  field: tune(112,62,major,'0340521404323154',
    '4 2-0 24|5--7 5-3|6-4-1-24|2---  42','5-727- 9|8--64- 2|3-5-8-76|7---  54','flute','skip'),
  forest: tune(92,60,dorian,'0534062305362040',
    '0-2 4- 5|7--5 2- |3- 05--7|4--- 21-','7- 942--|6- 46- 5|4--20- 2|3--- 5-3','reed','lilt'),
  danger: tune(116,57,minor,'0506434003651420',
    '0--04 32|5-- 75-4|2-0  024|6---  46','4 4-617-|5-- 30-5|4-6- 1-4|0----   ','bow','march'),
  cave: tune(68,55,dorian,'0105304605136400',
    '0--- 2  |1-- 3-  |4-  7-  |5-----  ','3-- 2-0-|2--4    |6--  4-1|0---    ','bell','hush'),
  boss: tune(144,57,minor,'0056340056316540',
    '0 024-20|7-4  247|5 57 975|6--4 164','3-5-7 53|4 4-6714|7-4-20-2|0---  42','bow','drive'),
  river: tune(82,65,major,'0314053410530410',
    '2-- 4-2 |3-- 5-7 |5--32- 0|1----  2','4-  7- 4|5-7-9--7|5--3 20-|4----   ','flute','sway'),
  tide: tune(78,59,dorian,'0623054303256100',
    '0-- 4-7-|6-- 4-1-|2-  46-4|3---  53','4-7-- 42|5--7 9--|8-6- 4-1|0-----  ','bell','sway'),
  aurora: tune(80,64,major,'0523041503260410',
    '4--- 7-9|8-- 6-4-|5-  79--|6---  42','9-- 7-5-|6--4 2--|4-5-7- 9|7-----  ','bell','sway'),
  abyss: tune(72,53,dorian,'0360415203640510',
    '0-- 2-4-|7---  54|3-- 5-7-|4-- 2-- ','9--7 5--|6- 4-2--|5- 7-9--|4-----  ','flute','lilt'),
  ember: tune(126,55,minor,'0605340606543210',
    '0-0 34 5|7--5 4-2|0-0 57 6|4---  32','7-7 97-5|6-- 4-2-|3-5 7-9-|4-- 2 0-','reed','march'),
};
export function musicFor(m) {
  if (m.music) return m.music;
  if (m.water) return m.water === 'river' ? 'river' : 'tide';
  if (m.dungeon) return 'cave';
  if (m.zone === 'red') return 'danger';
  if (m.country === 'レー国') return 'moon';
  if (m.town) return m.town === 'village' ? 'village' : 'town';
  return m.zone === 'yellow' ? 'forest' : 'field';
}
const patterns = {
  lilt:['0 2 1 2 ','0 12 21 '], skip:['0 21 2 1','0 1 321 '],
  sway:['0 1 2  1','0  2 13 '], hush:['0   2   ','  1   3 '],
  march:['0 1 202 ','0 2 3 21'], drive:['01202021','0 213210'],
};
export function scoreStep(song, step) {
  const bar = Math.floor(step/8)%32, pulse = step%8;
  const section = Math.floor(bar/8), phrase = bar%4;
  const chord = Number(song.chords[bar%16]);
  const degree = n => song.root + song.scale[n%7] + 12*Math.floor(n/7);
  const { groove } = song;
  const beats = [];
  const note = (part, midi, length, gain) => beats.push({part,midi,length,gain});
  const driving = groove === 'drive' || groove === 'march';
  const sparse = section === 2 && phrase < 2;
  if (!pulse) {
    for (const offset of [0,2,4]) note('pad',degree(chord+offset)-12,7.8,sparse ? .04 : .025);
  }
  if (!pulse || (!sparse && (pulse===4 || (driving && pulse%2===0)))) {
    note('bass',degree(chord+(pulse===4 && bar%2 ? 4 : 0))-24,driving?1.7:3.6,.085);
  }
  const pick = patterns[groove][(bar+section)%2][pulse];
  if (pick !== ' ' && (!sparse || pulse%4===0)) {
    note('pluck', degree(chord+[0,2,4,7][Number(pick)]), 2.3, pulse%2 ? .036 : .052);
  }
  // 引き算の間奏をはさみ、終盤は返答に下声を重ねる。
  const motif = song.bars[phrase + ([0,1,1,0,0,1,0,1][Math.floor(bar/4)]*4)];
  if (!sparse && /[0-9]/.test(motif[pulse])) {
    let len=1;
    while (motif[pulse+len]==='-') len++;
    const d = Number(motif[pulse]);
    note(section===2 ? 'bell' : song.voice,degree(d)+12,len+.35,.067);
    if (section===3 && len>1) note('flute',degree(d+5),len,.027);
  }
  if (section===1 && pulse===5 && phrase!==3) note('bell',degree(chord+4)+12,2,.035);
  if (!sparse && (driving || groove==='skip' || (section%2 && groove!=='hush'))) {
    if (pulse===0 || (pulse===4 && driving) || (pulse===3 && groove==='drive')) note('drum',0,1,driving ? .12 : .055);
    if (pulse===2 || pulse===6 || (phrase===3 && pulse===7)) note('hat',0,1,driving ? .043 : .018);
  }
  return beats;
}
