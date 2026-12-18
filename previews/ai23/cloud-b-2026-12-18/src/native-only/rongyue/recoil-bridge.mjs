// Read-only grounded, non-launch light hit bridge. No command or physics writes.
import {rails} from "./contact-plan.mjs";
import {HOLD_FRAME,yaw} from "./pose.mjs";
const EPS=2e-7, K=["L","R"], clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,s)=>a+(b-a)*s;
const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
const zero=()=>({x:0,y:0,z:0,roll:0,rhythm:0});
const grounded=q=>q&&q.phase==="fight"&&q.hp>0&&Math.abs(q.y)<EPS&&Math.abs(q.vy)<EPS&&!q.landed;
const wallFloor=q=>q?.phase==="fight"&&q.hp>0&&q.dir===1&&Math.abs(q.x+5.65)<1e-6&&q.y===0&&Math.abs(q.vy)<EPS&&!q.run;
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
      runBalance:!!r.carry,kneeOut:r.carry?.kneeOut??0},travel:dx,footTrackGap:feet.L.x-feet.R.x,swing:null,
    hasContact:K.some(k=>feet[k].stance),baseX:q.x,yaw:yaw(q.dir),tick:q.tick};
  return {mode,frame,contact,tick:q.tick,hand,age,impact:r.tick,dx,expr,stress,force:r.dir};
 }
 function start(q,old,context,event){
  const {contact,frame,visible,priorMode,ik}=context;
  const support=contact?.feet&&K.find(k=>contact.feet[k].stance),swing=support?(support==="L"?"R":"L"):null;
  const hitDuringGather=!r&&visible&&priorMode==="run-washout-step"&&contact?.reason===priorMode&&
    ik?.grade==="ready"&&contact?.body.wallKnee>.6&&support&&swing&&
    grounded(q)&&grounded(old)&&old.act==="idle"&&!old.run&&old.dir===1&&q.dir===1&&
    !old.left&&q.tick===old.tick+1&&q.x>=-5.49&&q.x<=-5.37&&Math.abs(q.x-old.x)<.002&&
    Math.abs(old.vx)<.001&&q.act==="hurt"&&q.len===14&&q.left===14&&q.freeze>0&&
    event?.kind==="hit"&&event.v===5&&event.t===0&&event.i===1&&q.hp===old.hp-event.v&&Math.abs(q.vx+.066)<.002&&
    contact.feet[support].clearance<=EPS&&Math.abs(contact.feet[support].pitch)<=EPS&&
    !contact.feet[swing].stance&&contact.feet[swing].clearance>.008&&contact.feet[swing].clearance<.039&&
    Math.abs(contact.feet[swing].pitch)<.06&&contact.feet.L.x-contact.feet.R.x>.148;
  const radians=(i,k)=>{
    const v=i.A[k].map((x,j)=>x-i.K[k][j]),w=i.F[k].map((x,j)=>x-i.K[k][j]);
    return Math.acos(clamp(v.reduce((n,x,j)=>n+x*w[j],0)/(Math.hypot(...v)*Math.hypot(...w)),-1,1))*180/Math.PI;
  };
  const wallAbsorb=!r&&visible&&priorMode==="lift-recover"&&wallFloor(q)&&wallFloor(old)&&old.act==="hurt"&&old.len===26&&old.landed>=3&&old.landed<=5&&
    q.tick===old.tick+1&&q.act==="hurt"&&q.len===14&&q.left===14&&q.landed===old.landed-1&&q.freeze>0&&
    event?.kind==="hit"&&event.v>=4&&event.v<=6&&q.hp===old.hp-event.v&&Math.abs(q.vx+.066)<.002&&contact?.hasContact&&
    K.every(k=>contact.feet[k].stance&&contact.feet[k].clearance<EPS&&Math.abs(contact.feet[k].x-q.x-rails(1)[k].x)<.009);
  if(!wallAbsorb&&!hitDuringGather&&(r||!visible||!grounded(q)||!grounded(old)||!contact?.hasContact||old.dir!==q.dir||
    old.tick+1!==q.tick||!["idle","guard"].includes(old.act)||old.run||
    q.act!=="hurt"||q.len!==14||q.left!==14||!event||event.kind!=="hit"||
    q.hp>=old.hp||q.hp!==old.hp-event.v||Math.abs(q.x-old.x)>(contact.pressure?.060:.035)||
    event.v<2||event.v>13||!q.freeze|| Math.abs(q.vx)>.24||
    K.some(k=>contact.feet[k].clearance>(contact.pressure?.054:EPS)||Math.abs(contact.feet[k].pitch)>(contact.pressure?.11:.04))))
   return null;
  const feet=Object.fromEntries(K.map(k=>[k,{...contact.feet[k]}]));
  const amount=event.v,dir=Math.sign(q.vx)||-q.dir,base=rails(q.dir),startBody=Object.fromEntries(
     Object.keys(zero()).map(k=>[k,contact.body[k]||0]));
  r={q,frame,source:frame,pow:Math.min(.96,.55+amount*.041),dir,amount,feet,base,
    at:q.x,tick:q.tick,recovery:0,inHurt:true,wallAbsorb,startBody,entryFeet:Object.fromEntries(K.map(k=>[k,{...feet[k]}])),body:{...startBody}};
  if(hitDuringGather){
   r.carry={support,swing,kneeOut:contact.body.kneeOut,targets:Object.fromEntries(K.map(k=>[k,radians(ik,k)]))};
    r.carry.fromHip=ik.appliedBody??r.startBody;
    r.body={...r.body,...r.carry.fromHip,wallKnee:0,wallTargets:r.carry.targets,wallHem:Math.max(.80,contact.body.wallHem??0)};
   return paint(q,"settle-hit-contact",q.x-old.x);
  }
  return paint(q,wallAbsorb?"wall-light-contact":"light-contact",q.x-old.x);
 }
 function takeWallBreak(q,from,meta){
  const hit=meta?.broken,foe=meta?.foe;
  if(!r.wallAbsorb||r.wallBreak||r.inHurt||r.recovery<1||!hit||meta.key!==32||
     foe?.id!==5||foe.act!=="hit"||foe.y!==0||foe.dir!==-1||foe.len!==17||
     !wallFloor(q)||!wallFloor(from)||q.tick!==from.tick+1||q.x!==from.x||q.landed||
     from.act!=="guard"||from.shield<=0||q.shield!==0||
     q.act!=="hurt"||q.len!==43||q.left!==43||q.hp!==from.hp-hit.n||hit.n<5||hit.n>7||
     q.freeze<=0||Math.abs(q.vx+.066)>.002||K.some(k=>!r.feet[k].stance||r.feet[k].clearance>EPS||
       Math.abs(r.feet[k].x-q.x-r.base[k].x)>EPS||Math.abs(r.feet[k].z-r.base[k].z)>EPS))return null;
  // The already authored guard feet are the physical contact at this wall.
  // Start a distinct recoil from that pose; neither foot is ever reseated.
  r.wallBreak={frame:r.frame,body:{...r.body}};r.q=q;r.tick=q.tick;r.inHurt=true;r.recovery=0;
  r.amount=hit.n;r.dir=-1;r.pow=Math.min(.96,.62+hit.n*.046);
  return paint(q,"wall-break-contact",0);
 }
 function finishCarry(q,p,dx,meta){
   // The existing catch completed its second planted contact. Carry only
   // the remaining actual light hit, then the original held guard; accept
   // neither an unseen damage event nor an artificial root correction.
   if(!grounded(q)||q.tick!==p.tick+1||q.dir!==1||q.hp!==p.hp||q.freeze||q.run||
      q.x< -5.65||q.x> -5.57||dx>.001||dx<-.008||
      Math.abs(q.x-Math.max(-5.65,p.x+p.vx))>.002||Math.abs(q.vx-p.vx*.72)>.001)return stop();
   const oldHurt=q.act==="hurt"&&p.act==="hurt"&&q.len===14&&p.len===14&&q.left===p.left-1&&q.left>0&&q.left<=6;
   const guard=q.act==="guard"&&!q.left&&meta.key===32&&q.shield>0&&
      (p.act==="hurt"&&p.left===1||p.act==="guard"&&p.left===0);
   if(!oldHurt&&!guard)return stop();
   if(!r.carry.finish){
     if(!oldHurt||q.left!==6||!K.every(k=>r.feet[k].stance&&r.feet[k].clearance<EPS))return stop();
     r.carry.finish={start:q.tick,body:{...r.body},step:null,landed:0,blended:0};
   }
   const c=r.carry.finish,elapsed=q.tick-c.start;
   if(elapsed>23)return stop();
   const project=Math.max(-5.65,q.x+q.vx*3.15);
   if(!c.step&&c.landed<2){
     const k=c.landed===0?"R":"L",other=k==="R"?"L":"R",f=r.feet[k];
     const bound=k==="R"?Math.min(project+r.base[k].x,r.feet[other].x-.172):Math.max(project+r.base[k].x,r.feet[other].x+.172);
     if(Math.abs(bound-f.x)>.32)return stop();
     c.step={k,from:{...f},x:bound,age:0,total:k==="L"?6:5};
   }
   let swing=null,arch=0;
   if(c.step){
     const a=c.step,t=++a.age/a.total,m=smooth(t),sin=Math.sin(Math.PI*t);arch=sin*sin;
     const f=r.feet[a.k],b=r.base[a.k];
     f.x=mix(a.from.x,a.x,m);f.z=mix(a.from.z,b.z,m)+Math.sign(b.z)*.018*arch;
     f.clearance=.009*arch;f.pitch=-.013*arch*Math.cos(Math.PI*t);f.stance=t===1;f.since=t===1?q.tick:null;
     swing=t===1?null:{side:a.k,kind:"recover-pinned",progress:t};
     if(t===1){c.step=null;c.landed++;}
   }
   const memory=1-smooth(elapsed/9);
   const strain=Math.max(0,1-smooth((elapsed-8)/8));
   r.body={x:c.body.x*memory,y:c.body.y*memory-.009*arch,z:c.body.z*memory,roll:c.body.roll*memory,
     rhythm:c.body.rhythm*memory,wallKnee:.92*strain,wallTargets:Object.fromEntries(K.map(k=>[k,mix(83,c.body.wallTargets[k],memory)])),
     wallHem:c.step?1:Math.max(0,1-smooth((elapsed-9)/5))};
   if(guard)c.blended++;
   r.inHurt=oldHurt;r.recovery=c.blended;r.q=q;
   const desired=guard?HOLD_FRAME:Math.min(24,r.source+2.25);
   // The real guard is already live; ease the authored raise during the
   // first load transfer instead of snapping to the deeper source pose.
   const raise=guard?Math.min(1.16,.32+.25*(c.blended-1)):1.16;
   r.frame+=clamp(desired-r.frame,-.95,raise);
   const result=paint(q,guard?"settle-hit-guard":"settle-hit-collect",dx);
   if(swing)result.contact.swing=swing;
   return result;
 }
 function advance(q,block=null,meta={}){
  if(!r)return null;
  const p=r.q,dx=q.x-p.x,age=q.len-q.left;
  if(r.carry){
   if(r.carry.finish||age>=8||q.act!=="hurt")return finishCarry(q,p,dx,meta);
   if(!grounded(q)||q.tick!==p.tick+1||q.dir!==1||q.hp!==p.hp||q.freeze||q.act!=="hurt"||q.len!==14||
      q.left!==p.left-1||age>7||dx>.002||dx<-.084||q.x< -5.65||q.x> -5.38||
      Math.abs(q.x-Math.max(-5.65,p.x+p.vx))>.015||Math.abs(q.vx-p.vx*.72)>.004)return stop();
   const {swing,support,targets}=r.carry;
   if(!r.carry.goal){const f=r.entryFeet[swing],other=r.feet[support];
     r.carry.goal=swing==="R"?Math.min(f.x-.075,other.x-.175):Math.max(f.x-.075,other.x+.175);
   }
   if(age<=1){
    const f=r.entryFeet[swing],t=age,w=1-smooth(t);
    Object.assign(r.feet[swing],{x:mix(f.x,r.carry.goal,smooth(t)),z:mix(f.z,r.base[swing].z,smooth(t)),
      clearance:f.clearance*w,pitch:f.pitch*w,stance:age===1,since:age===1?q.tick:null});
   } else {
    const f=r.entryFeet[support],other=r.feet[swing],t=clamp((age-1)/6,0,1),s=smooth(t),arc=Math.sin(Math.PI*t)**2;
    if(r.carry.free===undefined){const aim=q.x+r.base[support].x-.045;
      r.carry.free=support==="L"?Math.max(aim,other.x+.169):Math.min(aim,other.x-.169);}
    Object.assign(r.feet[support],{x:mix(f.x,r.carry.free,s),z:mix(f.z,r.base[support].z,s)+Math.sign(r.base[support].z)*arc*.018,clearance:arc*.009,
      pitch:arc*(-.013)*Math.cos(Math.PI*t),stance:t===1,since:t===1?q.tick:null});
   }
   const a=1-smooth(age/9),load=pulse(age,2.4,14);
   const pre=r.carry.fromHip;
   r.body={x:pre.x*a+.028*load*(1-smooth((age-2)/5)),y:pre.y*a-.020*load,z:pre.z*a,roll:r.startBody.roll*a+.038*load,
     rhythm:r.startBody.rhythm*a-.14*load,wallKnee:.92,wallTargets:Object.fromEntries(K.map(k=>[k,mix(83,targets[k],a)])),
     wallHem:1};
   r.frame=clamp(r.source+1.75*smooth(age/4),1,HOLD_FRAME);r.q=q;
   return paint(q,"settle-hit-catch",dx);
  }
  if(r.wallAbsorb){
   if(meta.broken){const broken=takeWallBreak(q,p,meta);return broken??stop();}
   if(r.wallBreak){
    if(!wallFloor(q)||q.tick!==p.tick+1||q.hp!==p.hp||q.freeze||q.landed||q.act!=="hurt"||q.len!==43||q.left!==p.left-1||
       Math.abs(dx)>EPS||Math.abs(q.vx-p.vx*.72)>EPS)return stop();
    const hold=pulse(age,3,20),ease=smooth(age/7)*(1-smooth((age-24)/17)),initial=1-smooth(age/12);
    r.q=q;r.body={x:r.wallBreak.body.x*initial,y:r.wallBreak.body.y*initial-.019*hold,z:r.wallBreak.body.z*initial,
      roll:r.wallBreak.body.roll*initial+.047*hold,rhythm:r.wallBreak.body.rhythm*initial-.25*hold};
    r.frame=clamp(r.wallBreak.frame-5.8*ease,1,HOLD_FRAME);
    return paint(q,age<7?"wall-break-absorb":"wall-break-steady",0);
   }
   // First authentic forward step after the pinned light-hit recovery.
   // Let the ordinary run planner assume the exact registered support.
   if(!r.inHurt&&r.recovery>=2&&wallFloor(p)&&p.act==="guard"&&p.prev===32&&p.left===0&&p.landed===0&&
      q.act==="run"&&q.run===1&&q.dir===1&&meta.key===2&&q.tick===p.tick+1&&q.hp===p.hp&&
      !q.freeze&&!q.left&&grounded(q)&&q.shield>0&&dx>.080&&dx<.090&&Math.abs(p.vx)<.001&&
      Math.abs(q.vx-p.vx*.72)<EPS&&meta.foe?.y===0&&meta.foe.x-q.x>2.1&&
      K.every(k=>r.feet[k].stance&&r.feet[k].clearance<=EPS&&Math.abs(r.feet[k].pitch)<=EPS&&
        Math.abs(r.feet[k].x-p.x-r.base[k].x)<EPS&&Math.abs(r.feet[k].z-r.base[k].z)<EPS)){
     r.q=q;return paint(q,"wall-light-to-run",dx,{kind:"run",frame:r.frame});
   }
   if(q.act==="guard"&&!q.landed&&wallFloor(q)&&q.tick===r.q.tick+1&&q.hp===r.q.hp&&!q.freeze&&q.shield>0&&
      !q.left&&(r.q.act==="guard"||r.q.act==="hurt"&&r.q.left===1)&&Math.abs(dx)<EPS&&
      Math.abs(q.vx-r.q.vx*.72)<EPS&&K.every(k=>r.feet[k].stance&&Math.abs(r.feet[k].x-q.x-r.base[k].x)<EPS&&Math.abs(r.feet[k].z-r.base[k].z)<EPS)){
     r.inHurt=false;r.recovery++;r.q=q;
     const gain=1-smooth(r.recovery/5);
     r.body=Object.fromEntries(Object.keys(zero()).map(k=>[k,r.startBody[k]*gain]));
     r.frame+=clamp(HOLD_FRAME-r.frame,-1.25,1.25);
     const aligned=Math.abs(q.vx)<EPS&&r.recovery>=5&&Math.abs(r.frame-HOLD_FRAME)<.01;
     if(aligned)r.body=zero();
     return paint(q,aligned?"wall-light-ready":"wall-light-guard",0,aligned?{kind:"guard",frame:r.frame}:null);
   }
   if(!wallFloor(q)||q.tick!==r.q.tick+1||q.hp!==r.q.hp||q.freeze||q.act!=="hurt"||q.len!==14||q.left!==r.q.left-1||
      Math.abs(dx)>EPS||Math.abs(q.vx-r.q.vx*.72)>EPS||q.landed!==Math.max(0,r.q.landed-1))return stop();
   const ease=pulse(age,2.4,13),m=r.pow*ease; r.q=q;
   // The stock wall clamp already resolved all horizontal momentum. Both
   // feet stay on the established landing points: bend through hips instead.
   r.body={...r.startBody,y:r.startBody.y-.014*m,roll:r.startBody.roll+.050*m,rhythm:r.startBody.rhythm-.15*m};
   r.frame=clamp(r.source-.9*m,1,HOLD_FRAME);
   return paint(q,age<5?"wall-light-absorb":"wall-light-steady",0);
  }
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
