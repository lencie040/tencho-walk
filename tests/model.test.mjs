import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as THREE from '../lib/three.module.min.js';
import { Actor } from '../js/model.js';
import { CHARACTERS } from '../js/data.js';
const near = (a, b, e = 0.05) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < e;
const actor = () => new Actor({ scene: new THREE.Group(), clips: Object.fromEntries(['Idle', 'Walk', 'Wave'].map((k) => [k, new THREE.AnimationClip(k, 1, [])])) });
const run = (a, sec, ...x) => { const seen = new Set(); for (let i = 0; i < sec * 30; i++) { a.step(1 / 30, ...x); seen.add(a.now); } return seen; };

test('3Dモデルのファイルに、ゲームが使う動き・材質・大きさがそろっている', () => {
  const list = CHARACTERS.filter((c) => c.model); assert.ok(list.length);
  for (const c of list) {
    const f = new URL(`../models/${c.img}.glb`, import.meta.url); assert.ok(existsSync(f), c.name);
    const b = readFileSync(f), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
    assert.ok(b.length < 2e6, `${c.name} ${b.length}バイト`);
    for (const k of ['Idle', 'Walk', 'Wave']) assert.ok(j.animations.some((a) => a.name === k), k);
    assert.ok(j.materials.some((m) => m.name.startsWith('Outline') && m.emissiveFactor));
    for (const k of j.extensionsRequired || []) assert.ok(['KHR_mesh_quantization', 'EXT_texture_webp', 'KHR_materials_unlit'].includes(k), k);
    for (const d of ['models', 'img']) assert.ok(existsSync(new URL(`../${d}/${c.img}.webp`, import.meta.url)), `${d}/${c.img}.webp`);
  }
});
test('歩くと進む向き、横へ歩くときは少しこちら寄り、止まるとこちらを向く', () => {
  const a = actor(); assert.ok(run(a, 0.5, 0, 0, 1).has('Idle')); assert.ok(near(a.yaw, 1.3));
  for (const back of [0, Math.PI]) { assert.deepEqual([...run(a, 2, 1, 1 + back, 1)], ['Walk']); assert.ok(near(a.turn.rotation.y, back)); }
  for (const s of [-1, 1]) { run(a, 2, 1, 1 + (s * Math.PI) / 2, 1); assert.ok(near(a.turn.rotation.y, s * (Math.PI / 2 - 0.6))); }
  run(a, 2, 0, -2, 1); assert.equal(a.now, 'Idle'); assert.ok(near(a.yaw, 1.3));
});
test('止まって地図を回す間は動かず、回し終わるとこちらを向いて、ときどき手をふる', () => {
  const a = actor(); run(a, 1, 0, 0, 0);
  for (let i = 0; i < 60; i++) a.step(1 / 30, 0, 0, i * 0.03);
  assert.ok(near(a.yaw, 0.3)); run(a, 2, 0, 0, 1.77); assert.ok(near(a.yaw, 0.3)); run(a, 2, 0, 0, 1.77); assert.ok(near(a.yaw, 2.07));
  assert.ok(run(a, 30, 0, 0, 1.77).has('Wave')); assert.ok(run(a, 3, 0, 0, 1.77).has('Idle'));
});
