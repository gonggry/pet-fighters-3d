import {readWorkshopGate} from "/adventure/workshop/workshop-gate.mjs";
import {mountWorkshopEntry} from "/adventure/workshop/workshop-entry.mjs";
import {createLanternRidgeBossStage} from "./windbox-lantern-boss.mjs";
import {createRidgeLabSteps} from "./ridge-lab-steps.mjs";
import {createWindboxStageView} from "./windbox-stage-view.mjs";
import {readRidgeReward,bindRidgeSettlement} from "./ridge-settlement.mjs";
import {mountRidgeSettlement} from "./ridge-settlement-ui.mjs";
import {makeBossNameplate} from "./ridge-boss-nameplate.mjs";
import {readRidgeGate} from "./ridge-gate.mjs";
import {captureRidgeGear} from "./ridge-equipment.mjs";
import {mountRidgeEquipment} from "./ridge-equipment-ui.mjs";
import {projectAdventureExperience} from "./adventure-xp.mjs";
import {createRidgeInput,RIDGE_KEYS} from "./ridge-input.mjs";
import {RIDGE_VIEWPORT,projectRidgeLayout,ridgeCueCopy} from "./ridge-view-model.mjs";
import {createRidgePlayerFrame} from "./ridge-player-frame.mjs";
import {createRoleReadyGate} from "./role-ready-gate.mjs";
import {createRidgeFeedback} from "./feedback.mjs";

const by=id=>document.getElementById(id);
const [stage,hero,splash,status,cue,start,pause,retry]=["stage","hero","splash","a11y","cue","start","pause","retry"].map(by);
const pads=[...document.querySelectorAll(".pads button")],ctx=stage.getContext("2d");
const getStorage=()=>window.localStorage;
const admission=readRidgeGate({origin:location.origin,getStorage});
if(!admission.allowed)throw new Error("A saved first clear is required");
const stageRun=createLanternRidgeBossStage({alreadyOffered:readRidgeReward(getStorage).owned,equippedCharm:admission.equipped,equippedBrace:captureRidgeGear(getStorage).braceEquipped});
const binder=bindRidgeSettlement(stageRun,getStorage);
const steps=createRidgeLabSteps(stageRun,binder.step);
const arenaView=createWindboxStageView(),inArena=()=>steps.snapshot().segment==="arena";
const drawBossPlate=makeBossNameplate(by("boss-plate"),()=>arenaView.current()?.boss??null);
const hp=by("ridge-hearts"),back=by("ridge-return"),charm=by("ridge-charm");
const input=createRidgeInput(),rendererFrame=createRidgePlayerFrame();
let run=steps.ridgeView(),shape=projectRidgeLayout(run.layout),model=rendererFrame(run),layer=null,ticketInUse=null,feedback=createRidgeFeedback(run);
let mode="readying",prev=null,acc=0,end=false,needsPaint=true,publicCue=null;
const padKeys=new Map();
const put=(el,s)=>{if(el.textContent!==s)el.textContent=s;};
const resetClock=()=>{prev=null;acc=0;};
const isControl=el=>el===stage||el===charm||pads.includes(el);
const show=(s,b=false)=>{put(cue,s);if(b)put(status,s);};
const rewardUI=mountRidgeSettlement({retry,show,getAttempt:()=>stageRun.attempt,readReward:()=>readRidgeReward(getStorage),retrySave:binder.retrySave});
const gearUI=mountRidgeEquipment({root:by("ridge-gear"),getStorage,
 canShow:()=>mode==="ended"&&steps.snapshot().phase==="cleared"&&!rewardUI.isPending(),
 charmCarried:()=>steps.snapshot().charmEquipped===true,announce:t=>put(status,t)});
