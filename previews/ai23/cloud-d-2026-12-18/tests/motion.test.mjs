import test from "node:test";
import assert from "node:assert/strict";
import { K, step, match, bot, specialHits, ultCount } from "../src/game.js";
import { motion, footfall } from "../src/motion.js";
import { slide, fitPads } from "../src/touch.js";
import { predictor } from "../src/predict.js";

const start = () => ({ ...match([3, 2]), phase: "fight" });
test("贴墙、相向顶住时脚步停止，支撑期的脚底抵消水平位移", () => {
  const g = start(),
    [p, q] = g.p;
  for (let i = 0; i < 40; i++) step(g, [K.left, 0]);
  const t = p.stride;
  assert(t < 0);
  for (let i = 0; i < 20; i++) step(g, [K.left, 0]);
  assert.equal(p.stride, t);
  assert.equal(p.gait, 0);
  p.id = q.id;
  p.x = -1;
  q.x = 1;
  for (let i = 0; i < 10; i++) step(g, [K.right, K.left]);
  assert.equal(p.gait + q.gait, 0);
  const dx = 0.082;
  assert(
    Math.abs(
      footfall(0.8 + (2 * Math.PI * dx) / 1.64).x + dx - footfall(0.8).x,
    ) < 1e-6,
  );
});
test("定格缓存跳攻，恢复时采用最新方向，长按无需松开重按", () => {
  const g = start(),
    p = g.p[0];
  g.freeze = 3;
  step(g, [K.right | K.jump | K.hit, 0]);
  step(g, [K.left, 0]);
  step(g, [K.left, 0]);
  assert.equal(p.y, 0);
  assert.equal(p.act, "idle");
  step(g, [K.left, 0]);
  assert.equal(p.run, -1);
  assert(p.y > 0);
  assert.equal(p.act, "hit");
  assert.equal(g.held, undefined);
});
test("提膝早于踢出，专属技与必杀在每个判定时刻伸展", () => {
  const at = (id, act, t, chain = 0) =>
    motion({ id, act, len: 66, left: 66 - t, chain });
  assert(at(3, "hit", 5, 3).chamber > 0.97);
  assert(at(3, "hit", 5, 3).kick < 0.15);
  assert.equal(at(3, "hit", 9, 3).kick, 1);
  assert.equal(at(3, "hit", 21, 3).kick, 0);
  for (const [id, frames] of specialHits.entries()) {
    for (const t of frames) assert.equal(at(id, "two", t).force, 1);
    for (let j = 0; j < ultCount[id]; j++)
      assert.equal(
        at(id, "super", 29 + j * Math.floor(24 / ultCount[id])).force,
        1,
      );
  }
});
test("轻击与踢击有不同定格长度，防御不扣生命值", () => {
  const press = (chain, guard = false) => {
    const g = start(),
      [p, q] = g.p;
    p.x = -0.91;
    q.x = 0.91;
    Object.assign(p, {
      act: "hit",
      len: 26,
      left: chain === 3 ? 18 : 21,
      chain,
    });
    step(g, [0, guard ? K.guard : 0]);
    return [g.freeze, q.hp];
  };
  assert.deepEqual(press(1), [3, 95]);
  assert.deepEqual(press(3), [5, 90]);
  assert.deepEqual(press(3, true), [3, 100]);
});
test("远端在 20 Hz 快照间补足两步，既不越界也不改写原快照", () => {
  const g = start(),
    net = predictor();
  step(g, [0, K.left]);
  net.accept({ g, i: 0, ack: 0 }, 0);
  const old = structuredClone(g);
  const x = (t) => net.view(g, t).p[1].x;
  assert(x(34) < x(17));
  assert.equal(x(34), x(100));
  assert.deepEqual(g, old);
});
test("按键随屏幕限幅，上滑与换向保留跳跃，回落后恢复方向", () => {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [568, 320],
  ]) {
    const small = fitPads(w, h, w < h, 0.7),
      large = fitPads(w, h, w < h, 1.6);
    assert(large > small && small >= 40 && large * 6 < w);
  }
  const origin = { y: 660, d: K.right },
    a = { left: 10, right: 70, top: 630, bottom: 690, width: 60, height: 60 };
  const b = { ...a, left: 80, right: 140 };
  const up = slide(origin, K.right, 105, 603, a, b);
  assert.equal(up, K.right | K.jump);
  assert.equal(slide(origin, up, 73, 626, a, b), up);
  assert.equal(slide(origin, up, 39, 626, a, b), K.left | K.jump);
  assert.equal(slide(origin, K.left | K.jump, 39, 658, a, b), K.left);
  assert.equal(slide(origin, K.left, 295, 658, a, b), 0);
});
test("困难陪练在低盾时主动后撤，墙边不向墙冲刺", () => {
  const g = start(),
    [a, b] = g.p;
  a.act = "hit";
  a.len = a.left = 17;
  a.x = 0;
  b.x = 2;
  b.shield = 18;
  assert.equal(
    bot(g, 2, {}, () => 0.45),
    K.right | K.dash,
  );
  a.x = 3.5;
  b.x = 5.5;
  assert.equal(
    bot(g, 2, {}, () => 0.45),
    K.guard,
  );
});
test("满能量长按必杀可等到硬直结束，短按仍会过期，练习不自动连发", () => {
  for (const held of [true, false]) {
    const g = start(),
      p = g.p[0];
    Object.assign(p, { sp: 100, act: "hurt", len: 26, left: 26 });
    step(g, [K.super, 0]);
    for (let i = 1; i < 26; i++) step(g, [held ? K.super : 0, 0]);
    assert.equal(p.act, held ? "super" : "idle");
    assert.equal(p.sp, held ? 0 : 100);
    if (held) {
      g.drill = { block: false };
      for (let j = 0; j < 120; j++) step(g, [K.super, 0]);
      assert.equal(p.act, "idle");
      assert.equal(p.sp, 100);
    }
  }
});
test("电脑满能量的旧必杀被打断后会松键并重新发起", () => {
  const g = start(),
    p = g.p[1];
  p.x = 0;
  p.sp = 100;
  p.prev = K.super;
  const mem = { keys: K.super, next: g.tick };
  for (let i = 0; i < 4; i++) step(g, [0, bot(g, 2, mem, () => 0.5)]);
  assert.equal(p.act, "super");
  assert.equal(p.sp, 0);
});
