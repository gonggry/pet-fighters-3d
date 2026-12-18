import {fourFirstJab,drawFourJab,pulse as jabPulse} from "./lulu/four-jab-shape.js";
import {fourAirAuthority,fourAirEase} from "./four-air-authority.js";
import {Vector3, Quaternion} from "three";
import {fourTerminal} from "./four-terminal.js";
import {fourReaction} from "./four-reaction.js";
const N=["guard","stride","teamLanding","hurt","team"];
const tables={team:[0,96],guard:[0,64,256,352],hurt:[32,64,112,256],stride:[0,112,224,336,448,560,672],teamLanding:[32,518,548]};
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
// Only sampled existing authored data. This four-seat presentation clock uses
// the actual authority slot, never builds a dummy matchup or enters contact IK.
export function luluFour(actor,slot){
 const combat=fourReaction(slot,0), terminal=fourTerminal(slot,0), chain=fourAirAuthority(slot,0),jabClock=fourFirstJab(slot);
 const bones=Object.values(actor.bones),meshes=[...actor.nodes.values()],cache={};
 for(const clip of N){
  cache[clip]={};
  for(const f of tables[clip]){
   actor.pose(clip,f,0,1,0,0);
   cache[clip][f]={bones:bones.map(b=>[b.position.clone(),b.quaternion.clone()]),face:meshes.map(m=>m.morphTargetInfluences?.slice()??null)};
  }
 }
 const base=cache.guard[0],point=new Vector3(),feet=[18,39,51].map(id=>actor.nodes.get(id));
 let seen=null, landing=null, plan=null, active=0, guardAt=0, prevPlan=null, entry=null,lastDraw=null,koSource=null,terminalRead=null,lastFloor=null;
 const blend=(A,B,u)=>u===0?A:u===1?B:{bones:A.bones.map(([p,q],i)=>[p.clone().lerp(B.bones[i][0],u),q.clone().slerp(B.bones[i][1],u)]),face:A.face.map((f,i)=>f?f.map((v,j)=>v+(B.face[i][j]-v)*u):null)};
 function cleanMotion(){seen=landing=plan=prevPlan=entry=null;active=guardAt=0;combat.reset();jabClock.reset();}
 let airSource=null,airTail=null,airGap=null;
 function reset(){cleanMotion();terminal.reset();chain.reset();airSource=airTail=airGap=lastDraw=koSource=lastFloor=null;}
 function step(game,wasFrozen,keys){
  const p=game.p[slot];
  terminalRead=terminal.step(game,wasFrozen);const flight=chain.step(game,wasFrozen);airGap=chain.gap?.reason??null;
  if(terminalRead?.kind==="ko"){
   if(terminalRead.tick===terminalRead.at){
    koSource=lastDraw?.tick===terminalRead.at-1&&lastDraw.x===terminalRead.sourceX&&lastDraw.y===0&&lastDraw.dir===p.dir?
      {pose:lastDraw.pose,at:terminalRead.at}:null;
    lastFloor=null;
   }
   cleanMotion();return;
  }
  if(terminalRead?.kind==="reset"){cleanMotion();lastDraw=koSource=lastFloor=null;return;}
  if(game.p.length!==4||game.phase!=="fight"||p?.id!==0||!p.hp){cleanMotion();lastDraw=koSource=lastFloor=null;return;}
  if(seen?.tick===game.tick)return;
  if(seen&&game.tick!==seen.tick+1){cleanMotion();lastDraw=null;}
  const prior=seen;
  seen={tick:game.tick,x:p.x,y:p.y,vy:p.vy,hp:p.hp,dir:p.dir,landed:p.landed,act:p.act};
  const hit=combat.step(game),jab=jabClock.step(game,keys,lastDraw,wasFrozen);
  if(wasFrozen&&plan&&!flight&&(!plan.jab||jab)){plan={...plan,tick:game.tick,held:true,reaction:plan.reaction&&hit?.kind===plan.reaction.kind?hit:null};return;}
  active++;
  const air=p.act==="jump"&&p.y>2e-7, ground=Math.abs(p.y)<2e-7&&Math.abs(p.vy)<2e-7;
  const arrival=prior?.act==="jump"&&prior.y>2e-7&&prior.vy<0&&ground&&p.landed===7&&prior.hp===p.hp;
  if(arrival&&prevPlan?.mode?.startsWith("jump"))landing={at:active,entry:prevPlan.pose,originTick:game.tick};
  const k=p.act;
  let packet=null;
  const sample=(mode,clip,a,b,w,canon=null)=>({mode,clip,ab:[a,b],mix:w,clipTime:(a+(b-a)*w)/960,tick:game.tick,pose:canon??blend(cache[clip][a],cache[clip][b],w)});
  if(flight){
   landing=null;
   if(flight.phase==="contact"){
    airSource=lastDraw?.tick===flight.source.tick&&lastDraw.y===0&&lastDraw.dir===p.dir?{at:flight.at,pose:lastDraw.pose}:null;
    airTail=null;
   }
   if(airSource?.at!==flight.at){airGap="No actually drawn authored stance before four-seat launch";plan=prevPlan=null;return;}
   const begin=flight.phase==="contact"||flight.phase==="held",hold=flight.phase==="paused"&&plan,
     take=fourAirEase(flight.age/9),descent=flight.vy<0?fourAirEase(1-flight.y/.53):0;
   let pose,ref="hurt",a=32,b=112,weight=take;
   if(begin){pose=airSource.pose;}
   else if(hold){pose=plan.pose;ref=plan.clip;a=plan.ab[0];b=plan.ab[1];weight=plan.mix;}
   else if(flight.landAt===null){
    const h=blend(cache.hurt[112],cache.hurt[256],fourAirEase(flight.age/11));
    pose=blend(blend(airSource.pose,h,.80*take),cache.teamLanding[518],.84*descent);
   }else{
    if(flight.phase==="land"){airTail={pose:plan?.pose,at:flight.at};}
    if(!airTail?.pose||airTail.at!==flight.at){airGap="No preceding authored descent for real landing";plan=prevPlan=null;return;}
    const blendToGuard=fourAirEase((flight.landAge-5)/8),settle=fourAirEase(flight.landAge/6);
    const planted=blend(cache.teamLanding[548],cache.guard[p.act==="guard"?256:0],blendToGuard);
    pose=blend(airTail.pose,planted,settle);ref="teamLanding";a=518;b=548;weight=settle;
   }
   packet=sample("four-air-"+flight.phase,ref,a,b,weight,pose);
   packet.air=flight;
  }else if(hit&&hit.kind!=="unsupported"&&ground){
   landing=null;
   if(hit.phase==="contact")entry=prevPlan?.pose??null;
   if(!entry){plan=prevPlan=null;return;}
   const isBlock=hit.kind==="block",phase=isBlock?"block":"hurt",amount=Math.min(1,hit.amount/9),
       authored=hit.age===0?entry:isBlock?
       blend(entry,cache.guard[352],.66*hit.force*amount):
       blend(entry,blend(cache.hurt[112],cache.hurt[256],smooth(hit.age/7)),.83*hit.force*amount);
   const c=isBlock?"guard":"hurt",a=isBlock?256:32,b=isBlock?352:256;
   packet=sample(phase+"-"+hit.phase,c,a,b,hit.force,authored);
   packet.reaction=hit;
  }else if(jab){
   landing=null;
   const p=jabPulse(jab.phase,0,.26,.36,.9),authored=blend(cache.team[0],cache.team[96],p);
   const start=jab.phase<.19?blend(lastDraw?.pose??base,authored,smooth(jab.phase/.19)):authored;
   packet=sample("four-jab-idle-first","team",0,96,p,start);packet.jab=jab;
  }else if(landing&&ground&&active-landing.at<=6&&(k==="idle"||k==="guard"||k==="run")){
   const u=smooth((active-landing.at)/6);
   const recover=blend(landing.entry,cache.teamLanding[548],u);
   packet=sample(active===landing.at?"land-contact":"land-recover","teamLanding",518,548,u,recover);
   packet.realLandingTick=landing.originTick;
  }else if(air){
   landing=null;
   const u=clamp(.88*smooth(p.y/2.5)+.12*smooth(Math.abs(p.vy)/.202)*smooth(p.y/.7));
   packet=sample(p.vy>0?"jump-rise":"jump-descent","teamLanding",32,518,u);
  }else if(ground&&k==="run"&&p.run){
   landing=null;
   const phase=(((p.stride??0)/6.283185)%1+1)%1,ix=Math.min(5,Math.max(0,Math.floor(phase*6)));
   const steps=tables.stride,a=steps[ix],b=steps[ix+1],u=clamp(phase*6-ix);
   packet=sample("ground-run","stride",a,b,u,blend(base,blend(cache.stride[a],cache.stride[b],u),Math.min(1,Math.abs(p.vx||0)*4.7)*.79+.20));
  }else if(ground&&k==="guard"){
   if(prior?.act!=="guard")guardAt=active;
   packet=sample("ground-guard","guard",0,256,smooth((active-guardAt+1)/5));
  }else if(ground&&k==="idle"){
   packet=sample("ground-idle","guard",0,64,.15+.12*Math.sin(active*.04));
  }
  if(!packet){landing=null;plan=prevPlan=null;return;}
  if(!packet.reaction)entry=null;
  plan=prevPlan=packet;
 }
 const axes={x:new Vector3(1,0,0),z:new Vector3(0,0,1)};
 function assign(f){
   for(const [i,b] of bones.entries()){b.position.copy(f.bones[i][0]);b.quaternion.copy(f.bones[i][1]);}
   for(const [i,m]of meshes.entries())if(f.face[i])for(const [j,v]of f.face[i].entries())m.morphTargetInfluences[j]=v;
 }
 function paintEnd(g,p,z,verdict){
   const source=g.p[slot];actor.root.rotation.y=source.dir*Math.PI*.5;actor.root.position.set(source.x,source.y,z);
   if(verdict.kind==="reset"){assign(base);actor.root.updateMatrixWorld(true);return {clip:"LuLu_guard",clipTime:0,motionPhase:verdict.phase,terminal:verdict,clipAuthoring:"verified original native neutral sample for a genuine next-round reset"};}
   if(verdict.kind!=="ko"||koSource?.at!==verdict.at)return null;
   const age=verdict.age,d=source.dir,den=age/5,u=(a,b)=>smooth((age-a)/(b-a)),q=new Quaternion();
   const art=blend(cache.hurt[64],cache.hurt[112],.70);
   const current=blend(koSource.pose,art,smooth(den));
   assign(current);actor.root.updateMatrixWorld(true);
   const B=actor.bones,twist=(id,axis,degrees)=>{
    if(!degrees)return;
    const bone=B[id],parent=bone.parent.getWorldQuaternion(new Quaternion());
    bone.quaternion.premultiply(parent.clone().invert().multiply(new Quaternion().setFromAxisAngle(axes[axis],degrees*d*Math.PI/180)).multiply(parent)).normalize();
    bone.updateMatrixWorld(true);
   };
   B.ROOT.quaternion.premultiply(q.setFromAxisAngle(axes.x,-89*Math.PI/180*u(1,15))).normalize();B.ROOT.updateMatrixWorld(true);
   twist("ROOT","x",8*u(11,19));twist("thighL","z",22*u(6,17));twist("shinL","z",9*u(7,22));twist("shoeL","z",12*u(12,25));
   twist("thighR","z",27*u(7,17));twist("shinR","z",7.65*u(8,22));twist("shoeR","z",12*u(12,25));
   twist("armL","z",6*u(12,25));twist("armR","z",-3.9*u(12,25));twist("head","z",-12*u(10,23));
   for(const m of meshes){const f=m.morphTargetInfluences,dict=m.morphTargetDictionary;if(dict?.Blink!==undefined)f[dict.Blink]=Math.max(f[dict.Blink],.92*u(14,28));}
   let y=Infinity;
   const key=verdict.at+":"+Math.min(age,35);
   if(lastFloor?.key===key)y=lastFloor.y;
   else{
    for(const m of meshes){const v=m.geometry.attributes.position;for(let i=0;i<v.count;i++){m.getVertexPosition(i,point).applyMatrix4(m.matrixWorld);y=Math.min(y,point.y);}}
    lastFloor={key,y};
   }
   const result=.0005-y;
   if(!Number.isFinite(result)||Math.abs(result)>.65)return null;
   B.ROOT.position.y+=result;B.ROOT.updateMatrixWorld(true);
   return {clip:"LuLu_hurt",clipTime:(64+(112-64)*.70)*smooth(den)/960,motionPhase:verdict.phase,terminal:verdict,
    clipAuthoring:"existing native hurt blend and guarded-classic fall shaping; new seat validation distinct",floorCorrection:result};
 }
 function paint(g,p,z){
  if(terminalRead)return paintEnd(g,p,z,terminalRead);
  if(!plan||plan.tick!==g.tick)return null;
  for(const [i,b] of bones.entries()){b.position.copy(plan.pose.bones[i][0]);b.quaternion.copy(plan.pose.bones[i][1]);}
  for(const [i,m]of meshes.entries())if(plan.pose.face[i])for(const [j,v]of plan.pose.face[i].entries())m.morphTargetInfluences[j]=v;
  const anchor=plan.jab&&(plan.held||g.freeze)||plan.reaction?.age===0||plan.air&&["contact","held","paused"].includes(plan.air.phase)?g.p[slot]:p; // Held when freeze reaches zero too; no predicted root advance.
  actor.root.rotation.y=p.dir*Math.PI*.5;actor.root.position.set(anchor.x,anchor.y,z);actor.root.updateMatrixWorld(true);
  if(plan.jab)drawFourJab(actor,plan.jab);
  let floor=Infinity;
  for(const o of feet)for(let j=0;j<o.geometry.attributes.position.count;j++){
   o.getVertexPosition(j,point).applyMatrix4(o.matrixWorld);floor=Math.min(floor,point.y);
  }
  const align=p.y<.001?.0005-floor:Math.max(0,.0005-floor);
  if(!Number.isFinite(align)||Math.abs(align)>.65)return null;
  if(align){actor.bones.ROOT.position.y+=align;actor.bones.ROOT.updateMatrixWorld(true);}
  lastDraw={tick:g.tick,x:g.p[slot].x,y:g.p[slot].y,dir:g.p[slot].dir,pose:plan.pose};
  return {clip:"LuLu_"+plan.clip,clipTime:plan.clipTime,sourceSamples:plan.ab,mix:plan.mix,motionPhase:plan.mode,clipAuthoring:plan.mode.startsWith("land")?"last authored airborne sample to existing landing take":"author clip blend read from game",landingTick:plan.realLandingTick??null,floorCorrection:align,reaction:plan.reaction??null,airReaction:plan.air??null,attack:plan.jab??null};
 }

 function nativeRecoveryTarget(age,len,amount){
  if(!Number.isFinite(age)||age<=0||age>len-1||len<6)return null;
  const pop=smooth(age/3),loss=smooth((age-4)/Math.max(1,len-5));
  const hit=blend(cache.hurt[64],cache.hurt[112],smooth(age/8));
  assign(blend(blend(cache.guard[0],hit,pop*Math.min(.9,.60+.025*amount)),cache.guard[0],loss));
  actor.root.updateMatrixWorld(true);
  return {clip:"LuLu_hurt",clipTime:(64+(112-64)*smooth(age/8))/960};
 }
 function placeHandoffOnFloor(d){const b=actor.bones.ROOT,at=b.getWorldPosition(new Vector3());at.y+=d;b.position.copy(b.parent.worldToLocal(at));b.updateMatrixWorld(true);}
 reset();return {reset,step,paint,nativeRecoveryTarget,placeHandoffOnFloor,verdict:()=>combat.last,terminal:()=>terminalRead,airGap:()=>airGap,attackGap:()=>jabClock.gap?.reason??null};
}

