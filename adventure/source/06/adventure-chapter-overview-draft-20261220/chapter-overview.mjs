// Unmounted read-only chapter model. Real game readers are injected by a trusted host, not by this UI.
export const CHAPTER_ORIGIN='http://127.0.0.1:41774';
export const ROLE_NAMES=Object.freeze(['噜噜','绒月','团团','绯绯','年糕','冰宝','小满','凛风']);
const F='pet-fighters.adventure.progression:windbell-local-v1',
 R='pet-fighters.adventure.ridge:v1',W='pet-fighters.adventure.workshop:v1',
 G='pet-fighters.adventure.stage4.weapon:v1',A='pet-fighters.adventure.stage5.armor:v1',
 T='pet-fighters.adventure.stage6.tuning:private-journey-v1';
const step=(id,title,path,asset,usage,required)=>Object.freeze({id,title,path,asset,usage,required});
export const CHAPTERS=Object.freeze([
 step(1,'风铃渡口','/adventure/level/','青芽护符','装备后可用回春恢复生命，每次尝试一次。',''),
 step(2,'灯笼山脊','/adventure/ridge/','护风扣','装备后减轻本关首次阵风的击退，仍扣 1 格生命。','先保存风铃渡口的通关记录。'),
 step(3,'松钟工坊','/adventure/workshop/','回响齿片','通行凭证，不消耗，也不需要装备。','先保存灯笼山脊的护风扣。'),
 step(4,'双印机坪','/adventure/dual-seal-yard/?fourJourney=1','回榫武具','装备后仅在双印机坪生效，露榫时多 0.10 秒出手，不加伤害。','需要已保存的护风扣和回响齿片。'),
 step(5,'铜栈雨廊','/adventure/copper-rain-corridor/?fiveJourney=1','折棱护甲','装备后挡住本关第一次积水扣血，仍会退回干檐。','先保存双印机坪的回榫武具，不必装备。'),
 step(6,'悬灯升台','/adventure/suspended-lamp-lift/?sixJourney=1','回榫武具调校资格','只用于悬灯升台，选项确认后下局生效。','先保存铜栈雨廊的折棱护甲，不必装备。')
]);
const no=Object.freeze({status:'unavailable',allowed:false});
const lockStatus=new Set(['missing','uncleared','ridge-clear-not-saved','workshop-clear-not-saved']);
const okRole=n=>Number.isSafeInteger(n)&&n>=0&&n<ROLE_NAMES.length;
const permitted=s=>s?.allowed===true&&s.status==='unlocked';
const readRole=(c,pick)=>okRole(c.roleId)?c.roleId:(okRole(pick)?pick:null);
const isPositive=n=>Number.isSafeInteger(n)&&n>0;
const idOK=n=>Number.isSafeInteger(n)&&n>=1&&n<=CHAPTERS.length;
const isLocal=c=>c?.enabled===true&&c.origin===CHAPTER_ORIGIN&&c.mode==='story'&&
 c.transport==='local'&&c.ranked===false&&c.seat===0;
const actualScope=stageId=>Object.freeze({stageId,mode:'story',transport:'local',ranked:false,seat:0});
export const CHAPTER_ARMOR_SCOPE=actualScope('copper-rain-corridor');
export const CHAPTER_TUNING_SCOPE=actualScope('suspended-lamp-lift');
const unavailable=()=>Object.freeze({status:'out-of-scope',roleId:null,roleName:null,roleFixed:false,
 pendingStage:null,suggested:null,cards:Object.freeze([])});
const own=(s,name,key)=>s?.status==='owned'&&s.owned===true&&s[key]===name;
const record=(s,id)=>s?.status==='owned'&&s.record?.itemId===id&&isPositive(s.record.revision)&&
 (s.record.equippedRoleId===null||okRole(s.record.equippedRoleId))?s.record:null;