let workshopClearAttempt=null;
const workshopEntry=mountWorkshopEntry(by("workshop-entry"),{
 readUnlock:()=>!rewardUI.isPending()&&(mode==="ready"||(mode==="ended"&&workshopClearAttempt===stageRun.attempt))&&
   readWorkshopGate({origin,getStorage}).allowed===true,
 navigate:()=>location.assign("/adventure/workshop/")
});
const xp=by("ridge-xp");
function syncAdventurePanel(){
 gearUI.refresh();
 const visible=mode==="ready"||mode==="ended";
 xp.hidden=!visible;
 if(!visible)return;
 const experience=projectAdventureExperience({windbell:readRidgeGate({origin:location.origin,getStorage}),ridge:readRidgeReward(getStorage)});
 put(xp,experience.total===null?"冒险经验暂不可读":"冒险经验 "+experience.total);
}
const syncPads=()=>{for(const b of pads)b.disabled=mode!=="running"||(Number(b.dataset.bit)===16&&!inArena());};
back.addEventListener("click",e=>{if(rewardUI.isPending()){e.preventDefault();show("护风扣待保存，请先重试保存。",true);}});
function syncCharm(){
 const frame=steps.snapshot();
 charm.hidden=!frame.charmEquipped||!inArena();
 charm.disabled=mode!=="running"||!frame.charmCanHeal;
 put(charm,frame.charmUsed?"回春已用":"青芽回春 +1");
}
charm.addEventListener("click",()=>{
 if(charm.disabled||mode!=="running"||!stageRun.requestHeal())return;
 syncCharm();stage.focus({preventScroll:true});
});
function arenaCue(announce=false){
 const line=arenaView.current()?.cue??"";
 if(line!==publicCue){publicCue=line;show(line,announce);}
}
function visibleCue(c,f){
 const fresh=ridgeCueCopy(c);
 return f.result??(c.live||c.sheltered?fresh:(f.help?.text??fresh));
}
function paintCue(c=run.cues(),f=feedback.view(),line=visibleCue(c,f)){
 if(end)return {text:ridgeCueCopy(c,{cleared:true}),arrow:null};
 const m=run.motion(), p=run.snapshot();
 const lowland=c.live?.kind==="move-to-lee"&&m.grounded&&p.y===0&&p.x>=run.layout.right;
 return {text:f.result??(lowland?"避风可略过，出口在前。":line),arrow:lowland?null:c.guidance};
}
function setMode(next){
 mode=next;
 if(next!=="ended"){workshopClearAttempt=null;workshopEntry.refresh();}
 if(next!=="running")stageRun.cancelHeal();
 syncCharm();
 padKeys.clear();input.setEnabled(next==="running");
 resetClock();
 stage.dataset.mode=next;
 syncPads();
 pause.disabled=next!=="running"&&next!=="paused";
 put(pause,next==="paused"?"继续":"暂停");
 retry.disabled=next!=="paused"&&next!=="ended";
 start.hidden=next!=="ready"&&next!=="readying"&&next!=="failed";
 splash.hidden=next!=="ready"&&next!=="readying"&&next!=="failed";
 hero.hidden=next==="failed"||next==="readying";
 if(next==="paused"){if(!inArena())feedback.cancelHelp();show("已暂停。选择「继续」回到当前进度。",true);}
 syncAdventurePanel();
 needsPaint=true;
}
function broken(){
 layer?.close();layer=null;delete stage.dataset.original;
 if(ticketInUse)gate.fail(ticketInUse,"draw-failed");
 setMode("failed");
 put(splash,"原角色加载或绘制失败，原型尚未开始。");
 put(start,"重新载入角色");
 show("没有用占位图替代角色。",true);
}
const gate=createRoleReadyGate({
 onLoad(ticket){
   ticketInUse=ticket;
   put(splash,"正在准备原角色…");put(start,"开始");setMode("readying");
   import("/ai21-render/player.mjs")
    .then(({createOriginalPlayerLayer})=>createOriginalPlayerLayer(hero,0,{floor:RIDGE_VIEWPORT.groundY,isCurrent:()=>gate.isCurrent(ticket)}))
    .then(next=>{
     if(!next||!gate.isCurrent(ticket)){next?.close();return;}
     layer=next;
     if(!layer.draw(model,{scroll:RIDGE_VIEWPORT.scrollX,paused:true}))throw new Error("first render");
     stage.dataset.original="yes";
     setMode("ready");put(splash,"原角色已就绪。");
     gate.ready(ticket);
    })
    .catch(()=>{if(gate.isCurrent(ticket)){gate.fail(ticket);broken();}});
 },
 onEnter(){
  if(mode!=="ready"||!layer||document.hidden||!document.hasFocus())return false;
  setMode("running");show("向右到台阶前，再跳上平台。",true);
  stage.focus();return true;
 }
});
start.addEventListener("click",()=>{if(mode==="failed")gate.retry();else gate.requestStart(0);});
pause.addEventListener("click",()=>{
 if(mode==="running")setMode("paused");
 else if(mode==="paused"){
  setMode("running");
  publicCue=(inArena()?arenaView.current()?.cue:paintCue().text)??"继续当前进度。";
  show(publicCue);put(status,"已继续。");
  if(document.hasFocus()&&document.activeElement===pause)stage.focus();
 }
});
retry.addEventListener("click",()=>{
 if(mode!=="paused"&&mode!=="ended")return;
 if(rewardUI.handleRetry()){syncAdventurePanel();workshopEntry.refresh();return;}
 if(!readRidgeGate({origin:location.origin,getStorage}).allowed||!rewardUI.reset())return;
 const mayFocus=document.hasFocus()&&document.activeElement===retry;
 steps.restart(captureRidgeGear(getStorage).braceEquipped);run=steps.ridgeView();shape=projectRidgeLayout(run.layout);model=rendererFrame(run);
 arenaView.reset();
 feedback=createRidgeFeedback(run);publicCue=null;end=false;layer?.reset();setMode("running");input.setEnabled(true,{newAttempt:true});
 show("新一轮已开始。",true);
 if(mayFocus&&document.hasFocus()&&(document.activeElement===retry||document.activeElement===document.body))stage.focus();
});

