import * as T from "three";
const skinKeys=["L","R"];
const X=new T.Vector3(1,0,0), Z=new T.Vector3(0,0,1),Y=new T.Vector3(0,1,0);
const v=()=>new T.Vector3(),rot=()=>new T.Quaternion();
const bonesFor=(b,k)=>[b["thigh."+k],b["knee_shin."+k],b["ankle_foot.planted."+k]];
const lerp=(a,b,t)=>a+(b-a)*t;
const UNIT=1e-8;

function worldTurn(bone,axis,angle){
 if(!angle)return;
 const p=bone.parent.getWorldQuaternion(rot()),a=rot().setFromAxisAngle(axis,angle);
 bone.quaternion.premultiply(p.clone().invert().multiply(a).multiply(p));
}
function worldAt(bone,pos) {
 bone.position.copy(bone.parent.worldToLocal(pos.clone()));
}
function rotAt(bone,q) {
 bone.quaternion.copy(bone.parent.getWorldQuaternion(rot()).invert().multiply(q)).normalize();
}
function merge(q,from,to){
 return rot().setFromUnitVectors(from.clone().normalize(),to.clone().normalize()).multiply(q).normalize();
}

// Retarget the exact size of each leg from the authored guard source. The 20
// original bones, mesh/index buffers and skin weights are never duplicated or
// swapped. The two footwear roots are native independent anchors in this rig.
export function solveSkin(model,pose,ground){
 const {root,bones}=model, {feet}=pose;let body=pose.body;
 root.updateMatrixWorld(true);
 const source={};
 for(const k of skinKeys){
   const [thigh,shin,shoe]=bonesFor(bones,k);
   if(!thigh||!shin||!shoe)return {grade:"missing-leg"};
   const A=thigh.getWorldPosition(v()), K=shin.getWorldPosition(v()), F=shoe.getWorldPosition(v());
   source[k]={A,K,F,len0:A.distanceTo(K),len1:K.distanceTo(F),thigh,shin,shoe,
     qa:thigh.getWorldQuaternion(rot()),qk:shin.getWorldQuaternion(rot()),qf:shoe.getWorldQuaternion(rot())};
 }
 // During a simultaneous guard and move the first few frames are upright.
 // Make an actual soft knee preload *above registered ground anchors*, not
 // an altered root or an invisible toe correction. Refuse rays beyond range.
 const softMargin=.024;
 if(body.wallKnee){
   // Keep knee flex in a narrow effort band while crossing from rooted
   // guard into the first run. Search posture only; no shoe, root, bone
   // length, clamp, timing, or authority threshold is changed.
   const seed=body,weight=body.wallKnee,rad=Math.PI/180;
   const terms=skinKeys.map(k=>{
     const t=source[k],f=feet[k],a=t.len0,b=t.len1;
     return {a,b,x:f.x-t.A.x,y:t.F.y+f.clearance-t.A.y,z:ground.z+f.z-t.A.z-seed.z,k};
   });
   let minimum=Infinity,chosen=null;
   for(let i=-11;i<=9;i++)for(let j=-6;j<=10;j++){
     const x=seed.x+i*.008,y=seed.y+j*.006;
     let loss=.13*i*i+.32*j*j;
     for(const t of terms){
       const sq=(t.x-x)**2+(t.y-y)**2+t.z*t.z, reach=(t.a+t.b-softMargin+.0001)**2;
       if(sq>reach){loss+=1200+(sq-reach)*10000;continue;}
       const bend=Math.acos(Math.max(-1,Math.min(1,(t.a*t.a+t.b*t.b-sq)/(2*t.a*t.b))))/rad;
       const excess=Math.max(0,Math.abs(bend-(seed.wallTargets?.[t.k]??83))-4);
       loss+=(feet[t.k].stance?1.16:.84)*weight*excess*excess;
     }
     if(loss<minimum){minimum=loss;chosen={x,y};}
   }
   if(chosen)body={...seed,...chosen};
 }
 let hipsX=body.x;
 if(body.runBalance){
   // The game already extrapolates the visible root. Keep both actual ankle
   // targets registered while choosing an anatomical hip weight transfer
   // inside the reach interval of *both* legs. This never moves the actor root.
   let lo=-Infinity,hi=Infinity;
   for(const k of skinKeys){
     const s=source[k],f=feet[k],z=ground.z+f.z-s.A.z-body.z,
           y=s.A.y+body.y-.030-(s.F.y+f.clearance);
     const available=(s.len0+s.len1-softMargin)**2-y*y-z*z;
     if(available<=0)return {grade:"run-hip-plane-unreachable",k};
     const w=Math.sqrt(available),center=f.x-s.A.x;
     lo=Math.max(lo,center-w);hi=Math.min(hi,center+w);
   }
   if(lo>hi)return {grade:"run-hip-window-empty"};
   hipsX=Math.max(lo,Math.min(hi,body.x));
   if(Math.abs(hipsX-body.x)>.115)return {grade:"run-hip-balance-cap",hipsX,original:body.x};
 }
 let preload=0;
 for(const k of skinKeys){
   const s=source[k],f=feet[k],x=f.x-s.A.x-hipsX,z=ground.z+f.z-s.A.z-body.z;
   const dy=s.A.y+body.y-(s.F.y+f.clearance);
   const lim=(s.len0+s.len1-softMargin)**2-x*x-z*z;
   if(lim<=0)return {grade:"support-outside-bend-limit",k};
   preload=Math.max(preload,dy-Math.sqrt(lim));
 }
 if(preload>.037)return {grade:"preload-outside-bend-limit",preload};
 const h=bones["pelvis.crouch"],t=bones["torso.static"];
 // Only additional weight transfer; never translates the rendered root.
 worldAt(h,h.getWorldPosition(v()).add(new T.Vector3(hipsX,body.y-preload,body.z)));
 root.updateMatrixWorld(true);
 worldTurn(t,Z,body.roll);
 if(body.react){
   const {stress,force}=body.react,head=bones["head"];
   worldTurn(head,Z,force*stress*.055);
   worldTurn(head,X,-stress*.043);
   const localFront=Z.clone().transformDirection(root.matrixWorld),localSide=X.clone().transformDirection(root.matrixWorld);
   for(const [k,side] of [["L",1],["R",-1]]){
     worldTurn(bones["upper_arm."+k],localFront,side*stress*.126);
     worldTurn(bones["forearm."+k],localSide,-stress*.077);
   }
 }
 root.updateMatrixWorld(true);
 const offsets=Math.max(.01,Math.min(.083, Math.abs(body.rhythm)*.052));
 if(Math.abs(body.rhythm)>.012){
   const direction=Math.sign(body.rhythm);
   // Ear tips lag a small amount around their existing articulation, while
   // the roots, flower mount and medical cranial/eyelid fit are unchanged.
   worldTurn(bones["ear.upright.tip"],Z,-direction*offsets);
   worldTurn(bones["ear.fold.tip"],Z,-direction*offsets*.74);
 }
 root.updateMatrixWorld(true);
 const audit={A:{},K:{},F:{},elbows:{},lengths:{},maxError:0,closestExtension:Infinity};
 for(const k of skinKeys){
   const s=source[k],f=feet[k],A=s.thigh.getWorldPosition(v());
   // The immutable rails are in world units relative to the active phase
   // origin. Only clearance/pitch vary and only while the foot is airborne.
   const F=new T.Vector3(f.x,ground.y+f.clearance+(s.F.y-root.position.y),ground.z+f.z);
   const a=s.len0,b=s.len1,axis=F.clone().sub(A),l=axis.length();
   if(!Number.isFinite(l)||l>a+b-.0012||l<Math.abs(a-b)+.0012)return {grade:"unreachable-leg",k,a,b,l};
   axis.divideScalar(l);
   const take=(a*a-b*b+l*l)/(2*l), rise=Math.sqrt(Math.max(0,a*a-take*take));
   const pole=s.K.clone().sub(s.A).addScaledVector(axis,-s.K.clone().sub(s.A).dot(axis));
   if(pole.lengthSq()<4e-7) {
     const forward=new T.Vector3(0,0,1).transformDirection(root.matrixWorld);
     pole.copy(forward).addScaledVector(axis,-forward.dot(axis));
   }
   if(pole.lengthSq()<UNIT)return {grade:"undefined-knee",k};
   if(body.kneeOut){
     // Choose a small outward knee plane during directional running. The
     // registered boot is unchanged; the shin no longer collapses into its tongue.
     const guide=new T.Vector3(0,0,Math.sign(f.z)||1);
     guide.addScaledVector(axis,-guide.dot(axis));
     if(guide.lengthSq()>UNIT)pole.normalize().lerp(guide.normalize(),Math.min(.85,body.kneeOut));
   }
   const K=A.clone().addScaledVector(axis,take).addScaledVector(pole.normalize(),rise);
   rotAt(s.thigh,merge(s.qa,s.K.clone().sub(s.A),K.clone().sub(A)));
   s.thigh.updateMatrixWorld(true);
   rotAt(s.shin,merge(s.qk,s.F.clone().sub(s.K),F.clone().sub(K)));
   s.shin.updateMatrixWorld(true);
   // One leg reach solves the knee, but the footwear still uses its independent
   // native root. Rotating through world Z around the nominal ankle is only a
   // swing detail and never drives a planted foot.
   worldAt(s.shoe,F);
   rotAt(s.shoe,rot().setFromAxisAngle(Z,f.pitch).multiply(s.qf));
   s.shoe.updateMatrixWorld(true);
   const solvedK=s.shin.getWorldPosition(v()),solvedF=s.shoe.getWorldPosition(v());
   const err=Math.max(solvedK.distanceTo(K),solvedF.distanceTo(F));
   if(err>2e-5)return {grade:"bad-ik-anchor",side:k,error:err};
   audit.A[k]=A.toArray();audit.K[k]=solvedK.toArray();audit.F[k]=solvedF.toArray();
   audit.lengths[k]=[a,b]; audit.maxError=Math.max(audit.maxError,err);
   audit.closestExtension=Math.min(audit.closestExtension,a+b-l);
 }
 root.updateMatrixWorld(true);
 return {grade:"ready",preload,hipBalance:hipsX-body.x,appliedBody:{x:hipsX,y:body.y-preload,z:body.z},...audit};
}


