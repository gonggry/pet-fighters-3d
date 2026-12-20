// Independent fourth-stage persistence authority. No routes, browser globals or network.
import {DUAL_SEAL_YARD,createDualSealYard,isDualSealYardRun} from '../adventure-stage4-dual-seal-core-20261220/dual-seal-yard.mjs';
import {STAGE4_WEAPON,isStageFourWeaponRecord,createStageFourWeaponSnapshot,proposeStageFourWeaponBinding} from '../adventure-stage4-weapon-kit-20261220/stage4-weapon.mjs';

export const WEAPON_ORIGIN='http://127.0.0.1:41774';
export const WEAPON_KEY='pet-fighters.adventure.stage4.weapon:v1';
export const WEAPON_LOCK='pet-fighters.adventure.stage4.weapon:write-v1';
export const LEGACY_RIDGE_KEY='pet-fighters.adventure.ridge:v1';
export const LEGACY_WORKSHOP_KEY='pet-fighters.adventure.workshop:v1';
export const LOCAL_STORY_SCOPE=Object.freeze({stageId:DUAL_SEAL_YARD.stageId,mode:'story',transport:'local',ranked:false,seat:0});
const W=STAGE4_WEAPON,Y=DUAL_SEAL_YARD;
const ownedHashFields=['version','stageId','itemId','revision','equippedRoleId'];
const roleOK=id=>Number.isInteger(id)&&id>=0&&id<=7;
const pos=n=>Number.isSafeInteger(n)&&n>0;
const scopeOK=s=>s!=null&&Object.entries(LOCAL_STORY_SCOPE).every(([k,v])=>s[k]===v);
const reply=(status,extra={})=>Object.freeze({status,...extra});
const owned=record=>reply('owned',{record});
const lockBindings=new WeakMap();
const canonical=r=>JSON.stringify(Object.fromEntries(ownedHashFields.map(k=>[k,r[k]])));
const FIRST=Object.freeze({version:1,stageId:Y.stageId,itemId:W.itemId,revision:1,equippedRoleId:null});
const FIRST_RAW=canonical(FIRST);

function inspect(storage){
 let raw;
 try{raw=storage.getItem(WEAPON_KEY);}catch{return reply('unavailable');}
 if(raw===null)return reply('missing',{raw:null});
 if(typeof raw!=='string')return reply('invalid-record');
 let x;
 try{x=JSON.parse(raw);}catch{return reply('invalid-record');}
 if(x&&typeof x==='object'&&!Array.isArray(x)&&Object.hasOwn(x,'version')&&x.version!==1
   &&Number.isSafeInteger(x.version)&&x.version>0)return reply('unsupported-version');
 if(!isStageFourWeaponRecord(x)||canonical(x)!==raw)return reply('invalid-record');
 return reply('owned',{record:Object.freeze(x),raw});
}
function visible(s){return s.status==='owned'?owned(s.record):reply(s.status);}
export function readStageFourWeapon({origin,getStorage}={}){
 if(origin!==WEAPON_ORIGIN)return reply('wrong-origin');
 if(typeof getStorage!=='function')return reply('unavailable');
 try{return visible(inspect(getStorage()));}catch{return reply('unavailable');}
}

// Host injection only. Browser integration may supply that origin's native navigator.locks,
// tests supply a single serialized fake LockManager shared by the synthetic tabs.
// The module does not infer trust from a page header, emulate Web Locks, or fall back to an in-memory mutex.
export function createStageFourLockAdapter({origin,locks}={}){
 if(origin!==WEAPON_ORIGIN||!locks||typeof locks.request!=='function')return null;
 const ref=Object.freeze({origin,kind:'stage4-origin-shared-exclusive'});
 lockBindings.set(ref,{owner:locks,request:locks.request,origin});
 return ref;
}
async function underSharedLock(adapter,origin,mutate){
 const l=lockBindings.get(adapter);
 if(!l||l.origin!==origin)return {locked:false,reason:'lock-unavailable'};
 let runs=0,live=true,accepted=false,result;
 const token=Object.freeze({});
 try{
  const ack=await Reflect.apply(l.request,l.owner,[WEAPON_LOCK,{mode:'exclusive'},lease=>{
   if(!live||runs++!==0||lease?.name!==WEAPON_LOCK||lease?.mode!=='exclusive')return null;
   accepted=true;result=mutate();return token;
  }]);
  if(!accepted||runs!==1||ack!==token)return {locked:false,reason:'unconfirmed-lock'};
  return {locked:true,result};
 }catch{
  return {locked:false,reason:'lock-unavailable'};
 }finally{live=false;}
}

