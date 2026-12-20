// Fifth-stage DOM and immutable-state projections only. Nothing mounts at import.
export const RAIN_STAGE_ID="copper-rain-corridor";
export const AREA_NAME="铜栈雨廊", BOSS_NAME="铜闸巡蟹", ARMOR_NAME="折棱护甲";
export const CANVAS_SIZE=Object.freeze({width:940,height:414});
export const CONTROL_BITS=Object.freeze({left:1,right:2,hit:16});
const roles=Object.freeze(["噜噜","绒月","团团","绯绯","年糕","冰宝","小满","凛风"]);
const armorOwned=new Set(["owned-unbound","equipped-current","equipped-other"]);
const confirmedAwards=new Set(["saved-new","already-owned"]);
const battlePhases=new Set(["draining","valve","countering","rewet-warning","soaked","advance","exit","failed","cleared"]);
const knownRole=id=>Number.isInteger(id)&&id>=0&&id<roles.length;
const vitals=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max?v+"/"+max:"—";
const act=(id,label,enabled=true,busy=false)=>Object.freeze({id,label,enabled,busy});
const cue=(step,text)=>Object.freeze({step,text});
const armorText=Object.freeze({
 "not-equipped":"护甲未装备",
 ready:"护甲可挡一次",
 spent:"护甲本局已用"
});
const knownFrame=f=>f?.stageId===RAIN_STAGE_ID&&f?.levelId===RAIN_STAGE_ID&&knownRole(f.roleId)&&battlePhases.has(f.phase);
function returnedEave(frame,events){
 return frame.phase==="draining"&&frame.grounded===true&&frame.x===frame.returnX&&
  Array.isArray(events)&&events.some(e=>e?.kind==="rainReturnedEave"&&e.stageId===RAIN_STAGE_ID&&e.levelId===RAIN_STAGE_ID&&
    e.tick===frame.tick&&e.roleId===frame.roleId&&e.attempt===frame.attempt&&e.segment===frame.segment&&
    e.cycleId===frame.cycleId-1&&e.x===frame.x&&Number.isSafeInteger(e.seq)&&e.seq>0&&e.seq<=frame.seq);
}

/** A display projection, not a clock. In particular a visible valve does not itself permit an attack. */
export function projectRainCue(frame,events){
 if(!knownFrame(frame))return cue("ready","先等积水退去。");
 if(frame.paused===true)return cue("paused","已暂停，继续后再操作。");
 switch(frame.phase){
 case "draining":
  return frame.needsRelease===true||returnedEave(frame,events)
   ?cue("return","已回干檐。松开方向。")
   :cue("draining","等水退再走。别踩斜纹格。");
 case "valve":
  if(frame.valveOpen===true&&frame.dryRunReady===true&&frame.canCounter===true&&frame.needsRelease!==true)
   return cue("strike","松手点「攻」或按 J。");
  if(frame.valveRemaining===0)return cue("valve-closed","等下次露闸，先站在干台。");
  return cue("approach","到闸前松手，等露闸提示。");
 case "countering":return cue("counter","正在反击，别离开闸台。");
 case "rewet-warning":return cue("warning","离开斜纹格。积水将涨。");
 case "soaked":return cue("soaked","碰到积水。松手等返檐。");
 case "advance":return cue("advance","向右走，到下一段干檐。");
 case "exit":return frame.exitOpen===true?cue("exit","走到右端出口。首领已倒。"):cue("exit-wait","等待出口开启。");
 case "failed":return cue("defeat","生命用尽，本次挑战结束。");
 case "cleared":return cue("settle","已到出口，核对保存中。");
 default:return cue("ready","先等积水退去。");
 }
}

/**
 * Trust-boundary inputs:
 * - frame/events from the current Rain Gallery reducer, never a Canvas animation;
 * - phase/award/armor/binding from the progression host's confirmed projection;
 * - ready after actual admission/actor readiness. No state change is authorized by this view.
 */
