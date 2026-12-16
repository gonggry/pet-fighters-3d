import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { match, step, K } from "../src/game.js";
import { cameraRig } from "../src/director.js";
import {
  burst, contactCue, beginContact, drawContact, shieldMaterial, trail,
} from "../src/impact.js";

// Drive the same simulation as the offline entry, without fabricating fx.
function contacts(mode) {
  const g = match([0, 1]);
  g.phase = "fight";
  g.p[0].x = -0.96;
  g.p[1].x = 0.96;
  if (mode === "break") g.p[1].shield = 4;
  const results = [];
  for (let i = 0; i < (mode === "hit" ? 54 : 9); i++) {
    const defense = mode === "hit" || (mode === "perfect" && i < 5)
      ? 0 : mode === "counter" ? K.two : K.guard;
    step(g, [K.hit | K.right, defense]);
    for (const event of g.fx) {
      if (event.tick !== g.tick) continue;
      const before = structuredClone(g);
      const cue = contactCue(event, g.p[event.i]);
      assert.deepEqual(g, before);
      if (event.kind === "swish") assert.equal(cue, null);
      if (cue) results.push({ cue, event });
    }
  }
  return results;
}

function draw({ cue, event }, { reduced = false, many = false, dir = 1, lag = 0 } = {}) {
  const slot = { flash: 0, recoil: 0 };
  const scene = new T.Scene();
  const m = new T.MeshBasicMaterial();
  const f = {
    x: event.x, y: event.y, z: 0, direction: dir, cue, m,
    star: burst(scene), ring: new T.Group(), flash: new T.Group(),
    rays: new T.InstancedMesh(new T.OctahedronGeometry(), m, 12),
  };
  const push = beginContact(f, cue, event, slot, lag, reduced);
  const dummy = new T.Object3D();
  const frame = u => drawContact(f, u, dummy, reduced, many);
  frame(0.18);
  return { f, slot, push, frame };
}

test("真实三连击、防御、精准格挡、破防和反击各有可辨识的命中提示", () => {
  const chain = contacts("hit");
  const [jab, cross, kick] = chain.map(v => v.cue);
  assert.deepEqual(chain.map(v => v.event.n), [5, 6, 10]);
  assert.ok(jab.push < cross.push && cross.push < kick.push);
  assert.notEqual(jab.tilt, cross.tilt);
  const others = ["block", "perfect", "break", "counter"].map(k => contacts(k)[0]);
  const [block, perfect] = others;
  assert.ok(block.event.n > 0);
  assert.equal(perfect.event.n, 0);
  const shapes = [jab, kick, ...others.map(v => v.cue)].map(c => c.shape);
  assert.equal(new Set(shapes).size, shapes.length);
  for (const v of [block, perfect]) {
    const { push, slot } = draw(v);
    assert.equal(push, 0);
    assert.deepEqual(slot, { flash: 0, recoil: 0 });
  }
  // A separate projectile can land before the shoe has reached extension.
  const windup = { act: "hit", chain: 3, len: 26, left: 20 };
  assert.notEqual(contactCue(chain[2].event, windup).shape, kick.shape);
});

test("同相位特效可重复、方向对称；四人局限制火花数量，迟到快照不重推镜头", () => {
  const hit = contacts("hit")[2];
  const a = draw(hit), b = draw(hit, { dir: -1 });
  assert.equal(a.push, -b.push);
  assert.equal(a.f.star.scale.x, -b.f.star.scale.x);
  assert.equal(a.f.star.rotation.z, -b.f.star.rotation.z);
  assert.ok(a.f.rays.count <= 6);
  const matrices = a.f.rays.instanceMatrix.array.slice();
  a.frame(0.65);
  a.frame(0.18);
  assert.deepEqual(a.f.rays.instanceMatrix.array, matrices);
  assert.ok(matrices.every(Number.isFinite));
  const crowd = draw(hit, { many: true, lag: 0.09 });
  assert.equal(crowd.push, 0);
  assert.ok(crowd.slot.flash < a.slot.flash);
  assert.ok(crowd.f.rays.count <= 3);
  assert.ok(crowd.f.star.scale.x < a.f.star.scale.x);
});

