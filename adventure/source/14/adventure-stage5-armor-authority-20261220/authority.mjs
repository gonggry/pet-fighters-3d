// Private Stage 5 persistence prototype. No routes, browser APIs, clocks, or actual storage globals.
import {WEAPON_KEY,WEAPON_ORIGIN,readStageFourWeapon} from '../adventure-stage4-weapon-authority-20261220/authority.mjs';
import {COPPER_RAIN_CORRIDOR} from '../adventure-stage5-copper-rain-core-20261220/copper-rain-corridor.mjs';
import {createCopperRainArmorCandidate,isCopperRainArmorCandidateRun} from '../adventure-stage5-copper-rain-armor-20261220/candidate.mjs';
import {STAGE5_ARMOR,isStageFiveArmorRecord,createStageFiveArmorSnapshot} from '../adventure-stage5-folded-armor-20261220/stage5-armor.mjs';

const A=STAGE5_ARMOR,B=COPPER_RAIN_CORRIDOR;
export const ARMOR_ORIGIN=WEAPON_ORIGIN;
export const ARMOR_KEY='pet-fighters.adventure.stage5.armor:v1';
export const ARMOR_LOCK='pet-fighters.adventure.stage5.armor:write-v1';
export const LOCAL_ARMOR_SCOPE=Object.freeze({stageId:A.stageId,mode:'story',transport:'local',ranked:false,seat:0});
const keys=['version','stageId','itemId','revision','equippedRoleId'];
const pos=n=>Number.isSafeInteger(n)&&n>0;
const roleOK=n=>Number.isSafeInteger(n)&&n>=0&&n<=7;
const scopeOK=s=>s!=null&&Object.entries(LOCAL_ARMOR_SCOPE).every(([k,v])=>s[k]===v);
const res=(status,x={})=>Object.freeze({status,...x});
const record=(revision,equippedRoleId)=>Object.freeze({version:1,stageId:A.stageId,itemId:A.itemId,revision,equippedRoleId});
const serialize=r=>JSON.stringify(Object.fromEntries(keys.map(k=>[k,r[k]])));
const FIRST=serialize(record(1,null));

function inspect(storage){
 let raw;
 try{raw=storage.getItem(ARMOR_KEY);}catch{return res('unavailable');}
 if(raw===null)return res('missing',{raw:null});
 if(typeof raw!=='string')return res('invalid-record');
 let value;
 try{value=JSON.parse(raw);}catch{return res('invalid-record');}
 if(typeof value==='object'&&value!==null&&!Array.isArray(value)&&Object.hasOwn(value,'version')&&
  pos(value.version)&&value.version!==A.recordVersion)return res('unsupported-version');
 if(!isStageFiveArmorRecord(value)||serialize(value)!==raw)return res('invalid-record');
 return res('owned',{raw,record:Object.freeze(value)});
}
const view=s=>s.status==='owned'?res('owned',{record:s.record}):res(s.status);
export function readStageFiveArmor({origin,getStorage}={}){
 if(origin!==ARMOR_ORIGIN)return res('wrong-origin');
 if(typeof getStorage!=='function')return res('unavailable');
 try{return view(inspect(getStorage()));}catch{return res('unavailable');}
}

export function readStageFiveAdmission({enabled=false,origin,scope,getStorage}={}){
 if(origin!==ARMOR_ORIGIN)return res('wrong-origin',{allowed:false});
 if(enabled!==true||!scopeOK(scope))return res('out-of-scope',{allowed:false});
 if(typeof getStorage!=='function')return res('unavailable',{allowed:false});
 const r4=readStageFourWeapon({origin,getStorage(){
  const st=getStorage();
  return Object.freeze({getItem(k){if(k!==WEAPON_KEY)throw Error('Only the confirmed Stage 4 weapon is a Stage 5 prerequisite');
   return st.getItem(k);}});
 }});
 return r4.status==='owned'?res('unlocked',{allowed:true}):res(r4.status,{allowed:false});
}

