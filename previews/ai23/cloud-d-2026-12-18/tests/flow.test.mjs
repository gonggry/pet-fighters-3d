import test from "node:test";
import assert from "node:assert/strict";
import { Scene, Group } from "three";
import { match, K, step, bot } from "../src/game.js";
import { motion, spring } from "../src/motion.js";
import { localSampler, predictor } from "../src/predict.js";
import { cameraRig } from "../src/director.js";
import { trail } from "../src/impact.js";
function fight(ids = [0, 1, 2, 3]) {
  const g = match(ids);
  g.phase = "fight";
  return g;
}
test("四人局出局者不能再发招、走动或被电脑操控，幸存队友取胜时不跟着起身", () => {
  const g = fight(),
    down = g.p[1];
  down.hp = 1;
  down.x = -0.85;
  g.p[2].x = 0.85;
  for (let i = 0; i < 35; i++) step(g, [0, 0, i === 0 ? K.hit : 0, 0]);
  assert.equal(g.phase, "fight");
  assert.equal(down.hp, 0);
  const x = down.x;
  const key = g.serial;
  for (let i = 0; i < 60; i++)
    step(g, [0, i === 0 ? K.one : K.right | K.hit, 0, 0]);
  assert.equal(bot(g, 2, {}, Math.random, 1), 0);
  assert.equal(down.x, x);
  assert.equal(g.p[2].hp, 100);
  assert.equal(g.serial, key);
  assert.equal(down.act, "ko");
  g.p[2].hp = g.p[3].hp = 0;
  step(g, [0, 0, 0, 0]);
  assert.equal(g.p[0].act, "win");
  assert.equal(down.act, "ko");
});
test("队友可穿行，不会把站立队友向前推", () => {
  const g = fight(),
    start = g.p[1].x;
  for (let i = 0; i < 28; i++) step(g, [K.right, 0, 0, 0]);
  assert.equal(g.p[1].x, start);
  assert(g.p[0].x > start);
});
test("双方最后一人同帧击倒时，各复活一人进入加时", () => {
  const g = fight();
  for (const [i, p] of g.p.entries()) {
    p.hp = i === 0 || i === 3 ? 0 : 1;
    if (p.hp)
      Object.assign(p, {
        x: i === 1 ? -0.85 : 0.85,
        act: "hit",
        len: 17,
        left: 12,
        chain: 1,
      });
  }
  step(g, [0, 0, 0, 0]);
  assert(g.ot);
  assert.deepEqual(
    g.p.map((p) => p.hp),
    [1, 0, 1, 0],
  );
  assert.deepEqual(
    g.p.map((p) => p.act),
    ["idle", "ko", "idle", "ko"],
  );
});
test("连续位移的中间帧按实际时间插值，命中停顿时原地保留，采样不写入游戏", () => {
  const g = fight([3, 1]),
    sample = localSampler();
  step(g, [K.right | K.jump, 0]);
  const base = structuredClone(g),
    next = structuredClone(g);
  step(next, [K.right, 0]);
  for (const alpha of [0.25, 0.5, 0.75]) {
    const view = sample(g, alpha);
    for (const k of ["x", "y"])
      assert(
        Math.abs(
          view.p[0][k] - ((1 - alpha) * g.p[0][k] + alpha * next.p[0][k]),
        ) < 1e-8,
      );
    assert.equal(view.tick, g.tick);
  }
  assert.deepEqual(g, base);
  g.freeze = 2;
  assert.equal(sample(g, 0.9), g);
});
test("离线预演即使下一步命中也不能提前产生伤害、命中特效和停顿", () => {
  const g = fight([0, 3]);
  Object.assign(g.p[0], { x: -0.85, act: "hit", len: 17, left: 12, chain: 1 });
  g.p[1].x = 0.85;
  const before = structuredClone(g);
  const frame = localSampler()(g, 0.95);
  assert.deepEqual(g, before);
  assert.equal(frame.p[1].hp, 100);
  assert.equal(frame.fx.length, 0);
  assert.equal(frame.freeze, 0);
  step(g, [0, 0]);
  assert(g.freeze > 0 && g.p[1].hp < 100);
});
test("联机本地角色和飞行道具也有半帧位置，超过两步不继续预演道具", () => {
  const g = fight([3, 7]),
    net = predictor();
  step(g, [K.right, 0]);
  g.shots = [{ i: 0, x: -0.4, y: 1, v: 0.14 }];
  const original = structuredClone(g);
  net.accept({ g, i: 0, ack: 0 }, 0);
  const at = (t) => net.view(g, t);
  const a = at(5),
    b = at(10);
  assert(g.p[0].x < a.p[0].x && a.p[0].x < b.p[0].x);
  assert(a.shots[0].x < b.shots[0].x);
  assert.equal(at(35).shots[0].x, at(100).shots[0].x);
  assert.deepEqual(g, original);
});
test("出拳通过中间关键点仍在加速，接触帧达到满伸展", () => {
  const at = (t) =>
    motion({ act: "hit", chain: 1, left: 17, len: 17 }, t).force;
  const left = (at(4) - at(3.999)) / 0.001,
    right = (at(4.001) - at(4)) / 0.001;
  assert(left > 0.16 && Math.abs(left - right) < 0.002);
  assert.equal(at(6), 1);
});
test("弹簧在30、60、120 Hz下相同时间到达同一位置，暂停与重置不留冲量", () => {
  const result = [30, 60, 120].map((hz) => {
    const follow = spring();
    follow(0, 20, 0);
    let x;
    for (let i = 0; i < hz / 10; i++) x = follow(1, 20, 1 / hz);
    assert.equal(follow(2, 20, 0), x);
    assert.equal(follow(-1, 20, 0, true), -1);
    return x;
  });
  for (const x of result) assert(Math.abs(x - result[0]) < 1e-12);
});
test("横竖屏必杀取景保留双方，镜头只沿受击方向推一次，暂停冻结，减弱动态无冲击", () => {
  const g = fight([3, 7]);
  g.p[0].x = -4.9;
  g.p[1].x = 4.9;
  g.p[0].act = "super";
  for (const ratio of [0.46, 1.78]) {
    const cam = cameraRig();
    let peak = 0,
      lastJ = 0,
      falling = false;
    for (let i = 0; i < 36; i++) {
      g.p[0].left = 66 - i;
      const v = cam(g, ratio, 432, 1 / 60, false, i === 4 ? 0.035 : 0, false);
      assert.equal(cam(g, ratio, 432, 0, false, 0, false), v);
      for (const p of g.p)
        assert(
          Math.abs(p.x - v.focus - v.j) + 0.89 <
            (ratio * v.zoom * (1 - v.punch)) / 2,
        );
      if (v.j < lastJ) falling = true;
      if (falling) assert(v.j <= lastJ);
      peak = Math.max(peak, v.j);
      lastJ = v.j;
    }
    assert(peak > 0.02 && lastJ === 0);
    for (let i = 0; i < 10; i++)
      assert.equal(cam(g, ratio, 432, 1 / 60, false, 0.035, true).j, 0);
  }
});
test("拳脚轨迹相互独立，不跨手连线，暂停不老化，换向清空", () => {
  const scene = new Scene(),
    trace = trail(scene);
  const a = {
    root: new Group(),
    tint: "#eeeeee",
    limbs: [0, 1].map(() => ({ hand: new Group(), shoe: new Group() })),
  };
  const p = {
    id: 0,
    x: 0,
    y: 0,
    act: "hit",
    len: 17,
    left: 12,
    chain: 1,
    dir: 1,
  };
  const ribbon = scene.children[0];
  const draw = () => trace(a, p, 1 / 60, false);
  draw();
  a.limbs[0].hand.position.x = 0.55;
  draw();
  assert(ribbon.visible);
  assert.equal(ribbon.geometry.drawRange.count, 12);
  p.chain = 2;
  a.limbs[1].hand.position.x = 0.88;
  draw();
  assert.equal(ribbon.geometry.drawRange.count, 12);
  trace(a, p, 0, false);
  assert(ribbon.visible);
  p.dir = -1;
  draw();
  assert(!ribbon.visible);
});
