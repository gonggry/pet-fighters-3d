import test from "node:test";
import assert from "node:assert/strict";
import {rookie,award,tasks,periods,level,save,load} from "../src/career.js";
test("按北京时间跨日与周一刷新，奖励不会重复",()=>{
 const t=Date.parse("2026-12-13T15:59:59Z");
 assert.equal(periods(t+1000)[1],periods(t)[1]+1);
 let c=rookie();
 for(let i=0;i<5;i++)c=award(c,{id:3,win:true},t).c;
 assert.equal(c.xp,570);assert.equal(c.mastery[3],200);assert.equal(level(c.xp),6);
 assert.deepEqual(tasks(c,3,t+1000).map(r=>r[1]),[0,0,200]);
 assert.equal(award(c,{id:3,win:true},t).gain,60);
});
test("成就和账号独立，切换角色不覆盖",()=>{
 const {c}=award(rookie(),{win:true,id:1,perfect:true,low:true,comeback:true});
 assert.equal(c.medals.length,3);save("a",c);assert.equal(load("a").mastery[1],40);assert.equal(load("b").xp,0);
});
