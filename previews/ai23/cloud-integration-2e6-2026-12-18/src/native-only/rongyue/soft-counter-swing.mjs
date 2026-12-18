
import * as T from "three";
const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),Y=new T.Vector3(0,1,0);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),ease=x=>x*x*(3-2*x);
function orient(bone,target){
 const parent=bone.parent.getWorldQuaternion(Q());
 bone.quaternion.copy(parent.invert().multiply(target)).normalize();bone.updateMatrixWorld(true);
}
// An anatomical wrist target, not a mesh, camera, or collision-body shift.
// Both native segment lengths stay fixed. The arm opens slightly out of the
// weighted coat during loaded steps. Changing supports reverses its swing.
export function softCounterSwing(model,runner){
 if(runner.hand)return;
 const step=runner.contact.swing,t=step?.progress??0,left=step?.side==="L"?1:-1;
 const pulse=Math.sin(Math.PI*t)**2*(step?.kind==="gather"?.24:1)*(step?.kind==="first-launch"?.70:1);
 const base=ease(clamp(-runner.contact.body.y/.035,0,1));
 if(base<1e-6&&pulse<1e-6)return;
 const lateral=new T.Vector3(1,0,0).transformDirection(model.root.matrixWorld);
 const front=new T.Vector3(0,0,1).transformDirection(model.root.matrixWorld);
 for(const [k,s] of [["L",1],["R",-1]]){
   const [a,e,w]=["upper_arm.","forearm.","glove."].map(prefix=>model.bones[prefix+k]);
   const A=a.getWorldPosition(V()),E=e.getWorldPosition(V()),F=w.getWorldPosition(V());
   const old0=E.clone().sub(A),old1=F.clone().sub(E),aa=old0.length(),bb=old1.length();
   const qa=a.getWorldQuaternion(Q()),qe=e.getWorldQuaternion(Q()),qw=w.getWorldQuaternion(Q());
   const load=clamp(base+pulse*.17,0,1);
   const goal=F.clone().addScaledVector(lateral,s*(.087*load))
     .addScaledVector(Y,.042*load)
     .addScaledVector(front,-s*left*.065*pulse);
   const axis=goal.sub(A),raw=axis.length(),len=clamp(raw,Math.abs(aa-bb)+.035,aa+bb-.0006);
   if(!Number.isFinite(len)||raw<1e-7)continue;
   axis.normalize();const target=A.clone().addScaledVector(axis,len);
   const l=(aa*aa-bb*bb+len*len)/(2*len),h=Math.sqrt(Math.max(0,aa*aa-l*l));
   const pole=old0.clone().addScaledVector(axis,-old0.dot(axis)),out=lateral.clone().multiplyScalar(s);
   out.addScaledVector(axis,-out.dot(axis));
   if(pole.lengthSq()<1e-7||out.lengthSq()<1e-7)continue;
   pole.normalize().lerp(out.normalize(),.12*load).normalize();
   const elbow=A.clone().addScaledVector(axis,l).addScaledVector(pole,h);
   const swing=Q().setFromUnitVectors(old0.normalize(),elbow.clone().sub(A).normalize()),
    bend=Q().setFromUnitVectors(old1.normalize(),target.clone().sub(elbow).normalize());
   orient(a,swing.multiply(qa));orient(e,bend.clone().multiply(qe));orient(w,bend.multiply(qw));
 }
 model.root.updateMatrixWorld(true);
}

