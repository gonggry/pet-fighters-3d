import test from "node:test";
import assert from "node:assert/strict";
import { match, step, K, modes, hazards, hazardOf, validMode } from "../src/game.js";

// ai11 娱乐玩法与地图机关：验证规则可用性，同时保护经典模式不受影响。
const idle = (g) => g.p.map(() => 0);

test("模式与机关配置完整，前 3 张竞技地图无机关", () => {
  assert.deepEqual(modes.map((m) => m.id),
    ["classic", "brawl", "control", "items", "mayhem", "morph"]);
  assert.ok(validMode("brawl") && !validMode("unknown"));
  assert.equal(hazards.length, 12);
  for (let i = 0; i < 3; i++) assert.equal(hazardOf(i), null);
  for (let i = 3; i < 12; i++) assert.ok(hazardOf(i));
});

test("经典模式对象结构不含 mode/hazard，回放基线稳定", () => {
  const g = match([0, 1], 0);
  assert.equal(g.mode, undefined);
  assert.equal(g.hazard, undefined);
});

test("四人乱斗：每人独立队伍，最后存活者获胜", () => {
  const g = match([0, 1, 2, 3], 0, { mode: "brawl" });
  assert.deepEqual(g.p.map((p) => p.team), [0, 1, 2, 3]);
  for (let i = 0; i < 200; i++) step(g, idle(g));
  // 不操作时不会误判结束；手动淘汰三人后应立即结束
  g.p[1].hp = g.p[2].hp = g.p[3].hp = 0;
  step(g, idle(g));
  assert.equal(g.phase, "end");
  assert.equal(g.winner, 0);
});

test("据点争夺：站上中央擂台随 tick 累积占领值并可得分", () => {
  const g = match([0, 1], 0, { mode: "control" });
  g.phase = "fight";
  g.p[0].x = 0;      // A 在中央
  g.p[1].x = 4.5;    // B 远离
  for (let i = 0; i < 120; i++) step(g, idle(g));
  assert.ok(g.cap > 0, "占领值应增长");
  assert.equal(g.hold, 0);
  for (let i = 0; i < 120; i++) step(g, idle(g));
  assert.ok(g.capScore[0] >= 1, "占满应得一分");
});

test("无限火力：冷却递减显著快于经典模式", () => {
  const a = match([0, 1], 0);
  const b = match([0, 1], 0, { mode: "mayhem" });
  a.phase = b.phase = "fight";
  a.p[0].cd = [60, 60, 60];
  b.p[0].cd = [60, 60, 60];
  step(a, idle(a));
  step(b, idle(b));
  assert.ok(b.p[0].cd[0] < a.p[0].cd[0], "无限火力冷却应更快");
});

test("随机变身：到达周期后角色 id 改变", () => {
  const g = match([0, 1], 0, { mode: "morph" });
  g.phase = "fight";
  g.morphAt = 1;
  const before = g.p.map((p) => p.id);
  step(g, idle(g));
  assert.ok(g.p.some((p, i) => p.id !== before[i]), "应发生变身");
});

test("道具大乱斗：周期性生成道具，拾取后生效", () => {
  const g = match([0, 1], 0, { mode: "items" });
  g.phase = "fight";
  g.tick = 179;
  step(g, idle(g));
  assert.equal(g.drops.length, 1, "应生成道具");
  // 把道具放到玩家位置并拾取
  g.drops[0].x = g.p[0].x;
  g.drops[0].kind = 0;
  g.p[0].hp = 50;
  step(g, idle(g));
  assert.ok(g.p[0].hp > 50, "治疗道具应回血");
  assert.equal(g.drops.length, 0, "道具应被拾取");
});

test("机关：深海遗迹低重力使滞空更久", () => {
  const normal = match([0, 1], 0);
  const low = match([0, 1], 8, { mode: "items", hazard: true });
  assert.equal(hazardOf(8), "lowgrav");
  normal.phase = low.phase = "fight";
  normal.p[0].y = low.p[0].y = 1;
  normal.p[0].vy = low.p[0].vy = 0.08;
  for (let i = 0; i < 5; i++) { step(normal, idle(normal)); step(low, idle(low)); }
  assert.ok(low.p[0].y > normal.p[0].y, "低重力下落更慢");
});

test("机关：霓虹天台加速带提升中央移动速度", () => {
  const plain = match([0, 1], 5, { mode: "items", hazard: false });
  const boosted = match([0, 1], 4, { mode: "items", hazard: true });
  assert.equal(hazardOf(4), "boost");
  plain.phase = boosted.phase = "fight";
  plain.p[0].x = boosted.p[0].x = 0;
  plain.p[1].x = boosted.p[1].x = 4.5;
  const keysPlain = [K.right, 0], keysBoost = [K.right, 0];
  step(plain, keysPlain);
  step(boosted, keysBoost);
  assert.ok(boosted.p[0].x > plain.p[0].x, "加速带应更快");
});
