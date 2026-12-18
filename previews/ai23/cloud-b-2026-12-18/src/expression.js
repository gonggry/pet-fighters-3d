import * as T from "three";

import { landmarks } from "./gaze.js";

export function expressions(mesh,id,cx,s){
 const g=mesh.geometry,{position,uv,profileUv}=g.attributes;
 const [ex,ey,w,h,mouth]=landmarks[id];
 const lids=position.clone(),smile=position.clone(),focus=position.clone();
 const smooth=T.MathUtils.smoothstep;
 for(let i=0;i<position.count;i++){
   const z=position.getZ(i);
   if(z<=0)continue;
   const x=Math.abs(uv.getX(i)*1024-cx),y=(1-uv.getY(i))*1536;
   const dy=y-ey;
   const mask=(1-smooth(Math.abs(x-ex),w*.8,w*1.65))*(1-smooth(Math.abs(dy),h,h*2.1));
   const cheek=(1-smooth(Math.abs(y-mouth),4,20))*(1-smooth(x,11,29));
   const curve=1-Math.min(1,((x-ex)/w)**2);
   lids.setY(i,position.getY(i)+s*mask*(dy*.16+curve*1.15));
   lids.setZ(i,z-.008*mask);
   focus.setY(i,position.getY(i)+s*mask*(dy*.095+(x-ex)*.105));
   smile.setY(i,position.getY(i)+s*cheek*(x*.49-2));
   smile.setZ(i,z+cheek*.019);
   if(profileUv.getZ(i)>.02 && id===0 && dy<0)
     lids.setY(i,lids.getY(i)-mask*s);
 }
 g.morphAttributes.position=[lids,smile,focus];
 mesh.updateMorphTargets();
 mesh.name="skull";
 return (time,hurt,guard,attack,win,ko)=>{
   const phase=(time+id*.47)%(3.2+id*.19);
   const blink=1-smooth(Math.abs(phase-1.1),.018,.105);
   const weights=mesh.morphTargetInfluences;
   weights[0]=ko?1:Math.max(hurt*.96,blink*(1-attack));
   weights[1]=win;
   weights[2]=(1-weights[0])*Math.max(guard*.82,attack);
 };
}

// Directional tapered tufts along the silhouette. Derive each root colour from
// the same UV islands as the underlying skin so that fur follows markings.
export function groom(skull,id){
 if(id===5)return;
 const {position:p,uv,normal,profileUv}=skull.geometry.attributes;
 const verts=[],tex=[],side=[],norm=[];
 let seed=51473+id;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const n=new T.Vector3(),root=new T.Vector3(),axis=new T.Vector3(),tip=new T.Vector3();
 const lengths=[.031,.028,.043,.066,.041,0,.023,.057];
 for(let i=0;i<p.count;i++){
   n.fromBufferAttribute(normal,i);root.fromBufferAttribute(p,i);
   if(n.lengthSq()<.8 || n.y<-.52 || root.y<-.238)continue;
   if(n.z>.36 && n.y<.76)continue;
   // Short, combed ribbons at the temples; softer and shorter at the crown.
   const crown=Math.max(0,n.y);
   const length=lengths[id]*(.56+rand()*.61)*(1-.58*crown);
   const rake=Math.sign(root.x)*(.21+rand()*.25);
   axis.set(-n.z,0,n.x).normalize().multiplyScalar(.004+rand()*.008);
   root.addScaledVector(axis,rand()-.5).addScaledVector(n,-.003);
   tip.copy(root).addScaledVector(n,length*.61);
   tip.x+=length*rake;
   tip.y-=length*(1-.74*crown);
   tip.z-=length*.54;
   for(const [t,k] of [[0,-1],[0,1],[.58,.52],[0,-1],[.58,.52],[1,0]]){
     const point=root.clone().lerp(tip,t).addScaledVector(axis,k);
     if(t===.58)point.addScaledVector(n,.003);
     verts.push(...point.toArray());norm.push(...n.toArray());
     tex.push(uv.getX(i),uv.getY(i));side.push(profileUv.getX(i),profileUv.getY(i),profileUv.getZ(i));
   }
 }
 const g=new T.BufferGeometry();
 for(const [k,v,d] of [["position",verts,3],["normal",norm,3],["uv",tex,2],["profileUv",side,3]])
   g.setAttribute(k,new T.Float32BufferAttribute(v,d));
 const hair=new T.Mesh(g,skull.material);
 hair.name="fur";skull.add(hair);
}