const unknown=(status)=>Object.freeze({state:status??'unknown',detail:null,stamp:null});
const owned=(detail,stamp=null)=>Object.freeze({state:'confirmed',detail,stamp});
const observed=(v,miss)=>unknown(miss.includes(v?.status)?'not-confirmed':'unknown');
const versioned=(r)=>Object.freeze({revision:r.revision,value:r.equippedRoleId??null});
const gearState=r=>r.equippedRoleId===null?'未装备':'已装备给'+ROLE_NAMES[r.equippedRoleId];
const pinShape=fn=>{try{return fn()??no;}catch{return no;}};
function readPorts(storageFactory){
 let loaded=false,storage=null;
 const seen=new Map();
 return (...allow)=>()=>Object.freeze({getItem(key){
  if(!allow.includes(key))throw Error('Read not authorized for this chapter');
  if(!seen.has(key)){
   if(!loaded){loaded=true;try{storage=storageFactory();}catch{}}
   try{seen.set(key,{ok:true,value:storage.getItem(key)});}catch{seen.set(key,{ok:false});}
  }
  const v=seen.get(key);
  if(!v.ok)throw Error('Chapter receipt unavailable');
  return v.value;
 }});
}
function authority(approved,ports){
 const source=(...keys)=>({origin:CHAPTER_ORIGIN,getStorage:ports(...keys)});
 const basic=(name,...keys)=>pinShape(()=>approved[name](source(...keys)));
 const get=(name,...keys)=>pinShape(()=>approved[name](ports(...keys)));
 const first=()=>basic('readRidgeGate',F),next=()=>basic('readWorkshopGate',R),yard=()=>basic('readYardAdmission',R,W);
 const rain=()=>pinShape(()=>approved.readStageFiveAdmission({...source(G),enabled:true,scope:CHAPTER_ARMOR_SCOPE}));
 const lift=()=>pinShape(()=>approved.readStageSixAdmission({...source(A),enabled:true,scope:CHAPTER_TUNING_SCOPE}));
 const g=()=>basic('readStageFourWeapon',G),a=()=>basic('readStageFiveArmor',A);
 function gate(chapter){
  if(chapter===1)return {state:'open',stamp:null};
  const raw=[first,next,yard,rain,lift][chapter-2]();
  if(!permitted(raw))return {state:lockStatus.has(raw.status)?'locked':'unknown',stamp:null};
  // In addition to current legal admission, reject an older/same-conflicting receipt on click.
  const carried=chapter===5?record(g(),'return-joint-weapon'):
   chapter===6?record(a(),'folded-rib-armor'):null;
  if((chapter===5||chapter===6)&&!carried)return {state:'unknown',stamp:null};
  return {state:'open',stamp:carried?versioned(carried):null};
 }
 function history(chapter,gateState){
  if(chapter===1){
   const f=first();return permitted(f)&&isPositive(f.savedRevision)?
    owned(f.equipped===true?'已装备':'未装备'):observed(f,['missing','uncleared']);
  }
  if(chapter===2){const r=get('readRidgeReward',R);return own(r,'windbox-brace','itemId')?owned('已保存'):observed(r,['not-owned']);}
  if(chapter===3){const w=get('readWorkshopMaterial',W);return own(w,'echo-cog-fragment','materialId')?owned('已保存'):observed(w,['not-owned']);}
  if(chapter===4||chapter===5){
   const q=chapter===4?g():a(),r=record(q,chapter===4?'return-joint-weapon':'folded-rib-armor');
   return r?owned(gearState(r)):observed(q,['missing']);
  }
  // Confirm tuning history only on the actual journey while the current sixth gate is legal.
  // The standalone preview slot is never allowed, even when an old preview has a real selection.
  if(gateState!=='open')return unknown('not-checked');
  const t=pinShape(()=>approved.readStageSixTuning({...source(T),enabled:true,scope:CHAPTER_TUNING_SCOPE,slotKey:T}));
  const e=t.record?.selectedEffect;
  return t.status==='owned'&&t.record?.unlockId==='return-joint-tuning'&&isPositive(t.record?.revision)&&
   (e===null||e==='hold-window'||e==='quick-dock')?owned(e===null?'未选择调校':'已选'+(e==='hold-window'?'留窗':'疾回')+' · 只在下局核准后生效'):
   observed(t,['missing']);
 }
 return Object.freeze({gate,history});
}
const outdated=(a,b)=>!!a&&(!b||b.revision<a.revision||(b.revision===a.revision&&b.value!==a.value));
function recommended(rows,prior){
 const safeSuggestion=x=>x.entry==='open'&&['confirmed','not-confirmed'].includes(x.history);
 const last=rows.find(x=>x.id===prior&&safeSuggestion(x));
 if(last){
  if(last.history==='confirmed'){
   const next=rows.find(x=>x.id===prior+1&&safeSuggestion(x));
   if(next)return next.id;
  }
  return last.id;
 }
 return [...rows].reverse().find(safeSuggestion)?.id??null;
}

