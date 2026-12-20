import {readRidgeGate} from './ridge-gate.mjs';
import {readRidgeReward,RIDGE_SAVE_KEY} from './ridge-settlement.mjs';
import {readRidgeEquipment,setRidgeEquipment,RIDGE_EQUIPMENT_KEY} from './ridge-equipment.mjs';
import {SAVE_PREFIX} from '/adventure/progression/index.mjs';
import {WINDBELL_GROWTH_SLOT} from '/adventure/progression/windbell-host.mjs';

export const RIDGE_PREP_ORIGIN='http://127.0.0.1:41774';
export const RIDGE_PREP_ENTRY='/adventure/ridge/';
export const RIDGE_PREP_QUERY='?ridgeGearPrepare=1';
export const RIDGE_PREP_LOCK='pet-fighters.adventure.ridge.equipment-write:v1';

const keys=new Set([SAVE_PREFIX+WINDBELL_GROWTH_SLOT,RIDGE_SAVE_KEY,RIDGE_EQUIPMENT_KEY]);
const roleOk=id=>Number.isInteger(id)&&id>=0&&id<=7;
const serial=n=>Number.isSafeInteger(n)&&n>=1;
const result=(status,view=null)=>Object.freeze({status,view});

export function createRidgePrepBraceAuthority({win,button,readContext}={}){
 const doc=win?.document,views=new WeakMap(),events=new WeakSet();
 let disposed=false,busy=false,unconfirmedWrite=false;
 if(!doc||typeof readContext!=='function'||typeof win.HTMLButtonElement!=='function'||
    !(button instanceof win.HTMLButtonElement)||button.ownerDocument!==doc)throw new TypeError('Expected the live Ridge gear button');

 function current(){
  try{
   const loc=win.location;
   if(disposed||loc.origin!==RIDGE_PREP_ORIGIN||loc.pathname!==RIDGE_PREP_ENTRY||loc.search!==RIDGE_PREP_QUERY||
      button.isConnected!==true||doc.getElementById('ridge-brace-toggle')!==button)return null;
   const {mode,roleId,originalReady,rewardPending,owner,frame}=readContext();
   if(!roleOk(roleId)||loc.hash!=='#role='+roleId||originalReady!==true||rewardPending!==false||
      owner?.levelId!=='lantern-ridge'||frame?.levelId!=='lantern-ridge'||
      !serial(frame.attempt)||owner.attempt!==frame.attempt)return null;
   const phase=mode==='ready'&&frame.segment==='ridge'&&frame.phase==='route'&&frame.tick===0?'prepare':
     mode==='ended'&&frame.phase==='cleared'&&frame.segment==='arena'&&frame.grounded===true&&frame.bossHp===0&&serial(frame.tick)?'settled':null;
   return !phase?null:{phase,roleId,owner,attempt:frame.attempt,tick:frame.tick};
  }catch{return null;}
 }
 const same=(a,b)=>!!a&&!!b&&a.phase===b.phase&&a.roleId===b.roleId&&
  a.owner===b.owner&&a.attempt===b.attempt&&a.tick===b.tick;
 function focused(){try{return doc.hidden===false&&doc.hasFocus()===true;}catch{return false;}}
 function lockedPort(){
  try{
   const manager=win.navigator?.locks,kind=win.LockManager,request=kind?.prototype?.request;
   return typeof kind==='function'&&manager instanceof kind&&typeof request==='function'?{manager,request}:null;
  }catch{return null;}
 }
 function storage(canWrite=false){
  return ()=>{
   const host=win.localStorage;
   const read={getItem(key){if(!keys.has(key))throw Error('Not a Ridge receipt or preference');return host.getItem(key);}};
   if(canWrite)read.setItem=(key,value)=>{
    if(key!==RIDGE_EQUIPMENT_KEY)throw Error('Only the legacy Ridge gear preference may be written');
    host.setItem(key,value);
   };
   return Object.freeze(read);
  };
 }
 function stageOne(){
  return readRidgeGate({origin:RIDGE_PREP_ORIGIN,getStorage:storage()}).allowed===true;
 }
 function viewFor(here,availability,{owned=false,equipped=null,recheck=false}={}){
  const phase=here?.phase??null,confirmedEquipped=typeof equipped==='boolean'?equipped:null;
  const canToggle=!!here&&!busy&&owned&&confirmedEquipped!==null&&availability==='ready';
  const view=Object.freeze({phase,owned,confirmedEquipped,busy,canToggle,
   canRecheck:!!here&&!busy&&recheck&&focused(),availability});
  if(here)views.set(view,here);
  return view;
 }
 function project(here,{rechecking=false}={}){
  if(!here)return viewFor(null,'out-of-scope');
  if(!stageOne())return viewFor(here,'entry-locked');
  if(unconfirmedWrite&&!rechecking){
   const award=readRidgeReward(storage());
   return award.status==='owned'?viewFor(here,busy?'busy':'unsaved',{owned:true,recheck:true}):
    viewFor(here,award.status==='invalid-record'?'invalid-reward':award.status);
  }
  const original=readRidgeEquipment(storage()),owned=original.owned===true;
  if(original.status!=='ready'||!owned||typeof original.equipped!=='boolean')
   return viewFor(here,original.status,{owned,recheck:owned&&['unavailable','invalid-preference'].includes(original.status)});
  if(rechecking)unconfirmedWrite=false;
  const availability=busy?'busy':!lockedPort()?'missing-lock':!focused()?'unfocused':'ready';
  return viewFor(here,availability,{owned,equipped:original.equipped});
 }
 const read=()=>project(current());

 function clickAllowed(event){
  try{
   if(!event||events.has(event)||event.type!=='click'||event.isTrusted!==true||
      event.currentTarget!==button||button.disabled!==false||!focused())return false;
   if(event.button!==0||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return false;
   // Native event method validates its receiver and the button's live dispatch path.
   const path=Reflect.apply(win.Event.prototype.composedPath,event,[]);
   if(!path.includes(button))return false;
   events.add(event);return true;
  }catch{return false;}
 }

 async function requestToggle(event,observed){
  if(!clickAllowed(event))return result('untrusted');
  if(busy)return result('busy',read());
  const seen=views.get(observed),here=current();
  if(!same(seen,here))return result('stale',read());
  if(unconfirmedWrite||observed.canToggle!==true)return result(observed.availability==='missing-lock'?'missing-lock':'blocked',read());
  const handle=lockedPort();
  if(!handle)return result('missing-lock',read());
  busy=true;
  let status='blocked',writeStarted=false;
  try{
   status=await Reflect.apply(handle.request,handle.manager,[RIDGE_PREP_LOCK,{mode:'exclusive',ifAvailable:true},lease=>{
    if(lease==null)return 'busy';
    if(lease.name!==RIDGE_PREP_LOCK||lease.mode!=='exclusive')return 'blocked';
    if(!same(seen,current())||!focused())return 'stale';
    if(!stageOne())return 'blocked';
    const before=readRidgeEquipment(storage());
    if(before.status!=='ready'||before.owned!==true||typeof before.equipped!=='boolean')return 'blocked';
    if(before.equipped!==observed.confirmedEquipped)return 'stale';
    // Only the well-established R/P implementation owns preference serialization and read-back.
    const want=!before.equipped;
    writeStarted=true;
    const out=setRidgeEquipment(storage(true),want);
    if(out.status==='ready'&&out.owned===true&&out.equipped===want){
     const after=readRidgeEquipment(storage());
     if(after.status==='ready'&&after.owned===true&&after.equipped===want)return 'saved';
    }
    if(out.status==='not-owned'||out.status==='invalid-reward'||out.status==='invalid-preference')return 'blocked';
    unconfirmedWrite=true;return 'unsaved';
   }]);
  }catch{
   if(writeStarted)unconfirmedWrite=true;
   status=unconfirmedWrite?'unsaved':'missing-lock';
  }
  finally{busy=false;}
  return result(status,read());
 }

 function requestRecheck(event,observed){
  if(!clickAllowed(event))return result('untrusted');
  if(busy)return result('busy',read());
  const here=current(),seen=views.get(observed);
  if(!same(seen,here))return result('stale',read());
  if(observed.canRecheck!==true)return result('blocked',read());
  const v=project(here,{rechecking:true});
  if(unconfirmedWrite&&v.owned&&v.confirmedEquipped===null)return result('unsaved',read());
  return result(v.confirmedEquipped!==null?'rechecked':'blocked',v);
 }

 return Object.freeze({read,requestToggle,requestRecheck,dispose(){disposed=true;}});
}
