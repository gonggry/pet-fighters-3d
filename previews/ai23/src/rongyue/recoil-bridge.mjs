// Read-only grounded, non-launch light hit bridge. No command or physics writes.
import {rails} from "./contact-plan.mjs";
import {HOLD_FRAME,yaw} from "./pose.mjs";
const EPS=2e-7, K=["L","R"], clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,s)=>a+(b-a)*s;
const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
const zero=()=>({x:0,y:0,z:0,roll:0,rhythm:0});
const grounded=q=>q&&q.phase==="fight"&&q.hp>0&&Math.abs(q.y)<EPS&&Math.abs(q.vy)<EPS&&!q.landed;
const pulse=(age,up,down)=>age<=up?.19+.81*smooth(age/up):1-smooth((age-up)/(down-up));
export function recoilBridge(){
 let r=null;
 function stop(){r=null;return null;}
 function paint(q,mode,dx,hand=null){
  const age=r.inHurt?q.len-q.left:13+r.recovery;
  const stress=clamp(r.pow*pulse(age,2.5,16.5),0,1);
  const expr=clamp(r.pow*pulse(age,1.8,8.5),0,1);
  const {feet,body,frame}=r;
  const contact={active:true,reason:mode,feet:Object.fromEntries(K.map(k=>[k,{...feet[k]}])),
    body:{...body,react:{stress,expr,age,force:r.dir,amount:r.amount},
      runBalance:false,kneeOut:0},travel:dx,footTrackGap:feet.L.x-feet.R.x,swing:null,
    hasContact:K.some(k=>feet[k].stance),baseX:q.x,yaw:yaw(q.dir),tick:q.tick};
  return {mode,frame,contact,tick:q.tick,hand,age,impact:r.tick,dx,expr,stress,force:r.dir};
 }
 function start(q,old,context,event){
  const {contact,frame,visible}=context;
  if(r||!visible||!grounded(q)||!grounded(old)||!contact?.hasContact||old.dir!==q.dir||
    old.tick+1!==q.tick||!["idle","guard"].includes(old.act)||old.run||
    q.act!=="hurt"||q.len!==14||q.left!==14||!event||event.kind!=="hit"||
    q.hp>=old.hp||q.hp!==old.hp-event.v||Math.abs(q.x-old.x)>(contact.pressure?.060:.035)||
    event.v<2||event.v>13||!q.freeze|| Math.abs(q.vx)>.24||
    K.some(k=>contact.feet[k].clearance>(contact.pressure?.054:EPS)||Math.abs(contact.feet[k].pitch)>(contact.pressure?.11:.04)))
   return null;
  const feet=Object.fromEntries(K.map(k=>[k,{...contact.feet[k]}]));
  const amount=event.v,dir=Math.sign(q.vx)||-q.dir,base=rails(q.dir),startBody=Object.fromEntries(
     Object.keys(zero()).map(k=>[k,contact.body[k]||0]));
  r={q,frame,source:frame,pow:Math.min(.96,.55+amount*.041),dir,amount,feet,base,
    at:q.x,tick:q.tick,recovery:0,inHurt:true,startBody,entryFeet:Object.fromEntries(K.map(k=>[k,{...feet[k]}])),body:{...startBody}};
  return paint(q,"light-contact",q.x-old.x);
 }
 function advance(q,block=null){
  if(!r)return null;
  const dx=q.x-r.q.x,age=q.len-q.left;
  if(!grounded(q)||q.tick!==r.q.tick+1||q.hp!==r.q.hp||q.dir!==r.q.dir||
    Math.abs(dx)>.25||!["hurt","guard","idle","run"].includes(q.act)||
    (q.act==="hurt"&&(q.len!==14||!r.inHurt||age<1||age>13||age!==r.q.len-r.q.left+1))||
    (q.act==="guard"&&q.run)||(q.freeze&&q.act!=="hurt"&&!(block&&q.act==="guard"&&q.shield>0&&Math.abs(q.vx)<.075)))
   return stop();
  const run=q.act==="run"&&q.run&&Math.sign(dx)===q.run&&Math.abs(q.vx)<.008&&Math.abs(dx)<.106;
  if(q.act==="run"&&!run)return stop();
  if(q.act!=="hurt"){r.inHurt=false;r.recovery++;}
  const a=r.inHurt?age:13+r.recovery;
  const wear=1-smooth(a/9);
  const energy=r.pow*pulse(a,3.15,18);
  const tread=[...K].sort((l,h)=>r.dir*(r.base[h].x-r.base[l].x))[0];
  const slideA=a<=3?(r.dir*-.029*energy)*smooth(a/3):r.dir*-.029*energy;
  for(const k of K){
   const f=r.feet[k], b=r.base[k], prev=f.x;
   // Initial skid eases across the floor, then the retreat-side boot
   // makes a short real catch-step. At most one shoe is ever in flight.
   const drift=q.x+b.x+(k===tread?slideA*.38:slideA);
   const other=k==="L"?"R":"L";
   const allowedCatch=r.entryFeet[other].clearance<1e-6||a>=5;
   const flex=k===tread&&allowedCatch&&a>=2&&a<=11?Math.sin(Math.PI*(a-2)/9)**2:0;
   const weight=(k===tread?.67:.43)+(1-wear)*.38;
   f.x=mix(f.x,drift,clamp(weight,0,1));
   f.z=mix(f.z,b.z,.45);
   const keep=1-smooth(a/5);
   f.clearance=r.entryFeet[k].clearance*keep+flex*.019*r.pow;
   f.pitch=r.entryFeet[k].pitch*keep+r.dir*flex*.052*r.pow;
   const stance=f.clearance<=EPS&&Math.abs(prev-f.x)<1e-6;
   f.since=stance?f.stance?f.since:q.tick:null;f.stance=stance;
  }
  const aim=q.act==="guard"?HOLD_FRAME:q.act==="run"?Math.max(22,r.source):
    q.act==="hurt"?clamp(r.source+energy*7.7,1,HOLD_FRAME):1;
  if(r.inHurt)r.frame=clamp(r.source+energy*7.7,1,HOLD_FRAME);
  else r.frame+=clamp(aim-r.frame,-1.25,1.25);
  const a0=1-smooth(a/10);
  r.body={x:r.startBody.x*a0-r.dir*energy*.011,
    y:r.startBody.y*a0-energy*.016,z:r.startBody.z*a0,
    roll:r.startBody.roll*a0-r.dir*energy*.119,
    rhythm:r.startBody.rhythm*a0+r.dir*energy*.57};
  r.q=q;
  if(run){return paint(q,"light-run-release",dx,{kind:"run",frame:r.frame});}
  const ready=!r.inHurt&&!q.run&&!q.freeze&&Math.abs(q.vx)<EPS&&a>=20&&K.every(k=>
    Math.abs(r.feet[k].x-r.base[k].x-q.x)<=EPS&&Math.abs(r.feet[k].z-r.base[k].z)<=EPS);
  if(ready){
   for(const k of K)Object.assign(r.feet[k],{x:q.x+r.base[k].x,z:r.base[k].z,stance:true,since:q.tick});
   r.body=zero();
   return paint(q,"light-settle",dx,{kind:"guard",frame:r.frame});
  }
  if(r.recovery>67)return stop();
  return paint(q,r.inHurt?(a<=4?"light-absorb":"light-balance"):q.act==="guard"?(block?"light-guard-block":"light-guard-release"):"light-steady",dx);
 }
 return {start,advance,stop,get active(){return !!r;}};
}

export function expressLightHit(model,react){
 if(!react||react.expr<=0)return;
 const lids=model.meshes.get("Skin_Lids").morphTargetInfluences;
 const positions=[[0,-1],[.11,2],[.20,3],[.45,4],[.52,5],[.80,6],[.84,7],[1,1]];
 const auth=positions.reduce((n,[at,k])=>n+(k<0?0:at*lids[k]),0);
 const desired=.53*react.expr;
 if(desired<=auth)return;
 // Each intermediate key contains the already fitted curved eyelid at
 // that aperture. Blend between its neighbors, never the entire open-to-
 // closed chord, which could run through the convex iris and peek above it.
 model.faceRestore=[...lids];
 lids[0]*=1-.45*desired;
 for(let i=1;i<lids.length;i++)lids[i]=0;
 const i=positions.findIndex(([at])=>at>=desired);
 const [lo,l]=positions[i-1],[hi,k]=positions[i], f=(desired-lo)/(hi-lo);
 if(l>=0)lids[l]=1-f;
 lids[k]=f;
}