function stopPressed(){input.setEnabled(false);padKeys.clear();if(mode==="running")input.setEnabled(true);}
function pauseOrCancelQueued(){
 if(mode==="running")setMode("paused");
 else if(mode==="readying")gate.cancelStart();
}
addEventListener("blur",pauseOrCancelQueued);
document.addEventListener("visibilitychange",()=>{if(document.hidden)pauseOrCancelQueued();});
document.addEventListener("focusout",ev=>{
 if(mode!=="running")return;
 for(const [code,entry] of padKeys){
  if(entry.pad===ev.target){input.pointerUp(entry.owner,{canceled:true});padKeys.delete(code);}
 }
 if(isControl(ev.target)&&!isControl(ev.relatedTarget))stopPressed();
});
document.addEventListener("keydown",ev=>{
 if(mode!=="running"||!isControl(document.activeElement)||ev.altKey||ev.metaKey||ev.ctrlKey)return;
 if(Object.hasOwn(RIDGE_KEYS,ev.code)){ev.preventDefault();input.keyDown(ev.code,{repeat:ev.repeat});return;}
 const pad=pads.find(b=>b===document.activeElement);
 if(pad&&(ev.code==="Enter"||ev.code==="Space")){
  ev.preventDefault();if(ev.repeat||padKeys.has(ev.code))return;
  const owner=ev.code==="Enter"?-1:-2;
  if(input.pointerDown(owner,Number(pad.dataset.bit)))padKeys.set(ev.code,{owner,pad});
 }
});
document.addEventListener("keyup",ev=>{
 input.keyUp(ev.code);
 if(padKeys.has(ev.code)){ev.preventDefault();input.pointerUp(padKeys.get(ev.code).owner);padKeys.delete(ev.code);}
});
for(const b of pads){
 b.addEventListener("pointerdown",ev=>{
  if(b.disabled||ev.button!==0||!input.pointerDown(ev.pointerId,Number(b.dataset.bit)))return;
  ev.preventDefault();b.setPointerCapture(ev.pointerId);
 });
 b.addEventListener("pointerup",ev=>input.pointerUp(ev.pointerId));
 for(const type of ["pointercancel","lostpointercapture"])b.addEventListener(type,ev=>input.pointerUp(ev.pointerId,{canceled:true}));
}
function field(g){
 ctx.fillStyle="#243346";ctx.fillRect(0,0,stage.width,stage.height);
 ctx.fillStyle="#424f61";
 for(const p of shape.ground)ctx.fillRect(p.x0,p.y,p.x1-p.x0,stage.height-p.y);
 ctx.fillRect(shape.top.x0,shape.top.y,shape.top.x1-shape.top.x0,stage.height-shape.top.y);
 ctx.fillStyle="#9fe5d7";ctx.fillRect(shape.lee.x0,shape.lee.y,shape.lee.x1-shape.lee.x0,7);
 ctx.strokeStyle="#163747";ctx.lineWidth=2;
 for(const [x,d] of [[shape.lee.x0,1],[shape.lee.x1,-1]]){
   ctx.beginPath();ctx.moveTo(x+d*3,shape.lee.y+1);ctx.lineTo(x,shape.lee.y+1);ctx.lineTo(x,shape.lee.y+6);ctx.lineTo(x+d*3,shape.lee.y+6);ctx.stroke();
 }
 ctx.fillStyle="#ffcc72";ctx.fillRect(shape.goal.x0,shape.goal.y,shape.goal.x1-shape.goal.x0,3);
 ctx.strokeStyle="#ffcc72";ctx.beginPath();ctx.moveTo(shape.goalMarker.x-6,shape.goal.y-12);ctx.lineTo(shape.goalMarker.x,shape.goal.y-3);ctx.lineTo(shape.goalMarker.x+6,shape.goal.y-12);ctx.stroke();
 ctx.strokeStyle="#b3c6de";ctx.strokeRect(shape.cove.x-2,shape.cove.y+4,4,4);
 if(g){
  const y=shape.lee.y+12;ctx.strokeStyle="#f7fffb";ctx.lineWidth=2;
  const source=g==="left"?shape.lee.x1+20:g==="right"?shape.lee.x0-20:(shape.lee.x0+shape.lee.x1)/2;
  const tip=g==="left"?shape.lee.x1+3:g==="right"?shape.lee.x0-3:source;
  ctx.beginPath();
  if(g==="land"){ctx.moveTo(source,y+11);ctx.lineTo(tip,y);ctx.lineTo(tip-3,y+3);ctx.moveTo(tip,y);ctx.lineTo(tip+3,y+3);}
  else {const d=Math.sign(source-tip);ctx.moveTo(source,y);ctx.lineTo(tip,y);ctx.lineTo(tip+5*d,y-4);ctx.moveTo(tip,y);ctx.lineTo(tip+5*d,y+4);}
  ctx.stroke();
 }
}
function mark(){
 const f=steps.snapshot(),arena=inArena();
 stage.dataset.tick=f.tick;stage.dataset.x=f.x;stage.dataset.y=f.y;stage.dataset.act=arena?(arenaView.current()?.player.act??"idle"):f.act;
 stage.dataset.segment=f.segment;stage.dataset.phase=f.phase;
 stage.dataset.gust=arena?"":run.cues().guidance??"";
 stage.dataset.result=arena&&f.phase==="failed"?"failed":end?"cleared":"";
 if(arena){stage.dataset.hp=f.hp;stage.dataset.bossHp=f.bossHp;}
 else{delete stage.dataset.hp;delete stage.dataset.bossHp;}
 hp.hidden=!arena;if(arena)put(hp,"生命 "+f.hp+"/3");
 drawBossPlate();syncCharm();
}
function animate(time){
 requestAnimationFrame(animate);
 let paint=null;
 if(mode==="running"){
  if(prev!==null)acc+=Math.max(0,Math.min(90,time-prev));
  prev=time;
  const dt=1000/60;
  while(acc>=dt&&mode==="running"){
   acc-=dt;
   const sample=input.consumeStepWithAttack(),t=steps.fixed(sample);needsPaint=true;
   if(t.ridgeView){feedback.afterStep(t.result,sample.movement);model=rendererFrame(run);}
   else{
    if(t.entered){publicCue=null;syncPads();}
    arenaView.accept(t.result,{roleId:0});
    if(t.result.events.some(e=>e.kind==="windboxCharmHeal"))put(status,"回春生效，恢复一格生命。");
    if(!t.stopped)arenaCue(t.entered||t.result.events.length>0);
   }
   if(t.stopped){
    end=t.result.cleared;setMode("ended");
    const accepted=rewardUI.accept(t);
    if(!accepted)show(end?"已到出口。":"本次未过，选择重新开始。",true);
    if(accepted&&t.result.frame.phase==="cleared")workshopClearAttempt=stageRun.attempt;
    syncAdventurePanel();workshopEntry.refresh();
    break;
   }
   if(t.entered){resetClock();break;}
  }
  if(mode==="running"&&!inArena()){
   const c=run.cues(), f=feedback.view();
   const line=visibleCue(c,f);
   paint=paintCue(c,f,line);
   if(paint.text){
    publicCue=paint.text;show(paint.text);
    let spoken=null;
    if(f.result)spoken=feedback.claim(f.resultEvent);
    else if((c.live||!f.help)&&c.pending&&steps.acceptRidgeCue(c.pending))spoken=c.pending.kind==="move-to-lee"?"阵风预警：落在避风区内才能避开阵风。":line;
    else if(!c.live&&!c.sheltered&&f.help)spoken=feedback.claim(f.help);
    if(spoken)put(status,spoken);
   }else if(publicCue){publicCue=null;show("");}
  }
 }
 if(!needsPaint)return;
 needsPaint=false;
 try{
  if(mode==="running"||mode==="paused"||mode==="ended"){
   if(inArena()){
    if(!arenaView.draw({ctx,layer,paused:mode!=="running"}))throw Error("arena renderer unavailable");
   }else{
    field((paint??paintCue()).arrow);
    if(!layer?.draw(model,{scroll:RIDGE_VIEWPORT.scrollX,paused:mode!=="running"}))throw Error("renderer unavailable");
   }
  }
  mark();
 }catch{broken();}
}
gate.select(0);
requestAnimationFrame(animate);
