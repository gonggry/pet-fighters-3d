// Isolated Stage 6 persistence/coordination. No global state, storage access, public slot or route.
import {ARMOR_KEY,ARMOR_LOCK,ARMOR_ORIGIN,readStageFiveArmor} from '../adventure-stage5-armor-authority-20261220/authority.mjs';
import {WEAPON_KEY,WEAPON_LOCK,LEGACY_RIDGE_KEY,LEGACY_WORKSHOP_KEY,readStageFourWeapon} from '../adventure-stage4-weapon-authority-20261220/authority.mjs';
import {isStageSixTuningRecord,proposeStageSixTuningChoice,createStageSixTuningSnapshot} from '../adventure-stage6-return-joint-tuning-20261220/tuning.mjs';
import {B,createRun,isRun} from './runtime-port.mjs';

export const TUNING_ORIGIN=ARMOR_ORIGIN;
export const LOCAL_TUNING_SCOPE=Object.freeze({stageId:'suspended-lamp-lift',mode:'story',transport:'local',ranked:false,seat:0});
const PICK=['hold-window','quick-dock'];
const OLD=new Set([ARMOR_KEY,WEAPON_KEY,LEGACY_RIDGE_KEY,LEGACY_WORKSHOP_KEY,
 'pet-fighters.adventure.progression:windbell-local-v1','pet-fighters.adventure.ridge.equipment:v1']);
const reserved=new Set([...OLD,ARMOR_LOCK,WEAPON_LOCK]);
const slotOK=k=>typeof k==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:./_-]{2,159}$/.test(k)&&!reserved.has(k);
const scopeOK=s=>s!=null&&Object.entries(LOCAL_TUNING_SCOPE).every(([k,v])=>s[k]===v);
const originOK=x=>x===TUNING_ORIGIN;
const pos=n=>Number.isSafeInteger(n)&&n>0;
const roleOK=n=>Number.isInteger(n)&&n>=0&&n<=7;
const out=(status,x={})=>Object.freeze({status,...x});
const rec=(revision,selectedEffect)=>Object.freeze({version:1,stageId:B.stageId,unlockId:'return-joint-tuning',revision,selectedEffect});
const encode=r=>JSON.stringify(rec(r.revision,r.selectedEffect));
const FIRST=encode(rec(1,null));
const owned=s=>s?.status==='owned';
const unavailable=()=>out('unavailable');
const view=s=>owned(s)?out('owned',{record:s.record}):out(s.status);
function inspect(storage,key){
 let raw;
 try{raw=storage.getItem(key);}catch{return unavailable();}
 if(raw===null)return out('missing',{raw:null});
 if(typeof raw!=='string')return out('invalid-record');
 let data;try{data=JSON.parse(raw);}catch{return out('invalid-record');}
 if(data&&typeof data==='object'&&!Array.isArray(data)&&Object.hasOwn(data,'version')&&pos(data.version)&&data.version!==1)
  return out('unsupported-version');
 if(!isStageSixTuningRecord(data)||encode(data)!==raw)return out('invalid-record');
 return out('owned',{raw,record:Object.freeze(data)});
}
function readFrom(getStorage,onlyKey){
 return ()=>(Object.freeze({getItem(key){
  if(key!==onlyKey)throw Error('Only the entitled receipt key may be read');
  return getStorage().getItem(key);
 }}));
}
export function readStageSixAdmission({enabled=false,origin,scope,getStorage}={}){
 if(!originOK(origin))return out('wrong-origin',{allowed:false});
 if(enabled!==true||!scopeOK(scope))return out('out-of-scope',{allowed:false});
 if(typeof getStorage!=='function')return out('unavailable',{allowed:false});
 const q=readStageFiveArmor({origin,getStorage:readFrom(getStorage,ARMOR_KEY)});
 return owned(q)?out('unlocked',{allowed:true}):out(q.status,{allowed:false});
}
export function readStageSixTuning({enabled=false,origin,scope,slotKey,getStorage}={}){
 if(!originOK(origin))return out('wrong-origin');
 if(enabled!==true||!scopeOK(scope)||!slotOK(slotKey))return out('out-of-scope');
 if(typeof getStorage!=='function')return unavailable();
 try{return view(inspect(getStorage(),slotKey));}catch{return unavailable();}
}

