// Isolated sixth-stage rules, one accepted input edge per fixed logical step.
// No DOM, routes, wall clock, input listeners, inventory reads, writes, or reward transaction.
export const SUSPENDED_LAMP_LIFT=Object.freeze({
 stageId:"suspended-lamp-lift",name:"悬灯升台",bossId:"hanging-lamp-puppet",bossName:"牵灯悬偶",
 left:0,right:240,floor:0,spawnX:24,platformSpan:Object.freeze([84,132]),railX:132,boardMark:Object.freeze([126,132]),
 lowY:40,midY:24,highY:84,chestX:178,chestOverDeck:55,sweepRange:Object.freeze([64,82]),exitX:228,
 walk:6,liftSpeed:2,boardSteps:3,midWait:12,dockWait:18,sweepLead:36,
 lightWindow:44,activeAt:6,attackLock:17,playerHearts:3,bossHearts:2
});
const B=SUSPENDED_LAMP_LIFT,none=Object.freeze([]),runs=new WeakSet();
export const isSuspendedLampLiftRun=r=>typeof r==="object"&&r!==null&&runs.has(r);
const ended=new Set(["failed","cleared"]);
const ridePhases=new Set(["rising-low","rising-mid","mid-pause","rising-high","lit","countering","descending"]);
const movingPhases=new Set(["rising-low","rising-mid","rising-high","descending"]);

