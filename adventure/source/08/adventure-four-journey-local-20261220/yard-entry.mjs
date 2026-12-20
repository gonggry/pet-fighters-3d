// Presentation-side continuation only; no store setter, XP, item creation or simulation.
export const LOCAL_ORIGIN="http://127.0.0.1:41774";
export const YARD_ENTRY="/adventure/dual-seal-yard/",YARD_QUERY="?fourJourney=1";
const R="pet-fighters.adventure.ridge:v1",W="pet-fighters.adventure.workshop:v1";
export const validRole=id=>Number.isInteger(id)&&id>=0&&id<=7;
export const yardHref=id=>validRole(id)?YARD_ENTRY+YARD_QUERY+"#role="+id:null;

export function readYardContinuation({source,mode,pending=false,endedLegitimately=false,roleId,readWorkshopGate,readWorkshopMaterial}={}){
 if(source?.origin!==LOCAL_ORIGIN||!validRole(roleId)||pending!==false)return {allowed:false,status:"out-of-scope"};
 if(mode!=="ready"&&!(mode==="ended"&&endedLegitimately===true))return {allowed:false,status:"not-a-continuation-screen"};
 if(typeof source.getStorage!=="function"||typeof readWorkshopGate!=="function"||typeof readWorkshopMaterial!=="function")return {allowed:false,status:"not-readable"};
 let store=null;
 // New continuation may read exactly R/W and cannot observe/recreate F, equipment or XP.
 const getStorage=()=>Object.freeze({getItem(k){
  if(k!==R&&k!==W)throw new Error("Not a Workshop-to-Yard prerequisite");
  store??=source.getStorage();return store.getItem(k);
 }});
 try{
  const r=readWorkshopGate({origin:source.origin,getStorage});
  if(r?.status!=="unlocked"||r.allowed!==true)return {allowed:false,status:"ridge-not-confirmed"};
  const w=readWorkshopMaterial(getStorage);
  if(w?.status!=="owned"||w.owned!==true||w.materialId!=="echo-cog-fragment")return {allowed:false,status:"workshop-not-confirmed"};
  return {allowed:true,status:"continued",href:yardHref(roleId)};
 }catch{return {allowed:false,status:"not-readable"};}
}
export function mountYardContinuation(container,{read,notice}={}){
 if(!container?.ownerDocument||typeof read!=="function")throw new TypeError("Expected a continuation mount with its authoritative projection");
 const a=container.ownerDocument.createElement("a");
 a.id="enter-dual-seal-yard";a.className="four-journey-continue";a.textContent="进入《双印机坪》";a.hidden=true;a.inert=true;
 container.hidden=true;container.inert=true;container.append(a);
 function refresh(){
  let state;try{state=read();}catch{state=null;}
  if(state?.allowed===true&&[0,1,2,3,4,5,6,7].some(id=>state.href===yardHref(id))){
   a.setAttribute("href",state.href);a.hidden=false;a.inert=false;container.hidden=false;container.inert=false;return true;
  }
  a.removeAttribute("href");a.hidden=true;a.inert=true;container.hidden=true;container.inert=true;return false;
 }
 function click(event){
  if(event.isTrusted!==true){event.preventDefault();return;}
  if(!refresh()){event.preventDefault();if(typeof notice==="function")notice("暂不能确认护风扣或回响齿片的存档，请留在本页核对。");}
 }
 a.addEventListener("click",click);refresh();
 return Object.freeze({refresh,dispose(){a.removeEventListener("click",click);a.remove();}});
}