// Read existing receipts only. The embedded adapter turns their old getStorage into a two-key
// capability; it cannot read F/XP/gear or write anything even if someone supplied an unusable reader.
export function createStageFourLegacyAdmission({readWorkshopGate,readWorkshopMaterial}={}){
 if(typeof readWorkshopGate!=='function'||typeof readWorkshopMaterial!=='function')throw new TypeError('Expected the trusted existing Workshop readers');
 return ({origin,getStorage}={})=>{
  if(origin!==WEAPON_ORIGIN)return reply('wrong-origin',{allowed:false});
  let storage;
  const safe=()=>Object.freeze({getItem(k){
   if(k!==LEGACY_RIDGE_KEY&&k!==LEGACY_WORKSHOP_KEY)throw Error('Not a fourth-stage predecessor receipt');
   storage??=getStorage();
   return storage.getItem(k);
  }});
  try{
   const r=readWorkshopGate({origin,getStorage:safe});
   if(r?.allowed!==true||r.status!=='unlocked')return reply(r?.status??'unavailable',{allowed:false});
   const w=readWorkshopMaterial(safe);
   if(w?.status==='owned'&&w.owned===true&&w.materialId==='echo-cog-fragment')return reply('unlocked',{allowed:true});
   return reply(w?.status==='not-owned'?'workshop-clear-not-saved':w?.status??'unavailable',{allowed:false});
  }catch{return reply('unavailable',{allowed:false});}
 };
}

// Match the one genuine step emitted by this precise private core instance. Callers cannot supply
// a result, a run instance, a completion token, an event, or equipped data to this session.
function clearProof(run,before,output){
 const f=output?.frame;
 if(!isDualSealYardRun(run)||run.levelId!==Y.stageId||before?.phase!=='exit'||output?.cleared!==true||
   f?.phase!=='cleared'||f.levelId!==Y.stageId||f.roleId!==before.roleId||f.attempt!==before.attempt||
   !pos(f.attempt)||!pos(f.tick)||f.tick!==before.tick+1||!pos(f.seq)||f.seq!==before.seq+1||
   !pos(f.hp)||f.bossHp!==0||f.grounded!==true||f.y!==Y.floor||f.exitX!==Y.exitX||!Number.isFinite(f.x)||f.x<Y.exitX||
   !Array.isArray(output.events)||output.events.length!==1)return null;
 const [e]=output.events;
 if(e?.kind!=='yardCleared'||e.levelId!==Y.stageId||e.roleId!==f.roleId||e.attempt!==f.attempt||
   e.tick!==f.tick||e.seq!==f.seq||e.x!==f.x||e.exitX!==Y.exitX||e.grounded!==true)return null;
 return Object.freeze({run,attempt:f.attempt,tick:f.tick,seq:f.seq,roleId:f.roleId});
}

