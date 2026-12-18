
import {Matrix4,Quaternion,Vector3} from "three";
const v=()=>new Vector3(),fl=x=>{const u=Math.max(0,Math.min(1,x));return u*u*u*(10+u*(-15+6*u));};
const X=new Vector3(0,0,1),V=new Vector3(0,0,1);
function place(m,at){const n=m.clone();n.setPosition(at);return n;}
function source(m){return v().setFromMatrixPosition(m);}
function aligned(m,from,to,at){
 const ang=new Quaternion().setFromUnitVectors(from.clone().normalize(),to.clone().normalize());
 return place(m.clone().premultiply(new Matrix4().makeRotationFromQuaternion(ang)),at);
}
// Exact authority qualification, consumed once at the existing accepted
// terminal pose. Never substitutes a new game root or rewrites its source.
export function canEnterSingleFold(g,seat,t){
 if(!t||t.kind!=="ko"||t.at!==g.tick||g.mode||g.hazard||g.boss||g.p.length!==4||
    g.phase!=="fight"||g.freeze!==9||t.age!==0||t.event!=="break"||t.sourceAct!=="guard"||
    t.sourceShield<=0||t.damage<5||t.damage>6||Math.abs(t.sourceX+5.65)>2e-7||
    Math.abs(g.p[seat].x-t.sourceX)>2e-7||g.p[seat].dir!==1||g.p[seat].y!==0||
    g.p.some((q,i)=>i!==seat&&q.team===g.p[seat].team&&(q.hp<=0||q.act==="ko")))return false;
 const a=g.p[t.sourceSlot];
 return a?.team!==g.p[seat].team&&a?.act==="hit"&&a.chain===1&&
  !g.fx.some(e=>e.tick===g.tick&&e.i===t.sourceSlot&&["cast","wave","zone"].includes(e.kind));
}
export function renderSingleFold(model,age){
 if(!Number.isFinite(age)||age<=0||age>1800)return age===0;
 const {bones,root}=model,keys=Object.keys(bones),first=keys.indexOf("torso.static"),leg=keys.indexOf("thigh.L");
 if(keys.length!==20||first!==1||leg!==14)return false;
 root.updateMatrixWorld(true);
 const raw=Object.fromEntries(keys.map(k=>[k,bones[k].matrixWorld.clone()])),plan={};
 const s=fl(age/10),pulse=.036*Math.sin(Math.PI*Math.min(age/8,1))**2,guide=-.48*Math.sin(Math.PI*s)**2;
 const offset=new Vector3(-.28*s,-.08*s+pulse,-.04*s),tilt=new Matrix4().makeRotationAxis(X,.94*s);
 plan["pelvis.crouch"]=place(raw["pelvis.crouch"],source(raw["pelvis.crouch"]).add(offset));
 const center=source(raw["torso.static"]);
 for(const name of keys.slice(first,leg)){
  const at=source(raw[name]).sub(center).applyMatrix4(tilt).add(center).add(offset);
  plan[name]=place(raw[name].clone().premultiply(tilt),at);
 }
 const rf=source(root.matrixWorld);
 for(const side of ["L","R"]){
  const hip="thigh."+side,shin="knee_shin."+side,ank="ankle_foot.planted."+side;
  if(!raw[hip]||!raw[shin]||!raw[ank])return false;
  const A=source(raw[hip]),K=source(raw[shin]),F=source(raw[ank]),H=A.clone().add(offset);
  const upper=K.clone().sub(A),lower=F.clone().sub(K),a=upper.length(),b=lower.length(),ray=F.clone().sub(H),d=ray.length();
  if(!(d>Math.abs(a-b)+.0012&&d<a+b-.0012))return false;
  ray.divideScalar(d);const q=upper.clone().addScaledVector(ray,-upper.dot(ray));
  if(q.lengthSq()<1e-10)return false;
  q.normalize();const cue=V.clone().multiplyScalar(F.z>rf.z?1:-1);cue.addScaledVector(ray,-cue.dot(ray)).normalize();
  q.addScaledVector(cue,guide).normalize();
  const w=(a*a-b*b+d*d)/(2*d),nee=H.clone().addScaledVector(ray,w).addScaledVector(q,Math.sqrt(Math.max(0,a*a-w*w)));
  if(Math.abs(nee.distanceTo(F)-b)>1e-7||Math.abs(nee.distanceTo(H)-a)>1e-7)return false;
  plan[hip]=aligned(raw[hip],upper,nee.clone().sub(H),H);
  plan[shin]=aligned(raw[shin],lower,F.clone().sub(nee),nee);
  plan[ank]=raw[ank];
 }
 // Apply after stock finish, with every joint planned before any mutation.
 // Set both independent foot matrices from the immutable stock actual pose.
 for(const key of keys){
  if(!plan[key])return false;
 }
 const local=new Matrix4();
 for(const key of keys){
  const b=bones[key];b.parent?.updateWorldMatrix(true,false);
  local.copy(b.parent?.matrixWorld??new Matrix4()).invert().multiply(plan[key]);
  local.decompose(b.position,b.quaternion,b.scale);b.updateMatrixWorld(true);
 }
 root.updateMatrixWorld(true);
 // Opposite limited thorax/neck articulation only. Keeps the low pose
 // away from the stage boundary without changing the render or game root.
 const stage=[[1,14,-.34],[2,8,-.38]];
 for(const [first,last,angle] of stage){
  const pivot=source(bones[keys[first]].matrixWorld),transform=new Matrix4().makeRotationAxis(X,angle*s),part={};
  for(const key of keys.slice(first,last)){const m=bones[key].matrixWorld.clone();
    const p=source(m).sub(pivot).applyMatrix4(transform).add(pivot);
    part[key]=place(m.premultiply(transform),p);}
  for(const key of keys.slice(first,last)){const m=bones[key]; m.parent?.updateWorldMatrix(true,false);
   local.copy(m.parent?.matrixWorld??new Matrix4()).invert().multiply(part[key]);
   local.decompose(m.position,m.quaternion,m.scale);m.updateMatrixWorld(true);}
  root.updateMatrixWorld(true);
 }
 return true;
}
