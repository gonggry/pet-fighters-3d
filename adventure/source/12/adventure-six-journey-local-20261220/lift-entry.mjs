// Read-only transition after one actual Fifth clear. No progression, equipment, or store mutation.
export const ORIGIN="http://127.0.0.1:41774", LIFT_ENTRY="/adventure/suspended-lamp-lift/", LIFT_QUERY="?sixJourney=1";
export const FIFTH_KEY="pet-fighters.adventure.stage5.armor:v1";
const rain="copper-rain-corridor",exitX=414,tickets=new WeakSet(),eligibleAwards=new Set(["saved-new","already-owned"]);
const role=n=>Number.isInteger(n)&&n>=0&&n<=7;
const pos=n=>Number.isSafeInteger(n)&&n>0;
const reject=status=>Object.freeze({allowed:false,status});
export const liftHref=id=>role(id)?LIFT_ENTRY+LIFT_QUERY+"#role="+id:null;
export function witnessLiftHandoff({before,output,attemptKey}={}){
 const f=output?.frame;
 if(!before||before.phase!=="exit"||before.stageId!==rain||before.levelId!==rain||before.segment!==2||
  before.exitOpen!==true||before.grounded!==true||before.y!==0||before.bossHp!==0||!Number.isFinite(before.x)||before.x>=exitX||
  output?.status!=="stepped"||output.cleared!==true||f?.phase!=="cleared"||f.stageId!==rain||f.levelId!==rain||
  f.segment!==2||f.cycleId!==before.cycleId||!role(f.roleId)||f.roleId!==before.roleId||
  !pos(f.attempt)||f.attempt!==before.attempt||!pos(f.tick)||f.tick!==before.tick+1||!pos(f.seq)||f.seq!==before.seq+1||
  !pos(attemptKey)||f.bossHp!==0||!pos(f.hp)||f.grounded!==true||f.y!==0||f.exitX!==exitX||!Number.isFinite(f.x)||f.x<exitX||
  !Array.isArray(output.events)||output.events.length!==1)return null;
 const [e]=output.events;
 if(e?.kind!=="rainCorridorCleared"||e.stageId!==rain||e.levelId!==rain||e.roleId!==f.roleId||e.segment!==2||
  e.cycleId!==f.cycleId||e.attempt!==f.attempt||e.tick!==f.tick||e.seq!==f.seq||e.grounded!==true||e.exitX!==exitX||e.x!==f.x)
  return null;
 const witness=Object.freeze({frame:f,attemptKey});tickets.add(witness);return witness;
}
export function readLiftContinuation({source,here=false,roleId,frame,witness,projection,readStageFiveArmor}={}){
 if(source?.origin!==ORIGIN||here!==true||!role(roleId))return reject("out-of-scope");
 if(!tickets.has(witness)||frame!==witness.frame||frame.roleId!==roleId||
  projection?.roleId!==roleId||projection.attemptKey!==witness.attemptKey||projection.phase!=="clear"||
  !eligibleAwards.has(projection.award))return reject("not-a-confirmed-exit");
 const prior=projection.confirmedArmor?.status==="owned"?projection.confirmedArmor.record:null;
 if(!prior||!pos(prior.revision)||typeof source.getStorage!=="function"||typeof readStageFiveArmor!=="function")
  return reject("missing-confirmed-receipt");
 const onlyArmor=()=>Object.freeze({getItem(k){
  if(k!==FIFTH_KEY)throw Error("Continue may read only the fifth-stage receipt");
  return source.getStorage().getItem(k);
 }});
 try{
  const current=readStageFiveArmor({origin:source.origin,getStorage:onlyArmor});
  if(current?.status!=="owned"||!current.record||!pos(current.record.revision)||
   current.record.revision<prior.revision||current.record.revision===prior.revision&&current.record.equippedRoleId!==prior.equippedRoleId)
   return reject("armor-no-longer-confirmed");
  return Object.freeze({allowed:true,status:"continued",href:liftHref(roleId)});
 }catch{return reject("armor-no-longer-confirmed");}
}
export function mountLiftContinuation(place,{read,notice}={}){
 if(!place?.ownerDocument||typeof read!=="function")throw new TypeError("Expected an authoritative Fifth result mount");
 const a=place.ownerDocument.createElement("a"),eligible=new Set(Array.from({length:8},(_,i)=>liftHref(i)));
 a.id="enter-suspended-lamp-lift";a.className="six-journey-continue";a.textContent="进入《悬灯升台》";
 place.append(a);let closed=false;
 function refresh(){
  let ready=null;if(!closed)try{ready=read();}catch{}
  const allow=ready?.allowed===true&&eligible.has(ready.href);
  a.hidden=!allow;a.inert=!allow;place.hidden=!allow;place.inert=!allow;
  if(allow){if(a.getAttribute("href")!==ready.href)a.setAttribute("href",ready.href);}
  else a.removeAttribute("href");
  return allow;
 }
 function activate(e){
  if(e.isTrusted!==true||(e.button!==undefined&&e.button!==0)||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey){e.preventDefault();return;}
  if(!refresh()){
   e.preventDefault();if(typeof notice==="function")notice("未能确认折棱护甲的保存记录，请留在本页核对。");
  }
 }
 const rejectMiddle=e=>e.preventDefault();
 a.addEventListener("click",activate);a.addEventListener("auxclick",rejectMiddle);refresh();
 return Object.freeze({refresh,dispose(){if(closed)return;closed=true;refresh();
  a.removeEventListener("click",activate);a.removeEventListener("auxclick",rejectMiddle);a.remove();
 }});
}
