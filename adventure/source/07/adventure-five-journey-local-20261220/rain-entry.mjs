// Fourth-to-fifth continuation only. No game advancement, equipment, experience or storage setters.
export const LOCAL_ORIGIN="http://127.0.0.1:41774";
export const RAIN_ENTRY="/adventure/copper-rain-corridor/", RAIN_QUERY="?fiveJourney=1";
export const FOURTH_KEY="pet-fighters.adventure.stage4.weapon:v1";
const YARD="dual-seal-yard",EXIT_X=228;
const roles=n=>Number.isInteger(n)&&n>=0&&n<=7;
const seq=n=>Number.isSafeInteger(n)&&n>0;
const fresh=new WeakSet(),saved=new Set(["saved-new","already-owned"]);
export const rainHref=id=>roles(id)?RAIN_ENTRY+RAIN_QUERY+"#role="+id:null;
const deny=status=>Object.freeze({allowed:false,status});

export function witnessRainHandoff({before,result,attemptKey}={}){
 const f=result?.frame;
 if(!before||result?.status!=="stepped"||result.cleared!==true||before.phase!=="exit"||!f||
  f.phase!=="cleared"||f.stageId!==YARD||f.levelId!==YARD||before.levelId!==YARD||
  !roles(f.roleId)||f.roleId!==before.roleId||!seq(f.attempt)||f.attempt!==before.attempt||
  !seq(f.tick)||f.tick!==before.tick+1||!seq(f.seq)||f.seq!==before.seq+1||!seq(attemptKey)||
  f.grounded!==true||f.y!==0||f.bossHp!==0||!Number.isFinite(f.x)||f.x<EXIT_X||f.exitX!==EXIT_X||
  !Array.isArray(result.events)||result.events.length!==1)return null;
 const [e]=result.events;
 if(e?.kind!=="yardCleared"||e.levelId!==YARD||e.roleId!==f.roleId||e.attempt!==f.attempt||
  e.tick!==f.tick||e.seq!==f.seq||e.x!==f.x||e.exitX!==EXIT_X||e.grounded!==true)return null;
 const token=Object.freeze({attemptKey,frame:f});fresh.add(token);return token;
}

export function readRainContinuation({source,roleId,here=false,projection,frame,witness,readStageFourWeapon}={}){
 if(source?.origin!==LOCAL_ORIGIN||here!==true||!roles(roleId))return deny("out-of-scope");
 if(!fresh.has(witness)||frame!==witness.frame||frame.roleId!==roleId||
  projection?.roleId!==roleId||projection.attemptKey!==witness.attemptKey||projection.phase!=="clear"||
  !saved.has(projection.award))return deny("not-a-confirmed-exit");
 const previous=projection.confirmedGear?.status==="owned"?projection.confirmedGear.record:null;
 if(!previous||!seq(previous.revision)||typeof source.getStorage!=="function"||typeof readStageFourWeapon!=="function")
  return deny("missing-confirmed-receipt");
 const onlyFourth=()=>Object.freeze({getItem(key){
  if(key!==FOURTH_KEY)throw new Error("Only the earlier weapon receipt may be read here");
  return source.getStorage().getItem(key);
 }});
 try{
  const loot=readStageFourWeapon({origin:source.origin,getStorage:onlyFourth});
  if(loot?.status!=="owned"||!loot.record||!seq(loot.record.revision)||
   loot.record.revision<previous.revision||(loot.record.revision===previous.revision&&loot.record.equippedRoleId!==previous.equippedRoleId))
   return deny("weapon-no-longer-confirmed");
  return Object.freeze({allowed:true,status:"continued",href:rainHref(roleId)});
 }catch{return deny("weapon-no-longer-confirmed");}
}

export function mountRainContinuation(place,{read,notice}={}){
 if(!place?.ownerDocument||typeof read!=="function")throw new TypeError("Expected a verified stage result mount");
 const a=place.ownerDocument.createElement("a"),validLinks=new Set(Array.from({length:8},(_,i)=>rainHref(i)));
 a.id="enter-copper-rain-corridor";a.className="five-journey-continue";a.textContent="进入《铜栈雨廊》";
 place.append(a);let closed=false;
 function refresh(){
  let safe=null;
  if(!closed)try{safe=read();}catch{}
  const show=safe?.allowed===true&&validLinks.has(safe.href);
  a.hidden=!show;a.inert=!show;place.hidden=!show;place.inert=!show;
  if(show){if(a.getAttribute("href")!==safe.href)a.setAttribute("href",safe.href);}
  else a.removeAttribute("href");
  return show;
 }
 function trusted(e){
  if(e.isTrusted!==true||(e.button!==undefined&&e.button!==0)||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey){
   e.preventDefault();return;
  }
  if(!refresh()){
   e.preventDefault();
   if(typeof notice==="function")notice("未能确认回榫武具的保存记录，请留在本页核对。");
  }
 }
 const noAux=e=>e.preventDefault();
 a.addEventListener("click",trusted);a.addEventListener("auxclick",noAux);refresh();
 return Object.freeze({refresh,dispose(){
  if(closed)return;closed=true;refresh();
  a.removeEventListener("click",trusted);a.removeEventListener("auxclick",noAux);a.remove();
 }});
}
