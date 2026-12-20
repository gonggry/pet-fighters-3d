// Fourth-stage view only; no route registration, storage, timing, Canvas drawing or game input owners.
export const AREA_NAME="双印机坪", BOSS_NAME="踏印机关兽", WEAPON_NAME="回榫武具";
export const CANVAS_SIZE=Object.freeze({width:940,height:414});
export const CONTROL_BITS=Object.freeze({left:1,right:2,hit:16});
const heroes=Object.freeze(["噜噜","绒月","团团","绯绯","年糕","冰宝","小满","凛风"]);
const knownRoles=n=>Number.isInteger(n)&&n>=0&&n<heroes.length;
const cleanLabel=x=>typeof x==="string"?Array.from(x.trim()).slice(0,24).join(""):"";
const knownVitals=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max?n+" / "+max:"—";
const sideWord=s=>s==="left"?"左":s==="right"?"右":"";
const ownedStates=new Set(["owned-unbound","equipped-current","equipped-other"]);
const makeAction=(id,label,enabled=true)=>({id,label,enabled});

// The simulation owns all truth, including whether a strike can start in this frame.
export function projectStampCue(frame={}){
 const old=sideWord(frame?.lockedSide), safe=sideWord(frame?.safeSide);
 const move=safe?"往"+safe+"侧踏印走，松手站稳。":"往另一枚踏印走，松手站稳。";
 switch(frame?.phase){
 case "windup":return {step:"warn",text:(old?old+"侧将落印。":"机关兽正在蓄力。")+move};
 case "weak":return frame.weakOpen===true&&frame.canCounter===true
  ?{step:"strike",text:"卡榫露出，点「攻」或按 J。"}
  :{step:"steady",text:move};
 case "countering":return {step:"counter",text:"反击已起手，守住踏印。"};
 case "rest":return {step:"rest",text:"机关兽收招，准备换边。"};
 case "exit":return frame.exitOpen===true?{step:"exit",text:"机关兽已倒下。从右侧出口走出去。"}:{step:"ready",text:"等待出口开启。"};
 case "cleared":return {step:"end",text:"已到出口，正在核对结算。"};
 case "failed":return {step:"end",text:"本次挑战未完成。"};
 default:return {step:"ready",text:"先看机关兽锁哪一侧。"};
 }
}

