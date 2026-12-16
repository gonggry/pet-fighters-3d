import test from "node:test";
import assert from "node:assert/strict";
import { step, match, bot, K, pets, reach, training } from "../src/game.js";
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
  assert(
    Math.abs(Math.abs(g.p[0].x - g.p[1].x) - reach[0] - reach[1] - 0.17) < 1e-6,
  );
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
for (let id = 0; id < pets.length; id++)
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
test("三档人机各跑八个角色，状态不越界，能够结算", () => {
  for (let level = 0; level < 3; level++)
    for (let j = 0; j < pets.length; j++) {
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
test("方向可叠加跳攻、后撤普攻和防御，按键顺序有三帧容差", () => {
  for (const gap of [0, 1, 2, 3]) {
    const g = start(),
      p = g.p[0],
      x = p.x;
    tick(g, gap, K.hit | K.right);
    tick(g, 1, K.hit | K.jump | K.right);
    assert(p.x > x && p.y > 0);
    assert.equal(p.act, "hit");
    assert.equal(p.chain, 1);
  }
  for (const action of ["guard", "hit"]) {
    const g = start(),
      p = g.p[0],
      x = p.x;
    tick(g, 1, K.left | K[action]);
    assert(p.x < x);
    assert.equal(p.act, action);
  }
  const g = start();
  tick(g, 1, K.dash | K.hit | K.right);
  assert.equal(g.p[0].act, "dash");
  tick(g, 5, K.right);
  assert.equal(g.p[0].act, "hit");
});
test("换边后同帧命中仍能互相打断，双方同时归零则加时", () => {
  for (const x of [0.9, -0.9])
    for (const hp of [100, 5]) {
      const g = start([0, 0]);
      g.p[0].x = x;
      g.p[1].x = -x;
      for (const p of g.p) p.hp = hp;
      tick(g, 7, K.hit, K.hit);
      assert.deepEqual(
        g.p.map((p) => p.hp),
        hp === 100 ? [95, 95] : [1, 1],
      );
      assert.equal(g.ot, hp === 5);
      assert.equal(g.winner, -1);
    }
});
test("普攻不能隔空命中，贴近后可以打中，定格期间短按技能不会丢失", () => {
  for (const n of [26, 34]) {
    const g = start();
    tick(g, n, K.right);
    tick(g, 7, K.hit);
    assert.equal(g.p[1].hp, n === 26 ? 100 : 95);
    if (n === 34) {
      tick(g, 1, K.one);
      tick(g, 5);
      assert.equal(g.p[0].act, "one");
    }
  }
});
test("离线练习无限时与自动补能，能切换防御且不影响正常比赛", () => {
  const g = training([3, 7]);
  tick(g, 128, K.super);
  assert.equal(g.drill.chain, 9);
  assert.equal(g.drill.damage, 36);
  assert.equal(g.p[0].sp, 100);
  assert.equal(g.p[1].hp, 100);
  tick(g, 3680);
  assert.equal(g.phase, "fight");
  assert.equal(g.clock, 3600);
  g.drill.block = true;
  tick(g, 60, K.one);
  assert.equal(g.p[1].hp, 100);
  assert.equal(g.p[1].act, "guard");
  assert(g.p[1].shield < 100);
  assert.equal(match([3, 7]).drill, undefined);
});

test("加时耗尽以局分裁决，双方不操作也会结束",()=>{
 for (const ids of [[0,1],[0,1,2,3]]) {
   const g=match(ids);
   for(let i=0;i<4632;i++)step(g,ids.map(()=>0));
   assert.equal(g.phase,"end");
   assert.equal(g.winner,-1);
   assert.equal(g.timeout,true);
 }
});
test("精准格挡免削盾，下落点冲刺受身",()=>{
 const g=start([3,0]), [a,b]=g.p;
 Object.assign(a,{act:"hit",len:17,left:12,chain:1,x:-.82});
 b.x=.82;
 step(g,[0,K.guard]);
 assert.equal(b.hp,100);
 assert.equal(b.shield,100);
 assert.equal(b.perfectAt,g.tick);
 g.freeze=0;
 Object.assign(b,{act:"hurt",left:12,len:26,y:.55,vy:-.08});
 step(g,[0,K.dash]);
 assert.equal(b.act,"dash");
 assert(b.inv>0 && b.cd[0]>0);
});