const adapters=new WeakMap();
// Only approved host integration can supply that origin's native LockManager; offline tests use an anonymous queue.
export function createStageSixLockAdapter({origin,lockName,locks}={}){
 if(!originOK(origin)||!slotOK(lockName)||typeof locks?.request!=='function')return null;
 const a=Object.freeze({origin,kind:'stage6-origin-shared-exclusive'});
 adapters.set(a,{origin,lockName,owner:locks,request:locks.request});return a;
}
async function underLock(a,origin,lockName,fn){
 const l=adapters.get(a);
 if(!l||l.origin!==origin||l.lockName!==lockName)return out('lock-unavailable');
 let calls=0,live=true,result,valid=false;
 const token=Object.freeze({});
 try{
  const ack=await Reflect.apply(l.request,l.owner,[lockName,{mode:'exclusive'},lease=>{
   if(!live||calls++!==0||lease?.name!==lockName||lease?.mode!=='exclusive')return null;
   valid=true;result=fn();return token;
  }]);
  return valid&&calls===1&&ack===token?out('locked',{result}):out('lock-unconfirmed');
 }catch{return out('lock-unavailable');}
 finally{live=false;}
}

function verifiedExit(before,reply,holder){
 const {frame:f,events,cleared}=reply??{};
 if(!holder||!isRun(holder.run)||holder.run.levelId!==B.stageId||before?.phase!=='exit'||before.exitOpen!==true||
  before.stageId!==B.stageId||before.roleId!==holder.roleId||before.grounded!==true||before.y!==0||before.platformY!==0||
  !Number.isFinite(before.x)||before.x>=B.exitX||before.bossHp!==0||cleared!==true||f?.phase!=='cleared'||
  f.stageId!==B.stageId||f.levelId!==B.stageId||f.roleId!==holder.roleId||!pos(f.attempt)||f.attempt!==before.attempt||
  !pos(f.tick)||f.tick!==before.tick+1||!pos(f.seq)||f.seq!==before.seq+1||f.lightIndex!==2||
  f.grounded!==true||f.y!==0||f.platformY!==0||f.exitX!==B.exitX||!Number.isFinite(f.x)||f.x<B.exitX||
  f.bossHp!==0||!pos(f.hp)||!Array.isArray(events)||events.length!==1)return null;
 const [e]=events;
 if(e.kind!=='lampLiftCleared'||e.stageId!==B.stageId||e.levelId!==B.stageId||e.roleId!==f.roleId||
  e.attempt!==f.attempt||e.tick!==f.tick||e.seq!==f.seq||e.lightIndex!==f.lightIndex||
  e.x!==f.x||e.y!==0||e.grounded!==true||e.exitX!==B.exitX)return null;
 return Object.freeze({holder,roleId:f.roleId,attempt:f.attempt,tick:f.tick,seq:f.seq});
}

