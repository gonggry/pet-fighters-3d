// Independent UI draft. Detached authority projection and native intent IDs only.
export const PICKERS=Object.freeze([
 Object.freeze({id:"pick-hold-window",effect:"hold-window",label:"留窗",detail:"灯真正亮起后，可出手的时间多 0.10 秒。"}),
 Object.freeze({id:"pick-quick-dock",effect:"quick-dock",label:"疾回",detail:"被地面扫链击中后，早 0.10 秒恢复移动，仍扣 1 格。"})
]);
const byEffect=new Map(PICKERS.map(x=>[x.effect,x]));
const saved=new Set(["saved-new","already-owned"]);
const frozen=x=>Object.freeze(x);
const empty=Object.freeze([]);
const blank=()=>({
 phase:"hidden",cardVisible:false,resultVisible:false,headline:"",message:"",foot:"",picks:empty,
 retry:null,saveInProgress:false,selectionInProgress:false,confirmed:false
});

/** Take semantic state from the trusted host's XP facade, not any persistence record or token. */
export function projectTuningCard(source={}){
 const p=blank();
 if(!source||typeof source!=="object")return frozen(p);
 const t=source.tuning??{},a=source.availability??{};
 const action=id=>Array.isArray(source.actions)&&source.actions.includes(id);
 const choice=t.choice??"idle",stored=byEffect.get(t.selectedEffect)??null;
 const unselected=t.state==="unselected"&&t.selectedEffect===null;
 const selected=t.state==="selected"&&stored!==null;
 const owned=unselected||selected;
 if(source.phase==="prepare"&&a.admitted===true){
  p.phase="prepare";p.cardVisible=true;p.headline="回榫武具调校";
  if(!owned){
   p.message=t.state==="locked"?"完成本关并保存后，可调校回榫武具。":"暂无法核对调校资格，仍可按基础状态挑战。";
   return frozen(p);
  }
  p.confirmed=true;
  if(a.weaponAvailable!==true){
   p.message=selected?"保留已选方案。暂未核对到回榫武具，仍可按基础状态挑战。":"调校资格已解锁。暂未核对到回榫武具，仍可按基础状态挑战。";
   p.foot="只需持有回榫武具，不必装备。";
   return frozen(p);
  }
  p.selectionInProgress=choice==="saving";
  p.picks=Object.freeze(PICKERS.map(item=>{
   const pressed=selected&&stored.id===item.id;
   return frozen({...item,pressed,enabled:!pressed&&!p.selectionInProgress&&a.canSelect===true&&action(item.id)});
  }));
  if(p.selectionInProgress)p.message=stored?"正在确认调校。保留已保存的「"+stored.label+"」。":"正在确认调校，尚未选定方案。";
  else if(choice==="unsaved")p.message=stored?"改选未确认。仍按已保存的「"+stored.label+"」。":"选择未确认，仍可按基础状态挑战。";
  else p.message=stored?"已选「"+stored.label+"」，下局生效。":"未调校，仍可挑战。";
  p.foot="两项择一，免费换选。只需持有回榫武具，不必装备。";
  return frozen(p);
 }
 if(source.phase!=="clear")return frozen(p);
 if(source.confirmed===true&&saved.has(source.reward)&&owned){
  p.phase="settled";p.resultVisible=true;p.confirmed=true;
  p.headline=source.reward==="saved-new"?"已解锁调校资格":"调校资格已在存档";
  p.message="关前可调校同一件回榫武具。只需持有，不必装备。";
  return frozen(p);
 }
 if(!["saving","pending-save","record-unavailable"].includes(source.reward))return frozen(p);
 p.phase="settling";p.resultVisible=true;p.saveInProgress=source.reward==="saving";
 p.headline=p.saveInProgress?"正在保存调校资格":"调校资格待确认";
 p.message=source.reward==="record-unavailable"?"暂无法核对原档，未覆盖。请保留本页。":"已到出口，调校资格尚未确认保存。";
 p.retry=frozen({id:"retry-save",label:p.saveInProgress?"正在保存…":source.reward==="record-unavailable"?"重查存档":"重试保存",
  enabled:!p.saveInProgress&&a.canRetrySave===true&&action("retry-save")});
 return frozen(p);
}