test("减弱动态保留静态轮廓、去除镜头冲击与高亮碎片，护盾不做加色过曝", () => {
  for (const mode of ["hit", "block", "perfect", "break", "counter"]) {
    const v = contacts(mode).at(-1);
    const { f, push, slot, frame } = draw(v, { reduced: true });
    assert.equal(push, 0);
    assert.equal(slot.flash, 0);
    assert.ok(slot.recoil <= 0.36);
    const scale = f.star.scale.clone();
    const opacity = f.star.material.uniforms.opacity;
    assert.ok(f.star.visible && opacity.value <= 0.76);
    assert.ok(!f.rays.visible && !f.ring.visible && !f.flash.visible);
    frame(0.58);
    assert.deepEqual(f.star.scale, scale);
    assert.ok(opacity.value > 0 && opacity.value < 0.76);
    frame(1);
    assert.ok(!f.star.visible);
  }
  const a = shieldMaterial(), b = shieldMaterial();
  assert.equal(a.blending, T.NormalBlending);
  assert.equal(a.depthWrite, false);
  a.uniforms.power.value = 1;
  assert.equal(b.uniforms.power.value, 0);
});

test("首领镜像后拖尾按实际关节变换取样，收拳不折返，切换减弱动态清场", () => {
  const scene = new T.Scene(), trace = trail(scene), ribbon = scene.children[0];
  const root = new T.Group();
  root.position.set(0.7, 0.5, -0.78);
  root.scale.set(-1.23, 1.23, 1.23);
  const limbs = [0, 1].map(() => ({ hand: new T.Group(), shoe: new T.Group() }));
  const a = { root, tint: 0xff8100, limbs };
  const p = { act: "hit", chain: 1, len: 17, left: 12, dir: -1, id: 7, x: 0.7, y: 0.5 };
  const hand = limbs[0].hand;
  root.add(hand);
  hand.position.set(0.51, 1.02, 0.24);
  trace(a, p, 1 / 60, false);
  p.left--;
  hand.position.x = 1.08;
  trace(a, p, 1 / 60, false);
  assert.ok(ribbon.visible);
  const pos = ribbon.geometry.getAttribute("position");
  assert.ok(Math.abs(pos.getX(4) - (0.7 - 1.08 * 1.23)) < 1e-6);
  assert.ok(Math.abs(pos.getY(4) - (0.5 + 1.02 * 1.23)) < 1e-6);
  p.left--;
  hand.position.x = 0.51;
  trace(a, p, 1 / 60, false);
  assert.equal(ribbon.geometry.drawRange.count, 12);
  trace(a, p, 0, false, false, true);
  assert.equal(ribbon.visible, false);
});

test("掉帧前后的推镜相位一致，过大的镜头冲量也不会挤出场边角色", () => {
  const g = match([0, 1]);
  g.phase = "fight";
  const at = (ratio, before) => {
    const rig = cameraRig();
    rig(g, ratio, 540, 0.016, true, 0, false);
    rig(g, ratio, 540, before, false, 99, false);
    const v = rig(g, ratio, 540, 0.048, false, 0, false);
    assert.ok(v.j > 0 && v.j <= 0.038);
    for (const p of g.p)
      assert.ok(Math.abs(p.x - v.focus - v.j) + 0.94 <= ratio * v.zoom * (1 - v.punch) / 2);
    assert.equal(rig(g, ratio, 540, 0, false, 0, true).j, 0);
    return v.j;
  };
  for (const ratio of [0.462, 1.778]) assert.equal(at(ratio, 0.1), at(ratio, 1 / 120));
});