/** Transforms explicit UI-safe facts. Award and binding vocabulary comes from the progression lane. */
export function projectStage4View(state={}){
 if(!state||typeof state!=="object")state={};
 const roleOk=knownRoles(state.roleId),role=roleOk?heroes[state.roleId]:"待确认";
 const phase=["prepare","playing","paused","clear","defeat"].includes(state.phase)?state.phase:"prepare";
 const ready=state.phase==="prepare"&&state.ready===true&&roleOk;
 const running=phase==="playing",inArena=running||phase==="paused",isResult=phase==="clear"||phase==="defeat";
 const resultClaim=phase==="clear"&&ownedStates.has(state.weapon)&&["saved-new","already-owned"].includes(state.award);
 const pending=phase==="clear"&&!resultClaim;
 const ownerOk=knownRoles(state.equippedRoleId),owner=ownerOk?heroes[state.equippedRoleId]:null;
 // Never use equipment selection or a DOM flag to infer the active attempt's actual effect.
 const active=inArena&&state.frame?.weaponActive===true;
 const gearOwned=ownedStates.has(state.weapon),sameRole=roleOk&&ownerOk&&state.equippedRoleId===state.roleId;
 const savingGear=state.binding==="saving";
 let equipLabel="未获得";
 if(state.weapon==="unknown")equipLabel="暂无法核对武具记录";
 if(gearOwned){
  if(state.weapon==="owned-unbound"&&!ownerOk)equipLabel="已持有 · 未装备";
  else if(state.weapon==="equipped-current"&&sameRole)equipLabel="已装备 · 下局生效";
  else if(state.weapon==="equipped-other"&&ownerOk&&!sameRole)equipLabel="已装备给"+owner;
  else equipLabel="已持有 · 装备状态待核对";
  if(savingGear)equipLabel+="。正在确认装备变更。";
  else if(state.binding==="unsaved")equipLabel+="。装备变更未确认，下局仍按已存状态。";
 }
 if(!gearOwned&&["saving","pending-save"].includes(state.award))equipLabel="回榫武具待保存";
 const allowedBinding=state.phase==="prepare"&&roleOk&&gearOwned&&!savingGear;
 const equip=(state.weapon==="owned-unbound"&&!ownerOk)||(state.weapon==="equipped-other"&&ownerOk&&!sameRole);
 const prepareActions=phase==="prepare"?[
  makeAction("start",ready?"开始挑战":"正在准备…",ready),
  ...(allowedBinding&&equip&&state.canBind===true?[makeAction("equip-current",state.weapon==="equipped-other"?"改绑给"+role:"装备给当前角色")]:[]),
  ...(allowedBinding&&state.weapon==="equipped-current"&&sameRole&&state.canUnbind===true?[makeAction("unequip-current","卸下武具")]:[])
 ]:[];
 const arenaActions=running?[makeAction("pause","暂停")]:phase==="paused"?[makeAction("resume","继续")]:[];
 let resultTitle="",resultText="",resultActions=[];
 if(phase==="defeat"){
  resultTitle="本次挑战未完成";
  resultText="躲到另一枚踏印并站稳，再等卡榫露出。";
  resultActions=[makeAction("replay","重试本关")];
 }else if(resultClaim){
  resultTitle="双印机坪已完成";
  resultText=state.award==="saved-new"?"回榫武具已获得并保存。":"回榫武具已在存档。";
  resultActions=[makeAction("replay","再打一局"),makeAction("prepare","返回关前")];
 }else if(pending){
  const unreadable=state.award==="record-unavailable",saving=state.award==="saving";
  resultTitle=saving?"正在保存首通记录":"通关记录待确认";
  resultText=unreadable?"暂无法核对武具记录。原档不会被覆盖，请留在本页。":"已到出口。回榫武具尚未确认保存，请留在本页。";
  resultActions=[makeAction("retry-save",saving?"正在保存…":unreadable?"重查存档":"重试保存",!saving&&state.canRetrySave===true)];
 }
 const cue=phase==="paused"?{step:"paused",text:"已暂停，继续后再操作。"}:projectStampCue(state.frame);
 return {phase,role,ready,inArena,running,isResult,pending,active,gearOwned,
  appearance:cleanLabel(state.appearanceLabel)||"当前角色外观",equipLabel,prepareActions,arenaActions,resultTitle,resultText,resultActions,
  cue,hp:knownVitals(state.frame?.hp,3),bossHp:knownVitals(state.frame?.bossHp,2)};
}