const lockAdapters=new WeakMap();
// The trusted host may inject that origin's native navigator.locks only; tests inject a
// shared same-origin queue in memory. No fallback mutex or browser-global interception.
export function createStageFiveLockAdapter({origin,locks}={}){
 if(origin!==ARMOR_ORIGIN||!locks||typeof locks.request!=='function')return null;
 const adapter=Object.freeze({origin,kind:'stage5-origin-shared-exclusive'});
 lockAdapters.set(adapter,{owner:locks,request:locks.request,origin});
 return adapter;
}
async function underLock(adapter,origin,task){
 const l=lockAdapters.get(adapter);
 if(!l||l.origin!==origin)return {locked:false,reason:'lock-unavailable'};
 const token=Object.freeze({});
 let invoked=0,live=true,valid=false,result;
 try{
  const ack=await Reflect.apply(l.request,l.owner,[ARMOR_LOCK,{mode:'exclusive'},lease=>{
   if(!live||invoked++!==0||lease?.name!==ARMOR_LOCK||lease?.mode!=='exclusive')return null;
   valid=true;result=task();return token;
  }]);
  return valid&&invoked===1&&ack===token?{locked:true,result}:{locked:false,reason:'unconfirmed-lock'};
 }catch{return {locked:false,reason:'lock-unavailable'};}
 finally{live=false;}
}

// The session alone creates/keeps the actual candidate run, and only this authentic step
// produces a private receipt token. Neither UI nor callbacks can inject a run/event/frame.
function extractClear(before,result,active){
 const f=result?.frame;
 if(!active||active.run.levelId!==B.stageId||before?.phase!=='exit'||before.segment!==2||
  result?.cleared!==true||f?.phase!=='cleared'||f.stageId!==B.stageId||f.levelId!==B.stageId||
  f.roleId!==active.roleId||before.roleId!==f.roleId||f.attempt!==before.attempt||!pos(f.attempt)||
  !pos(f.tick)||f.tick!==before.tick+1||!pos(f.seq)||f.seq!==before.seq+1||!pos(f.hp)||f.bossHp!==0||
  f.segment!==2||!pos(f.cycleId)||f.cycleId!==before.cycleId||f.grounded!==true||f.y!==B.floor||
  f.exitX!==B.exitX||!Number.isFinite(f.x)||f.x<B.exitX||!Array.isArray(result.events)||result.events.length!==1)return null;
 const [e]=result.events;
 if(e?.kind!=='rainCorridorCleared'||e.stageId!==B.stageId||e.levelId!==B.stageId||e.segment!==2||
  e.roleId!==f.roleId||e.attempt!==f.attempt||e.tick!==f.tick||e.seq!==f.seq||e.cycleId!==f.cycleId||
  e.x!==f.x||e.exitX!==B.exitX||e.grounded!==true)return null;
 return Object.freeze({active,attempt:f.attempt,tick:f.tick,seq:f.seq,cycleId:f.cycleId,roleId:f.roleId});
}

