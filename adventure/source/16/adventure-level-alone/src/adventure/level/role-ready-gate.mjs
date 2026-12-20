// A ticket represents exactly one request for the currently selected original role.
// This gate never steps the sim, creates a storage run, or delays an already-ready start.
export function createRoleReadyGate({onLoad,onEnter,onView=()=>{}}){
  if(typeof onLoad!=="function"||typeof onEnter!=="function")throw new TypeError("A role loader and entry are required");
  let roleId=null, requestId=0, phase="idle", pendingStart=false, reason=null, disposed=false;
  const snapshot=()=>Object.freeze({phase,roleId,requestId,pendingStart,reason});
  const emit=()=>onView(snapshot());
  const isCurrent=t=>!disposed&&t!=null&&t.roleId===roleId&&t.requestId===requestId;
  function fail(t,why="load-failed"){
    if(!isCurrent(t)||(phase!=="loading"&&phase!=="ready"))return false;
    phase="error";reason=why;pendingStart=false;emit();return true;
  }
  function load(id){
    roleId=id;requestId++;phase="loading";pendingStart=false;reason=null;
    const t=Object.freeze({roleId,requestId});emit();
    if(isCurrent(t)){try{onLoad(t);}catch{fail(t);}}
    return t;
  }
  function select(id){
    if(disposed||!Number.isInteger(id)||id<0||id>7)return null;
    if(id===roleId)return Object.freeze({roleId,requestId});
    return load(id);
  }
  function retry(){
    if(disposed||phase!=="error")return false;
    load(roleId);return true;
  }
  function requestStart(id){
    if(disposed||id!==roleId)return "ignored";
    if(phase==="ready")return onEnter(roleId)===false?"ignored":"started";
    if(phase==="error")return "error";
    if(phase!=="loading")return "ignored";
    if(!pendingStart){pendingStart=true;emit();}
    return "queued";
  }
  function ready(t){
    if(!isCurrent(t)||phase!=="loading")return false;
    const enter=pendingStart;phase="ready";pendingStart=false;reason=null;
    if(enter)onEnter(roleId);
    emit();return true;
  }
  function cancelStart(){
    if(!pendingStart)return false;
    pendingStart=false;emit();return true;
  }
  function dispose(){
    if(disposed)return;
    requestId++;pendingStart=false;phase="idle";roleId=null;reason=null;disposed=true;emit();
  }
  return Object.freeze({snapshot,isCurrent,select,retry,requestStart,ready,fail,cancelStart,dispose});
}
