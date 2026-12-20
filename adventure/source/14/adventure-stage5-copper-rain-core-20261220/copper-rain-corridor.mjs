// Independent fifth-stage rules experiment. No routes, browser, clocks, saves, inventory or rewards.
const freezeRanges=r=>Object.freeze(r.map(x=>Object.freeze(x)));
export const COPPER_RAIN_CORRIDOR=Object.freeze({
 stageId:"copper-rain-corridor",name:"铜栈雨廊",bossId:"copper-gate-crab",bossName:"铜闸巡蟹",
 left:0,right:432,floor:0,segmentBases:Object.freeze([0,192]),
 eaveX:24,wetSlots:freezeRanges([[48,80],[80,112],[112,144]]),strikePad:Object.freeze([148,156]),
 gateX:156,bossLocalX:196,coreHeight:55,exitX:414,
 drainTicks:freezeRanges([[30,42,54],[54,42,30]]), valveWindow:48,rewetLead:18,soakRecovery:18,
 walk:6,attackWalk:3,activeAt:6,attackLock:17,playerHearts:3,bossHearts:2,
 hazardId:"copper-corridor-water"
});
const B=COPPER_RAIN_CORRIDOR,none=Object.freeze([]),closed=new Set(["failed","cleared"]),made=new WeakSet();
export const isCopperRainCorridorRun=run=>run!==null&&typeof run==="object"&&made.has(run);

const rangesBySegment=Object.freeze(B.segmentBases.map(b=>freezeRanges(B.wetSlots.map(([a,z])=>[a+b,z+b]))));
const base=i=>B.segmentBases[i-1];
const ranges=i=>rangesBySegment[i-1];
const clamp=(x,a,z)=>Math.max(a,Math.min(x,z));
const eave=i=>base(i)+B.eaveX;
const pad=(x,i)=>base(i)+B.strikePad[0]<=x&&x<=base(i)+B.strikePad[1];
const order=i=>i===1?"near-first":"far-first";
const slotIds=(i,elapsed)=>B.drainTicks[i-1].flatMap((t,k)=>elapsed<t?[k+1]:[]);
const displayRanges=(i,ids)=>Object.freeze(ids.map(id=>ranges(i)[id-1]));
const wetSlotAt=(i,ids,x)=>ids.find(k=>{const v=ranges(i)[k-1];return x>=v[0]&&x<v[1];})??null;
const canActNext=s=>!s.len||s.age+1>=s.len;
const canStart=s=>!s.paused&&!s.needsRelease&&s.phase==="valve"&&s.tick+1<s.close&&canActNext(s)&&pad(s.x,s.segment);
const active=s=>s.phase!=="failed"&&s.phase!=="cleared";
const bits=({move,attack})=>(move<0?1:move>0?2:0)|(attack?16:0);

const event=(s,out,kind,detail={})=>out.push(Object.freeze({
 kind,stageId:B.stageId,levelId:B.stageId,roleId:s.roleId,attempt:s.attempt,tick:s.tick,seq:++s.seq,segment:s.segment,cycleId:s.cycleId,...detail
}));
const action=(s,act,len=0,chain=0)=>{
 if(s.act!==act||len>0){s.act=act;s.age=0;s.len=len;s.chain=chain;}
};
function noteCycle(s,out,reason){
 event(s,out,"rainCycleStart",{cycleTick:0,cycleStartTick:s.cycleAt,reason,drainOrder:order(s.segment),wetRanges:ranges(s.segment)});
}
function shutValve(s){
 s.opened=null;s.close=null;s.pending=null;
}
function startCycle(s,out,reason){
 s.phase="draining";s.cycleId++;s.cycleAt=s.tick;s.warningDue=null;s.resetAt=null;
 shutValve(s);noteCycle(s,out,reason);
}
function rewet(s,out){
 s.phase="rewet-warning";s.warningDue=s.tick+B.rewetLead;
 shutValve(s);event(s,out,"rainRewetTell",{reason:"valve-expired",dueTick:s.warningDue,
  rewetWarningRanges:ranges(s.segment)});
}
function cancelCounter(s,out,reason){
 if(!s.pending)return;
 const {start}=s.pending;s.pending=null;
 event(s,out,"rainCounterCanceled",{reason,startTick:start});
 if(s.tick+1>=s.close)rewet(s,out);else s.phase="valve";
}
function enterSoaked(s,out,id){
 const hpBefore=s.hp,contactX=s.x;
 s.hp--;s.resetAt=s.hp>0?s.tick+B.soakRecovery:null;
 event(s,out,"rainWaterContact",{
  hazardId:B.hazardId,slot:id,contactX,damage:1,hpBefore,hpAfter:s.hp,resetAt:s.resetAt,returnX:eave(s.segment)
 });
 shutValve(s);s.warningDue=null;
 if(s.hp===0){
  s.phase="failed";action(s,"ko");event(s,out,"rainDefeat",{source:B.hazardId});
 }else{s.phase="soaked";action(s,"hurt",14);}
}
function openValve(s,out){
 s.phase="valve";s.opened=s.tick;s.close=s.tick+B.valveWindow+1;
 event(s,out,"rainValveOpen",{valveOpenedTick:s.opened,valveCloseTick:s.close,valveWindow:B.valveWindow});
}
function sampleFlood(s,out,localTick){
 const ids=slotIds(s.segment,localTick);
 const contact=wetSlotAt(s.segment,ids,s.x);
 if(contact!==null){enterSoaked(s,out,contact);return;}
 if(ids.length===0)openValve(s,out);
}
function resolveCounter(s,out,p){
 if(s.age!==B.activeAt)throw new Error("The reserved contact must stay on the original first-strike frame");
 s.bossHp--;
 event(s,out,"rainBossHit",{bossHp:s.bossHp,attackAge:s.age,x:base(s.segment)+B.bossLocalX,startTick:p.start});
 shutValve(s);
 if(s.bossHp===0){s.phase="exit";event(s,out,"rainBossDown",{exitX:B.exitX});}
 else{s.phase="advance";event(s,out,"rainAdvanceReady",{nextSegment:2,eaveX:eave(2),bossX:base(2)+B.bossLocalX});}
}

