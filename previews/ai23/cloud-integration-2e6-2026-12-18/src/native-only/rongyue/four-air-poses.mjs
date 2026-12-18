
// Rabbit adapter: existing Blender guard trajectory plus physical two-bone
// support. The shared clock owns actual contact/landing eligibility and is
// independent of this artistic blend. Never receives or edits a game state.
import {rails} from "./contact-plan.mjs";
import {HOLD_FRAME,yaw} from "./pose.mjs";
import {fourAirEase as ease} from "../four-air-authority.js";
const E=2e-7,K=["L","R"],fields=["x","y","z","roll","rhythm"],mix=(a,b,u)=>a+(b-a)*u;
const foot=(x,z,h,p,stance,since=null)=>({x,z,clearance:h,pitch:p,stance,since});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function fourRabbitAirPoses(){
 let a=null,last=null,gap=null;
 function reset(){a=last=gap=null;}
 function step(t,q,have){
  if(!t){reset();return null;}
  const why=reason=>(gap={reason,at:t.at,tick:t.tick},last=null);
  if(t.phase==="contact"){
   const s=have?.contact;
   if(!have?.backed||!s?.hasContact||!Number.isFinite(have.frame)||!s.body||
      !K.every(k=>{const f=s.feet[k];return f&&f.stance&&Math.abs(f.clearance)<E&&Math.abs(f.pitch)<.02;})||
      Math.abs(t.source.x-have.baseX)>.04)return why("No recent authored double support before launch");
   const base=rails(q.dir),feet=Object.fromEntries(K.map(k=>[k,{...s.feet[k]}])),
     old=have.older?.body??s.body,b0=Object.fromEntries(fields.map(k=>[k,s.body[k]||0])),
     v0=Object.fromEntries(fields.map(k=>[k,clamp(b0[k]-(old[k]||0),-.012,.012)]));
   a={at:t.at,dir:t.dir,base,feet,frame:have.frame,b0,v0,sourceX:t.source.x,drawX:have.baseX,landX:null,land:null,sourcePaint:{...s.body},lowFrame:null};
  }
  if(!a||a.at!==t.at)return last=null;
  const make=(f,b,feet,phase,mode,hand=false)=>({phase,mode,frame:f,hand,track:t,contact:{
   active:true,reason:mode,feet,body:b,hasContact:K.some(k=>feet[k].stance),baseX:q.x,
   travel:q.x-a.sourceX,footTrackGap:feet.L.x-feet.R.x,swing:null,yaw:yaw(q.dir),tick:q.tick}});
  if(t.phase==="contact"||t.phase==="held"){
   return last=make(a.frame,a.sourcePaint,a.feet,"frozen","four-air-contact");
  }
  if(t.phase==="paused"&&last)return last={...last,track:t,contact:{...last.contact,tick:q.tick}};
  const n=t.age,sh=t.shock,side=t.side,dir=t.dir;
  if(t.landAt===null){
   const roll=ease(n/8),height=ease(t.y/.52),comeBack=t.vy<0?ease(1-t.y/.44):0,swoop=roll*height*(1-.42*comeBack);
   const feet={};
   for(const k of K){
    const f=a.feet[k],rail=a.base[k],same=k===K.toSorted((i,j)=>side*(a.base[j].x-a.base[i].x))[0]?1:-1;
    const lastOff=f.x-a.sourceX-rail.x;
    feet[k]=foot(q.x+rail.x+mix(lastOff,-side*.014*same*swoop,roll),mix(f.z,rail.z,roll),
     (.021+.006*same)*swoop,(-side*.032*same)*swoop,false);
   }
   const mem=1-ease(n/11),b=Object.fromEntries(fields.map(k=>[k,a.b0[k]*mem+n*mem*a.v0[k]]));
   b.x-=side*.019*swoop;b.y-=.017*swoop;b.roll-=side*.105*swoop;b.rhythm+=side*.36*swoop;
   b.react={stress:.63*sh,expr:.48*sh,force:side,amount:t.amount};b.kneeOut=.20*swoop;
   const f=mix(mix(a.frame,24.1,roll),31.8,comeBack);
   a.lowFrame=f;return last=make(f,b,feet,t.phase,"four-air-"+t.phase);
  }
  if(t.phase==="land"){
   a.landX=q.x;
   a.land=Object.fromEntries(K.map(k=>[k,{...foot(q.x+a.base[k].x,a.base[k].z,0,0,true,q.tick)}]));
  }
  if(!a.land)return why("actual landing without prior authored air sample");
  const n0=t.landAge,signature=t.touchLoad,mem=1-ease(n0/9);
  if(Math.abs(q.x-a.landX)>.037)return why("upcoming physical pressure requires a separate step");
  const body={x:(a.landX-q.x)*.91-side*.013*signature,y:-.010*mem-.020*signature,z:0,roll:-side*.031*mem,rhythm:side*.20*mem,
     react:{stress:.25*mem,expr:.18*mem,force:side,amount:t.amount},runBalance:true,kneeOut:.14*signature,wallHem:.28*signature};
  const end=t.actorAct==="guard"?HOLD_FRAME:t.actorAct==="idle"?1:31.8;
  const previous=last?.frame??a.lowFrame??31.8;
  const f=previous+clamp(end-previous,-1.15,1.15);
  const hand=t.phase==="settled"&&Math.abs(f-end)<E&&K.every(k=>Math.abs(a.land[k].x-q.x-a.base[k].x)<.003);
  // If the contact clock is done but the native clip is still easing, it
  // remains this explicit neutral-motion gap until a later surveyed acquire.
  return last=make(f,body,a.land,"ground","four-air-"+t.phase,hand);
 }
 return {step,reset,get last(){return last;},get gap(){return gap;}};
}