const clamp=(x,l,r)=>Math.max(l,Math.min(x,r));
const onDeck=x=>x>=B.platformSpan[0]&&x<=B.platformSpan[1];
const onMark=x=>x>=B.boardMark[0]&&x<=B.boardMark[1];
const inSweep=x=>x>=B.sweepRange[0]&&x<B.sweepRange[1];
const goalY=light=>light===1?B.lowY:B.highY;
const baseTuning=Object.freeze({effect:null,ticks:0});
const note=(s,rows,kind,detail={})=>rows.push(Object.freeze({
 kind,stageId:B.stageId,levelId:B.stageId,roleId:s.roleId,attempt:s.attempt,tick:s.tick,seq:++s.seq,
 lightIndex:s.lightIndex,...detail
}));
const act=(s,kind,len=0,chain=0)=>{
 if(s.act!==kind||len){s.act=kind;s.age=0;s.len=len;s.chain=chain;}
};
const normalize=raw=>({move:raw?.move===-1||raw?.move===1?raw.move:0,attack:raw?.attack===true});
const nextBodyFree=s=>!s.len||s.age+1>=s.len;
const matchingLamp=s=>s.platformY===goalY(s.lightIndex)&&onMark(s.x);
const canStart=s=>!s.paused&&s.phase==="lit"&&s.tick+1<s.lightClose&&nextBodyFree(s)&&matchingLamp(s);
function capture(resolveTuning,token,roleId,attempt){
 if(typeof resolveTuning!=="function")return baseTuning;
 // Only the explicitly installed, reviewed pure capability resolver is trusted.
 // Called once per attempt boundary; an arbitrary object given to the default factory is inert.
 const context=Object.freeze({stageId:B.stageId,roleId,attempt});
 let p;try{p=resolveTuning(token,context);}catch{return baseTuning;}
 if(!p||p.stageId!==B.stageId||p.roleId!==roleId||p.attempt!==attempt||
    !Number.isSafeInteger(p.ticks)||p.ticks<1)return baseTuning;
 // Bounds are integrity guards, not a shipped item/magnitude. Never skip the required safe dock pause.
 if(p.effect==="hold-window"&&p.ticks<=B.lightWindow||
    p.effect==="quick-dock"&&p.ticks<=B.dockWait-B.boardSteps)
  return Object.freeze({effect:p.effect,ticks:p.ticks});
 return baseTuning;
}
const startWindow=s=>B.lightWindow+(s.tuning.effect==="hold-window"?s.tuning.ticks:0);
const dockWait=(s,legitimateHit)=>B.dockWait-(legitimateHit&&s.tuning.effect==="quick-dock"?s.tuning.ticks:0);
function initial(roleId,attempt,tuning){
 return Object.freeze({
  roleId,attempt,tuning,tick:0,seq:0,phase:"dock",paused:false,x:B.spawnX,platformY:0,
  lightIndex:1,hp:B.playerHearts,bossHp:B.bossHearts,age:0,len:0,act:"idle",chain:0,facing:1,
  vx:0,run:0,gait:0,travel:0,lastMask:0,settledTicks:0,
  due:null,lightOpened:null,lightClose:null,pending:null,downHit:false,
  sweepDue:null,sweepIssued:false,sweepResolvedTick:null
 });
}
function checkpoint(s){
 if(!s.platformY)return "bottom";
 if(s.phase==="mid-pause")return "mid";
 if(s.phase==="lit"||s.phase==="countering")return s.lightIndex===1?"low":"high";
 return null;
}
function frame(s){
 const riding=ridePhases.has(s.phase);
 const warning=s.phase==="dock"&&s.sweepDue!==null&&s.sweepDue>s.tick;
 const sweepActive=s.sweepResolvedTick===s.tick;
 return Object.freeze({
  stageId:B.stageId,levelId:B.stageId,roleId:s.roleId,tick:s.tick,seq:s.seq,attempt:s.attempt,
  phase:s.phase,paused:s.paused,checkpoint:checkpoint(s),hp:s.hp,bossHp:s.bossHp,bossAlive:s.bossHp>0,
  x:s.x,y:riding?s.platformY:0,platformY:s.platformY,riding,onPlatform:riding||s.platformY===0&&onDeck(s.x),
  grounded:true,vy:0,vx:s.vx,facing:s.facing,act:s.act,age:s.age,len:s.len,chain:s.chain,
  run:s.run,gait:s.gait,travel:s.travel,lastMask:s.lastMask,settledTicks:s.settledTicks,
  platformMoving:movingPhases.has(s.phase)&&!s.paused,lightIndex:s.lightIndex,
  lightOpen:s.phase==="lit"||s.phase==="countering",canCounter:canStart(s),
  lightRemaining:s.phase==="lit"?Math.max(0,s.lightClose-s.tick-1):0,
  lightWindow:startWindow(s),lightOpenedTick:s.lightOpened,lightCloseTick:s.lightClose,
  contactTick:s.pending?.contact??null,chestX:B.chestX,chestY:goalY(s.lightIndex)+B.chestOverDeck,
  chestVisible:s.phase!=="failed"&&s.phase!=="cleared"&&(s.bossHp>0||s.phase==="descending"),
  sweepWarningRange:warning?B.sweepRange:null,sweepActiveRange:sweepActive?B.sweepRange:null,
  sweepActive,sweepRemaining:warning?s.sweepDue-s.tick:0,
  dockWaitRemaining:s.phase==="dock-rest"?Math.max(0,s.due-s.tick):0,tuningEffect:s.tuning.effect,
  exitOpen:s.phase==="exit"||s.phase==="cleared",exitX:B.exitX
 });
}
function beginRise(s,out){
 s.phase=s.lightIndex===1?"rising-low":"rising-mid";s.due=null;s.downHit=false;
 if(s.sweepDue!==null){
  note(s,out,"liftSweepCanceled",{dueTick:s.sweepDue,reason:"boarded"});
  s.sweepDue=null;
 }
 s.settledTicks=B.boardSteps;act(s,"idle");
 note(s,out,"liftBoarded",{x:s.x,y:0});
}
function openLamp(s,out){
 s.phase="lit";s.due=null;s.lightOpened=s.tick;s.lightClose=s.tick+startWindow(s)+1;
 note(s,out,"liftCheckpoint",{checkpoint:s.lightIndex===1?"low":"high",height:s.platformY});
 note(s,out,"liftLightOpen",{openedTick:s.lightOpened,closeTick:s.lightClose,
  chestX:B.chestX,chestY:goalY(s.lightIndex)+B.chestOverDeck,lightWindow:startWindow(s)});
}
function lower(s,out,hit,reason){
 s.phase="descending";s.downHit=hit;s.lightOpened=null;s.lightClose=null;s.pending=null;
 note(s,out,"liftDescending",{reason,legitimateHit:hit});
}
function cancelCounter(s,out,reason){
 if(!s.pending)return;
 const p=s.pending;s.pending=null;
 note(s,out,"liftAttackCanceled",{startTick:p.start,reason});
 if(s.tick+1>=s.lightClose)lower(s,out,false,"window-closed");else s.phase="lit";
}
function takeSweep(s,out){
 const due=s.sweepDue;
 s.sweepDue=null;s.sweepResolvedTick=s.tick;
 const struck=s.platformY===0&&inSweep(s.x),hurt=Number(struck);
 s.hp-=hurt;
 note(s,out,"liftSweepResolved",{dueTick:due,outcome:struck?"hit":"evaded",x:s.x,damage:hurt,hp:s.hp,range:B.sweepRange});
 if(!struck)return;
 if(!s.hp){s.phase="failed";act(s,"ko");note(s,out,"liftDefeat",{cause:"ground-chain"});}
 else act(s,"hurt",14);
}
function sweepAtGround(s,out){
 if(!s.sweepIssued&&inSweep(s.x)){
  s.sweepIssued=true;s.sweepDue=s.tick+B.sweepLead;
  note(s,out,"liftSweepTell",{dueTick:s.sweepDue,range:B.sweepRange});
 }
 if(s.sweepDue!==null&&s.tick===s.sweepDue)takeSweep(s,out);
}
function strike(s,out,p){
 if(s.age!==B.activeAt)throw Error("The actual lamp contact must use the original attack age");
 s.bossHp--;
 note(s,out,"liftLampHit",{startTick:p.start,attackAge:s.age,chestX:B.chestX,chestY:goalY(s.lightIndex)+B.chestOverDeck,bossHp:s.bossHp});
 if(s.bossHp===0)note(s,out,"liftBossDown",{airborneMachine:true});
 lower(s,out,true,"lamp-hit");
}