export function createChapterOverviewReader({readContext,getStorage,readers={}}={}){
 if(typeof readContext!=='function'||typeof getStorage!=='function')throw new TypeError('Approved host is required');
 const approved=Object.freeze({...readers}),accepted=new WeakMap(),permits=new WeakMap();
 function read(chosenRole=null){
  const c=pinShape(readContext);
  if(!isLocal(c))return unavailable();
  const list=c.journey===true?CHAPTERS:CHAPTERS.slice(0,3);
  if(c.pendingStage!=null&&!list.some(x=>x.id===c.pendingStage))return unavailable();
  const pendingStage=c.pendingStage??null;
  const currentRole=readRole(c,chosenRole),real=authority(approved,readPorts(getStorage));
  const resolved=list.map(ch=>{
   const gate=real.gate(ch.id),hist=real.history(ch.id,gate.state);
   const item=hist.state==='confirmed'?Object.freeze({name:ch.asset,detail:hist.detail,usage:ch.usage}):null;
   return {row:Object.freeze({id:ch.id,title:ch.title,entry:gate.state,reason:gate.state==='locked'?ch.required:null,
    history:hist.state,item}),stamp:gate.stamp};
  });
  const cards=Object.freeze(resolved.map(x=>x.row));
  const view=Object.freeze({status:'ready',roleId:currentRole,roleName:ROLE_NAMES[currentRole]??null,roleFixed:okRole(c.roleId),
   pendingStage,suggested:pendingStage===null?recommended(cards,c.interruptedStage):null,cards});
  accepted.set(view,resolved);return view;
 }
 function prepare(view,id){
  if(!idOK(id)||!okRole(view?.roleId)||view.pendingStage!==null||!accepted.has(view))return null;
  const item=accepted.get(view).find(x=>x.row.id===id&&x.row.entry==='open');
  if(!item)return null;
  const token=Object.freeze({chapter:id,roleId:view.roleId});
  permits.set(token,item.stamp);return token;
 }
 function recheck(token,chosenRole=null){
  if(!permits.has(token))return Object.freeze({status:'blocked'});
  const prior=permits.get(token);permits.delete(token);
  const live=pinShape(readContext),chapter=token.chapter;
  if(!isLocal(live)||!idOK(chapter)||(chapter>3&&live.journey!==true)||live.pendingStage!=null||
     token.roleId!==readRole(live,chosenRole))return Object.freeze({status:'blocked'});
  const gate=authority(approved,readPorts(getStorage)).gate(chapter);
  if(gate.state!=='open'||outdated(prior,gate.stamp))return Object.freeze({status:'blocked'});
  return Object.freeze({status:'allowed',href:CHAPTERS[chapter-1].path+'#role='+token.roleId});
 }
 return Object.freeze({read,prepare,recheck});
}
