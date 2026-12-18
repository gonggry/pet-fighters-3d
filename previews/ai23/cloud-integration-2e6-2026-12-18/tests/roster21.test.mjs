import { isNative } from "../src/native-only/pins.js";
const legacyIds = Array.from({length:8},(_,id)=>id).filter(id=>!isNative(id));
import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { animal } from "../src/pets.js";
import { meshes, isRebuilt } from "../src/cartridge.js";
import roster from "../src/roster21.js";

test("six legacy Blender rigs preserve every imported vertex at inspection rest",()=>{
  assert.equal(roster.length,8);
  const controls={head:"skull",torso:"jacket",armL:"arm0",armR:"arm1",legL:"leg0",legR:"leg1",
    tail:"continuous-tail",ribbon:"scarf",whiskers:"whiskers"};
  const v=new Vector3(),reference=new Vector3();
  for(const id of legacyIds){
    assert.ok(isRebuilt(id),"Missing exported Blender rig "+id);
    const src=meshes(id),a=animal(id);
    assert.equal(a.root.userData.rig,"blender21");
    for(const slot of ["head","torso","armL","armR","legL","legR","gloveL","gloveR","shoeL","shoeR","tail"])
      assert.ok(src[slot],"Missing "+id+" "+slot);
    a.pose({id,x:0,y:0,act:"idle",dir:1,showAngle:0},.42,true);
    a.root.updateMatrixWorld(true);
    let count=0;
    for(const [slot,g] of Object.entries(src)){
      const limb=a.limbs[slot.endsWith("L")?0:1];
      const o=controls[slot]?a.root.getObjectByName(controls[slot]):
        (slot.startsWith("shoe")?limb.shoe:limb.hand).children[0];
      assert.ok(o,id+" "+slot);
      assert.equal(o.geometry.attributes.position.count,g.attributes.position.count);
      assert.ok(g.index.count%3===0 && g.index.array.every(i=>i<g.attributes.position.count));
      assert.ok(g.attributes.profileUv.array.every(n=>n>=0&&n<=1));
      if(o.isSkinnedMesh){
        assert.equal(o.skeleton.bones.length,4);
        const skin=o.geometry.attributes.skinWeight;
        for(let i=0;i<skin.count;i++)assert.ok(Math.abs(skin.getX(i)+skin.getY(i)+skin.getZ(i)+skin.getW(i)-1)<1e-5);
      }
      let worst=0;
      for(let i=0;i<g.attributes.position.count;i++){
        o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);
        worst=Math.max(worst,v.distanceTo(reference.fromBufferAttribute(g.attributes.position,i)));
      }
      assert.ok(worst<.0002,"Rest distortion "+id+" "+slot+" "+worst);
      count+=g.attributes.position.count;
    }
    assert.ok(count>=7000);
  }
});

test("posed legacy mesh vertices clear the mat during both directions of a fall and recovery",()=>{
  const v=new Vector3();
  for(const id of legacyIds)for(const dir of [-1,1]){
    const a=animal(id);
    let frame=0;
    for(const [act,len] of [["idle",3],["hurt",14],["ko",50],["idle",22]]){
      for(let t=0;t<len;t+=2){
        a.pose({id,x:0,y:0,act,dir,len,left:len-t},frame/60,false,1/30,frame);
        frame+=2;
        a.root.updateMatrixWorld(true);
        let low=Infinity;
        a.root.traverse(o=>{
          if(!o.isMesh)return;
          for(let i=0;i<o.geometry.attributes.position.count;i++){
            o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);
            low=Math.min(low,v.y);
          }
        });
        assert.ok(low>=-.002,"Mat penetration "+id+" "+dir+" "+act+" "+t+" "+low);
      }
    }
  }
});

test("legacy expressions, eye focus and equipment survive mirrored lineups",()=>{
  for(const id of legacyIds){
    const a=animal(id),b=animal(id);
    const face=a.head.getObjectByName("skull"),other=b.head.getObjectByName("skull");
    const pose={id,x:0,y:0,dir:1,len:20,left:13};
    a.pose({...pose,act:"win"},.27);
    b.pose({...pose,act:"ko",dir:-1},.27);
    assert.equal(face.morphTargetInfluences[1],1);
    assert.equal(other.morphTargetInfluences[0],1);
    assert.notEqual(face.material,other.material);
    a.pose({...pose,act:"guard"},.37,false,1/60,0,false,0,true);
    assert.ok(face.morphTargetInfluences[2]>.7);
    assert.equal(other.morphTargetInfluences[0],1);
    a.dress(["skin","gloves"]);b.dress([]);
    assert.notEqual(a.limbs[0].hand.children[0].material.color.getHex(),b.limbs[0].hand.children[0].material.color.getHex());
  }
});
