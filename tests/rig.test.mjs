import test from "node:test";
import assert from "node:assert/strict";
import {animal} from "../src/pets.js";

test("八宠装备截面、眨眼与镜像动作保持有限坐标",()=>{
  const shapes=new Set();
  for(let id=0;id<8;id++){
    const a=animal(id);
    const face=a.head.getObjectByName("skull");
    assert.equal(face.morphTargetInfluences.length,3);
    shapes.add(JSON.stringify(a.limbs[0].hand.children[0].geometry.attributes.position.array));
    for(const limb of a.limbs){
      for(const g of [limb.hand.children[0].geometry,limb.shoe.children[0].geometry]){
        for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite));
        assert.ok(g.attributes.uv.array.every(n=>n>=0&&n<=1));
        assert.ok(g.index.array.every(n=>n<g.attributes.position.count));
      }
    }
    for(const dir of [-1,1])for(const act of ["idle","dash","hit","two","super","guard","hurt","win","ko"]){
      for(let t=0;t<60;t+=3){
        a.pose({id,x:0,y:0,dir,act,chain:1+t%4,len:60,left:60-t},t/60,false,.05,t);
        a.root.updateMatrixWorld(true);
        a.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
        assert.ok(face.morphTargetInfluences.every(n=>n>=0&&n<=1.01));
      }
      if(act==="ko")assert.equal(face.morphTargetInfluences[0],1);
    }
  }
  assert.equal(shapes.size,8);
});