let nextId=0;
export function mountTuningCard(root,{onIntent}={}){
 const doc=root?.ownerDocument;
 if(!doc?.createElement||typeof root.append!=="function")throw new TypeError("Expected an optional tuning panel root");
 if(onIntent!==undefined&&typeof onIntent!=="function")throw new TypeError("onIntent must be a function");
 const el=(tag,cl,text)=>{const n=doc.createElement(tag);if(cl)n.className=cl;if(text!==undefined)n.textContent=text;return n;};
 const txt=(n,t)=>{if(n.textContent!==t)n.textContent=t;};
 const attr=(n,k,v)=>{if(n.getAttribute(k)!==v)n.setAttribute(k,v);};
 const hide=(n,v)=>{if(n.hidden!==v)n.hidden=v;if(n.inert!==v)n.inert=v;};
 const button=(id,cl)=>{const b=el("button",cl);b.type="button";b.dataset.intent=id;return b;};
 const live=n=>{attr(n,"role","status");attr(n,"aria-live","polite");attr(n,"aria-atomic","true");};
 const id="st6-tuning-"+(++nextId);
 const panel=el("div","st6-tuning"),card=el("section","st6-card"),title=el("h2","st6-prep-title");
 title.id=id+"-pick-title";attr(card,"aria-labelledby",title.id);
 const state=el("p","st6-prep-status");live(state);
 const options=el("div","st6-options");attr(options,"role","group");attr(options,"aria-labelledby",title.id);
 const foot=el("p","st6-explainer");card.append(title,state,options,foot);
 const result=el("section","st6-result"),heading=el("h2","st6-result-title"),message=el("p","st6-result-status");
 heading.id=id+"-result-title";heading.tabIndex=-1;live(message);attr(result,"aria-labelledby",heading.id);
 const retry=button("retry-save","st6-retry");result.append(heading,message,retry);
 panel.append(card,result);root.append(panel);

 const units=new Map(),clean=[];
 let previous=projectTuningCard(),disposed=false,wantsResultFocus=false;
 const bind=(element,click)=>{element.addEventListener("click",click);clean.push(()=>element.removeEventListener("click",click));};
 for(const item of PICKERS){
  const b=button(item.id,"st6-option"),label=el("span","st6-option-label",item.label),detail=el("span","st6-option-detail",item.detail);
  detail.id=id+"-"+item.id+"-detail";
  attr(b,"aria-label",item.label);attr(b,"aria-describedby",detail.id);
  b.append(label,detail);options.append(b);units.set(item.id,b);
  bind(b,e=>{
   const p=previous.picks.find(x=>x.id===item.id);
   if(!disposed&&e.isTrusted===true&&previous.cardVisible&&p?.enabled)onIntent?.(item.id,e);
  });
 }
 bind(retry,e=>{
  if(disposed||e.isTrusted!==true||!previous.resultVisible||!previous.retry?.enabled||!onIntent)return;
  wantsResultFocus=e.detail===0&&doc.activeElement===retry;
  onIntent("retry-save",e);
 });
 function render(detached){
  if(disposed)return;
  const p=projectTuningCard(detached);
  const moveFocus=wantsResultFocus&&previous.phase==="settling"&&p.phase==="settled"&&doc.activeElement===retry;
  if(p.phase!=="settling")wantsResultFocus=false;
  previous=p;panel.dataset.phase=p.phase;
  hide(panel,!p.cardVisible&&!p.resultVisible);hide(card,!p.cardVisible);hide(result,!p.resultVisible);
  if(p.cardVisible){txt(title,p.headline);txt(state,p.message);txt(foot,p.foot);}
  // Busy preserves native focus and layout. Buttons enforce permission without becoming disabled nodes.
  hide(options,!p.picks.length);attr(options,"aria-busy",p.selectionInProgress?"true":"false");
  for(const [key,b] of units){
   const a=p.picks.find(x=>x.id===key);
   attr(b,"aria-pressed",a?.pressed?"true":"false");
   attr(b,"aria-disabled",a?.enabled&&!!onIntent?"false":"true");
  }
  if(p.resultVisible){txt(heading,p.headline);txt(message,p.message);}
  hide(retry,!p.retry);
  if(p.retry){
   txt(retry,p.retry.label);attr(retry,"aria-disabled",p.retry.enabled&&!!onIntent?"false":"true");
   attr(retry,"aria-busy",p.saveInProgress?"true":"false");
  }
  // Only an explicit keyboard Retry can move focus; never move it for a touch or ambient change.
  if(moveFocus)heading.focus({preventScroll:true});
  return p;
 }
 function destroy(){
  if(disposed)return;disposed=true;wantsResultFocus=false;
  for(const remove of clean)remove();panel.remove();
 }
 render(null);
 return frozen({element:panel,render,destroy});
}
