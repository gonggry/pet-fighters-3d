// This view receives an already-authoritative local adventure snapshot.
// It never reads or writes storage, HP, rewards, timers or simulation.
const failureDetail=Object.freeze({
  unavailable:"冒险存档不可用，本次未保存。",
  stale:"冒险存档已变化，本次未保存。",
  corrupt:"冒险存档无法读取，本次未保存。",
  "unsupported-version":"冒险存档版本不支持，本次未保存。",
  "invalid-transition":"冒险装备未能保存。",
});
const storageStates=new Set(Object.keys(failureDetail));
const preparation=new Set(["initial","clear"]);
const playbackStates=new Set(["initial","running","paused","defeat","clear","left"]);

function classify(v){
 if(!v||!playbackStates.has(v.mode))return {show:false};
 const title="青芽护符", storageError=v.storageError??v.saveStatus;
 const equipped=v.inventory==="equipped"||(v.inventory==null&&v.equipped===true);
 const owned=v.inventory==="owned"||(v.inventory==null&&v.owned===true);
 if(preparation.has(v.mode)){
  if(v.canRetrySave===true&&v.inventory==="reward-unsaved"){
    const bad=storageError==="corrupt"||storageError==="unsupported-version";
    const description=bad?(storageError==="corrupt"?"原档损坏":"存档版本不支持")+"，未覆盖；请保留此页。":"已通关，护符待保存。请勿刷新或关闭此页。";
    return {show:true,placement:"prepare",text:bad?"重查存档":"重试保存护符",description,intent:"retry-save",showDetail:true};
  }
  if(owned&&v.canEquip===true&&storageError==="unavailable")
    return {show:true,placement:"prepare",text:"重试装备",description:"护符已获得，本次装备未保存。",intent:"equip",showDetail:true};
  if(storageStates.has(storageError)&&v.inventory==="locked")
    return {show:true,placement:"prepare",text:"冒险存档不可用",description:failureDetail[storageError],intent:null,showDetail:true};
  if(storageStates.has(storageError)||v.inventory==="reward-unsaved")
    return {show:true,placement:"prepare",text:"护符未保存",description:failureDetail[storageError]??"通关已确认，青芽护符未能保存。",intent:null,showDetail:true};
  if(equipped)
    return {show:true,placement:"prepare",text:"已装备 · 下一局",description:title+"已装备，下一局冒险可使用回春。",intent:null};
  if(owned)
    return {show:true,placement:"prepare",text:"装备青芽护符",description:title+"已获得，手动装备后从下一局开始生效。",intent:v.canEquip===true?"equip":null};
 }
 if(v.mode==="running"&&equipped){
  if(v.charge==="spent"||v.spent===true||v.availability==="spent")
   return {show:true,placement:"battle",text:"回春已用",description:"这次尝试已用过回春。",intent:null};
  if(v.canUse===true&&v.charge!=="none")
   return {show:true,placement:"battle",text:"回春",description:"使用青芽护符恢复生命，本次尝试最多使用一次。",intent:"use"};
  if(["full","already-full","full-health"].includes(v.availability)&&v.charge!=="none")
   return {show:true,placement:"battle",text:"回春 · 满血",description:"当前生命已满，回春未消耗。",intent:null};
 }
 return {show:false};
}

const setText=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
const setAttr=(node,name,value)=>{
 if(node.getAttribute(name)!==value)node.setAttribute(name,value);
};

