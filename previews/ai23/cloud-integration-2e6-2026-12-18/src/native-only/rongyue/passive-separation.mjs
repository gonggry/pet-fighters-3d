import {rails} from "./contact-plan.mjs";
import {HOLD_FRAME,yaw} from "./pose.mjs";
const E=2e-7, keys=["L","R"];
const sat=t=>Math.max(0,Math.min(1,t));
const smooth=x=>{const t=sat(x);return t*t*(3-2*t);};
const guardOnGround=q=>q?.id===1&&q.phase==="fight"&&q.dir===1&&q.act==="guard"&&q.hp>0&&q.y===0&&
 Math.abs(q.vy)<E&&!q.left&&!q.run&&!q.landed;
const grounded=q=>guardOnGround(q)&&Math.abs(q.vx)<E&&!q.freeze;
const finite=(...a)=>a.every(Number.isFinite);
const caseReady=(q,p,b,f,meta)=>{
 if(!grounded(q)||!grounded(p)||q.tick!==p.tick+1||q.hp!==p.hp||q.shield!==p.shield||
    meta.key!==32||meta.combat||!meta.visible||!b||!f||b.id!==5||f.id!==5||b.dir!==-1||f.dir!==-1||
    b.act!=="hit"||f.act!=="hit"||!finite(b.x,b.y,b.vy,f.x,f.y,f.vy)||b.vy>=0||f.vy>=0||
    !(b.y>1.32&&b.y<1.43&&f.y<1.32&&f.y>1.18)||
    Math.abs(q.x)>4.65||Math.abs(meta.frame-HOLD_FRAME)>.7)return false;
 const oldGap=b.x-p.x,newGap=f.x-q.x,dx=q.x-p.x;
 return oldGap>=1.045&&oldGap<=1.145&&Math.abs(newGap-1.55)<2e-5&&
     dx<-.196&&dx>-.255&&Math.abs(dx+f.x-b.x)<2e-5;
};
export function passiveSeparation(){
 let s=null;
 function reset(){s=null;return null;}
 function pose(q,age){
  const currentTarget=q.x,delta=s.baseX-s.originX;
  const target=k=>({x:currentTarget+s.base[k].x,z:s.base[k].z});
  const travelTo=(k,x,z)=>{
   const peer=k==="L"?"R":"L",stance=s.lock[peer]??s.initial[peer];
   const sign=Math.sign(s.base[k].z-s.base[peer].z);
   const rail=Math.abs(s.base[k].z-s.base[peer].z);
   const risk=smooth(1-Math.abs(x-stance.x)/.21);
   // Only the airborne boot takes the wider line. A planted boot keeps
   // precisely the previous world-space contact until it lifts again.
   const w=stance.z+sign*(rail+.128*risk);
   return sign>0?Math.max(z,w):Math.min(z,w);
  };
  const plant=(k,t)=>{const v=target(k);return {...s.initial[k],...v,z:travelTo(k,v.x,v.z),clearance:0,pitch:0,stance:true,since:t};};
  const err=(k)=>Math.hypot(s.lock[k].x-target(k).x,s.lock[k].z-target(k).z);
  if(age>=12){
   if(!s.catch){
    const k=keys.toSorted((a,b)=>err(b)-err(a))[0];
    if(err(k)>.005)s.catch={k,start:age,orig:{...s.lock[k]}};
   }else if(age-s.catch.start>=4){
    s.lock[s.catch.k]=plant(s.catch.k,q.tick);s.catch=null;
   }
  }
  const foot=(k)=>{
   const a=s.initial[k],after=k==="R"?0:5,span=k==="R"?5:6,u=sat((age-after)/span);
   if(u===0)return {...a};
   const end={x:currentTarget+s.base[k].x,z:s.base[k].z};
   if(u===1){
    s.lock[k]??=plant(k,q.tick);
    if(s.catch?.k===k){
     const ca=s.catch,v=sat((age-ca.start+1)/5),arch=Math.sin(Math.PI*v)**2;
     const x=ca.orig.x+(end.x-ca.orig.x)*smooth(v),z=ca.orig.z+(end.z-ca.orig.z)*smooth(v);return {x,z:travelTo(k,x,z),clearance:.021*arch,pitch:0,stance:false,since:null};
    }
    return {...s.lock[k]};
   }
   const arch=Math.sin(Math.PI*u)**2;
   const x=a.x+(end.x-a.x)*smooth(u),z=a.z+(end.z-a.z)*smooth(u);return {x,z:travelTo(k,x,z),clearance:.026*arch,pitch:.038*arch*Math.cos(Math.PI*u),stance:false,since:null};
  };
  const feet=Object.fromEntries(keys.map(k=>[k,foot(k)])),
    done=age>=12&&!s.catch&&grounded(q)&&Math.abs(s.dx)<.0002&&keys.every(k=>err(k)<.005);
  const centering=age>=11?keys.reduce((v,k)=>v+(feet[k].stance?feet[k].x-target(k).x:0),0)*.38:0;
  const elastic=1-smooth(age/12);
  const body=done?{x:0,y:0,z:0,roll:0,rhythm:0}:{x:-delta*.69*elastic+centering,y:-.023*elastic-(s.catch?.012:0)-.012*Math.max(...keys.map(k=>Math.min(1,Math.abs(feet[k].z-s.base[k].z)/.128))),z:0,roll:-.018*elastic,rhythm:-.29*elastic,runBalance:true,kneeOut:.13*elastic};
  return {mode:done?"separation-ready":age===0?"separation-load":"separation-step",frame:HOLD_FRAME,hand:done,
    contact:{active:true,reason:"guard-passive-separation",feet,body,baseX:q.x,yaw:yaw(q.dir),tick:q.tick,
      travel:age===0?delta:0,footTrackGap:feet.L.x-feet.R.x,swing:null,hasContact:keys.some(k=>feet[k].stance)}};
 }
 function start(q,p,b,f,meta){
  if(s||!caseReady(q,p,b,f,meta))return null;
  const tab=rails(q.dir),initial=meta.contact?.feet;
  if(!initial||keys.some(k=>{
    const v=initial[k];
    return !v?.stance||v.clearance>E||Math.abs(v.pitch)>.008||Math.abs(v.x-p.x-tab[k].x)>.014||
      Math.abs(v.z-tab[k].z)>.012;
  }))return null;
  s={q,tick:q.tick,baseX:q.x,originX:p.x,base:tab,lock:{},catch:null,dx:0,lastFoe:f,initial:Object.fromEntries(keys.map(k=>[k,{...initial[k]}]))};
  return s.last=pose(q,0);
 }
 function breakOnly(q,p,meta){
  const ev=meta.broken;
  if(!ev||!s.last?.contact.hasContact||!guardOnGround(p)||q.dir!==p.dir||q.tick!==p.tick+1||
   q.y!==0||Math.abs(q.vy)>E||q.run||q.landed||q.act!=="hurt"||q.len!==43||q.left!==43||
   p.shield<=0||q.shield!==0||q.hp!==p.hp-ev.n||q.hp<=0||ev.n<=0||q.vx>=0||q.vx<-.084||
   !q.freeze||Math.abs(q.x-p.x)>.012)return null;
  s.breakTick=q.tick;s.q=q;s.lastFoe=meta.buddy;
  const c=s.last.contact;
  return s.last={...s.last,mode:"verified-guard-break",frame:HOLD_FRAME,hand:false,contact:{...c,tick:q.tick,baseX:q.x,
    reason:"verified-guard-break",body:{...c.body,react:{stress:.28,expr:.20,force:-1}},freeze:true}};
 }
 function capturedRecoil(q,p,meta){
  const delta=q.x-p.x;
  if(q.vx>E||Math.abs(q.vx-p.vx*.72)>.00008)return false;
  const res=delta-p.vx;if(Math.abs(res)<.0015)return true;
  const b=s.lastFoe,f=meta.buddy,priorGap=b?.x-p.x,newGap=f?.x-q.x,foeUncorrected=f?.x-b?.x+res;
  const a=s.lock.L,d=s.lock.R,near=a&&d?Math.min(Math.abs(a.x-q.x-s.base.L.x),Math.abs(d.x-q.x-s.base.R.x)):Infinity;
  return !!(b&&f&&b.id===f.id&&b.dir===f.dir&&b.act===f.act&&b.y<1.32&&f.y<1.32&&
    priorGap>=1.55-2e-5&&priorGap<=1.68&&Math.abs(newGap-1.55)<2e-5&&
    res<-.0015&&res>=-.052&&delta>=-.052&&foeUncorrected<0&&foeUncorrected>=-.114&&near<.185);
 }
 function breakAdvance(q,meta){
  const p=s.q,age=q.tick-s.breakTick,dx=q.x-p.x;
  if(q.tick!==p.tick+1||q.hp!==p.hp||q.dir!==p.dir||q.phase!=="fight"||q.freeze||meta.combat||q.run||q.landed||
    q.y!==0||Math.abs(q.vy)>E||q.act!=="hurt"||q.len!==43||q.left!==p.left-1||q.left<1||
    !capturedRecoil(q,p,meta)||age>42)return reset();
  s.q=q;s.dx=dx;s.lastFoe=meta.buddy;
  const result=pose(q,q.tick-s.tick),melting=smooth(age/8)*(1-smooth((age-25)/17));
  result.frame=HOLD_FRAME-6.5*melting;result.hand=false;
  result.mode="guard-break-absorb";result.contact.reason="guard-break-absorb";
  result.contact.body={...result.contact.body,y:result.contact.body.y-.014*melting,roll:result.contact.body.roll+.035*melting,
    react:{stress:.25*melting,expr:.20*melting,force:-1}};
  return s.last=result;
 }
 function advance(q,meta){
  if(!s)return null;
  if(s.breakTick)return breakAdvance(q,meta);
  const p=s.q,age=q.tick-s.tick;
  if(meta.broken){const actual=breakOnly(q,p,meta);return actual??reset();}
  if(q.tick!==p.tick+1||q.hp!==p.hp||meta.key!==32||!guardOnGround(q))return reset();
  const dx=q.x-p.x,b=s.lastFoe,f=meta.buddy,mark=meta.block;
  const shoulderReady=s.last?.contact.hasContact&&Math.abs(p.vx)<.0015;
  const sameIncoming=mark&&f&&b&&b.id===f.id&&mark.n>0;
  if(sameIncoming&&q.freeze>0&&q.shield<p.shield&&q.shield>0&&p.shield>0&&Math.abs(dx)<.002&&
    q.vx<0&&q.vx>=-.095&&shoulderReady&&(!s.blocked?age<=16:q.tick-s.blocked>5)){
   // Consume only a real shield-only block from an already accepted stance.
   // Feet and body support use the same accepted frame through hit-stop.
   s.blocked=q.tick;
   // A rest handoff must await the original impulse falling inside the
   // registerable epsilon, not a fixed number of display frames. The
   // allowance includes exactly one authored two-step gather at the tail.
   const remaining=Math.ceil(Math.log(E/Math.abs(q.vx))/Math.log(.72));
   s.blockExpiry=q.tick+remaining+9;s.q=q;s.lastFoe=f;
   const contact=s.last.contact;
   return s.last={...s.last,mode:"separation-block",hand:false,contact:{...contact,tick:q.tick,baseX:q.x,
     reason:"verified-block-stop",body:{...contact.body,react:{stress:Math.min(.23,.07+Math.abs(q.vx)*3.1),expr:.10,force:-1}},freeze:true}};
  }
  if(q.freeze||q.shield!==p.shield||meta.combat||(!s.blocked?age>21:q.tick>s.blockExpiry))return reset();
  const isRecoil=s.blocked&&q.tick<=s.blockExpiry&&capturedRecoil(q,p,meta);
  if(!isRecoil&&!grounded(q))return reset();
  if(Math.abs(dx)>.0002&&!isRecoil){
   // The witnessed second J advances both actors together while keeping the
   // existing spacing, including the foe landing. Do not treat a new split,
   // direction, guard loss, or unrelated displacement as this continuation.
   // Continued original crowded displacement, not a move/character table.
   // Keep the other actor real, the original shared gap and the remaining
   // reach budget to the currently locked support. Reject other transitions.
   const support=age<6?s.initial.L:s.lock.R, remaining=support?Math.abs(support.x-q.x-s.base[age<6?"L":"R"].x):Infinity;
   const samePeer=b&&f&&b.id===f.id&&b.dir===f.dir&&f.act===b.act&&b.y<=.36&&f.y<=b.y&&f.y>=0;
   if(!(age>=6&&samePeer&&Math.abs((b.x-p.x)-(f.x-q.x))<2e-5&&
        dx<0&&dx>=-.052&&Math.abs((f.x-b.x)-dx)<2e-5&&remaining<=.225))return reset();
  }
  s.q=q;s.dx=dx;s.lastFoe=f;
  const p0=pose(q,age);s.last=p0;
  if(p0.hand)reset();
  return p0;
 }
 return {start,advance,reset};
}