export function projectRainGalleryView(s={}){
 if(!s||typeof s!=="object")s={};
 const roleOk=knownRole(s.roleId),role=roleOk?roles[s.roleId]:"待确认";
 const f=knownFrame(s.frame)&&roleOk&&s.frame.roleId===s.roleId?s.frame:null;
 let phase="prepare";
 if(f&&["playing","paused","clear","defeat"].includes(s.phase)){
  phase=f.phase==="cleared"?"clear":f.phase==="failed"?"defeat":f.paused===true?"paused":"playing";
 }
 const inArena=phase==="playing"||phase==="paused",running=phase==="playing";
 const showResult=phase==="clear"||phase==="defeat";
 const savingGear=s.binding==="saving";
 const ready=s.phase==="prepare"&&roleOk&&s.ready===true&&!savingGear;
 const equippedRole=knownRole(s.equippedRoleId)?roles[s.equippedRoleId]:null;
 const same=roleOk&&equippedRole!==null&&s.equippedRoleId===s.roleId;
 const owned=armorOwned.has(s.armor);
 const unbound=s.armor==="owned-unbound"&&s.equippedRoleId===null;
 const ownRole=s.armor==="equipped-current"&&same;
 const otherRole=s.armor==="equipped-other"&&equippedRole!==null&&!same;
 let gearState="未获得";
 if(s.armor==="unknown")gearState="暂无法核对护甲记录";
 else if(unbound)gearState="已持有 · 未装备";
 else if(ownRole)gearState="已装备 · 下局生效";
 else if(otherRole)gearState="已装备给"+equippedRole;
 else if(owned)gearState="已持有 · 装备状态待核对";
 if(savingGear)gearState+="。正在确认装备。";
 else if(owned&&s.binding==="unsaved")gearState+="。装备变更未确认，下局仍按已存状态。";
 const start=phase==="prepare"?act("start",savingGear?"正在确认装备…":ready?"开始挑战":"正在准备…",ready,savingGear):null;
 let equip=null;
 if(s.phase==="prepare"&&roleOk&&owned&&!savingGear){
  if(s.canBind===true&&(unbound||otherRole))equip=act("equip-current",otherRole?"改绑给"+role:"装备给当前角色");
  else if(s.canUnbind===true&&ownRole)equip=act("unequip-current","卸下护甲");
 }
 const arenaAction=running?act("pause","暂停"):phase==="paused"?act("resume","继续"):null;
 const confirmed=phase==="clear"&&s.phase==="clear"&&owned&&confirmedAwards.has(s.award);
 let resultTitle="",resultText="",retry=null,replay=null,prepare=null;
 if(phase==="defeat"){
  resultTitle="本次挑战未完成";
  resultText="先留在干檐，等水退后再走到闸前。";
  replay=act("replay","重试本关");
 }else if(confirmed){
  resultTitle="铜栈雨廊已完成";
  resultText=s.award==="saved-new"?"折棱护甲已获得并保存。":"折棱护甲已在存档。";
  replay=act("replay","再打一局");
  prepare=act("prepare","返回关前");
 }else if(phase==="clear"){
  const saving=s.award==="saving",unavailable=s.award==="record-unavailable";
  resultTitle=saving?"正在保存首通记录":"通关记录待确认";
  resultText=unavailable?"暂无法核对护甲记录。原档不会被覆盖，请留在本页。":
   "已到出口。折棱护甲尚未确认保存，请留在本页。";
  retry=act("retry-save",saving?"正在保存…":unavailable?"重查存档":"重试保存",!saving&&s.phase==="clear"&&s.canRetrySave===true,saving);
 }
 // The base/core may not expose armor yet. Missing/unknown means not shown, not even 'unarmed'.
 const armorState=inArena&&Object.hasOwn(armorText,f.armorState)?f.armorState:null;
 return Object.freeze({phase,role,ready,inArena,running,showResult,confirmed,gearState,armorState,
  armorText:armorState?armorText[armorState]:"",
  hp:vitals(f?.hp,3),bossHp:vitals(f?.bossHp,2),segment:f?.segment===1||f?.segment===2?f.segment:null,
  cue:projectRainCue(f,s.events),start,equip,arenaAction,resultTitle,resultText,retry,replay,prepare});
}

