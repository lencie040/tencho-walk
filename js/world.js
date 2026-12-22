// 地図の上に立つもの（浮島の駅・城のモール・公園の結晶・敵・キャラ）。MapLibre と同じ画面に three.js で描く
import * as THREE from '../lib/three.module.min.js';
import { MercatorCoordinate } from '../lib/maplibre-gl.mjs';
import { blobTexture, glowTexture } from './util.js';
import { enemyTexture } from './sprites.js';
import { CHARACTERS, COUNTRIES, ENEMIES, charById, TEAM } from './data.js';
import { local, mpp } from './geo.js';
import { Actor, loadModel } from './model.js';

const V3 = THREE.Vector3, tall = (c) => 0.35 + 0.65 * c.h; // 小さなキャラは、地図では少し大きめに出す
// 色つきの部品を1つの形にまとめて、描く回数を減らす
class Shape {
  constructor() { this.pos = []; this.nor = []; this.col = []; }
  add(geo, color, x = 0, y = 0, z = 0, o = {}) {
    const m = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), new V3(o.sx || 1, o.sy || 1, o.sz || 1));
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m); if (o.flat !== false) g.computeVertexNormals();
    const c = new THREE.Color(color);
    this.pos.push(...g.attributes.position.array); this.nor.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) this.col.push(c.r, c.g, c.b);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (n, a) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3));
    f('position', this.pos); f('normal', this.nor); f('color', this.col); return g;
  }
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);

function islandShape(r, y) { // 浮島の土台
  return new Shape().add(cyl(r, r * 0.92, 0.07, 14), '#8fdc8c', 0, y).add(cone(r * 0.95, r * 1.05, 9), '#b99c86', 0, y - r * 0.55, 0, { rx: Math.PI })
    .add(cone(r * 0.4, r * 0.6, 6), '#9d8274', r * 0.35, y - r * 0.5, r * 0.1, { rx: Math.PI }).add(new THREE.IcosahedronGeometry(r * 0.16, 0), '#5fbf78', -r * 0.68, y + 0.1, r * 0.3).add(new THREE.IcosahedronGeometry(r * 0.13, 0), '#74cf86', r * 0.7, y + 0.09, r * 0.35);
}
function stationShapes() {
  const y = 0.62, body = islandShape(0.36, y)
    .add(box(0.42, 0.15, 0.2), '#fff7e6', 0, y + 0.11).add(box(0.13, 0.32, 0.13), '#fffdf6', 0, y + 0.2, 0.01)
    .add(cyl(0.045, 0.045, 0.012, 16), '#ffffff', 0, y + 0.29, 0.08, { rx: Math.PI / 2 }).add(box(0.008, 0.03, 0.01), '#3b3566', 0, y + 0.3, 0.09).add(box(0.024, 0.008, 0.01), '#3b3566', 0.01, y + 0.29, 0.09)
    .add(box(0.05, 0.09, 0.01), '#8a6a5a', 0, y + 0.08, 0.105).add(box(0.05, 0.05, 0.01), '#8fd3ff', -0.13, y + 0.12, 0.103).add(box(0.05, 0.05, 0.01), '#8fd3ff', 0.13, y + 0.12, 0.103)
    .add(box(0.6, 0.012, 0.015), '#8b84a8', 0, y + 0.045, 0.17).add(box(0.6, 0.012, 0.015), '#8b84a8', 0, y + 0.045, 0.22);
  const roof = new Shape().add(cone(0.17, 0.1, 4), '#fff', -0.13, y + 0.235, 0, { ry: Math.PI / 4, sx: 0.95, sz: 1 }).add(cone(0.17, 0.1, 4), '#fff', 0.13, y + 0.235, 0, { ry: Math.PI / 4, sx: 0.95, sz: 1 }).add(cone(0.12, 0.14, 4), '#fff', 0, y + 0.43, 0.01, { ry: Math.PI / 4 }).add(new THREE.TorusGeometry(0.27, 0.022, 6, 28), '#fff', 0, 0.02, 0, { rx: Math.PI / 2 });
  return [body.build(), roof.build()];
}
function mallShapes() {
  const y = 0.62, body = islandShape(0.48, y).add(box(0.62, 0.2, 0.3), '#fff7e6', 0, y + 0.13).add(box(0.14, 0.15, 0.02), '#8a6a5a', 0, y + 0.1, 0.155), roof = new Shape();
  for (const [x, z, h] of [[-0.3, 0.1, 0.36], [0.3, 0.1, 0.36], [0, -0.05, 0.5]]) { body.add(cyl(0.085, 0.09, h, 10), '#fffdf6', x, y + h / 2, z).add(box(0.04, 0.05, 0.01), '#ffd45e', x, y + h * 0.75, z + 0.085); roof.add(cone(0.125, 0.18, 10), '#fff', x, y + h + 0.09, z); }
  for (let i = -2; i <= 2; i++) roof.add(box(0.07, 0.045, 0.05), '#fff', i * 0.125, y + 0.25, 0.135);
  roof.add(new THREE.TorusGeometry(0.36, 0.026, 6, 32), '#fff', 0, 0.02, 0, { rx: Math.PI / 2 });
  return [body.build(), roof.build()];
}
function parkShapes() {
  const base = new Shape().add(new THREE.TorusGeometry(0.24, 0.022, 6, 24), '#fffdf4', 0, 0.02, 0, { rx: Math.PI / 2 }).add(cyl(0.02, 0.028, 0.14, 6), '#a07a5c', -0.2, 0.07, -0.1).add(new THREE.IcosahedronGeometry(0.1, 0), '#4fbf72', -0.2, 0.2, -0.1).add(cyl(0.02, 0.028, 0.1, 6), '#a07a5c', 0.2, 0.05, -0.06).add(new THREE.IcosahedronGeometry(0.075, 0), '#6fd388', 0.2, 0.15, -0.06);
  const gem = new Shape().add(new THREE.OctahedronGeometry(0.17, 0), '#fff', 0, 0, 0, { sy: 1.45 });
  for (const s of [-1, 1]) for (const [a, l] of [[0.5, 0.2], [0.15, 0.17], [-0.2, 0.13]]) gem.add(new THREE.OctahedronGeometry(l / 2, 0), '#fff', s * (0.2 + l * 0.25), a * 0.16, 0, { sx: 1.1, sy: 0.24, sz: 0.2, rz: s * a });
  return [base.build(), gem.build()];
}

