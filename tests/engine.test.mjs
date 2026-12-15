import test from "node:test";
import assert from "node:assert/strict";
import { step, match, bot, K } from "../src/game.js";
const tick = (g, n, a = 0, b = 0) => {
  for (let i = 0; i < n; i++) step(g, [a, b]);
};
function start(ids = [0, 1]) {
  let g = match(ids);
  tick(g, 132);
  return g;
}
test("60 秒平血加时，命中决胜，先赢两回合", () => {
  let g = start();
  tick(g, 3599);
  assert.equal(g.clock, 1);
  tick(g, 1);
  assert(g.ot);
  tick(g, 42, K.one);
  assert.equal(g.winner, 0);
  assert.deepEqual(g.score, [1, 0]);
  tick(g, 270);
  assert.equal(g.round, 2);
  assert.equal(g.p[1].hp, 100);
  g.p[1].hp = 0;
  tick(g, 139);
  assert.equal(g.phase, "end");
  assert.equal(g.winner, 0);
});
test("先平分再打第三局，时间结束按血量结算", () => {
  let g = start();
  for (let i of [0, 1, 0]) {
    g.p[i].hp = 93;
    g.clock = 1;
    tick(g, 1);
    assert.equal(g.winner, 1 - i);
    tick(g, 270);
  }
  assert.deepEqual(g.score, [1, 2]);
  assert.equal(g.phase, "end");
});
test("防御、破盾、受击硬直与护盾恢复", () => {
  const g = start();
  tick(g, 40, 2, 32);
  tick(g, 15, 16, 32);
  assert.equal(g.p[1].hp, 100);
  assert(g.p[1].shield < 100);
  g.p[1].shield = 2;
  tick(g, 34, 16, 32);
  assert(g.fx.some((e) => e.kind === "break"));
  assert(g.p[1].hp < 100);
  tick(g, 500);
  assert.equal(g.p[1].shield, 100);
});
test("三段普攻、贴身距离与跳跃落地", () => {
  const g = start();
  tick(g, 48, 2, 1);
  assert(Math.abs(g.p[0].x - g.p[1].x) >= 2.12);
  tick(g, 59, 16);
  assert(g.p[0].chain === 3);
  assert(g.p[1].hp <= 79);
  tick(g, 32);
  tick(g, 5, 4);
  assert(g.p[0].y > 0);
  tick(g, 40);
  assert.equal(g.p[0].y, 0);
});
test("冲刺有冷却，能量不足无法启动必杀", () => {
  const g = start();
  tick(g, 1, 256);
  assert.notEqual(g.p[0].act, "super");
  tick(g, 2, 8);
  assert(g.p[0].cd[0] > 0);
  tick(g, 12);
  tick(g, 1, 8);
  assert.notEqual(g.p[0].act, "dash");
});
for (let id = 0; id < 6; id++)
  test("角色 " + id + " 远程、专属、必杀与冷却", () => {
    let g = start([id, 1]);
    tick(g, 52, 64);
    assert(g.p[1].hp < 100);
    assert(g.p[0].cd[1] > 0);
    g = start([id, 0]);
    tick(g, 42, 2);
    tick(g, 42, 128);
    assert(g.p[1].hp < 100);
    assert(g.p[0].cd[2] > 0);
    g = start([id, 0]);
    g.p[0].sp = 100;
    tick(g, 90, 256);
    assert(g.p[1].hp <= 69);
    assert.equal(g.p[0].sp, 0);
  });
test("三档人机各跑六个角色，状态不越界，能够结算", () => {
  for (let level = 0; level < 3; level++)
    for (let j = 0; j < 6; j++) {
      let g = start([0, j]),
        mem = {},
        s = 27;
      for (let i = 0; i < 12400 && g.phase !== "end"; i++) {
        step(g, [
          0,
          bot(g, level, mem, () => (s = (s * 16807) % 2147483647) / 2147483647),
        ]);
        assert(
          g.p.every((p) => Math.abs(p.x) <= 5.651 && p.hp >= 0 && p.hp <= 100),
        );
      }
      assert.equal(g.phase, "end");
      assert.equal(g.winner, 1);
    }
});