export function openStageFourWeaponSession({origin,scope,getStorage,readWorkshopGate,readWorkshopMaterial,lockAdapter,roleId=0}={}){
 if(origin!==WEAPON_ORIGIN||!scopeOK(scope)||typeof getStorage!=='function'||!roleOK(roleId))return null;
 const admission=createStageFourLegacyAdmission({readWorkshopGate,readWorkshopMaterial});
 const source=Object.freeze({origin,getStorage});
 let selected=roleId,phase='prepare',run=null,pending=null,awardFlight=null,bindFlight=null,life=0,disposed=false;
 let award='none',binding='idle',confirmed=reply('missing'),gate=reply('unavailable',{allowed:false}),lastConfirmed=null;

 // Remember only versions already observed in this session; an old/stale read is not a new baseline.
 function observed(s){
  if(lastConfirmed&&(s.status==='missing'||s.status==='owned'&&(s.record.revision<lastConfirmed.record.revision||
    s.record.revision===lastConfirmed.record.revision&&s.raw!==lastConfirmed.raw)))return reply('stale');
  if(s.status==='owned')lastConfirmed=s;
  return s;
 }
 function readCurrent(){try{return observed(inspect(getStorage()));}catch{return reply('unavailable');}}
 function capture(s){confirmed=visible(s);}
 function refresh(){
  if(disposed||phase!=='prepare'||bindFlight)return getView();
  gate=admission(source);
  if(gate.allowed)capture(readCurrent());else confirmed=reply('unavailable');
  return getView();
 }
 function getView(){
  const r=confirmed.status==='owned'?confirmed.record:null;
  const weapon=r?r.equippedRoleId===null?'owned-unbound':r.equippedRoleId===selected?'equipped-current':'equipped-other':
    confirmed.status==='missing'?'unowned':'unknown';
  return Object.freeze({phase,award,weapon,binding,attemptKey:life,roleId:selected,equippedRoleId:r?.equippedRoleId??null,revision:r?.revision??null,
   canRetrySave:!disposed&&phase==='clear'&&pending!==null&&awardFlight===null,
   canBind:!disposed&&phase==='prepare'&&!bindFlight&&gate.allowed&&Boolean(r)&&r.equippedRoleId!==selected,
   canUnbind:!disposed&&phase==='prepare'&&!bindFlight&&gate.allowed&&Boolean(r)&&r.equippedRoleId===selected,
   admission:gate,confirmedGear:confirmed});
 }
 function pendingOwns(ticket){
  if(disposed||phase!=='clear'||pending!==ticket||run!==ticket.run||!isDualSealYardRun(run))return false;
  const f=run.snapshot();
  return f.phase==='cleared'&&f.roleId===ticket.roleId&&f.attempt===ticket.attempt&&f.seq===ticket.seq&&f.tick===ticket.tick;
 }
 function saveAward(ticket,allowWrite){
  if(!pendingOwns(ticket))return reply('ineligible');
  gate=admission(source);
  if(!gate.allowed)return reply('pending-save',{reason:gate.status});
  let storage;
  try{storage=getStorage();}catch{return reply('pending-save',{reason:'unavailable'});}
  const old=observed(inspect(storage));
  if(old.status==='owned')return reply('already-owned',{record:old.record});
  if(old.status==='invalid-record'||old.status==='unsupported-version')return reply(old.status);
  if(old.status!=='missing')return reply('pending-save',{reason:old.status});
  if(!allowWrite)return reply('pending-save',{reason:'lock-unavailable'});
  if(!pendingOwns(ticket))return reply('ineligible');
  try{storage.setItem(WEAPON_KEY,FIRST_RAW);}catch{return reply('pending-save',{reason:'write-failed'});}
  const actual=observed(inspect(storage));
  if(actual.status==='owned')return reply(actual.raw===FIRST_RAW?'saved':'already-owned',{record:actual.record});
  if(actual.status==='invalid-record'||actual.status==='unsupported-version')return reply(actual.status);
  return reply('pending-save',{reason:actual.status==='missing'?'write-not-observed':actual.status});
 }
 function settle(){
  if(!pending||!pendingOwns(pending))return Promise.resolve(reply('ineligible'));
  if(awardFlight)return awardFlight;
  const ticket=pending;award='saving';
  awardFlight=(async()=>{
   const a=await underSharedLock(lockAdapter,origin,()=>saveAward(ticket,true));
   // An unavailable/adaptor-rejected lock can still confirm a previously earned record.
   // In this branch NO write and NO attribution as this attempt's first award are permitted.
   const out=a.locked?a.result:saveAward(ticket,false);
   if(pendingOwns(ticket)){
    if(out.status==='saved'||out.status==='already-owned'){
     capture(owned(out.record));award=out.status==='saved'?'saved-new':'already-owned';pending=null;
    }else award=['invalid-record','unsupported-version'].includes(out.status)?'record-unavailable':'pending-save';
   }
   return out;
  })().finally(()=>{awardFlight=null;});
  return awardFlight;
 }

 function selectRole({trusted=false,roleId}={}){
  if(disposed||trusted!==true||phase!=='prepare'||bindFlight||!roleOK(roleId))return reply('ineligible');
  selected=roleId;life++;return reply('selected');
 }
 function start({trusted=false}={}){
  if(disposed||trusted!==true||phase!=='prepare'||bindFlight||pending)return reply('ineligible');
  gate=admission(source);
  if(!gate.allowed)return reply('ineligible',{reason:gate.status});
  capture(readCurrent());
  const equipmentSnapshot=createStageFourWeaponSnapshot({scope:LOCAL_STORY_SCOPE,roleId:selected,confirmedGear:confirmed});
  run=createDualSealYard({roleId:selected,equipmentSnapshot});
  if(!isDualSealYardRun(run)||run.levelId!==Y.stageId){run=null;return reply('ineligible');}
  phase='playing';award='none';binding='idle';life++;
  return reply('started',{frame:run.snapshot()});
 }
 function step(input={}){
  if(disposed||phase!=='playing'||!isDualSealYardRun(run))return reply('ineligible');
  const before=run.snapshot(),out=run.step({move:input?.move,attack:input?.attack===true});
  if(out.frame.phase==='failed')phase='defeat';
  if(out.frame.phase==='cleared'){
   phase='clear';
   const proof=clearProof(run,before,out);
   if(!proof){award='record-unavailable';return reply('authority-inconsistent',{...out,reward:null});}
   pending=proof;
   return reply('stepped',{...out,reward:settle()});
  }
  return reply('stepped',{...out,reward:null});
 }
 function action(method,{trusted=false}={}){
  if(disposed||trusted!==true||phase!=='playing'||!isDualSealYardRun(run))return reply('ineligible');
  return reply('applied',run[method]());
 }
 function retrySave({trusted=false,attemptKey}={}){
  return trusted===true&&attemptKey===life?settle():Promise.resolve(reply('ineligible'));
 }
 function prepareAgain({trusted=false}={}){
  if(disposed||trusted!==true||!['clear','defeat'].includes(phase)||pending||awardFlight||bindFlight)return reply('ineligible');
  run=null;life++;phase='prepare';award='none';binding='idle';refresh();
  return reply('prepared');
 }
 function bind({trusted=false,action,roleId,revision,attemptKey}={}){
  if(disposed||trusted!==true||phase!=='prepare'||bindFlight||roleId!==selected||
    (attemptKey!==undefined&&attemptKey!==life)||!['equip','unequip'].includes(action)||!pos(revision))return Promise.resolve(reply('ineligible'));
  if(confirmed.status!=='owned'||confirmed.record.revision!==revision)return Promise.resolve(reply('stale'));
  const seen=canonical(confirmed.record),back=life;
  const request=()=>!disposed&&back===life&&phase==='prepare'&&selected===roleId;
  binding='saving';
  bindFlight=(async()=>{
   let confirmedAfter=null;
   const audit=await underSharedLock(lockAdapter,origin,()=>{
    if(!request())return reply('ineligible');
    gate=admission(source);if(!gate.allowed)return reply('ineligible',{reason:gate.status});
    let storage;try{storage=getStorage();}catch{return reply('unavailable');}
    const prev=observed(inspect(storage));
    if(prev.status!=='owned')return reply(prev.status);
    if(prev.raw!==seen||prev.record.revision!==revision){confirmedAfter=prev;return reply('stale');}
    const proposal=proposeStageFourWeaponBinding({scope:LOCAL_STORY_SCOPE,phase:'prepare',action,roleId,confirmedGear:visible(prev)});
    if(proposal.status!=='proposed')return reply(proposal.status);
    if(!isStageFourWeaponRecord(proposal.nextRecord)||proposal.previousRevision!==revision||proposal.nextRecord.revision!==revision+1||
      proposal.previousEquippedRoleId!==prev.record.equippedRoleId||proposal.nextRecord.equippedRoleId!==(action==='equip'?roleId:null))return reply('ineligible');
    const wanted=canonical(proposal.nextRecord);
    if(!request())return reply('ineligible');
    try{storage.setItem(WEAPON_KEY,wanted);}catch{return reply('pending-save',{reason:'write-failed'});}
    const actual=observed(inspect(storage));
    if(actual.status==='owned'&&actual.raw===wanted){confirmedAfter=actual;return reply('saved',{record:actual.record});}
    if(actual.status==='owned'&&actual.record.revision>proposal.nextRecord.revision){confirmedAfter=actual;return reply('stale');}
    return reply('pending-save',{reason:actual.status==='owned'?'readback-different':actual.status});
   });
   const out=audit.locked?audit.result:reply('pending-save',{reason:audit.reason});
   if(request()){
    // An uncertain lock/call preserves the last confirmed UI state, even if later fresh
    // read alone can discover persisted bytes. Do not attribute that to this bind.
    if(audit.locked&&confirmedAfter)capture(confirmedAfter);
    binding=['saved','unchanged'].includes(out.status)?'idle':'unsaved';
   }
   return out;
  })().finally(()=>{bindFlight=null;});
  return bindFlight;
 }
 function dispose(){life++;disposed=true;pending=null;run=null;phase='closed';}
 refresh();
 return Object.freeze({getView,refresh,selectRole,start,step,pause:direction=>action('pause',direction),resume:direction=>action('resume',direction),
  cancelInput:direction=>action('cancelInput',direction),retrySave,prepareAgain,bind,snapshot:()=>run?.snapshot()??null,dispose});
}
