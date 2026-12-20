import {createPinebellWorkshopStage as makeRun} from "./pinebell-workshop.mjs";
import {readWorkshopGate} from "./workshop-gate.mjs";
import {bindWorkshopSettlement,readWorkshopMaterial} from "./workshop-settlement.mjs";
import {createWorkshopView,workshopCue} from "./workshop-view.mjs";
import {createRidgeInput,RIDGE_KEYS} from "/adventure/ridge/ridge-input.mjs";
import {createRidgeLabSteps} from "/adventure/ridge/ridge-lab-steps.mjs";
import {makeBossNameplate} from "/adventure/ridge/ridge-boss-nameplate.mjs";
import {createRoleReadyGate} from "/adventure/ridge/role-ready-gate.mjs";

export function mountWorkshop({source}){
 const by=id=>document.getElementById("workshop-"+id);
 const [stage,hero,splash,status,cue,start,pause,retry,life,back]=["stage","hero","splash","a11y","cue","start","pause","retry","health","back"].map(by);
 const ctx=stage.getContext("2d"),pads=[...document.querySelectorAll(".workshop-pads button")];
 const input=createRidgeInput(),view=createWorkshopView();
 const run=makeRun({alreadyOffered:readWorkshopMaterial(source.getStorage).owned});
 const binder=bindWorkshopSettlement(run,source.getStorage),steps=createRidgeLabSteps(run,binder.step);
 const boss=makeBossNameplate(by("boss"),view.boss);
 let mode="loading",layer=null,ticketInUse=null,prev=null,acc=0,dirty=true,pending=false,lastLine="";
 const owners=new Map();
 const put=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
 function show(text,announce=false){lastLine=text;put(cue,text);if(announce)put(status,text);}
 const clockReset=()=>{prev=null;acc=0;};
 const active=el=>el===stage||pads.includes(el);
 const savedGate=()=>readWorkshopGate(source).allowed;
 function modeTo(next){
  mode=next;stage.dataset.mode=next;input.setEnabled(next==="running");owners.clear();clockReset();
  start.hidden=!["ready","loading","error"].includes(next);start.disabled=next==="loading";
  retry.disabled=next!=="ended"&&next!=="paused";
  pause.disabled=next!=="running"&&next!=="paused";put(pause,next==="paused"?"继续":"暂停");
  for(const b of pads)b.disabled=next!=="running";
  hero.hidden=!layer;splash.hidden=!["ready","loading","error"].includes(next);
  dirty=true;
 }
 function refresh(){
  const f=run.snapshot();
  stage.dataset.tick=f.tick;stage.dataset.x=f.x;stage.dataset.y=f.y;stage.dataset.phase=f.phase;
  stage.dataset.ready=f.canReflect?"yes":"no";stage.dataset.bossHp=f.bossHp;stage.dataset.hp=f.hp;
  stage.dataset.wheel=f.wheelX??"";stage.dataset.material=pending?"pending":"";
  life.hidden=mode==="loading"||mode==="error";
  put(life,"生命 "+f.hp+"/3");boss();
 }
 function stopLayer(){
  layer?.close();layer=null;delete stage.dataset.original;
  if(ticketInUse)roleGate.fail(ticketInUse,"draw-failed");
  modeTo("error");put(splash,"没有加载到原角色。");put(start,"重试角色加载");
 }
 const roleGate=createRoleReadyGate({
  onLoad(t){
   ticketInUse=t;modeTo("loading");
   import("/ai21-render/player.mjs")
    .then(({createOriginalPlayerLayer})=>createOriginalPlayerLayer(hero,0,{floor:313,isCurrent:()=>roleGate.isCurrent(t)}))
    .then(next=>{
     if(!next||!roleGate.isCurrent(t)){next?.close();return;}
     layer=next;view.accept(run.snapshot());
     if(!view.draw(ctx,layer,true))throw new Error("first Workshop render");
     stage.dataset.original="yes";modeTo("ready");put(splash,"准备完成。");put(start,"开始");roleGate.ready(t);
    }).catch(()=>{if(roleGate.isCurrent(t))stopLayer();});
  },
  onEnter(){
   if(mode!=="ready"||!layer||document.hidden||!document.hasFocus()||!savedGate())return false;
   show(workshopCue(run.snapshot()),true);modeTo("running");stage.focus({preventScroll:true});return true;
  }
 });
 start.addEventListener("click",()=>{if(mode==="error")roleGate.retry();else if(savedGate())roleGate.requestStart(0);});
 function pauseGame(){if(mode==="running"){modeTo("paused");show("已暂停。",true);}}
 pause.addEventListener("click",()=>{
  if(mode==="running")pauseGame();
  else if(mode==="paused"){modeTo("running");show(workshopCue(run.snapshot()),true);stage.focus({preventScroll:true});}
 });
 function present(r){
  if(r?.status==="saved"||r?.status==="already-owned"){
   pending=false;put(retry,"重新开始");
   show(r.status==="saved"?"通关，已获得回响齿片。":"通关，已持有回响齿片。",true);
  }else{
   pending=true;put(retry,"重试保存");show("回响齿片待保存，请留在本页。",true);
  }
  dirty=true;
 }
 retry.addEventListener("click",()=>{
  if(mode!=="ended"&&mode!=="paused")return;
  if(pending){present(binder.retrySave());return;}
  if(!savedGate())return;
  steps.restart();view.reset();view.accept(run.snapshot());modeTo("running");
  input.setEnabled(true,{newAttempt:true});put(retry,"重新开始");show(workshopCue(run.snapshot()),true);stage.focus({preventScroll:true});
 });
 back.addEventListener("click",e=>{if(pending){e.preventDefault();show("请先重试保存回响齿片。",true);}});
 addEventListener("blur",pauseGame);
 document.addEventListener("visibilitychange",()=>{if(document.hidden)pauseGame();});
 document.addEventListener("focusout",e=>{
  if(mode!=="running")return;
  for(const [code,entry] of owners){
   if(entry.pad===e.target){input.pointerUp(entry.id,{canceled:true});owners.delete(code);}
  }
  if(active(e.target)&&!active(e.relatedTarget)){input.setEnabled(false);owners.clear();input.setEnabled(true);}
 });
 document.addEventListener("keydown",e=>{
  if(mode!=="running"||!active(document.activeElement)||e.altKey||e.ctrlKey||e.metaKey)return;
  if(Object.hasOwn(RIDGE_KEYS,e.code)&&e.code!=="KeyL"){e.preventDefault();input.keyDown(e.code,{repeat:e.repeat});return;}
  const pad=pads.find(b=>b===document.activeElement);
  if(!pad||!["Enter","Space"].includes(e.code))return;
  e.preventDefault();if(e.repeat||owners.has(e.code))return;
  const id=e.code==="Enter"?-1:-2;
  if(input.pointerDown(id,Number(pad.dataset.bit)))owners.set(e.code,{id,pad});
 });
 document.addEventListener("keyup",e=>{
  input.keyUp(e.code);if(owners.has(e.code)){e.preventDefault();input.pointerUp(owners.get(e.code).id);owners.delete(e.code);}
 });
 for(const b of pads){
  b.addEventListener("pointerdown",e=>{
   if(b.disabled||e.button!==0||!input.pointerDown(e.pointerId,Number(b.dataset.bit)))return;
   e.preventDefault();b.setPointerCapture(e.pointerId);
  });
  b.addEventListener("pointerup",e=>input.pointerUp(e.pointerId));
  for(const type of ["pointercancel","lostpointercapture"])b.addEventListener(type,e=>input.pointerUp(e.pointerId,{canceled:true}));
 }
 function animate(t){
  requestAnimationFrame(animate);
  if(mode==="running"){
   if(prev!==null)acc+=Math.min(80,Math.max(0,t-prev));prev=t;
   while(acc>=1000/60&&mode==="running"){
    acc-=1000/60;
    const s=steps.fixed(input.consumeStepWithAttack()),f=s.result.frame;
    view.accept(f,s.result.events);dirty=true;
    if(s.stopped){
     modeTo("ended");
     if(s.settlement)present(s.settlement);
     else if(f.phase==="cleared")show(readWorkshopMaterial(source.getStorage).owned?"通关，已持有回响齿片。":"已通关。",true);
     else{put(retry,"重试战斗");show("本次未过，重试战斗。",true);}
     break;
    }
    const next=workshopCue(f);if(next!==lastLine)show(next,s.result.events.length>0||f.canReflect===true);
   }
  }
  if(!dirty)return;dirty=false;
  if(layer&&mode!=="loading"&&!view.draw(ctx,layer,mode!=="running"))stopLayer();
  refresh();
 }
 roleGate.select(0);requestAnimationFrame(animate);
}
