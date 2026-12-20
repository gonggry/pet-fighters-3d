// Independent fourth-stage candidate. No DOM, routes, random generator, stores or clocks.
// One already-accepted movement/attack edge per fixed logic step.
import {jointOpenTicksFor} from "../adventure-stage4-weapon-kit-20261220/stage4-weapon.mjs";

export const DUAL_SEAL_YARD=Object.freeze({
 stageId:"dual-seal-yard",name:"双印机坪",bossId:"stamp-lock-automaton",bossName:"踏印机关兽",
 left:0,right:240,floor:0,splitX:120,bossX:120,coreHeight:55,
 leftPad:Object.freeze([70,97]),rightPad:Object.freeze([143,170]),
 spawnX:88,closedExitLimit:220,exitX:228,walk:6,attackWalk:3,
 heroes:3,bossHearts:2,lead:54,settle:3,rest:24,baseWeak:36,boostedWeak:42,activeAt:6,lock:17
});
const B=DUAL_SEAL_YARD,empty=Object.freeze([]),created=new WeakSet();
export const isDualSealYardRun=run=>run!==null&&typeof run==="object"&&created.has(run);
const leftZone=Object.freeze([B.left,B.splitX]),rightZone=Object.freeze([B.splitX,B.right]);
const terminal=new Set(["failed","cleared"]),has=Object.hasOwn;
const validRole=id=>Number.isInteger(id)&&id>=0&&id<=7;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const sideOf=x=>x<B.splitX?"left":x>B.splitX?"right":null;
const other=s=>s==="left"?"right":s==="right"?"left":null;
const padFor=side=>side==="left"?B.leftPad:side==="right"?B.rightPad:null;
const inPad=(x,side)=>{const p=padFor(side);return !!p&&x>=p[0]&&x<=p[1];};
const record=(s,rows,kind,detail={})=>rows.push(Object.freeze({
 kind,levelId:B.stageId,roleId:s.roleId,attempt:s.attempt,tick:s.tick,seq:++s.seq,...detail
}));
const action=(s,act,len=0,chain=0)=>{
 if(s.act!==act||len>0){s.act=act;s.age=0;s.len=len;s.chain=chain;}
};
const setRest=s=>{
 s.phase="rest";s.due=s.tick+B.rest;s.close=null;s.opened=null;s.pending=null;
 s.lockedSide=null;s.safeSide=null;s.settled=0;
};
const upcomingBodyFree=s=>!s.len||s.age+1>=s.len;
const canStart=s=>!s.paused&&s.phase==="weak"&&s.tick+1<s.close&&upcomingBodyFree(s)&&inPad(s.x,s.safeSide);

