import * as THREE from "three";
/* Cuff relative to the original independent shoe. Parameters are points
   (including translation), plus one local cuff vector (no translation). */
export const reference={x:.21204326,y:.85,z:-.02666055};
export function makeCuffDriver(mesh) {
 const sk=mesh.skeleton;
 const i=n=>sk.bones.findIndex(b=>(b.userData.name||b.name)===n);
 const parts=["R","L"].map((side,k)=>({k,sign:k===0?-1:1,foot:i("ankle_foot.planted."+side),thigh:i("thigh."+side)}));
 if(parts.some(b=>b.foot===-1||b.thigh===-1))throw Error("绒月脚踝关节标识不完整");
 const a=new THREE.Matrix4(),b=new THREE.Matrix4(),c=new THREE.Vector3();
 return (target=mesh.morphTargetInfluences)=>{
  for(const {k,sign,foot,thigh} of parts){
   a.multiplyMatrices(sk.bones[foot].matrixWorld,sk.boneInverses[foot]).invert();
   b.multiplyMatrices(sk.bones[thigh].matrixWorld,sk.boneInverses[thigh]);
   a.multiply(b);const d=a.elements,n=1+6*k;
   c.set(reference.x*sign,reference.y,reference.z).applyMatrix4(a);
   target[n]=c.x-reference.x*sign;target[n+1]=c.y-reference.y;target[n+2]=c.z-reference.z;
   target[n+3]=d[4];target[n+4]=d[5]-1;target[n+5]=d[6];
  }
  return target;
 };
}