function normalize(input){
 const move=input?.move===-1||input?.move===1?input.move:0;
 return {move,attack:input?.attack===true};
}
function initial(roleId,attempt){
 return Object.freeze({roleId,attempt,tick:0,seq:0,segment:1,cycleId:1,cycleAt:0,phase:"draining",paused:false,
  x:eave(1),facing:1,act:"idle",age:0,len:0,chain:0,vx:0,run:0,gait:0,travel:0,lastMask:0,
  hp:B.playerHearts,bossHp:B.bossHearts,needsRelease:false,opened:null,close:null,pending:null,warningDue:null,resetAt:null});
}
function materialize(s){
 const draining=s.phase==="draining",ids=draining?Object.freeze(slotIds(s.segment,s.tick-s.cycleAt)):none;
 const valveOpen=s.phase==="valve"||s.phase==="countering";
 return Object.freeze({
  stageId:B.stageId,levelId:B.stageId,roleId:s.roleId,phase:s.phase,paused:s.paused,
  segment:s.segment,cycleId:s.cycleId,cycleTick:draining?s.tick-s.cycleAt:null,drainOrder:order(s.segment),
  tick:s.tick,seq:s.seq,attempt:s.attempt,x:s.x,y:0,grounded:true,vy:0,vx:s.vx,facing:s.facing,
  act:s.act,age:s.age,len:s.len,chain:s.chain,run:s.run,gait:s.gait,travel:s.travel,lastMask:s.lastMask,
  hp:s.hp,bossHp:s.bossHp,bossAlive:s.bossHp>0,bossX:base(s.phase==="advance"?2:s.segment)+B.bossLocalX,
  wetSlotIds:ids,wetRanges:draining?displayRanges(s.segment,ids):none,
  rewetWarningRanges:s.phase==="rewet-warning"?ranges(s.segment):none,
  warningRemaining:s.phase==="rewet-warning"?Math.max(0,s.warningDue-s.tick):0,
  dryRunReady:valveOpen,valveOpen,canCounter:canStart(s),
  valveRemaining:s.phase==="valve"?Math.max(0,s.close-s.tick-1):0,valveWindow:B.valveWindow,
  valveOpenedTick:s.opened,valveCloseTick:s.close,contactTick:s.pending?.contact??null,
  resetAt:s.resetAt,returnX:eave(s.segment),needsRelease:s.needsRelease,
  exitOpen:s.phase==="exit"||s.phase==="cleared",exitX:B.exitX
 });
}
export function createCopperRainCorridor({roleId=0}={}){
 if(!Number.isInteger(roleId)||roleId<0||roleId>7)throw RangeError("Expected original role ID 0–7");
 let s=initial(roleId,1);
 const snapshot=()=>materialize(s);
 const reply=(rows=none)=>Object.freeze({frame:snapshot(),events:rows.length?Object.freeze(rows):none,cleared:s.phase==="cleared"});
 const apply=(n,rows)=>{s=Object.freeze(n);return reply(rows);};
 function restart(){
  if(s.attempt>=Number.MAX_SAFE_INTEGER)throw RangeError("Attempt limit");
  s=initial(roleId,s.attempt+1);return snapshot();
 }
 function pause(){
  if(s.paused||!active(s))return reply();
  const n={...s,paused:true,lastMask:0},rows=[];cancelCounter(n,rows,"pause");return apply(n,rows);
 }
 function resume(){return s.paused?apply({...s,paused:false,lastMask:0},none):reply();}
 function cancelInput(){
  if(!s.pending)return reply();
  const n={...s,lastMask:0},rows=[];cancelCounter(n,rows,"input-canceled");return apply(n,rows);
 }
 function step(input){
  if(s.paused||closed.has(s.phase))return reply();
  if(s.tick>=Number.MAX_SAFE_INTEGER-200||s.seq>=Number.MAX_SAFE_INTEGER-8||s.cycleId>=Number.MAX_SAFE_INTEGER)
   throw RangeError("Step limit");
  const raw=normalize(input),n={...s,tick:s.tick+1,age:s.age+1},out=[];
  if(!s.tick)noteCycle(n,out,"entry");
  if(s.phase==="soaked"){
   if(n.len&&n.age>=n.len)action(n,"idle");
   n.run=0;n.vx=0;n.gait=0;n.lastMask=0;
   if(n.tick===s.resetAt){
    const fromX=s.x;n.x=eave(s.segment);n.facing=1;n.travel=0;action(n,"idle");
    n.needsRelease=true;
    event(n,out,"rainReturnedEave",{fromX,x:n.x,hp:n.hp});
    startCycle(n,out,"soaked-reset");
   }
   return apply(n,out);
  }
  if(s.needsRelease&&raw.move===0)n.needsRelease=false;
  const frameInput=s.needsRelease?{move:0,attack:false}:raw,{move,attack}=frameInput;
  n.lastMask=bits(frameInput);n.run=move;
  if(n.len&&n.age>=n.len)action(n,"idle");
  const bodyFree=!n.len,submitted=bodyFree&&attack&&["draining","valve","rewet-warning"].includes(s.phase);
  if(bodyFree){
   if(move)n.facing=move;
   if(submitted)action(n,"hit",B.attackLock,1);
   else action(n,move?"run":"idle");
  }
  const upper=s.phase==="advance"||s.phase==="exit"?B.right:base(s.segment)+B.gateX;
  n.x=clamp(n.x+move*(n.act==="hit"?B.attackWalk:B.walk),base(s.segment),upper);
  n.vx=n.x-s.x;n.gait=Number(n.act==="run"&&n.vx!==0);
  if(n.gait)n.travel+=Math.abs(n.vx);

  if(s.phase==="draining"){
   const elapsed=n.tick-s.cycleAt;
   const dried=B.drainTicks[s.segment-1].indexOf(elapsed);
   if(dried>=0)event(n,out,"rainGrateDry",{slot:dried+1,range:ranges(s.segment)[dried],wetRanges:displayRanges(s.segment,slotIds(s.segment,elapsed))});
   sampleFlood(n,out,elapsed); // A grate which has just drained is already safe on this logic step.
  }else if(s.phase==="valve"){
   if(n.tick>=s.close)rewet(n,out);
   else if(submitted&&move===0&&pad(n.x,s.segment)){
    n.facing=1;n.phase="countering";
    n.pending=Object.freeze({segment:s.segment,cycleId:s.cycleId,attempt:s.attempt,start:n.tick,contact:n.tick+B.activeAt});
    event(n,out,"rainCounterStart",{contactTick:n.pending.contact});
   }
  }else if(s.phase==="countering"){
   const p=s.pending;
   if(!p||p.segment!==s.segment||p.cycleId!==s.cycleId||p.attempt!==s.attempt||!pad(n.x,s.segment)||n.act!=="hit")
    cancelCounter(n,out,"left-platform");
   else if(n.tick===p.contact)resolveCounter(n,out,p);
  }else if(s.phase==="rewet-warning"&&n.tick===s.warningDue){
   startCycle(n,out,"rewet");sampleFlood(n,out,0);
  }else if(s.phase==="advance"&&n.x>=eave(2)){
   n.segment=2;event(n,out,"rainSegmentEntered",{x:n.x});startCycle(n,out,"second-segment");
  }else if(s.phase==="exit"&&n.x>=B.exitX){
   n.phase="cleared";event(n,out,"rainCorridorCleared",{x:n.x,exitX:B.exitX,grounded:true});
  }
  return apply(n,out);
 }
 const run=Object.freeze({levelId:B.stageId,snapshot,step,restart,pause,resume,cancelInput});
 made.add(run);return run;
}