// DOM creation is explicit: importing the module never touches document or registers any entry.
export function mountStage4View(root,{onAction}={}){
 const doc=root?.ownerDocument;
 if(!doc?.createElement||typeof root.append!=="function")throw new TypeError("A stage view root is required");
 if(onAction!==undefined&&typeof onAction!=="function")throw new TypeError("onAction must be a function");
 const make=(tag,cl,text)=>{const x=doc.createElement(tag);if(cl)x.className=cl;if(text!==undefined)x.textContent=text;return x;};
 const put=(x,t)=>{if(x.textContent!==t)x.textContent=t;};
 const hide=(x,value)=>{if(x.hidden!==value)x.hidden=value;if(x.inert!==value)x.inert=value;};
 const aria=(x,k,v)=>{if(x.getAttribute(k)!==v)x.setAttribute(k,v);};
 const shell=make("section","ds4"),head=make("header","ds4-heading"),title=make("h1","ds4-title",AREA_NAME);
 const caption=make("p","ds4-kicker","冒险 · 第 4 关"),roleText=make("p","ds4-role"),headline=make("div");
 headline.append(caption,title);head.append(headline,roleText);
 const preparation=make("section","ds4-prep"),prepLead=make("p","ds4-intro","引机关兽扑向旧侧，在另一枚踏印站稳，再打露出的卡榫。");
 const cards=make("div","ds4-cards"),look=make("section","ds4-card ds4-appearance"),gear=make("section","ds4-card ds4-gear");
 look.append(make("h2",null,"角色武具 · 仅外观"));
 const appearance=make("p","ds4-item");look.append(appearance,make("p","ds4-copy","不影响战斗属性。"));
 gear.append(make("h2",null,"冒险武具"),make("p","ds4-item",WEAPON_NAME));
 const binding=make("p","ds4-bind"),boost=make("p","ds4-copy","仅在本关单人挑战中，露榫后可出手的时间延长 0.10 秒。"),gearActions=make("div","ds4-actions ds4-gear-actions");
 gear.append(binding,boost,gearActions);cards.append(look,gear);
 const prepActions=make("div","ds4-actions");preparation.append(prepLead,cards,prepActions);
 const arena=make("section","ds4-arena"),stats=make("div","ds4-stats");
 const life=make("p","ds4-life"),boss=make("p","ds4-boss"),active=make("span","ds4-active","回榫武具 · 本局生效");
 stats.append(life,boss,active);
 const cue=make("p","ds4-cue");aria(cue,"role","status");aria(cue,"aria-live","polite");aria(cue,"aria-atomic","true");
 const scene=make("div","ds4-scene"),canvas=make("canvas","ds4-board"),actorCanvas=make("canvas","ds4-actor");
 for(const c of [canvas,actorCanvas]){c.width=CANVAS_SIZE.width;c.height=CANVAS_SIZE.height;}
 canvas.tabIndex=-1;aria(canvas,"aria-label",AREA_NAME+"关卡画面");aria(actorCanvas,"aria-hidden","true");
 scene.append(canvas,actorCanvas);
 const pads=make("div","ds4-pads"),pressed=Object.create(null);
 aria(pads,"role","group");aria(pads,"aria-label","战斗操作");
 for(const [key,text,label] of [["left","左移","向左移动"],["right","右移","向右移动"],["hit","攻","攻击"]]){
  const t=make("button","ds4-control ds4-control-"+key,text);t.type="button";t.dataset.bit=String(CONTROL_BITS[key]);t.dataset.control=key;
  aria(t,"aria-label",label);pads.append(t);pressed[key]=t;
 }
 const help=make("p","ds4-help","A / D 或方向键移动，放开方向后按 J 或点「攻」。");
 const arenaActions=make("div","ds4-actions ds4-arena-actions");arena.append(stats,cue,scene,pads,help,arenaActions);
 const result=make("section","ds4-result"),resultTitle=make("h2",null),resultText=make("p","ds4-result-text"),resultActions=make("div","ds4-actions");
 aria(resultText,"role","status");aria(resultText,"aria-live","polite");aria(resultText,"aria-atomic","true");
 result.append(resultTitle,resultText,resultActions);shell.append(head,preparation,arena,result);root.append(shell);
 const groups=[prepActions,gearActions,arenaActions,resultActions],controllers=new Map();
 const possible=["start","equip-current","unequip-current","pause","resume","retry-save","replay","prepare"];
 for(const id of possible){
  const target=make("button","ds4-button");target.type="button";target.dataset.action=id;target.disabled=true;
  const click=e=>{
   if(e.isTrusted!==true||target.disabled||target.hidden||target.parentElement?.hidden)return;
   onAction?.(id); // Future controller rechecks scope and authorization; DOM grants none.
  };
  target.addEventListener("click",click);controllers.set(id,{target,click});
  (id.startsWith("equip-")||id.startsWith("unequip-")?gearActions:id==="start"?prepActions:id==="pause"||id==="resume"?arenaActions:resultActions).append(target);
 }
 let closed=false;
 function showActions(next){
  const map=new Map([...next.prepareActions,...next.arenaActions,...next.resultActions].map(a=>[a.id,a]));
  for(const [id,{target}] of controllers){
   const item=map.get(id);hide(target,!item);target.disabled=!item?.enabled||!onAction;
   if(item){put(target,item.label);aria(target,"aria-busy",id==="retry-save"&&item.label==="正在保存…"?"true":"false");}
  }
  for(const group of groups)hide(group,[...group.children].every(x=>x.hidden));
 }
 function render(state){
  if(closed)return;
  const p=projectStage4View(state);
  shell.dataset.phase=p.phase;
  put(roleText,"当前角色："+p.role);
  hide(preparation,p.phase!=="prepare");hide(arena,!p.inArena);hide(result,!p.isResult);
  put(appearance,p.appearance);put(binding,p.equipLabel);hide(boost,!p.gearOwned);
  cue.dataset.step=p.cue.step;put(cue,p.cue.text);
  put(life,"生命 "+p.hp);put(boss,BOSS_NAME+" "+p.bossHp);hide(active,!p.active);
  hide(pads,!p.running);hide(help,!p.running);
  for(const n of Object.values(pressed))n.disabled=!p.running;
  if(canvas.tabIndex!==(p.running?0:-1))canvas.tabIndex=p.running?0:-1;
  put(resultTitle,p.resultTitle);put(resultText,p.resultText);
  showActions(p);
  return p;
 }
 function destroy(){
  if(closed)return;closed=true;
  for(const {target,click} of controllers.values())target.removeEventListener("click",click);
  shell.remove();
 }
 render({phase:"prepare"});
 return Object.freeze({element:shell,canvas,actorCanvas,controls:Object.freeze(pressed),render,destroy});
}
