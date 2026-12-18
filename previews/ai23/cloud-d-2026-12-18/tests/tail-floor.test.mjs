import test from "node:test";
import assert from "node:assert/strict";
import {Vector3} from "three";
import {animal} from "../src/pets.js";

test("sculpted tails stay above the floor throughout both mirrored pose sequences",()=>{
 const temp=new Vector3();
 const poses=["idle","guard","dash","hit","two","super","hurt","win","ko"];
 let scans=0,worst=Infinity;
 for(const id of [4,6,7])for(const first of [-1,1]){
  const a=animal(id), mesh=a.root.getObjectByName("continuous-tail");
  assert.ok(mesh);
  const P=mesh.geometry.attributes.position;
  for(const [i,act] of poses.entries())for(let t=0;t<60;t++){
   const frame=i*60+t;
   const dir=frame>185? -first:first;
   a.pose({id,x:0,y:0,dir,act,chain:act==="hit"?3:1,len:60,left:60-t},frame/60,false,1/60,frame);
   a.root.updateMatrixWorld(true);
   for(let k=0;k<P.count;k++){
    temp.fromBufferAttribute(P,k).applyMatrix4(mesh.matrixWorld);
    worst=Math.min(worst,temp.y);
   }
   scans++;
  }
 }
 assert.equal(scans,3240);
 assert.ok(worst>=-.002,`A swept tail intersects the floor: ${worst}`);
});