function materialize(s){
 return Object.freeze({
  stageId:B.stageId,levelId:B.stageId,roleId:s.roleId,tick:s.tick,seq:s.seq,attempt:s.attempt,castId:s.castId,
  phase:s.phase,paused:s.paused,hp:s.hp,bossHp:s.bossHp,bossX:B.bossX,bossAlive:s.bossHp>0,
  x:s.x,y:0,grounded:true,vy:0,vx:s.vx,facing:s.facing,act:s.act,age:s.age,len:s.len,chain:s.chain,
  run:s.run,gait:s.gait,travel:s.travel,lastMask:s.lastMask,
  lockedSide:s.lockedSide,safeSide:s.safeSide,
  lockedZone:s.phase==="windup"?(s.lockedSide==="left"?leftZone:rightZone):null,
  warningRemaining:s.phase==="windup"?Math.max(0,s.due-s.tick):0,
  weakOpen:s.phase==="weak"||s.phase==="countering",canCounter:canStart(s),
  weakRemaining:s.phase==="weak"?Math.max(0,s.close-s.tick-1):0,
  weakTotal:s.weakTotal,weakOpenedTick:s.opened,weakCloseTick:s.close,weaponActive:s.weakTotal===B.boostedWeak,
  counterContactTick:s.pending?.contact??null,settledTicks:s.settled,
  exitOpen:s.phase==="exit"||s.phase==="cleared",exitX:B.exitX
 });
}
function initial(roleId,attempt,weakTotal){
 return Object.freeze({roleId,attempt,weakTotal,tick:0,seq:0,castId:1,
  hp:B.heroes,bossHp:B.bossHearts,phase:"windup",paused:false,due:B.lead,opened:null,close:null,pending:null,
  x:B.spawnX,vx:0,facing:1,act:"idle",age:0,len:0,chain:0,run:0,gait:0,travel:0,lastMask:0,
  lastSide:"left",lockedSide:"left",safeSide:"right",settled:0});
}
const announce=(s,rows)=>record(s,rows,"yardTell",{castId:s.castId,lockedSide:s.lockedSide,safeSide:s.safeSide,dueTick:s.due});
function nextWarning(s,rows){
 s.phase="windup";s.lockedSide=sideOf(s.x)??s.lastSide;s.safeSide=other(s.lockedSide);
 s.due=s.tick+B.lead;s.castId++;s.settled=0;announce(s,rows);
}
function cancelCounter(s,rows,reason){
 const p=s.pending;if(!p)return;
 s.pending=null;record(s,rows,"yardCounterCanceled",{castId:p.castId,reason});
 if(s.tick+1>=s.close)setRest(s);else s.phase="weak";
}
function normalize(input){
 const move=input?.move===-1||input?.move===1?input.move:0;
 return {move,attack:input?.attack===true}; // Already an ownership-resolved edge; no second edge filter.
}

