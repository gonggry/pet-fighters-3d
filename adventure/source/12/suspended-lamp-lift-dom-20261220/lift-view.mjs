// Sixth-stage pure view. Importing does not create anything and has no input, timers or persistence.
export const LIFT_STAGE_ID="suspended-lamp-lift";
export const AREA_NAME="悬灯升台", BOSS_NAME="牵灯悬偶";
export const CANVAS_SIZE=Object.freeze({width:940,height:414});
export const CONTROL_BITS=Object.freeze({left:1,right:2,hit:16});
const actors=Object.freeze(["噜噜","绒月","团团","绯绯","年糕","冰宝","小满","凛风"]);
const corePhases=new Set(["dock","dock-rest","rising-low","rising-mid","mid-pause","rising-high","lit","countering","descending","exit","failed","cleared"]);
const uiPhases=new Set(["playing","paused","clear","defeat"]);
const roleOK=n=>Number.isInteger(n)&&n>=0&&n<actors.length;
const validFrame=f=>f?.stageId===LIFT_STAGE_ID&&f?.levelId===LIFT_STAGE_ID&&roleOK(f.roleId)&&corePhases.has(f.phase);
const cues=(step,text)=>Object.freeze({step,text});
const option=(id,label,enabled=true)=>Object.freeze({id,label,enabled});
const vitals=(x,max)=>Number.isInteger(x)&&x>=0&&x<=max?x+"/"+max:"－";
const tile=(untrusted)=>Array.isArray(untrusted)&&untrusted.length===2&&untrusted.every(Number.isFinite)&&untrusted[0]<untrusted[1];
const liftLayout=x=>x?.stageId===LIFT_STAGE_ID&&tile(x.boardMark)&&Number.isFinite(x.floor)&&Number.isFinite(x.exitX)?x:null;
const mark=(f,b)=>b&&f.onPlatform===true&&Number.isFinite(f.x)&&f.x>=b.boardMark[0]&&f.x<=b.boardMark[1];
const landing=(f,b)=>!!b&&f.grounded===true&&f.y===b.floor&&f.platformY===b.floor&&f.riding===false;
const lampAtDock=f=>f.riding===true&&f.platformMoving===false&&
 (f.lightIndex===1&&f.checkpoint==="low"||f.lightIndex===2&&f.checkpoint==="high");
const exitValid=(f,b)=>f.exitOpen===true&&f.exitX===b?.exitX&&f.bossHp===0&&landing(f,b);

