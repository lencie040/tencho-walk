// 敵のイラスト（ばぼちゃんのような線画＋グラデのゆるい絵柄で、その場で描く）
import { canvasTexture } from './util.js';

const LINE = '#3d3566';

function grad(g, x, y, r, c1, c2) {
  const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r * 1.1);
  gr.addColorStop(0, c1); gr.addColorStop(1, c2);
  return gr;
}
function circle(g, x, y, r, fill, stroke = true) {
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = fill; g.fill();
  if (stroke) { g.lineWidth = 3; g.strokeStyle = LINE; g.stroke(); }
}
function eyes(g, x, y, gap, r, kind = 'round') {
  for (const s of [-1, 1]) {
    const ex = x + s * gap;
    if (kind === 'sleep') {
      g.lineWidth = 4; g.strokeStyle = LINE; g.beginPath();
      g.arc(ex, y, r, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      continue;
    }
    if (kind === 'bolt') {
      circle(g, ex, y, r * 1.25, '#555');
      circle(g, ex, y, r, '#151515', false);
      g.strokeStyle = '#ffe04a'; g.lineWidth = 3.5; g.beginPath();
      g.moveTo(ex + r * 0.2, y - r * 0.6); g.lineTo(ex - r * 0.25, y + r * 0.05); g.lineTo(ex + r * 0.25, y + r * 0.05); g.lineTo(ex - r * 0.2, y + r * 0.6); g.stroke();
      continue;
    }
    g.beginPath(); g.ellipse(ex, y, r * 0.8, r, 0, 0, Math.PI * 2); g.fillStyle = '#2a2350'; g.fill();
    circle(g, ex - r * 0.25, y - r * 0.35, r * 0.32, '#fff', false);
    circle(g, ex + r * 0.25, y + r * 0.3, r * 0.14, '#9fd2ff', false);
  }
}
function blush(g, x, y, gap) {
  g.fillStyle = 'rgba(255,140,180,0.45)';
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * gap, y, 11, 6, 0, 0, Math.PI * 2); g.fill(); }
}
function crown(g, x, y, w) {
  g.beginPath();
  g.moveTo(x - w, y); g.lineTo(x - w, y - w * 0.8); g.lineTo(x - w * 0.5, y - w * 0.35);
  g.lineTo(x, y - w * 1.05); g.lineTo(x + w * 0.5, y - w * 0.35); g.lineTo(x + w, y - w * 0.8); g.lineTo(x + w, y);
  g.closePath(); g.fillStyle = '#ffd36e'; g.fill(); g.lineWidth = 3; g.strokeStyle = LINE; g.stroke();
  circle(g, x, y - w * 0.45, w * 0.16, '#ff9cc8');
}
function feet(g, x, y, gap, c = '#eef0ff') {
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * gap, y, 20, 11, 0, 0, Math.PI * 2); g.fillStyle = c; g.fill(); g.lineWidth = 3; g.strokeStyle = LINE; g.stroke(); }
}