export function openStageFiveArmorSession({enabled=false,origin,scope,getStorage,lockAdapter,roleId=0}={}){
 if(enabled!==true||origin!==ARMOR_ORIGIN||!scopeOK(scope)||typeof getStorage!=='function'||!roleOK(roleId))return null;
 const source=Object.freeze({enabled:true,origin,scope:LOCAL_ARMOR_SCOPE,getStorage});
 let role=roleId,epoch=0,phase='prepare',closed=false,active=null,pending=null,award='none',binding='idle';
 let startFlight=null,bindFlight=null,awardFlight=null,gate=res('unavailable',{allowed:false}),armor=res('missing'),latestRead=null;
 function observe(s){
  if(latestRead&&(s.status==='missing'||s.status==='owned'&&(
   s.record.revision<latestRead.record.revision||s.record.revision===latestRead.record.revision&&s.raw!==latestRead.raw)))return res('stale');
  if(s.status==='owned')latestRead=s;
  return s;
 }
 function current(){try{return observe(inspect(getStorage()));}catch{return res('unavailable');}}
 function refresh(){
  if(!closed&&phase==='prepare'&&!bindFlight&&!startFlight){
   gate=readStageFiveAdmission(source);armor=gate.allowed?view(current()):res('unavailable');
  }
  return getView();
 }
 function getView(){
  const x=armor.status==='owned'?armor.record:null;
  const display=x?x.equippedRoleId===null?'owned-unbound':x.equippedRoleId===role?'equipped-current':'equipped-other':
   armor.status==='missing'?'unowned':'unknown';
  const prep=!closed&&phase==='prepare'&&gate.allowed&&!bindFlight&&!startFlight;
  return Object.freeze({phase,award,binding,armor:display,equippedRoleId:x?.equippedRoleId??null,
   roleId:role,attemptKey:epoch,revision:x?.revision??null,confirmedArmor:armor,admission:gate,
   canStart:prep,canRetrySave:!closed&&phase==='clear'&&pending!==null&&!awardFlight,canBind:prep&&!!x&&x.equippedRoleId!==role,
   canUnbind:prep&&!!x&&x.equippedRoleId===role});
 }
 function selectRole({trusted=false,roleId}={}){
  if(closed||trusted!==true||phase!=='prepare'||startFlight||bindFlight||!roleOK(roleId))return res('ineligible');
  role=roleId;epoch++;return res('selected');
 }
 function start({trusted=false}={}){
  if(closed||trusted!==true||phase!=='prepare'||startFlight||bindFlight||pending)return Promise.resolve(res('ineligible'));
  const generation=++epoch,id=role;
  const applies=()=>!closed&&phase==='prepare'&&epoch===generation&&role===id;
  startFlight=(async()=>{
   gate=readStageFiveAdmission(source);
   if(!gate.allowed)return res('ineligible',{reason:gate.status});
   const observed=current();armor=view(observed);
   const armorSnapshot=createStageFiveArmorSnapshot({scope:LOCAL_ARMOR_SCOPE,roleId:id,confirmedArmor:armor});
   let run;
   try{
    run=await createCopperRainArmorCandidate({roleId:id,armorSnapshot});
    if(await isCopperRainArmorCandidateRun(run)!==true||run.levelId!==B.stageId)return res('authority-inconsistent');
   }catch{return res('unavailable',{reason:'unverified-core'});}
   if(!applies())return res('ineligible');
   gate=readStageFiveAdmission(source);if(!gate.allowed)return res('ineligible',{reason:gate.status});
   const newest=current();
   if(!applies())return res('ineligible');
   if(newest.status!==observed.status||newest.raw!==observed.raw){armor=view(newest);return res('stale');}
   const f=run.snapshot();
   if(f?.roleId!==id||f.tick!==0||f.levelId!==B.stageId||!pos(f.attempt))return res('authority-inconsistent');
   active=Object.freeze({run,generation,roleId:id});phase='playing';binding='idle';award='none';
   return res('started',{frame:f});
  })().finally(()=>{startFlight=null;});
  return startFlight;
 }
 function owns(t){
  if(closed||phase!=='clear'||pending!==t||active!==t.active||epoch!==t.active.generation)return false;
  const f=active.run.snapshot();
  return f.phase==='cleared'&&f.roleId===t.roleId&&f.attempt===t.attempt&&f.tick===t.tick&&f.seq===t.seq&&f.cycleId===t.cycleId;
 }
 function grant(ticket,mayWrite){
  if(!owns(ticket))return res('ineligible');
  gate=readStageFiveAdmission(source);
  if(!gate.allowed)return res('pending-save',{reason:gate.status});
  let st;try{st=getStorage();}catch{return res('pending-save',{reason:'unavailable'});}
  const current=observe(inspect(st));
  if(current.status==='owned')return res('already-owned',{record:current.record});
  if(['invalid-record','unsupported-version'].includes(current.status))return res(current.status);
  if(current.status!=='missing')return res('pending-save',{reason:current.status});
  if(!mayWrite)return res('pending-save',{reason:'lock-unavailable'});
  if(!owns(ticket))return res('ineligible');
  try{st.setItem(ARMOR_KEY,FIRST);}catch{return res('pending-save',{reason:'write-failed'});}
  const confirmed=observe(inspect(st));
  if(confirmed.status==='owned')return res(confirmed.raw===FIRST?'saved':'already-owned',{record:confirmed.record});
  if(['invalid-record','unsupported-version'].includes(confirmed.status))return res(confirmed.status);
  return res('pending-save',{reason:confirmed.status==='missing'?'write-not-observed':confirmed.status});
 }
 function settle(){
  if(!pending||!owns(pending))return Promise.resolve(res('ineligible'));
  if(awardFlight)return awardFlight;
  const ticket=pending;award='saving';
  awardFlight=(async()=>{
   const attempt=await underLock(lockAdapter,origin,()=>grant(ticket,true));
   // No-lock/uncertain acknowledgment may rediscover true existing ownership, with no
   // write and never a newly attributable award. It cannot silently grant missing armor.
   const r=attempt.locked?attempt.result:grant(ticket,false);
   if(owns(ticket)){
    if(r.status==='saved'||r.status==='already-owned'){
     armor=res('owned',{record:r.record});pending=null;award=r.status==='saved'?'saved-new':'already-owned';
    }else award=['invalid-record','unsupported-version'].includes(r.status)?'record-unavailable':'pending-save';
   }
   return r;
  })().finally(()=>{awardFlight=null;});
  return awardFlight;
 }
 function step(input={}){
  if(closed||phase!=='playing'||!active)return res('ineligible');
  const before=active.run.snapshot(),out=active.run.step({move:input?.move,attack:input?.attack===true});
  if(out.frame.phase==='failed')phase='defeat';
  if(out.frame.phase==='cleared'){
   phase='clear';
   const proof=extractClear(before,out,active);
   if(!proof){award='record-unavailable';return res('authority-inconsistent',{...out,reward:null});}
   pending=proof;
   return res('stepped',{...out,reward:settle()});
  }
  return res('stepped',{...out,reward:null});
 }
 function control(method,{trusted=false}={}){
  if(closed||trusted!==true||phase!=='playing'||!active)return res('ineligible');
  return res('applied',active.run[method]());
 }
 function retrySave({trusted=false,attemptKey}={}){
  return trusted===true&&attemptKey===epoch?settle():Promise.resolve(res('ineligible'));
 }
 function prepareAgain({trusted=false}={}){
  if(closed||trusted!==true||!['clear','defeat'].includes(phase)||pending||awardFlight||bindFlight||startFlight)return res('ineligible');
  active=null;epoch++;phase='prepare';award='none';binding='idle';refresh();return res('prepared');
 }
 function bind({trusted=false,action,roleId,revision,attemptKey}={}){
  if(closed||trusted!==true||phase!=='prepare'||startFlight||bindFlight||roleId!==role||
   attemptKey!==epoch||!pos(revision)||!['equip','unequip'].includes(action))return Promise.resolve(res('ineligible'));
  if(armor.status!=='owned'||armor.record.revision!==revision)return Promise.resolve(res('stale'));
  const oldRaw=serialize(armor.record),generation=epoch;binding='saving';
  const applies=()=>!closed&&epoch===generation&&phase==='prepare'&&role===roleId;
  bindFlight=(async()=>{
   let afterward=null;
   const audited=await underLock(lockAdapter,origin,()=>{
    if(!applies())return res('ineligible');
    gate=readStageFiveAdmission(source);if(!gate.allowed)return res('ineligible',{reason:gate.status});
    let st;try{st=getStorage();}catch{return res('unavailable');}
    const before=observe(inspect(st));
    if(before.status!=='owned')return res(before.status);
    if(before.raw!==oldRaw||before.record.revision!==revision){afterward=before;return res('stale');}
    if(action==='unequip'&&before.record.equippedRoleId!==null&&before.record.equippedRoleId!==roleId)return res('bound-to-other-role');
    const target=action==='equip'?roleId:null;
    if(before.record.equippedRoleId===target)return res('unchanged');
    if(revision>=Number.MAX_SAFE_INTEGER)return res('revision-exhausted');
    const next=record(revision+1,target);
    if(!isStageFiveArmorRecord(next)||!applies())return res('ineligible');
    const raw=serialize(next);
    try{st.setItem(ARMOR_KEY,raw);}catch{return res('pending-save',{reason:'write-failed'});}
    const confirmed=observe(inspect(st));
    if(confirmed.status==='owned'&&confirmed.raw===raw){afterward=confirmed;return res('saved',{record:confirmed.record});}
    if(confirmed.status==='owned'&&confirmed.record.revision>next.revision){afterward=confirmed;return res('stale');}
    return res('pending-save',{reason:confirmed.status==='owned'?'readback-different':confirmed.status});
   });
   const out=audited.locked?audited.result:res('pending-save',{reason:audited.reason});
   if(applies()){
    if(audited.locked&&afterward)armor=view(afterward);
    binding=['saved','unchanged'].includes(out.status)?'idle':'unsaved';
   }
   return out;
  })().finally(()=>{bindFlight=null;});
  return bindFlight;
 }
 function dispose(){closed=true;epoch++;phase='closed';active=null;pending=null;}
 refresh();
 return Object.freeze({getView,refresh,selectRole,start,step,snapshot:()=>active?.run.snapshot()??null,
  pause:a=>control('pause',a),resume:a=>control('resume',a),cancelInput:a=>control('cancelInput',a),retrySave,prepareAgain,bind,dispose});
}