export function createSuspendedLampLiftFactory({resolveTuning=null}={}){
 if(resolveTuning!==null&&typeof resolveTuning!=="function")throw TypeError("Expected an optional pure tuning resolver");
 return function create({roleId=0,tuningSnapshot=null}={}){
  if(!Number.isInteger(roleId)||roleId<0||roleId>7)throw RangeError("Expected original role ID 0–7");
  let token=tuningSnapshot;
  const fresh=attempt=>initial(roleId,attempt,capture(resolveTuning,token,roleId,attempt));
  let s=fresh(1);
  const snapshot=()=>frame(s);
  const reply=(rows=none)=>Object.freeze({frame:snapshot(),events:rows.length?Object.freeze(rows):none,cleared:s.phase==="cleared"});
  const put=(n,rows)=>{s=Object.freeze(n);return reply(rows);};
  function restart(opts={}){
   if(!opts||typeof opts!=="object"||Array.isArray(opts))throw TypeError("Expected options");
   if(s.attempt>=Number.MAX_SAFE_INTEGER)throw RangeError("Attempt limit");
   if(Object.hasOwn(opts,"tuningSnapshot"))token=opts.tuningSnapshot;
   s=fresh(s.attempt+1);return snapshot();
  }
  function pause(){
   if(s.paused||ended.has(s.phase))return reply();
   const n={...s,paused:true,lastMask:0},rows=[];cancelCounter(n,rows,"pause");return put(n,rows);
  }
  function resume(){return s.paused?put({...s,paused:false,lastMask:0},none):reply();}
  function cancelInput(){
   if(!s.pending)return reply();
   const n={...s,lastMask:0},rows=[];cancelCounter(n,rows,"input-canceled");return put(n,rows);
  }
  function step(input){
   if(s.paused||ended.has(s.phase))return reply();
   if(s.tick>=Number.MAX_SAFE_INTEGER-200||s.seq>=Number.MAX_SAFE_INTEGER-8)throw RangeError("Step limit");
   const raw=normalize(input),riding=ridePhases.has(s.phase),move=riding?0:raw.move;
   const n={...s,tick:s.tick+1,age:s.age+1,lastMask:(move<0?1:move>0?2:0)|(raw.attack?16:0),run:move},out=[];
   if(n.len&&n.age>=n.len)act(n,"idle");
   if(!riding&&!n.len){
    if(move)n.facing=move;
    act(n,move?"run":"idle");
   }
   n.x=clamp(n.x+(n.act==="hurt"?0:move*B.walk),B.left,s.phase==="exit"?B.right:B.railX);
   n.vx=n.x-s.x;n.gait=Number(n.act==="run"&&n.vx!==0);
   if(n.gait)n.travel+=Math.abs(n.vx);
   if(!riding&&(s.phase==="dock"||s.phase==="dock-rest"))
    n.settledTicks=raw.move===0&&onMark(n.x)&&n.act!=="hurt"?Math.min(B.boardSteps,s.settledTicks+1):0;

   if(s.phase==="dock"){
    sweepAtGround(n,out);
    if(n.phase==="dock"&&n.settledTicks>=B.boardSteps&&n.act!=="hurt")beginRise(n,out);
   }else if(s.phase==="dock-rest"&&n.tick>=s.due){
    if(n.settledTicks>=B.boardSteps&&n.act!=="hurt")beginRise(n,out);
    else{n.phase="dock";n.due=null;sweepAtGround(n,out);}
   }else if(s.phase==="rising-low"){
    n.platformY=Math.min(B.lowY,s.platformY+B.liftSpeed);
    if(n.platformY===B.lowY)openLamp(n,out);
   }else if(s.phase==="rising-mid"){
    n.platformY=Math.min(B.midY,s.platformY+B.liftSpeed);
    if(n.platformY===B.midY){n.phase="mid-pause";n.due=n.tick+B.midWait;
     note(n,out,"liftCheckpoint",{checkpoint:"mid",height:n.platformY});}
   }else if(s.phase==="mid-pause"&&n.tick>=s.due){n.phase="rising-high";n.due=null;}
   else if(s.phase==="rising-high"){
    n.platformY=Math.min(B.highY,s.platformY+B.liftSpeed);
    if(n.platformY===B.highY)openLamp(n,out);
   }else if(s.phase==="lit"){
    if(n.tick>=s.lightClose)lower(n,out,false,"window-closed");
    else if(raw.attack&&raw.move===0&&!n.len&&matchingLamp(n)){
     n.phase="countering";n.facing=1;act(n,"hit",B.attackLock,1);
     n.pending=Object.freeze({attempt:s.attempt,light:s.lightIndex,start:n.tick,contact:n.tick+B.activeAt});
     note(n,out,"liftAttackAccepted",{contactTick:n.pending.contact});
    }
   }else if(s.phase==="countering"){
    const p=s.pending;
    if(!p||p.attempt!==s.attempt||p.light!==s.lightIndex||!matchingLamp(n)||n.act!=="hit")
     cancelCounter(n,out,"lost-dock");
    else if(n.tick===p.contact)strike(n,out,p);
   }else if(s.phase==="descending"){
    n.platformY=Math.max(0,s.platformY-B.liftSpeed);
    if(n.platformY===0){
     n.settledTicks=0;n.sweepIssued=false;n.sweepDue=null;
     note(n,out,"liftGroundDocked",{x:n.x,y:0,legitimateHit:s.downHit});
     if(!n.bossHp){
      n.phase="exit";n.due=null;note(n,out,"liftExitOpen",{exitX:B.exitX,y:0});
     }else{
      if(s.downHit)n.lightIndex=2;
      n.phase="dock-rest";n.due=n.tick+dockWait(n,s.downHit);n.downHit=false;
     }
    }
   }else if(s.phase==="exit"&&n.x>=B.exitX&&n.platformY===0&&n.bossHp===0){
    n.phase="cleared";
    note(n,out,"lampLiftCleared",{x:n.x,y:0,grounded:true,exitX:B.exitX});
   }
   // A pre-stop press is a harmless observed edge, not a queued hit or an early countdown change.
   if(raw.attack&&!out.some(e=>e.kind==="liftAttackAccepted")&&!ended.has(n.phase)&&!["exit","countering"].includes(s.phase))
    note(n,out,"liftAttackDenied",{reason:s.phase==="mid-pause"?"mid-not-lit":s.phase==="lit"?
     (raw.move?"release-direction":"unavailable"):"not-lit"});
   return put(n,out);
  }
  const run=Object.freeze({levelId:B.stageId,snapshot,step,restart,pause,resume,cancelInput});runs.add(run);return run;
 };
}
export const createSuspendedLampLift=createSuspendedLampLiftFactory();