export function createDualSealYard({roleId=0,equipmentSnapshot=null}={}){
 if(!validRole(roleId))throw new RangeError("Expected original role ID 0–7");
 let gear=equipmentSnapshot;
 const ticks=()=>jointOpenTicksFor(gear,{stageId:B.stageId,roleId})===B.boostedWeak?B.boostedWeak:B.baseWeak;
 let s=initial(roleId,1,ticks());
 const snapshot=()=>materialize(s);
 const reply=(rows=empty)=>Object.freeze({frame:snapshot(),events:rows.length?Object.freeze(rows):empty,cleared:s.phase==="cleared"});
 const commit=(n,rows)=>{s=Object.freeze(n);return reply(rows);};
 function restart(options={}){
  if(!options||typeof options!=="object"||Array.isArray(options))throw new TypeError("Options must be an object");
  if(s.attempt>=Number.MAX_SAFE_INTEGER)throw new RangeError("Stage attempt limit");
  if(has(options,"equipmentSnapshot"))gear=options.equipmentSnapshot;
  s=initial(roleId,s.attempt+1,ticks());return snapshot();
 }
 function pause(){
  if(s.paused||terminal.has(s.phase))return reply();
  const q={...s,paused:true,lastMask:0},rows=[];cancelCounter(q,rows,"pause");return commit(q,rows);
 }
 function resume(){
  if(!s.paused)return reply();
  return commit({...s,paused:false,lastMask:0},empty);
 }
 // Explicitly identified post-start cancellation only; never bind arbitrary pointercancel or normal pointerup.
 function cancelInput(){
  if(!s.pending)return reply();
  const q={...s,lastMask:0},rows=[];cancelCounter(q,rows,"input-canceled");return commit(q,rows);
 }
 function step(input){
  if(s.paused||terminal.has(s.phase))return reply();
  if(s.tick>=Number.MAX_SAFE_INTEGER-B.lead-B.lock-B.boostedWeak||s.seq>=Number.MAX_SAFE_INTEGER-8)
   throw new RangeError("Stage step limit");
  const {move,attack}=normalize(input),n={...s,tick:s.tick+1,age:s.age+1,run:move,
   lastMask:(move<0?1:move>0?2:0)|(attack?16:0)},rows=[];
  if(s.tick===0)announce(n,rows);
  if(n.len&&n.age>=n.len)action(n,"idle");
  const bodyFree=!n.len,submitted=bodyFree&&attack&&s.phase!=="exit";
  if(bodyFree){
   if(move)n.facing=move;
   if(submitted)action(n,"hit",B.lock,1);
   else action(n,move?"run":"idle");
  }
  const v=n.act==="hurt"?0:n.act==="hit"?B.attackWalk:B.walk;
  n.x=clamp(n.x+move*v,B.left,s.phase==="exit"?B.right:B.closedExitLimit);
  n.vx=n.x-s.x;n.gait=Number(n.act==="run"&&n.vx!==0);
  if(n.gait)n.travel+=Math.abs(n.vx);
  const liveSide=sideOf(n.x);
  if(liveSide)n.lastSide=liveSide;
  n.settled=move===0&&inPad(n.x,n.safeSide)?Math.min(B.settle,s.settled+1):0;

  if(s.phase==="windup"&&n.tick===s.due){
   if(liveSide===s.lockedSide){
    n.hp--;record(n,rows,"yardStamp",{castId:s.castId,outcome:"hit",lockedSide:s.lockedSide,hp:n.hp,x:n.x});
    if(!n.hp){
     n.phase="failed";n.due=null;n.lockedSide=null;n.safeSide=null;n.settled=0;action(n,"ko");
     record(n,rows,"yardDefeat",{castId:s.castId});
    }else{action(n,"hurt",14);setRest(n);}
   }else if(n.settled>=B.settle){
    n.phase="weak";n.due=null;n.opened=n.tick;n.close=n.tick+n.weakTotal+1;
    record(n,rows,"yardStamp",{castId:s.castId,outcome:"lured",lockedSide:s.lockedSide,hp:n.hp,x:n.x});
    record(n,rows,"yardWeakOpen",{castId:s.castId,safeSide:s.safeSide,weakCloseTick:n.close,weakTotal:n.weakTotal});
   }else{
    record(n,rows,"yardStamp",{castId:s.castId,outcome:"evaded",lockedSide:s.lockedSide,hp:n.hp,x:n.x});
    setRest(n);
   }
  }else if(s.phase==="weak"){
   if(n.tick>=s.close)setRest(n);
   else if(submitted&&move===0&&inPad(n.x,s.safeSide)){
    n.facing=Math.sign(B.bossX-n.x);
    n.pending=Object.freeze({attempt:s.attempt,castId:s.castId,side:s.safeSide,start:n.tick,contact:n.tick+B.activeAt});
    n.phase="countering";
    record(n,rows,"yardCounterStart",{castId:s.castId,contactTick:n.pending.contact,side:s.safeSide});
   }
  }else if(s.phase==="countering"){
   const p=s.pending;
   if(!p||p.attempt!==s.attempt||p.castId!==s.castId||!inPad(n.x,p.side)||n.act!=="hit")
    cancelCounter(n,rows,"left-stamp");
   else if(n.tick===p.contact){
    if(n.age!==B.activeAt)throw new Error("Contact must stay on the ordinary first-strike frame");
    n.bossHp--;record(n,rows,"yardBossHit",{castId:p.castId,bossHp:n.bossHp,x:B.bossX,attackAge:n.age});
    setRest(n);
    if(!n.bossHp){n.phase="exit";n.due=null;record(n,rows,"yardBossDown",{castId:p.castId,exitX:B.exitX});}
   }
  }else if(s.phase==="rest"&&n.tick===s.due)nextWarning(n,rows);
  else if(s.phase==="exit"&&n.x>=B.exitX){ // One platform in v0; all player positions are grounded.
   n.phase="cleared";record(n,rows,"yardCleared",{x:n.x,exitX:B.exitX,grounded:true});
  }
  return commit(n,rows);
 }
 const run=Object.freeze({levelId:B.stageId,snapshot,step,restart,pause,resume,cancelInput});
 created.add(run);return run;
}
