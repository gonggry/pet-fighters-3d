const box = (left, right, top = 0) => Object.freeze({left, right, top});
const move = (label, tell, recovery, damage, reach, ceiling, guardable) =>
  Object.freeze({label, tell, recovery, damage, reach, ceiling, guardable});

export const ORIGINAL_AI21 = Object.freeze({
  commit: "54d32dcac40130ab95c339259c532c209cffd71f",
  gameSHA256: "be2acfd7d3eaec72055ff7fe3dd865c5afb735c00f11cd2083b9010bf4ee9c2d",
});
// Original ai21 mask identity. V1 implements movement and basic combat only.
export const K = Object.freeze({left:1,right:2,jump:4,dash:8,hit:16,guard:32,one:64,two:128,super:256});
export const HZ = 60;
export const LEVEL = Object.freeze({
  id: "windbell-crossing",
  name: "风铃渡口",
  length: 1480,
  terrain: Object.freeze([box(0,418),box(550,1480)]),
  spawnX: 75,
  gateX: 382,
  checkpointX: 685,
  arenaStart: 875,
  exitX: 1380,
  guardX: 310,
  bossX: 1162,
  guardHP: 36,
  bossHP: 98,
  heroHP: 72,
  cutDamage: 18,
  moves: Object.freeze({
    tap: move("横扫 · 可防",28,33,8,111,48,true),
    palm: move("重掌 · 可防",33,35,12,154,48,true),
    echo: move("贴地回声 · 跳过",42,37,15,163,32,false),
  }),
});
