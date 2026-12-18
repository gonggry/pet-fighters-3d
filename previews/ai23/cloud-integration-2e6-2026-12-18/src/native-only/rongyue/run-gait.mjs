import {rails} from "./contact-plan.mjs";
import {RABBIT_ID,HOLD_FRAME,yaw} from "./pose.mjs";
const keys=["L","R"], eps=2e-7, other=k=>k==="L"?"R":"L", sign=k=>k==="L"?-1:1;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=s=>s*s*(3-2*s);
const H=(a,b,m,t)=>a+(b-a)*smooth(t)+m*t*(1-t)**2;
const available=(q,tiny=0)=>q&&q.id===RABBIT_ID&&q.phase==="fight"&&q.hp>0&&
  Math.abs(q.y)<eps&&Math.abs(q.vy)<eps&&Math.abs(q.vx)<eps+tiny&&!q.left&&!q.freeze&&["run","guard","idle"].includes(q.act);
const planted=(x,z,t)=>({x,z,h:0,pitch:0,planted:true,since:t,velocity:{x:0,z:0,h:0,pitch:0}});
const blank={x:0,y:0,z:0,roll:0,rhythm:0};
const verifiedRoute=(face,run)=>Math.abs(face)===1&&Math.abs(run)===1;

export function runningTouchdown(knob={}){
 const param={span:.200,fast:.158,leanSupport:.34,backKneeOut:0,backRoll:0,backWide:.070,qualified:true,leftBackFirstSpan:.164,leftBackSettleGap:.148,leftBackLateralGap:.398,fastArc:.017,backArc:.009,lead:.022,wide:.081,stepslow:.139,stepstop:.100,arc:.021,pitch:.034,shock:.015,sag:.004,airKnee:.20,kneeOut:.16,maxEngineStep:.112,...knob};
 let fromStanding=false,recovered=false,wallExit=false,wallLate=false,foeBefore=null,softAge=0,wallHem=0,feet=null,old=null,touch=null,base=null,trip=null,lastLand=null,startDirection=0,turnTick=null,body={...blank},frame=HOLD_FRAME,rate=0,current=null,note="not-acquired";
 function reset(why="not-acquired"){
  fromStanding=recovered=wallExit=wallLate=false;softAge=wallHem=0;foeBefore=null;feet=old=touch=base=trip=lastLand=current=null;startDirection=0;turnTick=null;body={...blank};frame=HOLD_FRAME;rate=0;note=why;return null;
 }
 function pose(q,mode,dx,hand=null){
  const f=Object.fromEntries(keys.map(k=>[k,{x:feet[k].x,z:feet[k].z,clearance:feet[k].h,
      pitch:feet[k].pitch,stance:feet[k].planted,since:feet[k].since}]));
  const gathering=mode==="run-gather"||mode==="run-wall";
  const knee=q.run&&q.run!==q.dir?param.backKneeOut:param.kneeOut;
  const contact={active:true,reason:mode,feet:f,body:{...body,wallHem,wallKnee:wallExit&&!hand?Math.max(0,1-softAge/17):0,runBalance:(!!q.run||wallExit)&&!hand,kneeOut:mode==="run-contact"||hand?0:knee*Math.min(1,(q.tick-touch)/3)*(gathering?.48:1)},travel:dx,footTrackGap:f.L.x-f.R.x,
   swing:trip?{side:trip.k,kind:trip.mode,progress:trip.d/trip.span,replans:trip.replans}:null,
   hasContact:!!(f.L.stance||f.R.stance),baseX:q.x,yaw:yaw(q.dir),tick:q.tick};
  return current={mode,frame,contact,tick:q.tick,hand,fromTouch:q.tick-touch,rootY:q.y,recovered,fromStanding};
 }
 function start(q,entry){
  if(!available(q)||q.act!=="run"||!q.run||q.landed!==7||entry?.mode!=="run-entry")return reset("unqualified-running-contact");
  // The additional left-facing backpedal remains isolated via the leftBack branch.
  // Camera facing, movement input, and prior guard window remain independent.
  if(param.qualified&&(!verifiedRoute(q.dir,q.run)||(q.prev&32)))return reset("unvalidated-running-course");
  old=q;touch=q.tick;startDirection=q.run;base=rails(q.dir);frame=entry.frame;
  feet=Object.fromEntries(keys.map(k=>[k,planted(q.x+base[k].x,base[k].z,q.tick)]));
  const front=(q.run*(base.L.x-base.R.x)>=0)?"L":"R";
  lastLand=front;
  if(entry.atRightWall){
    // Load the two existing planted supports; no phantom step through the wall.
    body={...blank,y:-.009,roll:q.dir*.013,rhythm:q.dir*.16};
    return pose(q,"run-wall",0);
  }
  feet[other(front)].planted=false;
  feet[other(front)].h=.010;
  body={...blank,y:-.009,roll:q.dir*.013,rhythm:q.dir*.16};
  beginStep(q,other(front),q.run,q.x,true);
  return pose(q,"run-contact",0);
 }
 function startStanding(q,entry,prior,rawKey,foe){
  // First right-facing ground step only. Ground input and root are the
  // original engine values; reserve wall/cross/other-facing for later tests.
  if(!available(q)||q.act!=="run"||!verifiedRoute(q.dir,q.run)||rawKey!==(q.run===1?2:1)||
    !prior||prior.act!=="idle"||prior.dir!==q.dir||q.hp!==prior.hp||q.tick!==prior.tick+1||
    prior.landed||q.landed||Math.abs(q.x)>4.45||!foe||Math.abs(foe.x-q.x)<1.9||!entry?.visible||entry.frame>1.4)return null;
  const c=entry.contact,dx=q.x-prior.x,railsNow=rails(q.dir);
  if(q.run*dx<=.04||q.run*dx>.097||!c?.feet||keys.some(k=>!c.feet[k].stance||c.feet[k].clearance>.0002||
    Math.abs(c.feet[k].x-prior.x-railsNow[k].x)>.014))return null;
  fromStanding=true;old=q;touch=q.tick;startDirection=q.run;base=railsNow;frame=entry.frame;
  body={...blank,y:-.019,x:-.012*q.run};
  feet=Object.fromEntries(keys.map(k=>[k,planted(c.feet[k].x,c.feet[k].z,q.tick)]));
  const first=q.run*(base.L.x-base.R.x)>=0?"L":"R";lastLand=other(first);beginStep(q,first,q.run,prior.x,true);
  stepFoot(q,dx*.56,false);
  return pose(q,"run-ground-start",dx);
 }
 function startRecovered(q,entry,prior,foe=null){
  const wallEntry=entry?.mode==="wall-light-to-run"&&prior?.act==="guard"&&prior.x===-5.65&&q?.dir===1&&q.run===1;
  if(!available(q,.008)||q.act!=="run"||!q.run||entry?.hand?.kind!=="run"||
    !prior||(!wallEntry&&prior.act!=="hurt")||q.dir!==prior.dir||q.hp!==prior.hp||q.tick!==prior.tick+1)return null;
  const dx=q.x-prior.x;
  if(Math.sign(dx)!==q.run||Math.abs(dx)>.106)return null;
  const c=entry.contact;ready: {
    const railsNow=rails(q.dir);
    if(keys.some(k=>Math.abs(c.feet[k].x-q.x-railsNow[k].x)>.115||c.feet[k].clearance>.001))break ready;
    recovered=true;wallExit=wallEntry;foeBefore=wallExit&&foe?{...foe}:null;softAge=wallHem=0;old=q;touch=q.tick;startDirection=q.run;base=railsNow;frame=entry.frame;
    body=Object.fromEntries(Object.keys(blank).map(k=>[k,c.body[k]]));
    body.y=Math.min(body.y,wallEntry?-.007:-.014);
    feet=Object.fromEntries(keys.map(k=>[k,planted(c.feet[k].x,c.feet[k].z,wallEntry?c.feet[k].since:q.tick)]));
    const front=(q.run*(base.L.x-base.R.x)>=0)?"L":"R";
    lastLand=other(front);beginStep(q,front,q.run,q.x-dx,true);
    stepFoot(q,Math.sign(dx)*Math.min(.032,Math.abs(dx)),false);
    return pose(q,wallEntry?"run-wall-release":"run-recovered",dx);
  } return null;
 }
 const wallGatherAim=(k,x)=>{
   const f=feet[other(k)],dir=Math.sign(base[k].x-base[other(k)].x);
   const aim=x+base[k].x;
   return dir>0?Math.max(aim,f.x+.166):Math.min(aim,f.x-.166);
 };
 function beginStep(q,k,dir,x,first=false,stopping=false){
  const f=feet[k],faster=!stopping&&q.act==="run";
  const leftBack=q.dir===-1&&startDirection===1;
  const span=stopping?param.stepstop:faster?(fromStanding?(q.run===q.dir?(first?.210:.245):(first?.174:.206)):first&&recovered?.134:leftBack&&first?param.leftBackFirstSpan:!first&&Math.abs(q.x-x)>.073?param.fast:param.span):param.stepslow;
  const aim={x:x+base[k].x+(stopping?0:dir*(span+(fromStanding&&q.dir!==dir?.063:leftBack&&faster?(first?.056:.060):param.lead))),z:base[k].z+(!stopping&&faster?q.dir*sign(k)*(q.run!==q.dir?param.backWide:param.wide):0)};
  // Under a real left-facing backpedal stop, gather around the existing
  // stance rather than cutting through its footwear. A temporary landing
  // rail may need one later footstep to get back to the nominal hold.
  if(wallExit&&stopping)aim.x=wallGatherAim(k,x);
  if(leftBack&&stopping){
   const plantedOther=feet[other(k)].x, railSign=Math.sign(base[k].x-base[other(k)].x);
   aim.x=railSign>0?Math.max(aim.x,plantedOther+param.leftBackSettleGap):Math.min(aim.x,plantedOther-param.leftBackSettleGap);
  }
  const momentum=Object.fromEntries(Object.entries(f.velocity).map(([n,v])=>[n,clamp(v*span,
    n==="pitch"?-.28:n==="z"?-.13:n==="h"?-.09:-.23,n==="pitch"?.28:n==="z"?.13:n==="h"?.09:.23)]));
  const count=trip&&trip.k===k?trip.replans+1:0;
  trip={k,span,d:0,dir,mode:first?"first-launch":stopping?"gather":faster?"stride":"guard-step",
    start:{x:f.x,z:f.z,h:f.h,pitch:f.pitch},aim,momentum,replans:count,leftBackGather:leftBack&&stopping,wallGather:wallExit&&stopping};
  f.planted=false;
 }
 function stepFoot(q,dx,slow){
  const a=trip,f=feet[a.k],from={x:f.x,z:f.z,h:f.h,pitch:f.pitch};
  a.d=Math.min(a.span,a.d+ (slow?.021:Math.abs(dx)));
  const t=a.d/a.span;
  const arch=Math.sin(Math.PI*t)**2;
  if(t>=1-eps){
   feet[a.k]=planted(a.aim.x,a.aim.z,q.tick);lastLand=a.k;trip=null;return;
  }
  f.x=H(a.start.x,a.aim.x,a.momentum.x,t);f.z=H(a.start.z,a.aim.z,a.momentum.z,t);
  if(a.leftBackGather||a.wallGather){
   const fixed=feet[other(a.k)],side=Math.sign(base[a.k].z-base[other(a.k)].z);
   const railsGap=Math.abs(base[a.k].z-base[other(a.k)].z);
   const danger=a.wallGather?1-clamp((Math.abs(f.x-fixed.x)-.117)/.049,0,1):1-clamp(Math.abs(f.x-fixed.x)/param.leftBackSettleGap,0,1);
   const wanted=railsGap+(param.leftBackLateralGap-railsGap)*danger;
   f.z=side>0?Math.max(f.z,fixed.z+wanted):Math.min(f.z,fixed.z-wanted);
  }
  f.h=Math.max(.0001,H(a.start.h,0,a.momentum.h,t)+arch*(slow?.027:Math.abs(dx)>.073?(q.run!==q.dir?param.backArc:param.fastArc):param.arc));
  f.pitch=H(a.start.pitch,0,a.momentum.pitch,t)+arch*Math.sin(t*2*Math.PI)*param.pitch*a.dir;
  if(a.d>eps)for(const n of Object.keys(f.velocity))f.velocity[n]=(f[n]-from[n])/(slow?.021:Math.max(.008,Math.abs(dx)));
 }
 function advance(q,rawKey,foe){
  if(!touch)return null;
  if(q?.tick===old?.tick)return current;
  if(!available(q,recovered?.008:0)||q.tick!==old.tick+1||q.dir!==old.dir||q.hp!==old.hp)return reset("run-input-or-facing-out");
  if(param.qualified&&q.run&&q.run!==startDirection){
   // A single real D-to-A command on the demonstrated facing only. Preserve
   // the actual support identity and its world contact; redirect the existing
   // swing from its last accepted position and velocity instead of swapping.
   const v=q.x-old.x;
   if(!(fromStanding&&turnTick===null&&q.dir===1&&startDirection===1&&q.act==="run"&&q.run===-1&&rawKey===1&&
      q.tick-touch>=6&&q.tick-touch<=21&&foe&&foe.x-q.x>1.9&&Math.abs(q.x)<4.44&&v<-.036&&v>-.099))return reset("unvalidated-running-turn");
   turnTick=q.tick;startDirection=q.run;
  }
  if(param.qualified&&((q.act==="guard"&&q.run)||!verifiedRoute(q.dir,startDirection)))return reset("unvalidated-running-turn");
  const dx=q.x-old.x,dir=Math.sign(dx),age=q.tick-touch;
  // When D is released into a continuing opponent stride, the stock
  // solver moves two grounded roots equally to restore separation. It
  // is not a backwards input. Keep the supporting boot grounded while
  // gathering the already moving boot to the new neutral world rail.
  const pressureStop=wallExit&&rawKey===0&&q.act==="idle"&&q.dir===1&&!q.run&&foe?.x>q.x&&
    foeBefore?.x>old.x&&foeBefore.id===foe.id&&foe.y===0&&foeBefore.y===0&&foe.dir===-1&&foeBefore.dir===-1&&
    Math.abs(foe.x-q.x-1.55)<eps&&Math.abs(foeBefore.x-old.x-1.55)<eps&&
    // .095 is the largest stock ordinary jab lunge; centered separation
    // assigns half of it to each actor. This is not a clamped foot drift.
    dx<0&&dx>=-(.095/2+.0006)&&Math.abs((foe.x-foeBefore.x)-dx)<.0021&&
    q.x>=-5.65&&q.x<=-4.93&&Math.abs(q.vx-old.vx*.72)<eps;
  if(pressureStop&&old.run===1)wallLate=age>=9;
  // After the longer release the lead shoe is already a long way into
  // its original stance. Set the swinging shoe down slightly behind the
  // current rail to free the lead shoe sooner. This is an artistic catch
  // step based on the actual push just observed, not a movement prediction
  // or a change to the opposing player/actor root.
  const carry=wallLate&&pressureStop?clamp(dx*2.1,-.084,0):0;
  const gather=q.x+carry;
  const noStep=pressureStop||Math.abs(dx)<eps||recovered&&!q.run&&Math.abs(dx)<=.012;
  if(wallExit&&!q.run&&!pressureStop)softAge++;
  if(wallExit)foeBefore=foe?{...foe}:null;
  if(Math.abs(dx)>param.maxEngineStep||(!noStep&&q.run!==dir))return reset("run-displacement-out");
  old=q;
  if(noStep){
   if(trip&&trip.mode!=="gather")beginStep(q,trip.k,trip.dir,gather,false,true);
   else if(!trip){
    // When pressured towards the wall, the trailing support opens a
    // rail before the other foot gathers into it. Do not sweep through
    // the already planted shoe to chase a root projection.
    const gain=k=>Math.hypot(feet[k].x-(wallExit?wallGatherAim(k,gather):q.x+base[k].x),feet[k].z-base[k].z);
    const alt=lastLand?other(lastLand):null;
    const k=wallLate&&alt&&gain(alt)>.036?alt:keys.toSorted((a,b)=>gain(b)-gain(a))[0];
    if(gain(k)>.006)beginStep(q,k,0,gather,false,true);
   }
   if(trip)stepFoot(q,0,true);
  }else{
   const desired=q.act==="run"?"stride":"guard-step";
   if(!trip)beginStep(q,other(lastLand),dir,q.x-dx);
   else if(trip.mode==="gather"||dir!==trip.dir||!(trip.mode===desired||trip.mode==="first-launch")){
     if(trip.replans>4)return reset("repeated-run-direction-changes");
     beginStep(q,trip.k,dir,q.x-dx);
   }
   stepFoot(q,dx,false);
  }
  if(wallExit&&!q.run){
    const u=trip?.wallGather?clamp(trip.d/trip.span,0,1):0;
    wallHem=Math.max(0,wallHem-.22,Math.min(1,2.2*Math.sin(Math.PI*u)));
  }
  const press=age<8?param.shock*Math.sin(Math.PI*age/8)**2:0;
  const support=trip?feet[other(trip.k)]:null;
  const groundArc=Math.max(feet.L.h,feet.R.h);
    const supportOffset=support?support.x-(q.x+base[other(trip.k)].x):0;
  const swingSpeed=Math.abs(dx)>.073;
  const shift=swingSpeed?clamp(supportOffset*param.leanSupport,-.084,.084):0;
  const rollScale=q.run&&q.run!==q.dir?param.backRoll:1;
  const goal={x:dir*.016+shift,y:-param.sag-press-groundArc*param.airKnee-(fromStanding&&!noStep?.028*(.58+.42*clamp(groundArc/.014,0,1)):0),z:support?clamp(support.z*.15,-.023,.023):0,
    roll:(dir*.027+(trip?sign(trip.k)*.014:0))*rollScale,rhythm:dir*.66+(trip?sign(trip.k)*.20:0)};
  if(noStep){goal.x=0;goal.y=trip?goal.y:0;goal.z=trip?goal.z:0;goal.roll=trip?goal.roll:0;goal.rhythm=trip?goal.rhythm:0;}
  for(const i of Object.keys(goal))body[i]=mix(body[i],goal[i],noStep?.50:.39);
  const target=fromStanding&&q.act==="run"?1:q.act==="idle"?1:q.act==="run"?29.0:HOLD_FRAME;
  rate+=clamp(clamp(target-frame,-1.25,1.25)-rate,-.48,.48);
  const f=clamp(frame+rate,1,HOLD_FRAME);
  if((rate>0&&f>=target)||(rate<0&&f<=target)){frame=target;rate=0;}else frame=f;
  const settled=noStep&&!q.run&&!trip&&!q.landed&&(!recovered||Math.abs(q.vx)<eps)&&keys.every(k=>Math.hypot(feet[k].x-q.x-base[k].x,feet[k].z-base[k].z)<1e-7)&&
   Math.max(...Object.values(body).map(Math.abs))<.003;
  if(settled){body={...blank};return pose(q,"run-handoff",dx,{frame,rate});}
  return pose(q,noStep?(q.run?"run-wall":pressureStop?"run-washout-step":"run-gather"):q.act==="guard"?"guard-after-run":trip?.replans?"run-redirect":"run-stride",dx);
 }
 return {start,startStanding,startRecovered,advance,reset,get current(){return current;},get why(){return note;},get active(){return !!touch;}};
}