export function mountAdventureCharm({root,prepareRoot,onEquip,onUse,onRetrySave}={}){
 if(!prepareRoot||!root||root===prepareRoot||typeof onEquip!=="function"||typeof onUse!=="function")throw new TypeError("Missing Windbell charm mounts or authority request");
 if(prepareRoot.ownerDocument!==root.ownerDocument)throw new TypeError("Charm mounts must belong to the same adventure");
 const doc=prepareRoot.ownerDocument, wrap=doc.createElement("span"), button=doc.createElement("button"), feedback=doc.createElement("small");
 wrap.className="windbell-charm";wrap.hidden=true;
 button.type="button";button.id="windbell-charm";button.disabled=true;button.className="windbell-charm-button";
 const description=doc.createElement("span");
 description.className="windbell-charm-sr";description.id="windbell-charm-description";
 button.setAttribute("aria-describedby",description.id);
 feedback.className="windbell-charm-feedback";
 feedback.setAttribute("aria-live","polite");feedback.setAttribute("aria-atomic","true");feedback.hidden=true;
 wrap.append(button,feedback,description);
 prepareRoot.append(wrap);
 let latest=null, generation=0, pending=null, pressed=null, noticeText="", disposed=false;
 function notice(text){noticeText=text;paintNotice(classify(latest));}
 function paintNotice(view){
  const text=noticeText||(view.showDetail?view.description:"");
  setText(feedback,text);if(feedback.hidden===Boolean(text))feedback.hidden=!text;
 }
 function present(){
  const view=classify(latest);
  const hideWrap=!view.show,hideRoot=hideWrap||view.placement!=="battle",disable=!view.intent||!!pending||(view.intent==="retry-save"&&typeof onRetrySave!=="function");
  if(wrap.hidden!==hideWrap)wrap.hidden=hideWrap;
  if(root.hidden!==hideRoot)root.hidden=hideRoot;
  if(button.disabled!==disable)button.disabled=disable;
  if(!view.show)return;
  const container=view.placement==="battle"?root:prepareRoot;
  // Exactly one real button. Keep gameplay focus and the existing six controls.
  if(wrap.parentElement!==container)container.append(wrap);
  setText(button,pending?(pending.action==="retry-save"?"正在保存…":pending.action==="equip"?"正在装备…":"正在使用…"):view.text);
  setText(description,view.description);
  paintNotice(view);
  setAttr(button,"aria-busy",pending?"true":"false");
 }
 function render(view){
  if(disposed)return;
  const next=view?{...view}:null;
  if(next?.mode!==latest?.mode||next?.attemptKey!==latest?.attemptKey){
   generation++;pending=null;pressed=null;notice("");
  }
  latest=next;
  present();
 }
 function resultText(action,result){
  const status=result?.status;
  if(action==="retry-save"){
   if((status==="saved"||status==="already-saved")&&latest?.owned)return "护符已在存档。";
   return classify(latest).description??"护符待保存，请保留此页。";
  }
  if(action==="equip"){
   if(status==="saved"&&(result.profile?.equipped==="sprout-charm"||result.equipped===true||latest?.inventory==="equipped"||latest?.equipped===true))return "青芽护符已保存，下局生效。";
   if(status==="no-change")return "装备未变化。";
   if(storageStates.has(status))return latest?.owned&&latest?.canEquip&&status==="unavailable"?"护符已获得，本次装备未保存。":failureDetail[status];
   return "尚未保存装备。";
  }
  if(status==="applied"&&Number.isFinite(result.activation?.applied)&&result.activation.applied>0)
    return "恢复 "+String(result.activation.applied)+" 点生命。";
  if(status==="already-full")return "生命已满，回春未消耗。";
  if(status==="spent")return "这次尝试已用过回春。";
  if(status==="not-running"||status==="ineligible")return "这次未使用回春。";
  if(status==="not-equipped")return "本次尝试没有装备护符。";
  return "未能使用回春。";
 }
 // A trusted press begun while this exact action was enabled can activate it.
 // Click count groups separate touch/mouse contacts and does not identify a repeated request.
 function rememberPress(e){
  const action=classify(latest).intent;
  if(e.isTrusted===true&&e.button===0&&!disposed&&!button.disabled&&!pending&&action)
   pressed={generation,action,pointerId:e.pointerId};
 }
 function clearPress(e){if(pressed?.pointerId===e.pointerId)pressed=null;}
 async function click(e){
  if(disposed||e.isTrusted!==true)return;
  const intent=classify(latest).intent, previous=pressed;
  pressed=null;
  const samePress=previous?.generation===generation&&previous.action===intent&&
    (!Number.isInteger(e.pointerId)||e.pointerId<0||e.pointerId===previous.pointerId);
  if(!intent||pending||button.disabled||(e.detail>1&&!samePress))return;
  const ticket={generation,action:intent,attemptKey:latest?.attemptKey??null,hadFocus:doc.activeElement===button};
  pending=ticket;notice("");present();
  try{
   const act=intent==="retry-save"?onRetrySave:intent==="equip"?onEquip:onUse;
   const result=await act({trusted:true,attemptKey:ticket.attemptKey});
   if(!disposed&&pending===ticket&&generation===ticket.generation)notice(resultText(intent,result));
  }catch{
   if(!disposed&&pending===ticket&&generation===ticket.generation)
    notice(intent==="equip"?failureDetail.unavailable:"未能使用回春。");
  }finally{
   if(!disposed&&pending===ticket){
    pending=null;present();
    // Native disabled can move focus to <body>. Give it back only if the user
    // has not already chosen another place and this attempt still owns the panel.
    if(ticket.hadFocus&&generation===ticket.generation&&!wrap.hidden&&(!doc.activeElement||doc.activeElement===doc.body)){
     const target=!button.disabled?button:latest?.equipped&&preparation.has(latest.mode)?prepareRoot.querySelector?.("#start"):null;
     if(target&&!target.disabled&&!target.hidden&&target.isConnected!==false)target.focus?.({preventScroll:true});
    }
   }
  }
 }
 function suppressRepeat(e){
  if(e.repeat&&(e.key==="Enter"||e.code==="Enter"||e.key===" "||e.code==="Space"))e.preventDefault();
 }
 button.addEventListener("pointerdown",rememberPress);
 button.addEventListener("pointercancel",clearPress);
 button.addEventListener("click",click);
 button.addEventListener("keydown",suppressRepeat);
 return Object.freeze({render,dispose(){
  if(disposed)return;
  disposed=true;generation++;pending=null;pressed=null;notice("");
  button.removeEventListener("pointerdown",rememberPress);
  button.removeEventListener("pointercancel",clearPress);
  button.removeEventListener("click",click);
  button.removeEventListener("keydown",suppressRepeat);
  wrap.remove();root.hidden=true;
 }});
}
