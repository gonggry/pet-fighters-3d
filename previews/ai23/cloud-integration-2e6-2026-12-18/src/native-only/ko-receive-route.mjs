// Isolated R2 visual-only authoring: one validated post-KO route.
// It must never outlive this exact deleted-from-combat seat epoch.
import {Quaternion,Vector3} from "three";
const E=2e-7,clamp=x=>Math.max(0,Math.min(1,x));
const e=x=>{const t=clamp(x);return t*t*t*(10+t*(-15+6*t));};
const X=new Vector3(1,0,0),Y=new Vector3(0,1,0),side=-1.44,S=[-1.36,-3.31,.70],after=13,wait=7,travel=22,dock=6,send=40,edge=7.6;
const roleAllowed=g=>g&&g.p?.length===4&&g.map===0&&!g.mode&&!g.hazard&&!g.boss&&!g.ot&&!g.drill;
const dead=(g,slot)=>g.p[slot]?.hp===0&&g.p[slot]?.act==="ko";
const wall=(p)=>p.dir===1&&Math.abs(p.x+5.65)<E&&p.y===0&&p.vx===0&&p.vy===0;
const remain=(g,s)=>g.p.filter((p,i)=>i!==s&&p.hp>0);
function clearFloor(g,slot){
 const c=g.p[slot];
 return remain(g,slot).every(p=>Math.abs(p.x-c.x)>=1.70&&
  (Math.abs(p.x-c.x)>2.15||p.x>c.x&&p.vx>=-E));
}
const nowPose=(root,bones,meshes)=>({pos:root.position.clone(),rot:root.quaternion.clone(),scale:root.scale.clone(),
 bones:bones.map(b=>[b,b.position.clone(),b.quaternion.clone(),b.scale.clone()]),
 morph:meshes.filter(m=>m.morphTargetInfluences?.length).map(m=>[m,m.morphTargetInfluences.slice()])});
