// 3Dモデルのキャラ。models/ の GLB を読み、歩く・待機・手をふるを切りかえる。
// GLB の約束: 高さ1.5・正面+Z・足もとが原点。動きは Idle / Walk / Wave、輪郭線の材質は名前が Outline ではじまる
import * as THREE from '../lib/three.module.min.js';
import { GLTFLoader } from '../lib/gltf-loader.min.js';

const TALL = 1.5, H = 1.88, FOOT = 0.12; // 身長 / 写す範囲の高さ / 足もとより下の余白
const WAVE = 2.1; // 手をふる長さ（秒）
const ramp = new THREE.DataTexture(new Uint8Array([150, 175, 235, 255, 255, 255, 255, 255]), 8, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.LinearFilter; ramp.needsUpdate = true;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

const files = new Map();
export function loadModel(name) {
  if (!files.has(name)) files.set(name, new GLTFLoader().loadAsync(`models/${name}.glb`).then(prepare).catch((e) => { files.delete(name); throw e; }));
  return files.get(name);
}
// イラストに近い、影が2段の塗りにする
function prepare({ scene, animations }) {
  scene.traverse((o) => {
    if (!o.isMesh) return; o.frustumCulled = false;
    const m = o.material;
    o.material = m.name.startsWith('Outline') ? new THREE.MeshBasicMaterial({ color: m.emissive }) : m.map ? new THREE.MeshBasicMaterial({ map: m.map }) : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
  });
  return { scene, clips: Object.fromEntries(animations.map((a) => [a.name, a])) };
}
// 線がギザギザにならないよう、モデルだけを小さな画面になめらかに描き、その絵 (material) を立て看板に貼って地図に出す。
// 地図全体をなめらかに描くより、ずっと軽い
export class Actor {
  // side: こちらを向くときに少し横を向く角度  w: 写す範囲の幅（横に広いキャラは大きく）  px: 画面に出るときの身長（ピクセル）
  constructor({ scene, clips }, { side = 0.3, w = 1.35, px = 208 } = {}) {
    this.view = { w: w / TALL, h: H / TALL, y: -FOOT / TALL }; // 身長を1としたときの、絵の幅・高さ・下端の位置
    this.turn = new THREE.Group(); this.turn.add(scene);
    this.stage = new THREE.Scene(); this.stage.add(this.turn, new THREE.HemisphereLight('#ffffff', '#b9a8d8', 2.1)); const sun = new THREE.DirectionalLight('#fff3d8', 1.7); sun.position.set(-0.5, 1, 0.7); this.stage.add(sun);
    this.eye = new THREE.OrthographicCamera(-w / 2, w / 2, H - FOOT, -FOOT, 0.1, 12); this.shotAt = 0;
    const k = (px * 1.4) / TALL; this.shot = new THREE.WebGLRenderTarget(Math.round(w * k), Math.round(H * k), { samples: 4, colorSpace: THREE.SRGBColorSpace });
    this.material = new THREE.MeshBasicMaterial({ map: this.shot.texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    // ふちの色には不透明度が掛かっているので、戻してから重ねる
    this.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec4 t = texture2D(map, vMapUv); diffuseColor *= vec4(t.rgb / max(t.a, 0.001), t.a);'); };
    this.mixer = new THREE.AnimationMixer(scene); this.acts = Object.fromEntries(Object.entries(clips).map(([k, c]) => [k, this.mixer.clipAction(c)]));
    this.side = side; this.yaw = this.goal = null; this.look = 0; this.cam = 0; this.left = 1; this.now = ''; this.play('Idle', 0);
  }
  play(name, fade = 0.25) {
    if (this.now === name || !this.acts[name]) return;
    const old = this.acts[this.now]; this.acts[name].reset().setEffectiveWeight(1).play(); if (old) old.crossFadeTo(this.acts[name], fade); this.now = name;
  }
  // heading: 進む向き  cam: カメラのほうの向き（どちらもラジアン。0が南、東まわりに増える）
  step(dt, walking, heading, cam) {
    if (walking) {
      // 横へ歩くときは、髪で顔がかくれないよう少しだけこちらを向く
      this.goal = heading - 0.6 * Math.sin(heading - cam); this.look = 0.5; this.play('Walk'); this.left = 5;
    } else {
      // 止まったらこちらを向く。地図を回している間は動かないので、横や後ろからも見られる
      this.look = Math.abs(wrap(cam - this.cam)) > 0.002 ? 2.5 : this.look - dt;
      if (this.look <= 0) this.goal = cam + this.side;
      if (this.now === 'Walk') this.play('Idle');
      if ((this.left -= dt) <= 0) { if (this.now === 'Wave') { this.play('Idle', 0.3); this.left = 14 + Math.random() * 10; } else if (this.look <= 0) { this.play('Wave'); this.left = WAVE; } }
    }
    this.cam = cam; this.yaw ??= cam + this.side; this.goal ??= this.yaw;
    this.yaw += wrap(this.goal - this.yaw) * (1 - Math.exp(-dt * 7));
    this.turn.rotation.y = this.yaw - cam;
    this.mixer.update(dt);
  }
  // 1秒に30回まで  tilt: 見下ろす角度
  due() { return performance.now() - this.shotAt > 30; }
  draw(renderer, tilt) {
    this.shotAt = performance.now(); this.eye.position.set(0, Math.sin(tilt) * 5, Math.cos(tilt) * 5); this.eye.lookAt(0, 0, 0);
    renderer.setRenderTarget(this.shot); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(this.stage, this.eye);
  }
}