/** Render from the actual authored layout and reducer frame; no wall clock, projected time, or physics. */
export function projectLiftCue(f,layout){
 const b=liftLayout(layout);
 if(!validFrame(f))return cues("ready","到台面右端，再松手。");
 if(f.paused===true)return cues("paused","已暂停，继续后再操作。");
 switch(f.phase){
 case "dock":
  if(mark(f,b))return cues("board","松开方向，等升台。");
  if(tile(f.sweepWarningRange)&&f.sweepRemaining>0&&f.x<f.sweepWarningRange[1])
   return f.x>=f.sweepWarningRange[0]?cues("sweep-warning","离开检修带。链条将扫。"):cues("sweep-wait","先等扫链，再上前。");
  if(f.sweepActive===true&&tile(f.sweepActiveRange)&&f.x<f.sweepActiveRange[1])
   return cues("sweep","暂离检修带，等扫链结束。");
  return cues("approach","到台面右端，再松手。");
 case "dock-rest":return mark(f,b)?cues("bottom-wait","松开方向，等升台重启。"):cues("approach","到台面右端，再松手。");
 case "rising-low":case "rising-mid":case "rising-high":
  return cues("rising","继续等。升台还在上升。");
 case "mid-pause":return cues("mid-wait","继续等升台。灯没亮。");
 case "lit":
  if(f.lightOpen===true&&f.canCounter===true&&lampAtDock(f))return cues("strike","灯亮。松手点攻 / J。");
  if(f.lightOpen===true&&f.lightRemaining===0)return cues("unavailable","这轮来不及了，等台落下。");
  return cues("lit-wait","等出手提示，先别点攻。");
 case "countering":return cues("counter","反击已起手，留在升台。");
 case "descending":return f.bossHp===0
  ?cues("land-first","先等落地，再去出口。")
  :cues("descending","等升台落地，准备下一次。");
 case "exit":return exitValid(f,b)
  ?cues("exit","走右端出口。升台已落地。"):cues("land-first","先等升台落地。");
 case "cleared":return exitValid(f,b)&&f.x>=b.exitX
  ?cues("clear","已从地面出口离开。"):cues("land-first","先等升台落地。");
 case "failed":return cues("defeat","生命用尽，本次结束。");
 default:return cues("ready","到台面右端，再松手。");
 }
}
export function projectLiftView(s={},layout){
 if(!s||typeof s!=="object")s={};
 const b=liftLayout(layout),role=roleOK(s.roleId)?actors[s.roleId]:"待确认";
 const f=validFrame(s.frame)&&s.frame.roleId===s.roleId?s.frame:null;
 let phase="prepare";
 if(f&&uiPhases.has(s.phase)){
  if(f.phase==="cleared"&&exitValid(f,b)&&Number.isFinite(f.x)&&f.x>=b.exitX&&f.paused===false)phase="clear";
  else if(f.phase==="failed"&&f.hp===0)phase="defeat";
  else if(f.phase==="cleared"||f.phase==="failed")phase="await-result";
  else phase=f.paused===true?"paused":"playing";
 }
 const ready=phase==="prepare"&&s.phase==="prepare"&&b!==null&&roleOK(s.roleId)&&s.ready===true;
 const inArena=phase==="playing"||phase==="paused"||phase==="await-result",running=phase==="playing";
 const c=projectLiftCue(f,b);
 const start=phase==="prepare"?option("start",ready?"开始挑战":"正在准备…",ready):null;
 const inGame=running?option("pause","暂停"):phase==="paused"?option("resume","继续",s.canResume!==false):null;
 const finish=phase==="clear"||phase==="defeat";
 return Object.freeze({phase,role,ready,running,inArena,finish,start,inGame,
  finishTitle:phase==="clear"?"本次挑战完成":phase==="defeat"?"本次挑战未完成":"",
  finishText:phase==="clear"?"已从地面出口离开。":phase==="defeat"?"避开检修带的扫链，到台面右端松手。":"",
  replay:finish?option("replay",phase==="clear"?"再打一局":"重试本关"):null,
  prepare:finish?option("prepare","返回关前"):null,
  hp:vitals(f?.hp,3),bossHp:vitals(f?.bossHp,2),light:f?.lightIndex===1||f?.lightIndex===2?f.lightIndex:null,
  cue:phase==="await-result"?cues("await-result","在确认本次挑战结果。"):c
 });
}

