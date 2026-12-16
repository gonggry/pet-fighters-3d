import test from "node:test";
import assert from "node:assert/strict";
import { K, challenge, match, pets, step, training } from "../src/game.js";
import { lessonGame } from "../src/lesson.js";
import { localSampler } from "../src/predict.js";
import { cyclePace, paceLabel, practiceScore, setPace } from "../src/practice.js";

function setup(id = 0, dummy = 0, pace = 1) {
  const g = training([id, dummy]);
  setPace(g, pace);
  return g;
}

function until(g, tick, input = () => 0) {
  while (g.tick < tick) step(g, [input(g.tick + 1), 0]);
}

test("飞弹默认关闭，不向联机、试炼、教学或普通练习写入节奏状态", () => {
  const ids = [3, 7];
  for (const g of [match(ids), challenge("trial", ids), lessonGame(ids, 1, 0), lessonGame(ids, 1, 2)]) {
    const before = structuredClone(g);
    cyclePace(g);
    assert.deepEqual(g, before);
  }
  const g = training(ids);
  const before = structuredClone(g.drill);
  setPace(g, 99);
  until(g, 400);
  assert.deepEqual(g.drill, before);
  assert.equal(paceLabel(g), "关");
  assert.equal(practiceScore(g), "");
  g.drill.block = true;
  cyclePace(g);
  assert.equal(g.drill.block, false);
  assert.equal(paceLabel(g), "定拍");
  until(g, g.tick + 140);
  assert.equal(practiceScore(g), "精准 0 · 格挡 0 · 受击 1");
  cyclePace(g);
  assert.equal(paceLabel(g), "变拍");
  assert.equal(practiceScore(g), "精准 0 · 格挡 0 · 受击 0");
  cyclePace(g);
  assert.deepEqual(g.drill, before);
  assert.equal(g.p[0].hp, 100);
});

test("八种陪练走位后按固定或变速节奏发射真实飞弹，受击回满后继续练", () => {
  for (let dummy = 0; dummy < pets.length; dummy++) {
    for (const pace of [1, 2]) {
      const g = setup((dummy + 1) % pets.length, dummy, pace);
      const start = g.p[1].x;
      until(g, 1);
      assert.ok(g.p[1].x > start && g.p[1].x < start + .1);
      until(g, 59);
      assert.ok(g.p[1].x - g.p[0].x >= 5);
      const casts = [];
      let refills = 0;
      while (g.tick < 3900) {
        const hp = g.p[0].hp;
        step(g, [0, 0]);
        const e = g.fx.at(-1);
        if (e?.tick === g.tick && e.kind === "cast") casts.push(g.tick);
        if (g.p[0].hp > hp) refills++;
      }
      assert.deepEqual(casts.slice(0, 8), pace === 1
        ? [72, 252, 432, 612, 792, 972, 1152, 1332]
        : [72, 216, 438, 603, 795, 945, 1185, 1329]);
      assert.ok(refills >= 1 && g.drill.volley.hurt >= 19);
      assert.equal(g.phase, "fight");
      assert.equal(g.clock, 3600);
    }
  }
});

test("精准看实际命中帧：绒月 6 帧、其余 4 帧，冻结中不重复计分", () => {
  for (let id = 0; id < pets.length; id++) {
    const baseline = setup(id);
    until(baseline, 130);
    const contact = baseline.fx.find(e => e.kind === "hit").tick;
    const window = id === 1 ? 6 : 4;
    for (const early of [0, window - 1, window]) {
      const g = setup(id);
      until(g, contact + 15, tick => tick >= contact - early ? K.guard : 0);
      assert.equal(practiceScore(g), early < window
        ? "精准 1 · 格挡 0 · 受击 0"
        : "精准 0 · 格挡 1 · 受击 0");
      assert.equal(g.p[0].hp, 100);
      assert.equal(g.p[0].shield === 100, early < window);
    }
  }
});

test("破盾算受击；跳过、冲刺穿过、反弹和自己发出的飞弹不冒充格挡", () => {
  const g = setup();
  g.p[0].shield = 30;
  until(g, 130, () => K.guard);
  assert.ok(g.fx.some(e => e.kind === "break"));
  assert.equal(practiceScore(g), "精准 0 · 格挡 0 · 受击 1");

  for (const [id, tick, move] of [[0, 85, K.jump], [0, 94, K.dash], [1, 83, K.two]]) {
    const h = setup(id);
    until(h, 150, t => t === tick ? move : 0);
    assert.equal(h.shots.length, 0);
    assert.equal(h.p[0].hp, 100);
    assert.equal(practiceScore(h), "精准 0 · 格挡 0 · 受击 0");
    if (move === K.two) assert.ok(h.fx.some(e => e.kind === "counter"));
  }
  const h = setup();
  until(h, 50, t => t === 1 ? K.one : 0);
  assert.ok(h.drill.shotHit);
  assert.equal(practiceScore(h), "精准 0 · 格挡 0 · 受击 0");
});

test("关闭练习脚本时取消前摇、清理在途陪练弹体，保留玩家弹体与防御开关", () => {
  for (const stop of [61, 73]) {
    const g = setup();
    until(g, stop, t => t === 48 ? K.one : 0);
    assert.ok(g.shots.some(s => s.i === 0));
    assert.equal(g.shots.some(s => s.i === 1), stop === 73);
    setPace(g, 0);
    assert.deepEqual(g.shots.map(s => s.i), [0]);
    g.drill.block = true;
    setPace(g, 0);
    until(g, 360);
    assert.equal(g.p[1].act, "guard");
    assert.equal(g.p[0].hp, 100);
    assert.ok(!g.fx.some(e => e.i === 1 && e.kind === "cast" && e.tick > stop));
  }
});

test("到期撞上停帧与冷却只顺延一次，换边后仍朝玩家出招", () => {
  const g = setup();
  g.p[0].x = 1.35;
  g.p[1].x = -1.35;
  until(g, 58);
  g.freeze = 5;
  g.p[1].cd[1] = 5;
  until(g, 88);
  assert.deepEqual(g.fx.filter(e => e.kind === "cast").map(e => e.tick), [81]);
  assert.ok(g.shots[0].v > 0);
  until(g, 160);
  assert.equal(g.drill.volley.hurt, 1);
});

test("变拍状态可逐帧复现，预览插值不会额外提前发弹或计分", () => {
  const a = setup(3, 2, 2);
  until(a, 59);
  const b = structuredClone(a);
  const sample = localSampler();
  for (let tick = 60; tick <= 1400; tick++) {
    sample(a, .5);
    const key = tick % 73 < 13 ? K.guard : 0;
    step(a, [key, 0]);
    step(b, [key, 0]);
    assert.deepEqual(a.drill, b.drill);
    assert.deepEqual(a.shots, b.shots);
  }
  assert.deepEqual(a, b);
});
