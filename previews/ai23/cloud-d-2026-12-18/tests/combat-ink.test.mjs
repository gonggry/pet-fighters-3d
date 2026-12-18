import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { training, match, K, step } from "../src/game.js";
import { combatAccents } from "../src/combat-ink.js";
import { contactCue } from "../src/impact.js";

function renderer() {
  const scene = new T.Scene();
  const draw = combatAccents(scene);
  assert.equal(scene.children.length, 1);
  const mesh = scene.children[0];
  const geo = mesh.geometry;
  const positions = geo.getAttribute("position");
  const colors = geo.getAttribute("color");
  const depth = i => i % 2 ? -.78 : .78;
  function paint(g, pool = [], { reduced = false, quality = 1.2, width = 1366 } = {}) {
    const before = structuredClone(g);
    draw(g, pool, depth, 0, .235, reduced, quality, width);
    assert.deepEqual(g, before, "presentation must not mutate a match");
    assert.equal(mesh.geometry, geo);
    assert.equal(geo.getAttribute("position"),positions);
    assert.equal(geo.getAttribute("color"),colors);
    const {count} = geo.drawRange;
    assert.ok(count <= positions.count && count%3===0);
    assert.equal(mesh.visible, count>0);
    const pos=positions.array.slice(0,count*3);
    const rgba=colors.array.slice(0,count*4);
    assert.ok(pos.every(Number.isFinite));
    assert.ok(rgba.every(c=>Number.isFinite(c) && c>=0 && c<=1));
    return {pos,rgba,count};
  }
  return paint;
}

test("八宠真实必杀各有轮廓和配色；四人、弱机和窄屏减量，关闭动态立即清场", () => {
  const key = new Set(), tint = new Set(), paint = renderer();
  for (let id = 0; id < 8; id++) {
    const g = training([id, (id+1)%8]);
    for(let frame=0;frame<16;frame++)step(g,[frame===0?K.super:0,0]);
    assert.equal(g.p[0].act,"super");
    const normal = paint(g);
    assert.ok(normal.count>0);
    key.add(JSON.stringify(normal.pos));tint.add(JSON.stringify(normal.rgba));
    for (const low of [{quality:.8},{width:390}]) {
      const count = paint(g,[],low).count;
      assert.ok(count>0 && count<normal.count);
    }
    assert.equal(paint(g,[],{reduced:true}).count,0);
    assert.deepEqual(paint(g),normal);
    for(let f=0;f<68;f++)step(g,[0,0]);
    assert.equal(paint(g).count,0);
  }
  assert.equal(key.size,8);assert.equal(tint.size,8);
  const g=match([0,1,2,3]);g.phase="fight";g.wait=0;
  for(const p of g.p)p.sp=100;
  for(let i=0;i<14;i++)step(g,Array(4).fill(i===0?K.super:0));
  assert.equal(g.p.filter(p=>p.act==="super").length,4);
  const crowd=paint(g).count;
  const solo=paint({...g,p:[g.p[0],g.p[1]]}).count;
  assert.ok(crowd>0 && crowd<solo*2);
  assert.equal(paint(null).count,0);
});

function contact(mode) {
  const g=match([0,1]);
  g.phase="fight";g.p[0].x=-.96;g.p[1].x=.96;
  if(mode==="break")g.p[1].shield=3;
  for(let i=0;i<48;i++){
    const mask=mode==="counter"?K.two:mode==="perfect"&&i<5?0:
      ["block","break","perfect"].includes(mode)?K.guard:0;
    step(g,[mode==="special"?K.two:K.right|K.hit,mask]);
    for(const e of g.fx) {
      if(e.tick!==g.tick)continue;
      const cue=contactCue(e,g.p[e.i]);
      if(cue)return {g,fx:{x:e.x,y:e.y,z:0,direction:1,age:cue.life*.43,life:cue.life,cue},kind:e.kind};
    }
  }
  assert.fail("no contact");
}
test("命中后残光按部位镜像且不因暂停重抽；格挡反射、重击冲击弧和破防可区分",()=>{
  const paint=renderer(), sizes=new Map();
  for(const mode of ["hit","special","block","break","perfect","counter"]){
    const {g,fx,kind}=contact(mode);
    const a=paint(g,[fx]);
    const b=paint(g,[{...fx,direction:-1}]);
    assert.ok(a.count>0);
    assert.equal(a.count,b.count);
    for(let j=0;j<a.pos.length;j+=3){
      assert.ok(Math.abs((a.pos[j]+b.pos[j])*.5-fx.x)<1e-5);
      assert.equal(a.pos[j+1],b.pos[j+1]);
      assert.equal(a.pos[j+2],b.pos[j+2]);
    }
    assert.deepEqual(paint(g,[fx]),a);
    assert.equal(paint(g,[{...fx,age:fx.life}]).count,0);
    assert.equal(paint(g,[fx],{reduced:true}).count,0);
    sizes.set(mode,a.count);
    assert.equal(kind,["special","hit"].includes(mode)?"hit":mode==="perfect"?"block":mode);
  }
  assert.ok(sizes.get("special")>sizes.get("hit"));
  assert.ok(sizes.get("perfect")>sizes.get("block"));
});
test("弹道拖尾只存在于真实飞弹飞行期，命中消失，不跨局残留",()=>{
  const paint=renderer();
  for(let id=0;id<8;id++){
    const g=training([id,(id+1)%8]);
    let active=0;
    for(let i=0;i<46;i++){
      step(g,[i===0?K.one:0,0]);
      const n=paint(g).count;
      assert.equal(n>0,g.shots.length>0);
      if(n>0)active++;
    }
    assert.ok(active>0);assert.equal(g.shots.length,0);
  }
});
