import { isNative } from "../src/native-only/pins.js";
const legacyIds = Array.from({length:8},(_,id)=>id).filter(id=>!isNative(id));
import test from "node:test";
import assert from "node:assert/strict";
import { Box3 } from "three";
import { animal } from "../src/pets.js";
import { pets, match, extent, reach, K, step } from "../src/game.js";
import { predictor } from "../src/predict.js";

test("six procedural rigs align skinned limb presentation and collision reach", () => {
  const front = (o) => new Box3().setFromObject(o, true).max.x;
  assert.equal(pets.length, 8);
  for (const id of legacyIds) {
    const actor = animal(id),
      p = match([id, 0]).p[0];
    let skinned = 0;
    actor.root.traverse((obj) => {
      if (obj.isSkinnedMesh) skinned++;
    });
    assert.equal(skinned, 4);
    p.x = 0;
    actor.pose(p, 1);
    actor.root.updateMatrixWorld(true);
    const guard = Math.max(
      front(actor.head),
      ...actor.limbs.map((l) => front(l.hand)),
    );
    assert(Math.abs(guard - reach[id]) < 0.065, pets[id][1] + " idle");
    for (const chain of [1, 2, 3]) {
      const len = chain === 3 ? 26 : 17;
      actor.pose(
        { ...p, act: "hit", chain, len, left: len - (chain === 3 ? 9 : 6) },
        1,
      );
      actor.root.updateMatrixWorld(true);
      const endpoint =
        chain === 3 ? actor.limbs[1].shoe : actor.limbs[chain - 1].hand;
      assert(
        Math.abs(front(endpoint) - extent({ chain })) < 0.045,
        pets[id][1] + " attack " + chain,
      );
    }
  }
});
test("序列确认前先显示本地跳攻，过期快照无效，预演不改服务器状态", () => {
  const sim = predictor(),
    s = match([0, 3]);
  s.phase = "fight";
  const saved = structuredClone(s);
  assert(sim.accept({ g: s, i: 1, ack: 0 }, 0));
  const k = K.jump | K.left | K.hit;
  const seq = sim.push(k, 1);
  const view = sim.view(s, 18);
  assert.equal(view.p[1].act, "hit");
  assert(view.p[1].y > 0);
  assert(view.p[1].x < s.p[1].x);
  assert.deepEqual(s, saved);
  step(s, [0, k]);
  assert(sim.accept({ g: s, i: 1, ack: seq }, 62));
  assert(!sim.accept({ g: saved, i: 1, ack: 0 }, 70));
  assert.equal(sim.view(s, 400), s);
  assert.equal(sim.ms, 45);
  assert.equal(sim.inputMs, 61);
});

import {markersFor} from "../src/markers.js";
test("四人重叠时图标分离且不移动角色，首领无需配对",()=>{
  const p=Array.from({length:4},()=>({x:2,y:0,hp:100}));
  const marks=markersFor(p,.48);
  assert.ok(marks.every(m=>m.alpha===1));
  for(let i=1;i<4;i++)assert.ok(marks[i].x-marks[i-1].x>=.48);
  assert.ok(p.every(a=>a.x===2));
  p[1].hp=0;
  assert.equal(markersFor(p,.48)[1],undefined);
  assert.deepEqual(markersFor([p[0]],.4)[0],{x:2,y:0,i:0,alpha:0});
});
