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
 let recovered=false,feet=null,old=null,touch=null,base=null,trip=null,lastLand=null,startDirection=0,body={...blank},frame=HOLD_FRAME,rate=0,current=null,note="not-acquired";
 function reset(why="not-acquired"){
  recovered=false;feet=old=touch=base=trip=lastLand=current=null;startDirection=0;body={...blank};frame=HOLD_FRAME;rate=0;note=why;return null;
 }
 function pose(q,mode,dx,hand=null){
  const f=Object.fromEntries(keys.map(k=>[k,{x:feet[k].x,z:feet[k].z,clearance:feet[k].h,
      pitch:feet[k].pitch,stance:feet[k].planted,since:feet[k].since}]));
  const gathering=mode==="run-gather"||mode==="run-wall";
  const knee=q.run&&q.run!==q.dir?param.backKneeOut:param.kneeOut;
  const contact={active:true,reason:mode,feet:f,body:{...body,runBalance:!!q.run&&!hand,kneeOut:mode==="run-contact"||hand?0:knee*Math.min(1,(q.tick-touch)/3)*(gathering?.48:1)},travel:dx,footTrackGap:f.L.x-f.R.x,
   swing:trip?{side:trip.k,kind:trip.mode,progress:trip.d/trip.span,replans:trip.replans}:null,
   hasContact:!!(f.L.stance||f.R.stance),baseX:q.x,yaw:yaw(q.dir),tick:q.tick};
  return current={mode,frame,contact,tick:q.tick,hand,fromTouch:q.tick-touch,rootY:q.y,recovered};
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
 function startRecovered(q,entry,prior){
  if(!available(q,.008)||q.act!=="run"||!q.run||entry?.hand?.kind!=="run"||
    !prior||prior.act!=="hurt"||q.dir!==prior.dir||q.hp!==prior.hp||q.tick!==prior.tick+1)return null;
  const dx=q.x-prior.x;
  if(Math.sign(dx)!==q.run||Math.abs(dx)>.106)return null;
  const c=entry.contact;ready: {
    const railsNow=rails(q.dir);
    if(keys.some(k=>Math.abs(c.feet[k].x-q.x-railsNow[k].x)>.115||c.feet[k].clearance>.001))break ready;
    recovered=true;old=q;touch=q.tick;startDirection=q.run;base=railsNow;frame=entry.frame;
    body=Object.fromEntries(Object.keys(blank).map(k=>[k,c.body[k]]));
    body.y=Math.min(body.y,-.014);
    feet=Object.fromEntries(keys.map(k=>[k,planted(c.feet[k].x,c.feet[k].z,q.tick)]));
    const front=(q.run*(base.L.x-base.R.x)>=0)?"L":"R";
    lastLand=other(front);beginStep(q,front,q.run,q.x-dx,true);
    stepFoot(q,Math.sign(dx)*Math.min(.032,Math.abs(dx)),false);
    return pose(q,"run-recovered",dx);
  } return null;
 }
 function beginStep(q,k,dir,x,first=false,stopping=false){
  const f=feet[k],faster=!stopping&&q.act==="run";
  const leftBack=q.dir===-1&&startDirection===1;
  const span=stopping?param.stepstop:faster?(first&&recovered?.134:leftBack&&first?param.leftBackFirstSpan:!first&&Math.abs(q.x-x)>.073?param.fast:param.span):param.stepslow;
  const aim={x:x+base[k].x+(stopping?0:dir*(span+(leftBack&&faster?(first?.056:.060):param.lead))),z:base[k].z+(!stopping&&faster?q.dir*sign(k)*(q.run!==q.dir?param.backWide:param.wide):0)};
  // Under a real left-facing backpedal stop, gather around the existing
  // stance rather than cutting through its footwear. A temporary landing
  // rail may need one later footstep to get back to the nominal hold.
  if(leftBack&&stopping){
   const plantedOther=feet[other(k)].x, railSign=Math.sign(base[k].x-base[other(k)].x);
   aim.x=railSign>0?Math.max(aim.x,plantedOther+param.leftBackSettleGap):Math.min(aim.x,plantedOther-param.leftBackSettleGap);
  }
  const momentum=Object.fromEntries(Object.entries(f.velocity).map(([n,v])=>[n,clamp(v*span,
    n==="pitch"?-.28:n==="z"?-.13:n==="h"?-.09:-.23,n==="pitch"?.28:n==="z"?.13:n==="h"?.09:.23)]));
  const count=trip&&trip.k===k?trip.replans+1:0;
  trip={k,span,d:0,dir,mode:first?"first-launch":stopping?"gather":faster?"stride":"guard-step",
    start:{x:f.x,z:f.z,h:f.h,pitch:f.pitch},aim,momentum,replans:count,leftBackGather:leftBack&&stopping};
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
  if(a.leftBackGather){
   const fixed=feet[other(a.k)],side=Math.sign(base[a.k].z-base[other(a.k)].z);
   const railsGap=Math.abs(base[a.k].z-base[other(a.k)].z);
   const danger=1-clamp(Math.abs(f.x-fixed.x)/param.leftBackSettleGap,0,1);
   const wanted=railsGap+(param.leftBackLateralGap-railsGap)*danger;
   f.z=side>0?Math.max(f.z,fixed.z+wanted):Math.min(f.z,fixed.z-wanted);
  }
  f.h=Math.max(.0001,H(a.start.h,0,a.momentum.h,t)+arch*(slow?.027:Math.abs(dx)>.073?(q.run!==q.dir?param.backArc:param.fastArc):param.arc));
  f.pitch=H(a.start.pitch,0,a.momentum.pitch,t)+arch*Math.sin(t*2*Math.PI)*param.pitch*a.dir;
  if(a.d>eps)for(const n of Object.keys(f.velocity))f.velocity[n]=(f[n]-from[n])/(slow?.021:Math.max(.008,Math.abs(dx)));
 }
 function advance(q){
  if(!touch)return null;
  if(q?.tick===old?.tick)return current;
  if(!available(q,recovered?.008:0)||q.tick!==old.tick+1||q.dir!==old.dir||q.hp!==old.hp)return reset("run-input-or-facing-out");
  if(param.qualified&&((q.run&&q.run!==startDirection)||(q.act==="guard"&&q.run)||!verifiedRoute(q.dir,startDirection)))return reset("unvalidated-running-turn");
  const dx=q.x-old.x,dir=Math.sign(dx),age=q.tick-touch,noStep=Math.abs(dx)<eps||recovered&&!q.run&&Math.abs(dx)<=.012;
  if(Math.abs(dx)>param.maxEngineStep||(!noStep&&q.run!==dir))return reset("run-displacement-out");
  old=q;
  if(noStep){
   if(trip&&trip.mode!=="gather")beginStep(q,trip.k,trip.dir,q.x,false,true);
   else if(!trip){
    const k=keys.toSorted((a,b)=>Math.hypot(feet[b].x-q.x-base[b].x,feet[b].z-base[b].z)-
      Math.hypot(feet[a].x-q.x-base[a].x,feet[a].z-base[a].z))[0];
    if(Math.hypot(feet[k].x-q.x-base[k].x,feet[k].z-base[k].z)>.006)beginStep(q,k,0,q.x,false,true);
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
  const press=age<8?param.shock*Math.sin(Math.PI*age/8)**2:0;
  const support=trip?feet[other(trip.k)]:null;
  const groundArc=Math.max(feet.L.h,feet.R.h);
    const supportOffset=support?support.x-(q.x+base[other(trip.k)].x):0;
  const swingSpeed=Math.abs(dx)>.073;
  const shift=swingSpeed?clamp(supportOffset*param.leanSupport,-.084,.084):0;
  const rollScale=q.run&&q.run!==q.dir?param.backRoll:1;
  const goal={x:dir*.016+shift,y:-param.sag-press-groundArc*param.airKnee,z:support?clamp(support.z*.15,-.023,.023):0,
    roll:(dir*.027+(trip?sign(trip.k)*.014:0))*rollScale,rhythm:dir*.66+(trip?sign(trip.k)*.20:0)};
  if(noStep){goal.x=0;goal.y=trip?goal.y:0;goal.z=trip?goal.z:0;goal.roll=trip?goal.roll:0;goal.rhythm=trip?goal.rhythm:0;}
  for(const i of Object.keys(goal))body[i]=mix(body[i],goal[i],noStep?.50:.39);
  const target=q.act==="idle"?1:q.act==="run"?29.0:HOLD_FRAME;
  rate+=clamp(clamp(target-frame,-1.25,1.25)-rate,-.48,.48);
  const f=clamp(frame+rate,1,HOLD_FRAME);
  if((rate>0&&f>=target)||(rate<0&&f<=target)){frame=target;rate=0;}else frame=f;
  const settled=noStep&&!q.run&&!trip&&!q.landed&&(!recovered||Math.abs(q.vx)<eps)&&keys.every(k=>Math.hypot(feet[k].x-q.x-base[k].x,feet[k].z-base[k].z)<1e-7)&&
   Math.max(...Object.values(body).map(Math.abs))<.003;
  if(settled){body={...blank};return pose(q,"run-handoff",dx,{frame,rate});}
  return pose(q,noStep?(q.run?"run-wall":"run-gather"):q.act==="guard"?"guard-after-run":trip?.replans?"run-redirect":"run-stride",dx);
 }
 return {start,startRecovered,advance,reset,get current(){return current;},get why(){return note;},get active(){return !!touch;}};
}