export function mountRainGalleryView(root,{onAction}={}){
 const doc=root?.ownerDocument;
 if(!doc?.createElement||typeof root.append!=="function")throw new TypeError("A rain gallery view root is required");
 if(onAction!==undefined&&typeof onAction!=="function")throw new TypeError("onAction must be a function");
 const el=(tag,cl,text)=>{
  const n=doc.createElement(tag);if(cl)n.className=cl;if(text!==undefined)n.textContent=text;return n;
 };
 const set=(n,text)=>{if(n.textContent!==text)n.textContent=text;};
 const attr=(n,k,v)=>{if(n.getAttribute(k)!==v)n.setAttribute(k,v);};
 const data=(n,k,v)=>{if(n.dataset[k]!==v)n.dataset[k]=v;};
 const hidden=(n,v)=>{if(n.hidden!==v)n.hidden=v;if(n.inert!==v)n.inert=v;};
 const polite=n=>{attr(n,"role","status");attr(n,"aria-live","polite");attr(n,"aria-atomic","true");};
 const shell=el("section","cr5"),header=el("header","cr5-head"),title=el("h1","cr5-title",AREA_NAME);
 const label=el("div","cr5-name"),role=el("p","cr5-role");
 label.append(el("p","cr5-kicker","冒险 · 第 5 关"),title);header.append(label,role);
 const prep=el("section","cr5-prep"),card=el("section","cr5-card"),gear=el("p","cr5-bind");
 polite(gear);card.append(el("h2",null,"冒险护甲 · "+ARMOR_NAME),gear,
  el("p","cr5-copy","护甲不回血。装备后只抵挡本关第一次积水扣血，碰水仍会退回干檐。"));
 prep.append(el("p","cr5-intro","从干檐等积水退去，走到闸前，松手后打露出的闸口。"),card);
 const arena=el("section","cr5-arena"),stats=el("div","cr5-stats");
 const life=el("p","cr5-life"),boss=el("p","cr5-boss"),segment=el("p","cr5-segment"),armor=el("p","cr5-armor");
 stats.append(life,boss,segment,armor);
 const liveCue=el("p","cr5-cue");polite(liveCue);
 const scene=el("div","cr5-scene"),canvas=el("canvas","cr5-board"),actorCanvas=el("canvas","cr5-actor");
 for(const c of [canvas,actorCanvas]){c.width=CANVAS_SIZE.width;c.height=CANVAS_SIZE.height;}
 attr(canvas,"aria-label",AREA_NAME+"战斗画面");attr(actorCanvas,"aria-hidden","true");actorCanvas.tabIndex=-1;
 scene.append(canvas,actorCanvas);
 const pads=el("div","cr5-pads"),controls=Object.create(null);
 attr(pads,"role","group");attr(pads,"aria-label","触屏操作");
 for(const [key,label,description] of [["left","左移","向左移动"],["right","右移","向右移动"],["hit","攻","攻击"]]){
  const n=el("button","cr5-control cr5-control-"+key,label);
  n.type="button";n.tabIndex=-1;n.dataset.bit=String(CONTROL_BITS[key]);n.dataset.control=key;
  attr(n,"aria-label",description);pads.append(n);controls[key]=n;
 }
 const help=el("p","cr5-help","键盘：A / D 或方向键移动，松开方向按 J。触屏：点「攻」。");
 // Unique ID scoped by the caller-independent mount, with no window globals or clock.
 help.id="cr5-keys-"+(++mountSerial);
 attr(canvas,"aria-describedby",help.id);
 const arenaActions=el("div","cr5-actions cr5-arena-actions");
 arena.append(stats,liveCue,scene,pads,help,arenaActions);
 const done=el("section","cr5-result"),resultTitle=el("h2"),resultText=el("p","cr5-result-text");
 const finishActions=el("div","cr5-actions");polite(resultText);
 done.append(resultTitle,resultText,finishActions);
 shell.append(header,prep,arena,done);root.append(shell);
 const parties=new Map();
 function register(slot,parent){
  const button=el("button","cr5-button");button.type="button";button.disabled=true;
  const unit={button,current:null,click:null};
  unit.click=e=>{
   const a=unit.current;
   if(e.isTrusted!==true||!a?.enabled||button.disabled||button.hidden||parent.hidden||parent.inert)return;
   onAction?.(a.id);
  };
  button.addEventListener("click",unit.click);parent.append(button);parties.set(slot,unit);
 }
 register("equip",card);register("start",prep);register("arenaAction",arenaActions);
 register("retry",finishActions);register("replay",finishActions);register("prepare",finishActions);
 let disposed=false;
 function render(next){
  if(disposed)return;
  const p=projectRainGalleryView(next);
  data(shell,"phase",p.phase);set(role,"当前角色："+p.role);
  hidden(prep,p.phase!=="prepare");hidden(arena,!p.inArena);hidden(done,!p.showResult);
  set(gear,p.gearState);
  set(life,"生命 "+p.hp);set(boss,"首领 "+p.bossHp);attr(boss,"aria-label",BOSS_NAME+"，生命 "+p.bossHp);
  set(segment,p.segment?"第 "+p.segment+" / 2 段":"—");
  set(armor,p.armorText);data(armor,"armorState",p.armorState||"unknown");
  attr(armor,"aria-hidden",p.armorState===null?"true":"false");
  set(liveCue,p.cue.text);data(liveCue,"step",p.cue.step);
  data(pads,"inactive",p.running?"false":"true");
  if(pads.inert!==!p.running)pads.inert=!p.running;
  for(const n of Object.values(controls))if(n.disabled===p.running)n.disabled=!p.running;
  if(canvas.tabIndex!==(p.running?0:-1))canvas.tabIndex=p.running?0:-1;
  set(resultTitle,p.resultTitle);set(resultText,p.resultText);
  for(const [slot,unit] of parties){
   const a=p[slot];unit.current=a;
   hidden(unit.button,!a);const disabled=!a?.enabled||!onAction;if(unit.button.disabled!==disabled)unit.button.disabled=disabled;
   if(a){data(unit.button,"action",a.id);set(unit.button,a.label);attr(unit.button,"aria-busy",a.busy?"true":"false");}
  }
  return p;
 }
 function destroy(){
  if(disposed)return;
  disposed=true;
  for(const {button,click} of parties.values())button.removeEventListener("click",click);
  shell.remove();
 }
 render({phase:"prepare"});
 return Object.freeze({element:shell,canvas,actorCanvas,controls:Object.freeze(controls),render,destroy});
}
let mountSerial=0;