function restore(root,s){
 root.position.copy(s.pos);root.quaternion.copy(s.rot);root.scale.copy(s.scale);
 for(const [b,p,q,k] of s.bones){b.position.copy(p);b.quaternion.copy(q);b.scale.copy(k);}
 for(const [m,a] of s.morph)a.forEach((v,i)=>{m.morphTargetInfluences[i]=v;});
 root.updateMatrixWorld(true);
}
function clearanceSamples(root,pose,meshes){
 restore(root,pose);
 const angles=Array.from({length:after+1},(_,i)=>S[0]*e(i/after)),cc=angles.map(Math.cos),ss=angles.map(Math.sin);
 const min=angles.map(()=>Infinity), point=new Vector3();
 let vertices=0,right=-Infinity;
 const ca=Math.cos(side),sa=Math.sin(side),cp=cc[after],sp=ss[after];
 for(const m of meshes){
  const a=m.geometry?.getAttribute("position");
  if(!a||!m.isSkinnedMesh)return null;
  for(let i=0;i<a.count;i++){
   m.getVertexPosition(i,point).applyMatrix4(m.matrixWorld);const y=point.y-pose.pos.y,z=point.z-pose.pos.z;right=Math.max(right,ca*(point.x-pose.pos.x)+sa*(sp*y+cp*z));
   for(let j=0;j<min.length;j++)min[j]=Math.min(min[j],cc[j]*y-ss[j]*z);
   vertices++;
  }
 }
 if(vertices<1000||min.some(b=>!Number.isFinite(b)||b < -.9||b>.012))return null;
 if(!Number.isFinite(right)||right<0||right>2)return null;
 return {min,vertices,right};
}
const Z=new Vector3(0,0,1),parentQ=new Quaternion(),worldAxis=new Vector3(),turnQ=new Quaternion();
function worldTurn(bone,axis,angle){
 if(!bone?.parent||!angle)return;
 bone.parent.updateWorldMatrix(true,false);
 bone.parent.getWorldQuaternion(parentQ).invert();
 worldAxis.copy(axis).applyQuaternion(parentQ).normalize();
 bone.quaternion.premultiply(turnQ.setFromAxisAngle(worldAxis,angle)).normalize();
 bone.updateMatrixWorld(true);
}
export function fourKoReceivingRoute(root,role,slot){
 const bones=[],meshes=[];
 let looseArm=null,looseElbow=null;
 if(role===1)root.traverse(o=>{if(o.isBone)bones.push(o);if(o.isSkinnedMesh)meshes.push(o);});
 if(role===1){
  const compact=n=>n.replace(/[. ]/g,'');
  looseArm=bones.find(b=>compact(b.name)==='upper_armR');
  looseElbow=bones.find(b=>compact(b.name)==='forearmR');
 }
 let lastTick=null,count=0,verified=null,ticket=null,opened=false;
 const valid=role===1&&bones.length===20&&meshes.length===8;
 function clear(){
  lastTick=null;count=0;verified=ticket=null;opened=false;
  delete root.userData.koReception;
 }
 function validEpoch(g,t){
  const p=g?.p?.[slot];
  return valid&&roleAllowed(g)&&p?.id===role&&dead(g,slot)&&wall(p)&&
    t?.kind==="ko"&&t.event==="break"&&t.sourceAct==="guard"&&t.damage>=5&&t.damage<=6&&
    t.continuedTargeted&&t.sourceShield>0&&t.round===g.round&&t.dir===1&&t.x===p.x&&
    (g.phase==="fight"||g.phase==="round"||g.phase==="end");
 }
 function observe(g,t){
  if(!validEpoch(g,t)){clear();return;}
  if(lastTick===g.tick)return;
  if(lastTick!==null&&lastTick!==g.tick-1){clear();opened=true;}
  lastTick=g.tick;
  if(ticket&&(ticket.at!==t.at||ticket.round!==g.round||t.age<ticket.begin)){clear();opened=true;return;}
  if(ticket)return;
  if(g.phase!=="fight"||g.freeze||t.age<38||!clearFloor(g,slot))count=0;
  else count++;
 }
 function remember(g,t,record,actuallyDrawn){
  if(!actuallyDrawn||!validEpoch(g,t)||opened||g.phase!=="fight"||g.freeze||t.age<42||
     record?.motionPhase!=="ko-still"||!record?.clipAuthoring?.includes("single-seat low pose")||
     Math.abs(root.position.x-g.p[slot].x)>E||root.position.y!==0||Math.abs(root.position.z-.78)>E||
     verified?.tick===g.tick)return;
  verified={tick:g.tick,at:t.at,round:g.round,pose:nowPose(root,bones,meshes)};
 }
 function paint(g,p,clip,z,net){
  delete root.userData.koReception;
  const t=clip?.terminal;
  if(net||!validEpoch(g,t)||p.id!==role||p.hp>0){clear();return null;}
  // A visible source is needed only to start. A previously removed ally
  // makes this specific single-body route ineligible at entry, not later
  // when an unrelated defeat happens while already in its receiving lane.
  if(!ticket){
   if(opened||count<3||g.phase!=="fight"||t.age<55||g.freeze!==0||!verified||
      verified.tick!==g.tick-1||verified.at!==t.at||verified.round!==g.round||
      !clip?.clipAuthoring?.includes("single-seat low pose")||
      g.p.some((q,i)=>i!==slot&&q.team===p.team&&q.hp<=0)||Math.abs(z-.78)>E)return null;
   opened=true;
   const support=clearanceSamples(root,verified.pose,meshes);
   if(!support)return null;
   ticket={at:t.at,round:g.round,begin:t.age,tick:g.tick,sourceTick:verified.tick,pose:verified.pose,support};
  }
  const d=Math.max(0,t.age-ticket.begin),id=Math.min(after,d),u=e(id/after),v=e((d-after-wait)/travel);
  const t0=after+wait+travel, u2=e((d-t0-dock)/send);
  const mode=ticket.stowedAt?"stowed":d===0?"start":d<after?"fall":d<after+wait?"grounded":d<t0?"receive":d<t0+dock?"dock":d<t0+dock+send?"depart":"edge";
  const took=d>=t0+dock+send;
  const a=ticket.pose;restore(root,a);
  const floor=ticket.support.min[id];
  root.position.x=a.pos.x+S[2]*v-edge*u2;
  root.position.y=a.pos.y+(d===0?0:-floor)+.052*Math.sin(Math.PI*v)**2+.037*Math.sin(Math.PI*u2)**2;
  root.position.z=a.pos.z-.20*u+(S[1]+.20)*v;
  // Turn around the true floor normal after pitching; every support height is unchanged.
  root.quaternion.premultiply(new Quaternion().setFromAxisAngle(X,S[0]*u))
    .premultiply(new Quaternion().setFromAxisAngle(Y,side*u)).normalize();
  root.updateMatrixWorld(true);
  // Apply only after torso support and a real reception cue. The grounded
  // torso, opposite arm, shoes, camera, and authority retain their pins.
  const settle=e((d-after-wait-2)/12),loose=settle>0&&looseArm&&looseElbow;
  const breath=loose ? .018*e((d-34)/7)*Math.sin((d-34)*Math.PI/24) : 0;
  if(loose){
   worldTurn(looseArm,Z,.60*settle);worldTurn(looseArm,Y,.18*settle);
   worldTurn(looseElbow,Z,.12*settle+breath);
   root.updateMatrixWorld(true);
  }
  const motion={relax:loose?{settle,breath,side:'R'}:null,phase:mode,progress:v,tick:g.tick,authorityTick:g.tick,at:ticket.at,sourceTick:ticket.sourceTick,started:ticket.tick,
    trueAge:t.age,delta:d,round:g.round,grounded:["grounded","dock","edge","stowed"].includes(mode),supportFloorMin:floor,complete:took,departProgress:u2,stowedAt:ticket.stowedAt??null,frustumRight:ticket.frustumRight??null,right:root.position.x+ticket.support.right,
    counts:{vertices:ticket.support.vertices},root:root.position.toArray()};
  root.userData.koReception=motion;
  if(mode==='stowed')root.visible=false;
  return {...clip,motionPhase:"ko-reception-"+mode,clipAuthoring:"Recorded opaque native pose supports a visible rear-lane KO receipt",koReception:motion};
 }
 function finalize(g,cam){
  const mark=root.userData.koReception;if(!ticket||!mark?.complete||!roleAllowed(g)||!dead(g,slot)||mark.tick!==g.tick||ticket.round!==g.round||ticket.stowedAt)return null;
  // The real match camera looks on the fixed x axis. right includes the
  // entire real opaque root evaluated once at its recorded pose.
  const camX=new Vector3(mark.right,.24,mark.root[2]).project(cam).x;
  if(!Number.isFinite(camX)||camX> -1.06)return null;
  ticket.stowedAt=g.tick;ticket.frustumRight=camX;mark.stowedAt=g.tick;mark.phase='stowed';mark.frustumRight=camX;
  root.visible=false;return mark;
 }
 return {clear,observe,remember,paint,finalize};
}

