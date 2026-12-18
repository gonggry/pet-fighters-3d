import {test} from "node:test";
import assert from "node:assert/strict";
import {match,step,challenge,K} from "../src/game.js";
const tick=g=>step(g,g.p.map(()=>0));
test("变身必定终止，下一局仍有机关与倒计时",()=>{
 const g=match([7,2],4,{mode:"morph",hazard:true});g.phase="fight";g.morphAt=1;tick(g);
 assert.notEqual(g.p[0].id,7);
 g.phase="round";g.wait=1;tick(g);assert.equal(g.morphAt,360);assert.equal(g.hazard,"boost");
});
test("乱斗前两位淘汰不会提前结束，第四位可胜",()=>{
 const g=match([0,1,2,3],2,{mode:"brawl"});g.phase="fight";g.p[0].hp=g.p[1].hp=0;tick(g);assert.equal(g.phase,"fight");
 g.p[2].hp=0;tick(g);assert.deepEqual(g.score,[0,0,0,1]);
});
test("接力保留对手状态，连续三次击倒结束",()=>{
 const g=challenge("relay",[0,3,6]);g.phase="fight";
 for(const id of [0,3,6]){assert.equal(g.p[0].id,id);g.p[0].hp=0;tick(g)}
 assert.equal(g.winner,1);assert.equal(g.phase,"end");
});
test("八宠连招均可用实际按键完成",()=>{
 for(let id=0;id<8;id++){const g=challenge("trial",[id]);for(let i=0;i<150;i++)step(g,[K.right|K[g.trial.goal[g.trial.moves.length]],0]);assert.equal(g.trial.grade,"S")}
});
test("首领阶段与胜负，闯关条件和生存继承",()=>{
 const g=challenge("boss",[0]);g.phase="fight";
 for(const hp of [170,70,0]){g.p[2].hp=hp;tick(g);assert.equal(g.boss,hp>100?2:3)}
 assert.equal(g.winner,0);assert.equal(challenge("survival",[1],2,37).p[0].hp,37);
 const c=challenge("story",[1],3);c.phase="fight";c.p[0].hp=30;c.p[1].hp=0;tick(c);assert.equal(c.winner,1);
});
test("软糖落地仅反弹一次",()=>{
 const g=match([0,1],7,{mode:"items",hazard:true});g.phase="fight";Object.assign(g.p[0],{x:0,y:.01,vy:-.1});tick(g);tick(g);assert.ok(g.p[0].vy>0);for(let i=0;i<40;i++)tick(g);assert.equal(g.p[0].y,0);
});

test("水豚防御加专属，松开出拳，蓄满自动出拳",()=>{
 for(const held of [12,42]){
   const g=match([0,7]);g.phase="fight";g.p[0].x=-.8;g.p[1].x=.8;
   for(let i=0;i<held;i++)step(g,[K.guard|K.two,0]);
   tick(g);assert.equal(g.p[0].act,"two");
   for(let i=0;i<30;i++)tick(g);
   assert.ok(g.p[1].hp<84);
 }
});
test("道具落点会变化且对端可复现",()=>{
 const drops=()=>{
  const g=match([2,7],4,{mode:"items"});g.phase="fight";g.p[0].x=-5;g.p[1].x=5;
  for(let i=0;i<730;i++)tick(g);
  return g.drops.map(d=>d.x);
 };
 assert.deepEqual(drops(),drops());assert.ok(new Set(drops()).size>1);
});
