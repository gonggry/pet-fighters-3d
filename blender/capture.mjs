// Capture the actual skinned neutral menu poses, not a reconstruction.
import * as T from "three";
import { animal } from "../src/pets.js";
import { mkdirSync,writeFileSync } from "node:fs";
const temp=new URL("../.qa/ai19-blender/",import.meta.url);
mkdirSync(temp,{recursive:true});
const q=x=>Math.round(x*1e6)/1e6;
for(let id=0;id<8;id++){
 const a=animal(id),parts=[];
 a.pose({x:0,y:0,act:"idle",dir:1,id,showAngle:0},.42,true);
 a.root.updateMatrixWorld(true);
 a.root.traverseVisible(o=>{
   if(!o.isMesh)return;
   const g=o.geometry,{position,normal,uv,profileUv,color}=g.attributes;
   const inverse=o.matrixWorld.determinant()<0;
   const nmat=new T.Matrix3().getNormalMatrix(o.matrixWorld);
   const vertices=[],faces=[],coords=[],colors=[],normals=[],v=new T.Vector3();
   const name=o.name||o.skeleton?.bones[0].name.split(".")[0]||(profileUv?"detail":"trim");
   o.skeleton?.update();
   for(let i=0;i<position.count;i++){
     o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);
     if(!Number.isFinite(v.x+v.y+v.z))throw Error(name+" nonfinite");
     vertices.push([q(v.x),q(-v.z),q(v.y)]);
     if(name==="fur"){
       v.fromBufferAttribute(normal,i).applyNormalMatrix(nmat);
       normals.push([q(v.x),q(-v.z),q(v.y)]);
     }
     if(profileUv)coords.push([uv.getX(i),uv.getY(i),profileUv.getX(i),profileUv.getY(i),profileUv.getZ(i)].map(q));
     else if(color)colors.push(q(color.getX(i)),q(color.getY(i)),q(color.getZ(i)),1);
     else colors.push(...o.material.color.toArray(),1);
   }
   const count=g.index?g.index.count:position.count;
   for(let i=0;i<count;i+=3){
     const tri=[0,1,2].map(k=>g.index?g.index.getX(i+k):i+k);
     faces.push(inverse?tri.reverse():tri);
   }
   parts.push({name,vertices,faces,coords,colors,normals});
 });
 writeFileSync(new URL("pose-"+id+".json",temp),JSON.stringify(parts));
 console.log(id,parts.length,"parts");
}
