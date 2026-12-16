import * as T from "three";

// Eye centre in the front island, eyelid half width / height and mouth line.
// The side island uses the same Y coordinates but wraps around the cheek.
const landmarks = [
 [55,79,11,14,141],[26,497,13,14,524],[25,831,12,10,854],
 [24,1237,13,12,1262],[30,86,18,17,115],[32,470,14,14,493],
 [31,813,13,12,843],[28,1181,15,11,1206]
];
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
   lids.setY(i,position.getY(i)+s*mask*(dy*.92+curve*2.7));
   lids.setZ(i,z-.018*mask);
   focus.setY(i,position.getY(i)+s*mask*(dy*.21+(x-ex)*.22));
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
 const n=new T.Vector3(),a=new T.Vector3(),axis=new T.Vector3();
 for(let i=0;i<p.count;i++){
   if(rand()>.51 || i%49===0 || i%49===48)continue;
   n.fromBufferAttribute(normal,i);
   a.fromBufferAttribute(p,i);
   if((n.z>.34 && n.y<.74) || n.lengthSq()<.5 || n.y<-.45 || a.y<-.16)continue;
   const length=[.035,.028,.044,.068,.041,0,.025,.086][id]*(.4+rand()*.56);
   const rake=Math.sign(a.x)*(.27+rand()*.29);
   axis.set(-n.z,0,n.x).normalize().multiplyScalar(.004+rand()*.007);
   for(const k of [-1,1,0]){
     const b=a.clone().addScaledVector(axis,k).addScaledVector(n,k?-.003:length*.41);
     if(!k){b.x+=length*rake;b.y-=length*(n.y>.6?.11:.85);b.z-=length*.35}
     verts.push(...b.toArray());norm.push(...n.toArray());
     tex.push(uv.getX(i),uv.getY(i));side.push(profileUv.getX(i),profileUv.getY(i),profileUv.getZ(i));
   }
 }
 const g=new T.BufferGeometry();
 for(const [k,v,d] of [["position",verts,3],["normal",norm,3],["uv",tex,2],["profileUv",side,3]])
   g.setAttribute(k,new T.Float32BufferAttribute(v,d));
 const hair=new T.Mesh(g,skull.material);
 hair.name="fur";skull.add(hair);
}