let mountSerial=0;
export function mountLiftView(root,{layout,onAction}={}){
 const doc=root?.ownerDocument;
 if(!doc?.createElement||typeof root.append!=="function")throw new TypeError("Expected an independent lift view root");
 if(onAction!==undefined&&typeof onAction!=="function")throw new TypeError("onAction must be a function");
 const el=(tag,cl,text)=>{const n=doc.createElement(tag);if(cl)n.className=cl;if(text!==undefined)n.textContent=text;return n;};
 const set=(n,v)=>{if(n.textContent!==v)n.textContent=v;};
 const attr=(n,k,v)=>{if(n.getAttribute(k)!==v)n.setAttribute(k,v);};
 const data=(n,k,v)=>{if(n.dataset[k]!==v)n.dataset[k]=v;};
 const hidden=(n,v)=>{if(n.hidden!==v)n.hidden=v;if(n.inert!==v)n.inert=v;};
 const live=n=>{attr(n,"role","status");attr(n,"aria-live","polite");attr(n,"aria-atomic","true");};

 const shell=el("section","sl6"),head=el("header","sl6-head"),caption=el("div"),role=el("p","sl6-role");
 caption.append(el("p","sl6-kicker","冒险 · 第 6 关"),el("h1","sl6-title",AREA_NAME));head.append(caption,role);
 const prep=el("section","sl6-prep");
 prep.append(el("p","sl6-intro","走到台面右端，松开方向等升台。中途停也先等，灯亮再点攻。"));
 const arena=el("section","sl6-arena"),hud=el("div","sl6-hud"),hp=el("p","sl6-life"),boss=el("p","sl6-boss"),lamp=el("p","sl6-lamp");
 hud.append(hp,boss,lamp);
 const call=el("p","sl6-cue");live(call);
 const scene=el("div","sl6-scene"),canvas=el("canvas","sl6-board"),actorCanvas=el("canvas","sl6-actor");
 for(const c of [canvas,actorCanvas]){c.width=CANVAS_SIZE.width;c.height=CANVAS_SIZE.height;}
 attr(canvas,"aria-label",AREA_NAME+"战斗画面");attr(actorCanvas,"aria-hidden","true");actorCanvas.tabIndex=-1;
 scene.append(canvas,actorCanvas);
 const pads=el("div","sl6-pads"),controls=Object.create(null);
 attr(pads,"role","group");attr(pads,"aria-label","触屏操作");
 for(const [key,label,description] of [["left","左移","向左移动"],["right","右移","向右移动"],["hit","攻","攻击"]]){
  const c=el("button","sl6-pad sl6-"+key,label);c.type="button";c.tabIndex=-1;
  data(c,"control",key);data(c,"bit",String(CONTROL_BITS[key]));attr(c,"aria-label",description);
  pads.append(c);controls[key]=c;
 }
 const help=el("p","sl6-help","键盘：A / D 或方向键移动。松开方向，按 J 攻击。触屏：松开方向，点「攻」。");
 help.id="sl6-help-"+(++mountSerial);attr(canvas,"aria-describedby",help.id);
 const arenaActions=el("div","sl6-actions sl6-arena-actions");
 arena.append(hud,call,scene,pads,help,arenaActions);
 const finish=el("section","sl6-finish"),finishTitle=el("h2"),finishText=el("p","sl6-finish-text"),finishActions=el("div","sl6-actions");
 live(finishText);finish.append(finishTitle,finishText,finishActions);
 shell.append(head,prep,arena,finish);root.append(shell);

 const slots=new Map();
 function bindSlot(id,parent){
  const button=el("button","sl6-button");button.type="button";button.disabled=true;
  const slot={node:button,action:null};
  const click=e=>{
   const a=slot.action;
   if(e.isTrusted!==true||!a?.enabled||button.disabled||button.hidden||parent.hidden||parent.inert)return;
   onAction?.(a.id);
  };
  slot.click=click;button.addEventListener("click",click);parent.append(button);slots.set(id,slot);
 }
 bindSlot("start",prep);bindSlot("inGame",arenaActions);bindSlot("replay",finishActions);bindSlot("prepare",finishActions);
 let disposed=false;
 function render(model){
  if(disposed)return;
  const p=projectLiftView(model,layout);
  data(shell,"phase",p.phase);set(role,"当前角色："+p.role);
  hidden(prep,p.phase!=="prepare");hidden(arena,!p.inArena);hidden(finish,!p.finish);
  set(hp,"生命 "+p.hp);set(boss,"首领 "+p.bossHp);attr(boss,"aria-label",BOSS_NAME+"，生命 "+p.bossHp);
  set(lamp,p.light?"第 "+p.light+" / 2 盏":"－");
  set(call,p.cue.text);data(call,"step",p.cue.step);
  data(pads,"inactive",p.running?"false":"true");if(pads.inert!==!p.running)pads.inert=!p.running;
  for(const control of Object.values(controls))if(control.disabled===p.running)control.disabled=!p.running;
  if(canvas.tabIndex!==(p.running?0:-1))canvas.tabIndex=p.running?0:-1;
  set(finishTitle,p.finishTitle);set(finishText,p.finishText);
  for(const [key,slot] of slots){
   const a=p[key];slot.action=a;hidden(slot.node,!a);
   const inactive=!a?.enabled||!onAction;if(slot.node.disabled!==inactive)slot.node.disabled=inactive;
   if(a){data(slot.node,"action",a.id);set(slot.node,a.label);}
  }
  return p;
 }
 function destroy(){
  if(disposed)return;disposed=true;
  for(const {node,click} of slots.values())node.removeEventListener("click",click);
  shell.remove();
 }
 render({phase:"prepare"});
 return Object.freeze({element:shell,canvas,actorCanvas,controls:Object.freeze(controls),render,destroy});
}
