// Read-only departure from a confirmed real sixth-stage result, not an admission to a new stage.
export const PICKER='/adventure/chapters/?chapterOverview=1';
export const CHAPTER_RETURN_ID='return-to-chapter-picker';
const ORIGIN='http://127.0.0.1:41774',STAGE='suspended-lamp-lift',KEY='pet-fighters.adventure.stage6.tuning:private-journey-v1';
const A5='pet-fighters.adventure.stage5.armor:v1',EXIT=228;
const verified=new WeakSet(),awards=new Set(['saved-new','already-owned']);
const role=n=>Number.isSafeInteger(n)&&n>=0&&n<=7;
const pos=n=>Number.isSafeInteger(n)&&n>0;
const activeStage=f=>f?.stageId===STAGE&&f.levelId===STAGE;
const ground=f=>f?.grounded===true&&f.y===0&&f.platformY===0;
const blocked=Object.freeze({allowed:false,href:null});
const allowed=Object.freeze({allowed:true,href:PICKER});

export function witnessChapterReturn({before,output,attemptKey}={}){
 const f=output?.frame,events=output?.events;
 if(!pos(attemptKey)||output?.status!=='stepped'||output.cleared!==true||typeof output.reward?.then!=='function'||
    !activeStage(before)||before.phase!=='exit'||before.exitOpen!==true||!ground(before)||before.bossHp!==0||
    !Number.isFinite(before.x)||before.x>=EXIT||!activeStage(f)||f.phase!=='cleared'||f.exitOpen!==true||
    !ground(f)||f.exitX!==EXIT||!Number.isFinite(f.x)||f.x<EXIT||f.bossHp!==0||f.lightIndex!==2||!pos(f.hp)||
    !role(f.roleId)||f.roleId!==before.roleId||!pos(f.attempt)||f.attempt!==before.attempt||!pos(f.tick)||f.tick!==before.tick+1||
    !pos(f.seq)||f.seq!==before.seq+1||!Array.isArray(events)||events.length!==1)return null;
 const e=events[0];
 if(e?.kind!=='lampLiftCleared'||!activeStage(e)||e.roleId!==f.roleId||e.attempt!==f.attempt||e.tick!==f.tick||
    e.seq!==f.seq||e.lightIndex!==f.lightIndex||e.x!==f.x||e.y!==f.y||e.grounded!==true||e.exitX!==f.exitX)return null;
 const ticket=Object.freeze({frame:f,roleId:f.roleId,attemptKey});
 verified.add(ticket);return ticket;
}
function record(s){
 const r=s?.record;
 return s?.status==='owned'&&r?.version===1&&r.stageId===STAGE&&r.unlockId==='return-joint-tuning'&&pos(r.revision)&&
  (r.revision===1?r.selectedEffect===null:r.selectedEffect==='hold-window'||r.selectedEffect==='quick-dock')?r:null;
}
export function readChapterReturn({source,inScope=false,roleId,frame,witness,host,confirmed=false,readStageSixAdmission,readStageSixTuning}={}){
 if(inScope!==true||source?.enabled!==true||source.origin!==ORIGIN||source.slotKey!==KEY||source.roleId!==roleId||
    source.scope?.stageId!==STAGE||source.scope.mode!=='story'||source.scope.transport!=='local'||
    source.scope.ranked!==false||source.scope.seat!==0||typeof source.getStorage!=='function'||!role(roleId)||
    !verified.has(witness)||witness.frame!==frame||witness.roleId!==roleId||witness.attemptKey!==host?.attemptKey||
    host.phase!=='clear'||host.roleId!==roleId||host.canRetrySave!==false||confirmed!==true||!awards.has(host.award)||
    typeof readStageSixAdmission!=='function'||typeof readStageSixTuning!=='function')return blocked;
 const saved=record(host.confirmedTuning);
 if(!saved)return blocked;
 let actual=null;
 const readSource=key=>Object.freeze({enabled:true,origin:ORIGIN,scope:source.scope,slotKey:KEY,getStorage(){
  return Object.freeze({getItem(k){
   if(k!==key)throw Error('Not a required chapter-return receipt');
   actual??=source.getStorage();return actual.getItem(k);
  }});
 }});
 try{
  const entrance=readStageSixAdmission(readSource(A5));
  if(entrance?.status!=='unlocked'||entrance.allowed!==true)return blocked;
  const next=record(readStageSixTuning(readSource(KEY)));
  if(!next||next.revision<saved.revision||next.revision===saved.revision&&next.selectedEffect!==saved.selectedEffect)return blocked;
  return allowed;
 }catch{return blocked;}
}

export function mountChapterReturn(place,{read,notice}={}){
 if(!place?.ownerDocument||typeof read!=='function')throw new TypeError('Expected a local result destination');
 const a=place.ownerDocument.createElement('a');
 a.id=CHAPTER_RETURN_ID;a.className='sl6-button';a.textContent='返回章节换角色';a.hidden=true;a.inert=true;place.append(a);
 let ended=false;
 function refresh(){
  let result=null;
  if(!ended)try{result=read();}catch{}
  const ok=result?.allowed===true&&result.href===PICKER;
  if(ok)a.setAttribute('href',PICKER);else a.removeAttribute('href');
  a.hidden=!ok;a.inert=!ok;return ok;
 }
 function click(e){
  if(e.isTrusted!==true||e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||a.hidden||a.inert){
   e.preventDefault();return;
  }
  if(!refresh()){
   e.preventDefault();
   if(typeof notice==='function')notice('暂不能再次确认本次保存；请留在当前结果页核对。');
  }
 }
 const block=e=>e.preventDefault();
 a.addEventListener('click',click);a.addEventListener('auxclick',block);
 // A context menu could bypass the immediate reread by opening a copied href in a different tab.
 a.addEventListener('contextmenu',block);
 return Object.freeze({refresh,dispose(){
  if(ended)return;ended=true;refresh();a.removeEventListener('click',click);
  a.removeEventListener('auxclick',block);a.removeEventListener('contextmenu',block);a.remove();
 }});
}