const DRAW = {
  moth(g, d) {
    const gold = d.accent;
    for (const side of [-1, 1]) {
      g.save(); g.translate(128, 153); g.scale(side, 1);
      g.strokeStyle = LINE; g.lineWidth = 4; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(18, 1);
      g.bezierCurveTo(57, -75, 114, -99, 119, -77);
      g.quadraticCurveTo(121, -15, 82, 0);
      g.bezierCurveTo(128, 32, 74, 96, 28, 47);
      g.closePath(); g.fillStyle = grad(g, 70, -18, 100, d.color, '#392759'); g.fill(); g.stroke();
      g.strokeStyle = gold; g.lineWidth = 3; g.beginPath();
      g.moveTo(36, -5); g.quadraticCurveTo(100, -14, 107, -71); g.stroke();
      circle(g, 72, 26, 15, gold); circle(g, 72, 26, 9, d.color, false);
      g.fillStyle = gold; g.beginPath(); g.moveTo(78, -55); g.lineTo(84, -42); g.lineTo(93, -40); g.lineTo(77, -29); g.lineTo(67, -38); g.fill();
      g.strokeStyle = LINE; g.beginPath(); g.moveTo(15, -38); g.quadraticCurveTo(15, -82, 42, -85); g.stroke();
      circle(g, 42, -85, 6, gold);
      g.restore();
    }
    feet(g, 128, 240, 19, gold);
    circle(g, 128, 193, 43, grad(g, 128, 188, 47, d.color, '#403166'));
    circle(g, 128, 145, 58, grad(g, 128, 138, 62, '#fff3eb', d.color));
    if (d.boss) {
      g.beginPath(); g.moveTo(70, 116); g.quadraticCurveTo(126, 145, 186, 116);
      g.quadraticCurveTo(180, 184, 128, 169); g.quadraticCurveTo(75, 184, 70, 116);
      g.fillStyle = '#332349'; g.fill(); g.strokeStyle = gold; g.lineWidth = 4; g.stroke();
      for (const x of [104, 152]) circle(g, x, 148, 10, gold, false);
    } else { eyes(g, 128, 145, 23, 10); blush(g, 128, 164, 34); }
    circle(g, 128, 201, 11, gold);
  },
  lantern(g, d) {
    const c = d.accent;
    g.strokeStyle = LINE; g.lineWidth = 6;
    g.beginPath(); g.arc(128, 72, 28, Math.PI, 2 * Math.PI); g.stroke();
    circle(g, 128, 144, 79, grad(g, 128, 166, 83, '#fffacc', d.color));
    for (const y of [72, 215]) {
      g.beginPath(); g.roundRect(83, y - 9, 90, 18, 9); g.fillStyle = '#654976'; g.fill(); g.stroke();
      circle(g, 128, y, 8, c);
    }
    for (const x of [63, 193]) circle(g, x, 177, 14, c);
    eyes(g, 128, 135, 28, 12); blush(g, 128, 158, 43);
    circle(g, 128, 241, 11, c);
  },
  cloud(g, d) {
    feet(g, 100, 236, 0); feet(g, 156, 236, 0);
    const parts = [[128, 150, 70], [72, 170, 44], [184, 170, 44], [96, 120, 42], [160, 118, 46]];
    g.lineWidth = 6; g.strokeStyle = LINE;
    for (const [x, y, r] of parts) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); }
    for (const [x, y, r] of parts) { g.beginPath(); g.arc(x, y, r - 1.5, 0, Math.PI * 2); g.fillStyle = grad(g, x, y, r, '#ffffff', d.accent); g.fill(); }
    eyes(g, 128, 156, 30, 12); blush(g, 128, 180, 46);
    g.lineWidth = 3; g.strokeStyle = LINE; g.beginPath(); g.arc(128, 178, 8, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
  },
  bird(g, d) {
    feet(g, 128, 238, 22, '#ffb36e');
    g.beginPath(); g.moveTo(40, 150); g.quadraticCurveTo(10, 120, 30, 100); g.quadraticCurveTo(60, 120, 70, 150); g.fillStyle = d.accent; g.fill(); g.lineWidth = 3; g.strokeStyle = LINE; g.stroke();
    circle(g, 128, 150, 82, grad(g, 128, 150, 82, '#ffffff', d.color));
    g.beginPath(); g.ellipse(176, 170, 34, 22, -0.5, 0, Math.PI * 2); g.fillStyle = d.accent; g.fill(); g.stroke();
    eyes(g, 112, 132, 26, 11);
    g.beginPath(); g.moveTo(104, 152); g.lineTo(120, 166); g.lineTo(88, 164); g.closePath(); g.fillStyle = '#ffb36e'; g.fill(); g.stroke();
    blush(g, 112, 160, 42);
    g.beginPath(); g.moveTo(128, 70); g.quadraticCurveTo(140, 40, 160, 46); g.stroke();
  },
  bug(g, d) {
    feet(g, 128, 236, 40, '#d8ffd0');
    circle(g, 128, 160, 76, grad(g, 128, 160, 76, '#f4ffe8', d.color));
    for (const [x, y] of [[90, 150], [160, 186], [170, 128]]) circle(g, x, y, 10, d.accent);
    g.lineWidth = 3; g.strokeStyle = LINE;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 24, 92); g.quadraticCurveTo(128 + s * 40, 50, 128 + s * 56, 40); g.stroke(); circle(g, 128 + s * 56, 40, 9, d.accent); }
    eyes(g, 128, 150, 28, 12); blush(g, 128, 176, 44);
  },
  mushroom(g, d) {
    feet(g, 128, 238, 24);
    g.beginPath(); g.roundRect(90, 140, 76, 96, 30); g.fillStyle = '#fff8ee'; g.fill(); g.lineWidth = 3; g.strokeStyle = LINE; g.stroke();
    g.beginPath(); g.ellipse(128, 130, 104, 66, 0, Math.PI, 0); g.quadraticCurveTo(128, 170, 24, 130); g.fillStyle = grad(g, 128, 100, 100, '#ffe1ef', d.color); g.fill(); g.stroke();
    for (const [x, y, r] of [[90, 96, 14], [150, 82, 18], [190, 116, 11], [60, 122, 9]]) circle(g, x, y, r, '#fff');
    eyes(g, 128, 186, 18, 9, 'sleep'); blush(g, 128, 200, 30);
  },
  fox(g, d) {
    g.lineWidth = 3; g.strokeStyle = LINE;
    g.beginPath(); g.moveTo(190, 200); g.bezierCurveTo(250, 190, 250, 110, 210, 120); g.bezierCurveTo(230, 150, 210, 180, 180, 180); g.fillStyle = d.accent; g.fill(); g.stroke();
    feet(g, 128, 236, 30, '#ffffff');
    g.beginPath(); g.ellipse(128, 180, 66, 52, 0, 0, Math.PI * 2); g.fillStyle = grad(g, 128, 180, 66, '#ffffff', d.color); g.fill(); g.stroke();
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 30, 92); g.lineTo(128 + s * 58, 36); g.lineTo(128 + s * 66, 104); g.closePath(); g.fillStyle = d.color; g.fill(); g.stroke(); }
    circle(g, 128, 116, 56, grad(g, 128, 116, 56, '#ffffff', d.color));
    eyes(g, 128, 112, 24, 10); blush(g, 128, 134, 38);
    circle(g, 128, 128, 5, LINE, false);
  },
  snowman(g, d) {
    circle(g, 128, 186, 62, grad(g, 128, 186, 62, '#ffffff', '#d9efff'));
    circle(g, 128, 98, 46, grad(g, 128, 98, 46, '#ffffff', '#d9efff'));
    g.beginPath(); g.roundRect(80, 132, 96, 18, 9); g.fillStyle = d.accent; g.fill(); g.lineWidth = 3; g.strokeStyle = LINE; g.stroke();
    g.beginPath(); g.moveTo(160, 140); g.lineTo(176, 178); g.lineTo(154, 176); g.closePath(); g.fill(); g.stroke();
    eyes(g, 128, 94, 18, 8); blush(g, 128, 112, 30);
    g.beginPath(); g.ellipse(128, 56, 40, 12, 0, 0, Math.PI * 2); g.fillStyle = '#9fd2ff'; g.fill(); g.stroke();
  },
  spark(g, d) {
    g.lineWidth = 3; g.strokeStyle = LINE;
    for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(128 + s * 50, 170); g.lineTo(128 + s * 96, 196); g.lineWidth = 16; g.strokeStyle = '#78e6a8'; g.stroke();
      g.lineWidth = 3; g.strokeStyle = LINE; circle(g, 128 + s * 100, 198, 16, '#eef0ff');
    }
    feet(g, 128, 238, 30);
    g.beginPath(); g.moveTo(128, 64); g.quadraticCurveTo(140, 30, 160, 34); g.stroke();
    g.beginPath(); g.arc(128, 150, 84, Math.PI, 0);
    g.lineTo(212, 190);
    for (let i = 0; i <= 6; i++) g.quadraticCurveTo(212 - i * 28 - 14, 210 - (i % 2) * 10, 212 - (i + 1) * 28, 196);
    g.closePath(); g.fillStyle = grad(g, 128, 140, 90, '#ffffff', d.color); g.fill(); g.stroke();
    eyes(g, 128, 130, 34, 14, 'bolt');
    g.fillStyle = '#ffd93b';
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(128 + s * 34, 104, 12, 5, s * 0.5, 0, Math.PI * 2); g.fill(); }
  },
  leaf(g, d) {
    feet(g, 128, 238, 24);
    g.beginPath(); g.moveTo(128, 30); g.bezierCurveTo(230, 90, 220, 220, 128, 226); g.bezierCurveTo(36, 220, 26, 90, 128, 30);
    g.fillStyle = grad(g, 128, 130, 100, d.accent, d.color); g.fill(); g.lineWidth = 3; g.strokeStyle = LINE; g.stroke();
    g.beginPath(); g.moveTo(128, 40); g.lineTo(128, 110); g.strokeStyle = 'rgba(61,53,102,0.5)'; g.stroke();
    eyes(g, 128, 146, 26, 11); blush(g, 128, 170, 40);
  },
  owl(g, d) {
    feet(g, 128, 238, 24, '#ffcf7a');
    g.lineWidth = 3; g.strokeStyle = LINE; g.lineJoin = 'round';
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 34, 84); g.lineTo(128 + s * 66, 30); g.lineTo(128 + s * 78, 100); g.closePath(); g.fillStyle = d.accent; g.fill(); g.stroke(); }
    circle(g, 128, 156, 80, grad(g, 128, 150, 84, '#ffffff', d.color));
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 74, 120); g.quadraticCurveTo(128 + s * 118, 170, 128 + s * 72, 222); g.quadraticCurveTo(128 + s * 54, 170, 128 + s * 74, 120); g.fillStyle = d.accent; g.fill(); g.stroke(); }
    g.strokeStyle = d.accent; g.lineWidth = 4;
    for (const [x, y] of [[108, 196], [128, 204], [148, 196], [118, 218], [138, 218]]) { g.beginPath(); g.arc(x, y, 8, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke(); }
    for (const s of [-1, 1]) circle(g, 128 + s * 32, 130, 30, '#fffdf4');
    eyes(g, 128, 130, 30, 14);
    g.strokeStyle = LINE; g.lineWidth = 3;
    g.beginPath(); g.moveTo(116, 148); g.lineTo(140, 148); g.lineTo(128, 168); g.closePath(); g.fillStyle = '#ffb347'; g.fill(); g.stroke();
    blush(g, 128, 168, 48);
  },
  jelly(g, d) {
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const x = 74 + i * 21.6, sway = (i % 2 ? 1 : -1) * 13;
      for (const [w, c] of [[13, LINE], [7, i % 2 ? d.accent : d.color]]) {
        g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(x, 150);
        g.bezierCurveTo(x + sway, 180, x - sway, 206, x + sway * 0.5, 238 - (i % 3) * 7); g.stroke();
      }
    }
    g.lineWidth = 3.5; g.strokeStyle = LINE;
    g.beginPath(); g.moveTo(34, 152); g.bezierCurveTo(30, 40, 226, 40, 222, 152);
    for (let i = 0; i < 6; i++) g.quadraticCurveTo(222 - i * 31.3 - 15.6, 180, 222 - (i + 1) * 31.3, 152);
    g.closePath(); g.fillStyle = grad(g, 128, 108, 96, '#ffffff', d.color); g.fill(); g.stroke();
    g.globalAlpha = 0.55; g.fillStyle = d.accent;
    for (const [x, y, rx, ry, r] of [[128, 82, 18, 11, 0], [84, 100, 13, 9, -0.5], [172, 100, 13, 9, 0.5]]) { g.beginPath(); g.ellipse(x, y, rx, ry, r, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
    eyes(g, 128, 130, 30, 12); blush(g, 128, 150, 46);
  },
  seahorse(g, d) {
    g.lineWidth = 3.5; g.strokeStyle = LINE; g.lineJoin = 'round';
    // 背びれ
    g.beginPath(); g.moveTo(164, 108); g.quadraticCurveTo(226, 112, 214, 170); g.quadraticCurveTo(190, 160, 168, 178); g.closePath(); g.fillStyle = d.accent; g.fill(); g.stroke();
    // 胴としっぽ
    g.beginPath(); g.moveTo(100, 104); g.bezierCurveTo(70, 160, 90, 206, 134, 212); g.bezierCurveTo(166, 216, 168, 246, 140, 246); g.bezierCurveTo(124, 246, 120, 232, 132, 230);
    g.bezierCurveTo(108, 224, 96, 248, 128, 253); g.bezierCurveTo(196, 260, 206, 200, 174, 180); g.bezierCurveTo(192, 140, 176, 112, 160, 96); g.closePath();
    g.fillStyle = grad(g, 128, 156, 86, '#f4fffb', d.color); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(61,53,102,.35)'; for (const y of [140, 158, 176]) { g.beginPath(); g.moveTo(94, y); g.quadraticCurveTo(118, y + 9, 140, y); g.stroke(); }
    g.strokeStyle = LINE;
    // 冠と頭、長い口
    g.beginPath(); g.moveTo(96, 52); g.lineTo(100, 18); g.lineTo(120, 38); g.lineTo(136, 10); g.lineTo(148, 40); g.lineTo(172, 26); g.lineTo(166, 60); g.closePath(); g.fillStyle = d.accent; g.fill(); g.stroke();
    g.beginPath(); g.roundRect(30, 88, 66, 26, 12); g.fillStyle = d.color; g.fill(); g.stroke();
    circle(g, 128, 86, 50, grad(g, 128, 82, 52, '#f4fffb', d.color));
    eyes(g, 118, 82, 22, 11); blush(g, 118, 106, 32);
  },
  coal(g, d) {
    feet(g, 128, 238, 30, d.accent);
    // 頭の火
    g.lineWidth = 3.5; g.strokeStyle = LINE; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(84, 98); g.quadraticCurveTo(70, 60, 98, 38); g.quadraticCurveTo(102, 56, 114, 56); g.quadraticCurveTo(112, 22, 142, 6); g.quadraticCurveTo(140, 40, 160, 54); g.quadraticCurveTo(168, 48, 166, 34); g.quadraticCurveTo(192, 64, 174, 98); g.closePath();
    g.fillStyle = d.accent; g.fill(); g.stroke();
    g.beginPath(); g.moveTo(104, 98); g.quadraticCurveTo(104, 72, 130, 54); g.quadraticCurveTo(134, 74, 152, 98); g.closePath(); g.fillStyle = '#fff0a8'; g.fill();
    g.beginPath(); g.moveTo(60, 118); g.lineTo(98, 84); g.lineTo(162, 82); g.lineTo(202, 122); g.lineTo(206, 186); g.lineTo(168, 226); g.lineTo(88, 226); g.lineTo(50, 184); g.closePath();
    g.fillStyle = grad(g, 128, 150, 92, '#a3778a', d.color); g.fill(); g.stroke();
    g.strokeStyle = d.accent; g.lineWidth = 5; g.beginPath(); g.moveTo(62, 176); g.lineTo(84, 188); g.lineTo(78, 210); g.moveTo(196, 140); g.lineTo(178, 152); g.lineTo(188, 172); g.moveTo(140, 86); g.lineTo(146, 102); g.stroke();
    eyes(g, 128, 146, 30, 13);
    g.fillStyle = 'rgba(255,150,80,.6)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(128 + s * 48, 170, 11, 6, 0, 0, Math.PI * 2); g.fill(); }
    g.lineWidth = 3; g.strokeStyle = LINE; g.beginPath(); g.arc(128, 170, 9, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
  },
  lizard(g, d) {
    g.lineWidth = 3.5; g.strokeStyle = LINE; g.lineJoin = 'round';
    // しっぽの火
    g.beginPath(); g.moveTo(170, 206); g.bezierCurveTo(236, 212, 236, 150, 212, 136); g.lineTo(196, 152); g.bezierCurveTo(212, 172, 196, 186, 166, 176); g.closePath(); g.fillStyle = d.color; g.fill(); g.stroke();
    g.beginPath(); g.moveTo(186, 146); g.quadraticCurveTo(182, 104, 206, 82); g.quadraticCurveTo(208, 100, 222, 100); g.quadraticCurveTo(240, 128, 222, 146); g.closePath(); g.fillStyle = d.accent; g.fill(); g.stroke();
    feet(g, 122, 238, 32, '#ffe3c8');
    g.beginPath(); g.ellipse(124, 184, 58, 52, 0, 0, Math.PI * 2); g.fillStyle = grad(g, 124, 184, 62, '#ffd9b8', d.color); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(120, 196, 34, 36, 0, 0, Math.PI * 2); g.fillStyle = '#fff1d8'; g.fill();
    // えりまき
    g.beginPath(); g.moveTo(52, 116); g.lineTo(24, 88); g.lineTo(52, 72); g.lineTo(44, 38); g.lineTo(82, 48); g.lineTo(98, 20); g.lineTo(124, 42); g.lineTo(152, 20); g.lineTo(166, 48); g.lineTo(204, 38); g.lineTo(194, 74); g.lineTo(222, 90); g.lineTo(194, 118); g.closePath();
    g.fillStyle = d.accent; g.fill(); g.stroke();
    g.beginPath(); g.ellipse(122, 108, 66, 52, 0, 0, Math.PI * 2); g.fillStyle = grad(g, 122, 104, 66, '#ffe3cc', d.color); g.fill(); g.stroke();
    eyes(g, 122, 102, 32, 13); blush(g, 122, 126, 46);
    g.beginPath(); g.arc(122, 124, 13, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
  },
  phoenix(g, d) {
    g.lineWidth = 3.5; g.strokeStyle = LINE; g.lineJoin = 'round';
    // 尾羽
    for (const [dx, h, c] of [[-46, 30, d.accent], [46, 30, d.accent], [-24, 14, d.color], [24, 14, d.color], [0, 4, '#ffb347']]) {
      g.beginPath(); g.moveTo(128 + dx * 0.3, 190); g.quadraticCurveTo(128 + dx * 1.7, 214, 128 + dx * 1.35, 252 - h); g.quadraticCurveTo(128 + dx * 0.5, 240 - h * 0.4, 128 - dx * 0.1, 196); g.closePath(); g.fillStyle = c; g.fill(); g.stroke();
    }
    // 炎のつばさ
    for (const s of [-1, 1]) {
      g.save(); g.translate(128, 0); g.scale(s, 1);
      g.beginPath(); g.moveTo(40, 150); g.bezierCurveTo(56, 88, 84, 66, 122, 42); g.quadraticCurveTo(112, 78, 124, 92); g.quadraticCurveTo(104, 100, 118, 128); g.quadraticCurveTo(94, 128, 104, 160); g.quadraticCurveTo(76, 154, 78, 186); g.quadraticCurveTo(56, 190, 40, 176); g.closePath();
      const w = g.createLinearGradient(30, 180, 122, 50); w.addColorStop(0, d.color); w.addColorStop(0.55, '#ff9c3f'); w.addColorStop(1, '#fff0a0');
      g.fillStyle = w; g.fill(); g.stroke();
      g.strokeStyle = 'rgba(255,248,210,.85)'; g.beginPath(); g.moveTo(52, 156); g.quadraticCurveTo(76, 108, 108, 72); g.moveTo(58, 170); g.quadraticCurveTo(80, 138, 100, 124); g.stroke();
      g.strokeStyle = LINE; g.restore();
    }
    feet(g, 128, 236, 18, d.accent);
    g.beginPath(); g.ellipse(128, 168, 54, 58, 0, 0, Math.PI * 2); g.fillStyle = grad(g, 128, 166, 62, '#ffe9b8', d.color); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(98, 176); for (let i = 0; i < 4; i++) g.quadraticCurveTo(105 + i * 15, 202, 113 + i * 15, 178); g.quadraticCurveTo(128, 134, 98, 176); g.fillStyle = '#fff4d2'; g.fill();
    circle(g, 128, 108, 45, grad(g, 128, 104, 48, '#fff0cc', d.color));
    for (const [x, y, x2, y2] of [[104, 72, 78, 34], [152, 72, 178, 34]]) { g.beginPath(); g.moveTo(x - 7, y); g.quadraticCurveTo(x2 - 4, y2 + 14, x2, y2); g.quadraticCurveTo(x2 + 10, y2 + 22, x + 9, y + 2); g.closePath(); g.fillStyle = d.accent; g.fill(); g.stroke(); }
    eyes(g, 128, 106, 20, 11);
    g.beginPath(); g.moveTo(115, 120); g.quadraticCurveTo(128, 112, 141, 120); g.lineTo(128, 142); g.closePath(); g.fillStyle = '#ffce4a'; g.fill(); g.stroke();
    blush(g, 128, 124, 33);
  },
  core(g, d) {
    // 金の枠と稲妻の紋章で、採取用の翠晶と区別する。
    function facet(points, color, stroke = false) {
      g.beginPath();
      for (const [x, y] of points) g.lineTo(x, y);
      g.closePath(); g.fillStyle = color; g.fill();
      if (stroke) { g.lineWidth = 6; g.strokeStyle = LINE; g.stroke(); }
    }
    g.lineJoin = 'round';
    facet([[128, 9], [207, 112], [128, 244], [49, 112]], d.accent, true);
    facet([[128, 26], [194, 112], [128, 223], [62, 112]], d.color);
    facet([[128, 26], [128, 120], [62, 112]], '#dcfff6');
    facet([[194, 112], [128, 223], [128, 120]], '#397797');
    facet([[143, 58], [91, 134], [124, 130], [110, 180], [165, 103], [133, 108]], d.accent, true);
    for (const x of [26, 230]) facet([[x, 99], [x+12, 125], [x, 152], [x-12, 125]], d.accent, true);
  },
  golem(g, d) {
    g.lineWidth = 3; g.strokeStyle = LINE;
    for (const s of [-1, 1]) { g.beginPath(); g.roundRect(128 + s * 74 - 20, 120, 40, 80, 14); g.fillStyle = d.accent; g.fill(); g.stroke(); }
    feet(g, 128, 238, 36, '#c9d6e3');
    g.beginPath(); g.moveTo(128, 50); g.lineTo(196, 96); g.lineTo(186, 210); g.lineTo(70, 210); g.lineTo(60, 96); g.closePath();
    g.fillStyle = grad(g, 128, 120, 110, '#f4fff9', d.color); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(128, 50); g.lineTo(128, 210); g.moveTo(60, 96); g.lineTo(128, 130); g.lineTo(196, 96); g.strokeStyle = 'rgba(61,53,102,0.35)'; g.stroke();
    eyes(g, 128, 150, 28, 12, 'bolt');
    for (const [x, y] of [[92, 186], [168, 186]]) circle(g, x, y, 9, '#ffd93b');
  },
};

export function enemyTexture(type, def, shiny) {
  if (shiny) def = { ...def, color: '#ffcf3f', accent: '#fff3b0' }; // きらめき個体は金色
  return canvasTexture((shiny ? 'gold:' : 'enemy:') + type, 256, 256, (g) => {
    const f = DRAW[def.look] || DRAW.cloud;
    g.save();
    if (def.boss) { g.translate(128, 256); g.scale(0.92, 0.92); g.translate(-128, -256); }
    f(g, def);
    g.restore();
    if (def.boss) crown(g, 128, def.look === 'phoenix' ? 82 : 64, 30);
  });
}

// 立ち絵が読み込めなかったとき用のシルエット
export function fallbackCharTexture(ch) {
  return canvasTexture('fallback:' + ch.id, 256, 384, (g) => {
    const c = ch.elements?.[0] ? '#c9b6ff' : '#ddd';
    feet(g, 128, 370, 30);
    g.beginPath(); g.roundRect(70, 170, 116, 190, 50); g.fillStyle = c; g.fill(); g.lineWidth = 3; g.strokeStyle = LINE; g.stroke();
    circle(g, 128, 120, 74, grad(g, 128, 120, 74, '#ffffff', c));
    eyes(g, 128, 120, 28, 12); blush(g, 128, 146, 44);
    g.fillStyle = LINE; g.font = 'bold 30px sans-serif'; g.textAlign = 'center';
    g.fillText(ch.short || ch.name, 128, 260);
  });
}