export class World {
  constructor(field) {
    this.field = field; this.origin = null; this.objects = new Map(); this.time = 0; this.goal = null; this.onFrame = null; this.lag = 0; // lag: 1コマにかかる時間の平均
    const scene = this.scene = new THREE.Scene(), front = this.front = new THREE.Scene();
    for (const s of [scene, front]) { s.add(new THREE.HemisphereLight('#ffffff', '#b9a8d8', 2.1)); const d = new THREE.DirectionalLight('#fff3d8', 1.7); d.position.set(-0.5, 1, 0.7); s.add(d); }
    this.camera = new THREE.Camera();
    this.geo = { s: stationShapes(), m: mallShapes(), p: parkShapes() };
    this.body = new THREE.MeshLambertMaterial({ vertexColors: true });
    const tint = (c, e = 0) => new THREE.MeshLambertMaterial({ vertexColors: true, color: c, emissive: c, emissiveIntensity: e });
    this.tint = [...COUNTRIES.map((c) => tint(c.color, 0.25)), tint('#c7bfd8', 0.1)];
    this.gem = { ready: tint('#3fc7ff', 0.45), fresh: tint('#ff8fc4', 0.45), wait: tint('#8d86a8', 0.05) };
    this.beam = COUNTRIES.map((c) => c.color).concat('#ffffff').map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    this.beamGeo = new THREE.CylinderGeometry(0.1, 0.25, 0.5, 14, 1, true); this.beamGeo.translate(0, 0.25, 0);
    this.plane = new THREE.PlaneGeometry(1, 1); this.plane.translate(0, 0.5, 0);
    this.flat = new THREE.PlaneGeometry(1, 1); this.flat.rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity: 0.55 });
    this.mats = new Map(); this.boards = new Set();
    this.flank = -1; this.split = false; // 仲間がいる側（-1=左） / 両わきに分かれているか
    this.party = CHARACTERS.map((c) => { const g = this.board('c' + c.id, 0.001); front.add(g); return g; });
    this.pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 6, 18, 1, true).translate(0, 3, 0), new THREE.MeshBasicMaterial({ color: '#ffd45e', transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.pillar.visible = false; scene.add(this.pillar);
    this.layer = { id: 'world', type: 'custom', renderingMode: '3d', onAdd: (map, gl) => this.init(map, gl), prerender: () => this.prerender(), render: (gl, a) => this.render(a) };
  }
  // 立て看板のように、いつもカメラを向く絵。key: c1=キャラ1  k1=駅の上に立つキャラ1  e:kumopoko=敵
  board(key, px) {
    const g = new THREE.Group(), mesh = new THREE.Mesh(this.plane, this.boardMat(key)), sh = new THREE.Mesh(this.flat, this.shadowMat);
    mesh.rotation.order = 'YXZ'; sh.renderOrder = -1; g.add(sh, mesh); g.userData = { mesh, sh, px, key, aspect: 1 };
    const m = this.boardMat(key); m.userData.ready.then((a) => { g.userData.aspect = a; });
    return g;
  }
  boardMat(key) {
    if (this.mats.has(key)) return this.mats.get(key);
    // 歩くキャラと敵は、足もとが手前のものほど後に描いて重ねる
    const depth = key[0] === 'k', m = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, toneMapped: false, depthTest: depth, depthWrite: depth });
    if (key[0] !== 'e') {
      m.visible = false; const c = charById(+key.slice(1)), pic = (dir) => new THREE.TextureLoader().loadAsync(`${dir}/${c.img}.webp`);
      m.userData.ready = (depth && c.model ? pic('models').catch(() => pic('img')) : pic('img')).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; m.map = t; m.visible = true; m.needsUpdate = true; this.field.map.triggerRepaint(); return t.image.width / t.image.height; }).catch(() => 1);
    } else {
      const [, id, gold] = key.split(':'); m.map = enemyTexture(id, ENEMIES[id], !!gold); m.userData.ready = Promise.resolve(1);
    }
    this.mats.set(key, m); return m;
  }
  // 3Dモデルのあるキャラは、読み込めたら絵と入れかえる。失敗したら絵のままにして、30秒後にもう一度ためす
  // （駅の上に立つ姿は数が多いので、3Dモデルから撮った絵 models/xxxx.webp を使う）
  dress(g, id) {
    const u = g.userData, c = charById(id);
    if (!c.model || u.actor || u.retry > this.time) return;
    u.retry = this.time + 30;
    loadModel(c.img).then((m) => {
      if (!u.actor) { u.actor = new Actor(m, { ...c.model, px: 104 * tall(c) * this.field.map.getPixelRatio() }); u.mesh.material = u.actor.material; }
    }).catch((e) => console.warn('3Dモデルを読めませんでした', e));
  }
  init(map, gl) {
    this.renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
    this.renderer.autoClear = false;
  }
  setOrigin(p) {
    this.origin = { lon: p.lon, lat: p.lat };
    const m = MercatorCoordinate.fromLngLat([p.lon, p.lat], 0), k = m.meterInMercatorCoordinateUnits();
    this.model = new THREE.Matrix4().makeTranslation(m.x, m.y, m.z).scale(new V3(k, -k, k)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
    for (const o of this.objects.values()) this.put(o.g, o.at);
  }
  put(g, p) { const l = local(this.origin, p); g.position.set(l.x, 0, -l.y); }
  // items: [{id, kind:'s'|'m'|'p'|'e', lon, lat, ...}] を今の表示に合わせる
  sync(items) {
    const keep = new Set();
    for (const it of items) {
      keep.add(it.id); let o = this.objects.get(it.id);
      const sig = `${it.owner ?? 3}|${it.state || ''}|${it.leader || ''}`;
      if (o && o.sig !== sig) { this.drop(it.id); o = null; }
      if (!o) { o = { g: this.build(it), it, at: it, sig, born: this.time }; this.objects.set(it.id, o); (it.kind === 'e' ? this.front : this.scene).add(o.g); this.put(o.g, it); }
      o.it = it;
    }
    for (const id of this.objects.keys()) if (!keep.has(id)) this.drop(id);
  }
  drop(id) { const o = this.objects.get(id); o.g.removeFromParent(); this.objects.delete(id); }
  build(it) {
    if (it.kind === 'e') { const g = this.board(`e:${it.foes[0]}${it.state === 'gold' ? ':gold' : ''}`, it.state === 'big' ? 104 : 66); g.userData.bob = Math.random() * 6; return g; }
    const g = new THREE.Group(), [a, b] = this.geo[it.kind];
    g.add(new THREE.Mesh(a, this.body));
    if (it.kind === 'p') { const gem = new THREE.Mesh(b, this.gem[it.state]); gem.position.y = 0.42; g.add(gem); g.userData = { gem, px: 62 + it.size * 7 }; return g; }
    const owner = it.owner ?? 3;
    g.add(new THREE.Mesh(b, this.tint[owner]), new THREE.Mesh(this.beamGeo, this.beam[owner]));
    g.userData = { px: (it.kind === 'm' ? 128 : 104) + it.size * 9, island: true };
    if (it.leader) { const c = this.board('k' + it.leader, 0); c.userData.fixed = 0.36; c.position.set(0.16, 0.66, it.kind === 'm' ? 0.38 : 0.25); g.add(c); g.userData.leader = c; }
    return g;
  }
  aim(g, scale, sinP) { // 立て看板をカメラへ向ける
    const u = g.userData, yaw = (-this.field.map.getBearing() * Math.PI) / 180;
    if (u.actor) u.mesh.scale.set(scale * u.actor.view.w, scale * u.actor.view.h, 1); else u.mesh.scale.set(scale * u.aspect * (u.dir || 1), scale, 1);
    u.mesh.rotation.y = yaw - (g.parent?.rotation.y || 0) ; u.mesh.rotation.x = -(1 - sinP) * 1.1;
    u.sh.scale.setScalar(scale * 0.62); u.sh.position.y = scale * 0.004;
  }
  // 3Dモデルの絵は、地図を描きはじめる前に描いておく
  prerender() {
    let list = this.origin && !this.field.free ? this.party.filter((g) => g.visible && g.userData.actor?.due()) : []; if (!list.length) return;
    // 1秒に25コマより遅い端末では、いちばん長く待っている1人ずつ描いて、地図の動きを止めない
    if (this.lag > 0.04) { const old = Math.min(...list.map((g) => g.userData.actor.shotAt)); list = list.filter((g) => g.userData.actor.shotAt === old); }
    const r = this.renderer, c = r.domElement; r.resetState();
    // 真上に近い角度から見ると前髪で顔がかくれるので、地図より低い角度から写す
    for (const g of list) g.userData.actor.draw(r, (90 - this.field.map.getPitch()) * 0.005);
    r.setRenderTarget(null); r.setViewport(0, 0, c.width, c.height); r.resetState();
  }
  render(args) {
    if (!this.origin || this.field.free) return;
    const now = performance.now() / 1000, dt = Math.min(0.1, now - (this.prev || now)); this.prev = now; this.time = now; this.dt = dt; this.lag += (dt - this.lag) * 0.05;
    const map = this.field.map, zoom = map.getZoom(), unit = mpp(this.origin.lat, zoom), sinP = Math.sin((map.getPitch() * Math.PI) / 180), shrink = 0.62 + 0.38 * Math.min(1, Math.max(0, (zoom - 15.7) / 2));
    this.onFrame?.(dt, unit * shrink);
    for (const o of this.objects.values()) {
      const u = o.g.userData, grow = Math.min(1, (now - o.born) * 3), s = u.px * unit * shrink * (0.3 + 0.7 * grow);
      if (o.it.kind === 'e') { const hop = Math.abs(Math.sin(now * 2.6 + u.bob)) * 0.1; this.aim(o.g, s, sinP); u.mesh.position.y = s * hop; } else {
        o.g.scale.setScalar(s);
        if (u.gem) { u.gem.rotation.y = now * 1.4 + o.g.position.x; u.gem.position.y = 0.44 + Math.sin(now * 2 + o.g.position.z) * 0.03; }
        if (u.island) { o.g.position.y = s * 0.025 * Math.sin(now * 1.3 + o.g.position.x); o.g.rotation.y = -map.getBearing() * 0.01745 + 0.25; }
        if (u.leader) { const c = u.leader.userData; this.aim(u.leader, c.fixed * charById(+c.key.slice(1)).h + 0.1, sinP); }
      }
    }
    this.pillar.visible = !!this.goal;
    if (this.goal) { this.put(this.pillar, this.goal); this.pillar.scale.setScalar(unit * 90 * shrink); this.pillar.material.opacity = 0.34 + 0.12 * Math.sin(now * 3); }
    this.camera.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix).multiply(this.model);
    this.renderer.resetState();
    this.renderer.render(this.scene, this.camera);
    this.renderer.clearDepth(); // キャラと敵は建物にかくれないようにする
    this.renderer.render(this.front, this.camera);
    this.renderer.resetState();
  }
  // 出撃メンバーの並び。lead: 先頭の場所  trail: 先頭が通った場所  heading: 先頭が進む方角
  placeParty(order, lead, trail, unit, walking, sinP, heading) {
    this.party.forEach((g) => { g.visible = false; });
    order.slice(0, TEAM).forEach((id, i) => {
      const g = this.party[CHARACTERS.findIndex((c) => c.id === id)], c = charById(id), gap = i * 34 * unit;
      let p = i ? trail[0] : lead, left = gap, from = null;
      for (let n = 1; n < trail.length && left > 0; n++) { const a = trail[n - 1], b = trail[n], d = Math.hypot(a.x - b.x, a.z - b.z); if (d >= left) { from = b; p = { x: a.x + ((b.x - a.x) * left) / d, z: a.z + ((b.z - a.z) * left) / d }; left = 0; } else { p = b; left -= d; } }
      // 先頭とたがいにかくれないよう、横にはいつも幅をあける。横へ歩くときは後ろに1列、画面の奥や手前へ歩くときは両わきに分かれる
      const yaw = (this.field.map.getBearing() * Math.PI) / 180, side = (p.x - trail[0].x) * Math.cos(yaw) + (p.z - trail[0].z) * Math.sin(yaw);
      if (i === 1) { const r = side / gap; if (Math.abs(r) > 0.3) this.flank = Math.sign(r); this.split = Math.abs(r) < (this.split ? 0.6 : 0.4); }
      const off = i ? (this.split && i % 2 === 0 ? -1 : 1) * this.flank * (48 + 34 * ((this.split ? Math.ceil(i / 2) : i) - 1)) * unit - side : 0;
      // 仲間は少し遅れて、走って追いつく（遠すぎるときは、すぐその場所へ）
      const dx = p.x + Math.cos(yaw) * off - g.position.x, dz = p.z + Math.sin(yaw) * off - g.position.z, d = Math.hypot(dx, dz) / unit, k = i && d < 200 ? Math.min(1 - Math.exp(-this.dt * 6), (150 * this.dt) / (d || 1)) : 1;
      g.visible = true; g.position.x += dx * k; g.position.z += dz * k;
      const bob = walking ? Math.abs(Math.sin(this.time * 7 + i * 1.1)) * 0.07 : Math.sin(this.time * 2 + i) * 0.012, s = (i ? 70 : 104) * tall(c) * unit;
      this.dress(g, id);
      const u = g.userData; if (u.actor) { if (!i) u.face = Math.PI * (1 - heading / 180); else if (from) u.face = Math.atan2(p.x - from.x, p.z - from.z); u.actor.step(this.dt, walking, u.face ?? 0, -yaw); }
      this.aim(g, s, sinP); u.mesh.position.y = s * (u.actor ? u.actor.view.y : 0.02 + bob);
    });
  }
  // 画面で押した場所にいちばん近いもの
  pick(pt, max = 52) {
    let best = null;
    const zoom = this.field.map.getZoom(), unit = mpp(this.origin.lat, zoom), v = new V3(), c = this.field.map.getContainer();
    for (const o of this.objects.values()) {
      const u = o.g.userData, h = (o.it.kind === 'e' ? 0.45 : o.it.kind === 'p' ? 0.4 : 0.7) * u.px * unit * 0.9;
      v.set(o.g.position.x, h, o.g.position.z).applyMatrix4(this.camera.projectionMatrix);
      if (v.z > 1 || v.z < -1) continue;
      const d = Math.hypot(((v.x + 1) / 2) * c.clientWidth - pt.x, ((1 - v.y) / 2) * c.clientHeight - pt.y), r = Math.max(max, u.px * 0.42);
      if (d < r && (!best || d / r < best.d)) best = { d: d / r, it: o.it };
    }
    return best?.it || null;
  }
}
