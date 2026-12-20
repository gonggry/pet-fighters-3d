// Private presentation of the single existing Ridge gear card. Only the authority handles storage.
import {projectRidgeBraceView} from "./prep-brace-view.mjs?ridgeGearPrepare=1";
const put=(n,t)=>{if(n.textContent!==t)n.textContent=t;};
export function mountRidgePrepGear({root,createAuthority,charmCarried,announce=()=>{},publishBusy=()=>{}}){
 const doc=root.ownerDocument;
 const sprout=doc.createElement("p"),brace=doc.createElement("p");
 const button=doc.createElement("button"),note=doc.createElement("small");
 button.id="ridge-brace-toggle";button.type="button";
 note.id="ridge-gear-note";button.setAttribute("aria-describedby",note.id);
 root.hidden=true;button.disabled=true;root.append(sprout,brace,button,note);
 const authority=createAuthority(button);
 let observed=null,model=null,lastConfirmed=null,closed=false,pending=null;
 function present(now,notice=""){
  if(closed)return null;
  const before=observed;
  if(now?.phase!==before?.phase||now?.owned!==true)lastConfirmed=null;
  if(now?.busy!==true&&typeof now?.confirmedEquipped==="boolean")lastConfirmed=now.confirmedEquipped;
  observed=now;
  const m=model=projectRidgeBraceView(now,{charmCarried:charmCarried()===true,previouslyDisplayedEquipped:lastConfirmed});
  root.hidden=!m.visible;
  // An in-flight request has no action but keeps the currently focused original button.
  // A truly unavailable or hidden button still has native disabled semantics.
  button.disabled=m.buttonDisabled&&!(m.visible&&now?.busy===true);
  button.setAttribute("aria-disabled",m.buttonDisabled?"true":"false");
  button.setAttribute("aria-busy",m.visible&&now?.busy===true?"true":"false");
  put(sprout,m.sprout);put(brace,m.brace);put(button,m.buttonLabel);put(note,notice||m.note);
  publishBusy(now?.busy===true);
  return m;
 }
 const refresh=()=>present(authority.read());
 function completed(out){
  if(closed||!out||out.status==="untrusted")return;
  const live=out.view||authority.read(),isReady=live.phase==="prepare";
  const use=live.confirmedEquipped===true;
  const message=out.status==="saved"&&typeof live.confirmedEquipped==="boolean"?
   (use?"护风扣已装备。":"护风扣已卸下。")+(isReady?"开局时生效。":"下次挑战本关时生效。"):
   out.status==="rechecked"?"已重新核对装备。":
   out.status==="busy"?"装备正在另一处确认，请稍后重试。":
   out.status==="stale"?"装备状态已变化，请核对后再选择。":
   out.status==="missing-lock"?"当前无法确认装备变更，仍可开始。":"";
  const result=present(live,message);
  if(result?.visible&&(message||result.note))announce(message||result.note);
 }
 function act(e){
  if(closed||pending||!model?.action||root.hidden||button.disabled||e.isTrusted!==true)return;
  // Call inside the native button event, before any await: only it can present a live event path.
  if(model.action==="recheck"){completed(authority.requestRecheck(e,observed));return;}
  if(model.action!=="toggle")return;
  const completion=authority.requestToggle(e,observed),tag={};
  pending=tag;
  refresh();
  void Promise.resolve(completion).then(out=>{
   if(!closed&&pending===tag){pending=null;completed(out);}
  },()=>{
   if(!closed&&pending===tag){pending=null;refresh();}
  });
 }
 button.addEventListener("click",act);
 return Object.freeze({refresh,inspectForStart:()=>authority.read(),isBusy:()=>observed?.busy===true,
  dispose(){
   if(closed)return;closed=true;pending=null;lastConfirmed=null;authority.dispose();button.removeEventListener("click",act);
  }});
}