export function openStageSixTuningSession({enabled=false,origin,scope,getStorage,slotKey,lockName,lockAdapter,roleId=0}={}){
 if(enabled!==true||!originOK(origin)||!scopeOK(scope)||!slotOK(slotKey)||!slotOK(lockName)||slotKey===lockName||
  typeof getStorage!=='function'||!roleOK(roleId))return null;
 const source=Object.freeze({enabled:true,origin,scope:LOCAL_TUNING_SCOPE,getStorage,slotKey});
 let phase='prepare',role=roleId,epoch=0,active=null,ticket=null,closed=false,award='none',choice='idle';
 let tuning=out('missing'),weapon=out('unneeded'),gate=out('unavailable',{allowed:false}),latest=null;
 let starting=null,choosing=null,saving=null;
 function observe(s){
  if(latest&&(s.status==='missing'||owned(s)&&(s.record.revision<latest.record.revision||
   s.record.revision===latest.record.revision&&s.raw!==latest.raw)))return out('stale');
  if(owned(s))latest=s;
  return s;
 }
 function peek(){
  try{return observe(inspect(getStorage(),slotKey));}catch{return unavailable();}
 }
 function readWeapon(){return readStageFourWeapon({origin,getStorage:readFrom(getStorage,WEAPON_KEY)});}
 function prepareRead(){
  gate=readStageSixAdmission(source);
  const s=gate.allowed?peek():unavailable();
  tuning=view(s);weapon=gate.allowed&&owned(s)?readWeapon():out('unneeded');
  return s;
 }
 function refresh(){
  if(!closed&&phase==='prepare'&&!starting&&!choosing)prepareRead();
  return getView();
 }
 function getView(){
  const ready=!closed&&phase==='prepare'&&gate.allowed&&!starting&&!choosing;
  return Object.freeze({phase,roleId:role,attemptKey:epoch,award,choice,admission:gate,
   tuning:owned(tuning)?(tuning.record.selectedEffect===null?'unselected':'selected'):(tuning.status==='missing'?'locked':'unknown'),
   confirmedTuning:tuning,selectedEffect:tuning.record?.selectedEffect??null,revision:tuning.record?.revision??null,
   weaponAvailable:owned(weapon),effective:active?.run.snapshot()?.tuningEffect??null,
   canStart:ready,canSelect:ready&&owned(weapon)&&owned(tuning),canRetrySave:!closed&&phase==='clear'&&!!ticket&&!saving});
 }
 function selectRole({trusted=false,roleId}={}){
  if(closed||trusted!==true||phase!=='prepare'||starting||choosing||!roleOK(roleId))return out('ineligible');
  role=roleId;epoch++;return out('selected');
 }
 function start({trusted=false}={}){
  if(closed||trusted!==true||phase!=='prepare'||starting||choosing||ticket)return Promise.resolve(out('ineligible'));
  const generation=++epoch,id=role;
  const applies=()=>!closed&&phase==='prepare'&&epoch===generation&&role===id;
  starting=(async()=>{
   const seen=prepareRead();if(!gate.allowed)return out('ineligible',{reason:gate.status});
   const weaponWasOwned=owned(weapon);
   const tuningSnapshot=createStageSixTuningSnapshot({scope:LOCAL_TUNING_SCOPE,roleId:id,attempt:1,confirmedTuning:tuning,confirmedWeapon:weapon});
   let run;
   try{run=await createRun({roleId:id,tuningSnapshot});}catch{return out('unavailable',{reason:'unverified-core'});}
   if(!applies())return out('ineligible');
   if(!isRun(run)||run.levelId!==B.stageId)return out('authority-inconsistent');
   const current=prepareRead();if(!gate.allowed)return out('ineligible',{reason:gate.status});
   if(current.status!==seen.status||current.raw!==seen.raw||weaponWasOwned!==owned(weapon))return out('stale');
   const frame=run.snapshot();
   if(frame?.stageId!==B.stageId||frame.roleId!==id||frame.tick!==0||frame.attempt!==1)return out('authority-inconsistent');
   active=Object.freeze({run,generation,roleId:id});phase='playing';choice='idle';award='none';
   return out('started',{frame});
  })().finally(()=>{starting=null;});
  return starting;
 }
 function eligible(t){
  if(!t||closed||phase!=='clear'||ticket!==t||active!==t.holder||active.generation!==epoch)return false;
  const f=active.run.snapshot();
  return f.phase==='cleared'&&f.roleId===t.roleId&&f.tick===t.tick&&f.seq===t.seq&&f.attempt===t.attempt;
 }
 function grant(t,canWrite){
  if(!eligible(t))return out('ineligible');
  gate=readStageSixAdmission(source);if(!gate.allowed)return out('pending-save',{reason:gate.status});
  let st;try{st=getStorage();}catch{return out('pending-save',{reason:'unavailable'});}
  const before=observe(inspect(st,slotKey));
  if(owned(before))return out('already-owned',{record:before.record});
  if(['invalid-record','unsupported-version'].includes(before.status))return out(before.status);
  if(before.status!=='missing')return out('pending-save',{reason:before.status});
  if(!canWrite)return out('pending-save',{reason:'lock-unavailable'});
  if(!eligible(t))return out('ineligible');
  try{st.setItem(slotKey,FIRST);}catch{return out('pending-save',{reason:'write-failed'});}
  const after=observe(inspect(st,slotKey));
  if(owned(after))return out(after.raw===FIRST?'saved':'already-owned',{record:after.record});
  if(['invalid-record','unsupported-version'].includes(after.status))return out(after.status);
  return out('pending-save',{reason:after.status==='missing'?'write-not-observed':after.status});
 }
 function settle(){
  if(!eligible(ticket))return Promise.resolve(out('ineligible'));
  if(saving)return saving;
  const t=ticket;award='saving';
  saving=(async()=>{
   const tx=await underLock(lockAdapter,origin,lockName,()=>grant(t,true));
   // Missing/uncertain locks can recognize already-persisted loot, never perform a new write or attribute it to this win.
   const reply=tx.status==='locked'?tx.result:grant(t,false);
   if(eligible(t)){
    if(reply.status==='saved'||reply.status==='already-owned'){
     tuning=out('owned',{record:reply.record});ticket=null;award=reply.status==='saved'?'saved-new':'already-owned';
    }else award=['invalid-record','unsupported-version'].includes(reply.status)?'record-unavailable':'pending-save';
   }
   return reply;
  })().finally(()=>{saving=null;});
  return saving;
 }
 function step(input={}){
  if(closed||phase!=='playing'||!active)return out('ineligible');
  const before=active.run.snapshot(),r=active.run.step({move:input?.move,attack:input?.attack===true});
  if(r.frame.phase==='failed')phase='defeat';
  if(r.frame.phase==='cleared'){
   phase='clear';ticket=verifiedExit(before,r,active);
   if(!ticket){award='record-unavailable';return out('authority-inconsistent',{...r,reward:null});}
   return out('stepped',{...r,reward:settle()});
  }
  return out('stepped',{...r,reward:null});
 }
 function control(method,{trusted=false}={}){
  if(closed||trusted!==true||phase!=='playing'||!active)return out('ineligible');
  return out('applied',active.run[method]());
 }
 function retrySave({trusted=false,attemptKey}={}){
  return trusted===true&&attemptKey===epoch?settle():Promise.resolve(out('ineligible'));
 }
 function prepareAgain({trusted=false}={}){
  if(closed||trusted!==true||!['clear','defeat'].includes(phase)||ticket||starting||choosing||saving)return out('ineligible');
  phase='prepare';epoch++;active=null;award='none';choice='idle';refresh();return out('prepared');
 }
 function selectEffect({trusted=false,selectedEffect,roleId,revision,attemptKey}={}){
  if(closed||trusted!==true||phase!=='prepare'||starting||choosing||roleId!==role||attemptKey!==epoch||
   !pos(revision)||!PICK.includes(selectedEffect))return Promise.resolve(out('ineligible'));
  if(!owned(tuning)||tuning.record.revision!==revision)return Promise.resolve(out('stale'));
  if(!owned(weapon))return Promise.resolve(out('missing-weapon'));
  const raw=encode(tuning.record),generation=epoch;choice='saving';
  const applies=()=>!closed&&phase==='prepare'&&role===roleId&&epoch===generation;
  choosing=(async()=>{
   let refreshTo=null,weaponNow=null;
   const tx=await underLock(lockAdapter,origin,lockName,()=>{
    if(!applies())return out('ineligible');
    gate=readStageSixAdmission(source);if(!gate.allowed)return out('ineligible',{reason:gate.status});
    let st;try{st=getStorage();}catch{return unavailable();}
    const current=observe(inspect(st,slotKey));if(!owned(current))return out(current.status);
    if(current.raw!==raw||current.record.revision!==revision){refreshTo=current;return out('stale');}
    weaponNow=readWeapon();if(!owned(weaponNow))return out('missing-weapon');
    const proposal=proposeStageSixTuningChoice({scope:LOCAL_TUNING_SCOPE,phase:'prepare',roleId,selectedEffect,
     confirmedTuning:view(current),confirmedWeapon:weaponNow});
    if(proposal?.status!=='proposed')return out(proposal?.status??'ineligible');
    const next=proposal.nextRecord;
    if(proposal.previousRevision!==revision||proposal.previousSelectedEffect!==current.record.selectedEffect||
     !isStageSixTuningRecord(next)||next.revision!==revision+1||next.selectedEffect!==selectedEffect||!applies())
     return out('authority-inconsistent');
    const nextRaw=encode(next);
    try{st.setItem(slotKey,nextRaw);}catch{return out('pending-save',{reason:'write-failed'});}
    const observed=observe(inspect(st,slotKey));
    if(owned(observed)&&observed.raw===nextRaw){refreshTo=observed;return out('saved',{record:observed.record});}
    if(owned(observed)&&observed.record.revision>next.revision){refreshTo=observed;return out('stale');}
    return out('pending-save',{reason:owned(observed)?'readback-different':observed.status});
   });
   const r=tx.status==='locked'?tx.result:out('pending-save',{reason:tx.status});
   if(applies()){
    if(tx.status==='locked'&&refreshTo)tuning=view(refreshTo);
    if(tx.status==='locked'&&weaponNow)weapon=weaponNow;
    choice=['saved','unchanged'].includes(r.status)?'idle':'unsaved';
   }
   return r;
  })().finally(()=>{choosing=null;});
  return choosing;
 }
 function dispose(){closed=true;epoch++;phase='closed';active=null;ticket=null;}
 refresh();
 return Object.freeze({getView,refresh,selectRole,start,step,snapshot:()=>active?.run.snapshot()??null,
  pause:x=>control('pause',x),resume:x=>control('resume',x),cancelInput:x=>control('cancelInput',x),
  prepareAgain,retrySave,selectEffect,dispose});
}
