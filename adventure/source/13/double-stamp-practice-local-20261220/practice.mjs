// Dedicated loopback-only host glue. Actual award capability lives exclusively in authority.mjs.
import {DUAL_SEAL_YARD,createDualSealYard} from "./dual-seal-yard.mjs?stage4Practice=1";
import {createStage4Input} from "./input.mjs?stage4Practice=1";
import {createStampStageView} from "./scene.mjs?stage4Practice=1";
import {mountStage4View} from "./view.mjs?stage4Practice=1";
import {WEAPON_ORIGIN,LOCAL_STORY_SCOPE,createStageFourLegacyAdmission,createStageFourLockAdapter,openStageFourWeaponSession} from "./authority.mjs?stage4Practice=1";
import {readWorkshopGate} from "/adventure/workshop/workshop-gate.mjs";
import {readWorkshopMaterial} from "/adventure/workshop/workshop-settlement.mjs";

const ENTRY="/adventure/dual-seal-yard/", STEP=1000/60;
const keys=new Set(["KeyA","KeyD","ArrowLeft","ArrowRight","KeyJ"]);
const readRole=hash=>/^#role=[0-7]$/.test(hash)?Number(hash.slice(-1)):0;
export function actorFrame(f){
 const player={id:f.roleId,x:f.x,y:f.y,vy:f.vy,facing:f.facing,act:f.act,age:f.age,len:f.len,
  chain:f.chain,grounded:f.grounded,run:f.run,gait:f.gait,travel:f.travel,landed:0};
 return {attempt:f.attempt,tick:f.tick,lastMask:f.lastMask,players:[player]};
}
function boot(win,doc){
 const shell=doc.getElementById("stage4-practice"),notice=doc.getElementById("stage4-practice-status"),container=doc.getElementById("stage4-practice-view");
 if(!shell||!notice||!container)return;
 const explain=(message)=>{if(notice.textContent!==message)notice.textContent=message;notice.hidden=!message;};
 const show=(shown)=>{container.hidden=!shown;container.inert=!shown;};
 // URL is only an extra mount boundary, not the authority for a witness, clear or weapon.
 if(win.location.origin!==WEAPON_ORIGIN||win.location.pathname!==ENTRY||win.location.search!=="?stage4Practice=1"){
  shell.dataset.admission="wrong-origin";explain("此练习只允许从专用本机入口进入。");return;
 }
 const source=Object.freeze({origin:win.location.origin,getStorage:()=>win.localStorage});
 const readGate=createStageFourLegacyAdmission({readWorkshopGate,readWorkshopMaterial});
 function gateMessage(status){
  if(status==="ridge-clear-not-saved"||status==="workshop-clear-not-saved")return "先完成灯笼山脊、松钟工坊，并保存护风扣和回响齿片。";
  return "暂不能核对上一关的保存记录。原档未更改。";
 }
 const admission=readGate(source);
 shell.dataset.admission=admission.allowed?"allowed":"locked";
 if(!admission.allowed){explain(gateMessage(admission.status));return;}
 const input=createStage4Input(),art=createStampStageView(DUAL_SEAL_YARD);
 const roleId=readRole(win.location.hash);
 // Read-only first-draw sample. This run never steps, never enters the persistence authority and cannot award.
 const preview=createDualSealYard({roleId}).snapshot();
 let locks=null;try{locks=createStageFourLockAdapter({origin:source.origin,locks:win.navigator.locks});}catch{}
 const session=openStageFourWeaponSession({...source,scope:LOCAL_STORY_SCOPE,readWorkshopGate,readWorkshopMaterial,lockAdapter:locks,roleId});
 if(!session){shell.dataset.admission="locked";explain("单人练习范围未得到确认。");return;}
 const view=mountStage4View(container,{onAction:act});
 const canvas=view.canvas,ctx=canvas.getContext("2d");
 const media=win.matchMedia("(prefers-reduced-motion: reduce)");
 const pointers=new Map(),newAttackOwners=new Set(),cleanup=[];
 let layer=null,loaded=false,frame=null,previous=null,acc=0,raf=0,disposed=false,presentationError=false;
 let counterPointer=null,lastEvent="",drawnFrame=null;
 function on(obj,event,fn,opts){obj.addEventListener(event,fn,opts);cleanup.push(()=>obj.removeEventListener(event,fn,opts));}
 function resetInputs(){input.setEnabled(false);input.clear();pointers.clear();newAttackOwners.clear();counterPointer=null;}
 function stopClock(){if(raf)win.cancelAnimationFrame(raf);raf=0;previous=null;acc=0;}
 const renderModel=()=>{
  const source=session.getView(),running=source.phase==="playing";
  const mode=running&&frame?.paused?"paused":source.phase;
  const data=shell.dataset;
  data.phase=mode;data.award=source.award;data.weapon=source.weapon;data.equippedRoleId=String(source.equippedRoleId??"");
  if(frame){
   data.framePhase=frame.phase;data.tick=String(frame.tick);data.x=String(frame.x);data.y=String(frame.y);
   data.grounded=String(frame.grounded);data.canCounter=String(frame.canCounter);data.bossHp=String(frame.bossHp);
   data.weaponActive=String(frame.weaponActive);data.castId=String(frame.castId);data.lastEvent=lastEvent;
   data.weakTotal=String(frame.weakTotal);data.weakRemaining=String(frame.weakRemaining);data.attempt=String(frame.attempt);
  }else{
   for(const k of ["framePhase","tick","x","y","grounded","canCounter","bossHp","weaponActive","castId","lastEvent","weakTotal","weakRemaining","attempt"])delete data[k];
  }
  view.render({...source,phase:mode,frame,ready:loaded&&!presentationError&&source.admission.allowed===true,
   canResume:!presentationError,canRetrySave:source.canRetrySave===true,canBind:loaded&&source.canBind===true,canUnbind:loaded&&source.canUnbind===true});
 };
 function draw(f){
  if(!f||!ctx||!layer)return false;
  return art.draw(ctx,f,{reducedMotion:media.matches})===true&&layer.draw(actorFrame(f),{scroll:art.camera.scroll,paused:f.paused===true||!frame})===true;
 }
 function fault(){
  presentationError=true;resetInputs();stopClock();
  // Do not discard an already accepted pending award just because a drawing path failed.
  if(session.getView().phase==="playing"){
   const r=session.pause({trusted:true});if(r.frame)frame=r.frame;
  }
  explain("角色或场景未能绘制，本局已停止操作。若有待保存的奖励，请保留此页重试。");renderModel();
 }
 function repaint(){
  renderModel();
  if(frame&&!presentationError&&drawnFrame!==frame&&["playing","paused"].includes(shell.dataset.phase)){
   try{if(!draw(frame))return fault();drawnFrame=frame;}catch{fault();}
  }
 }
 function awaitCommit(promise){if(!promise)return;void Promise.resolve(promise).then(()=>{if(!disposed)repaint();},()=>{if(!disposed){explain("暂未核对到保存结果，请保留此页。");renderModel();}});}
 function logEvents(eventList){if(eventList?.length)lastEvent=eventList.at(-1).kind;}
 function animation(now){
  raf=0;if(disposed||presentationError||session.getView().phase!=="playing"||frame?.paused)return;
  if(previous!==null)acc+=Math.min(STEP*4,Math.max(0,now-previous));previous=now;
  try{
   for(let s=0;s<5&&acc+1e-7>=STEP;s++){
    acc-=STEP;const edges=[...newAttackOwners];newAttackOwners.clear();
    const r=session.step(input.consumeStep());
    if(!r.frame){fault();return;}
    frame=r.frame;logEvents(r.events);
    if(r.events.some(e=>e.kind==="yardCounterStart"))counterPointer=edges.length===1&&pointers.get(edges[0])===16?edges[0]:null;
    if(frame.phase!=="countering")counterPointer=null;
    if(r.reward){awaitCommit(r.reward);}
    if(session.getView().phase!=="playing"){resetInputs();stopClock();break;}
   }
   repaint();
  }catch{fault();}
  if(!raf&&!presentationError&&session.getView().phase==="playing"&&!frame?.paused)raf=win.requestAnimationFrame(animation);
 }
 function startClock(){stopClock();input.setEnabled(true);if(!raf)raf=win.requestAnimationFrame(animation);}
 function pause(){
  if(session.getView().phase!=="playing"||frame?.paused)return;
  resetInputs();stopClock();const r=session.pause({trusted:true});if(r.frame){frame=r.frame;logEvents(r.events);}repaint();
 }
 function start(){
  if(!loaded||presentationError||doc.hidden||!doc.hasFocus())return;
  const r=session.start({trusted:true});
  if(r.status!=="started"){
   session.refresh();explain(r.reason?gateMessage(r.reason):"正在处理其他关前操作。" );repaint();return;
  }
  frame=r.frame;lastEvent="";drawnFrame=null;
  try{layer.reset();repaint();}catch{fault();return;}
  if(presentationError)return;
  explain(locks?"":"此环境无法确认独占保存；可以练习，奖励未确认时保留本页。");
  canvas.focus({preventScroll:true});startClock();
 }
 function afterPrepare(replay){
  const r=session.prepareAgain({trusted:true});if(r.status!=="prepared"){repaint();return;}
  resetInputs();stopClock();frame=null;drawnFrame=null;lastEvent="";session.refresh();repaint();
  if(replay)start();
  else view.element.querySelector('[data-action="start"]:not([disabled])')?.focus({preventScroll:true});
 }
 function act(id){
  // mountStage4View forwards only trusted visible native actions. Session rechecks every mutation.
  if(disposed)return;
  if(id==="start"){start();return;}
  if(id==="pause"){pause();return;}
  if(id==="resume"&&!presentationError&&!doc.hidden&&doc.hasFocus()){
   const r=session.resume({trusted:true});if(r.frame){frame=r.frame;repaint();canvas.focus({preventScroll:true});startClock();}return;
  }
  if(id==="retry-save"){
   const promise=session.retrySave({trusted:true,attemptKey:session.getView().attemptKey});repaint();awaitCommit(promise);return;
  }
  if(id==="prepare"||id==="replay"){afterPrepare(id==="replay");return;}
  if(id==="equip-current"||id==="unequip-current"){
   const data=session.getView();
   const p=session.bind({trusted:true,action:id==="equip-current"?"equip":"unequip",roleId:data.roleId,revision:data.revision,attemptKey:data.attemptKey});
   repaint();awaitCommit(p);
  }
 }
 const keyboardTarget=x=>x===canvas||Object.values(view.controls).includes(x);
 const playable=()=>session.getView().phase==="playing"&&!frame?.paused&&!presentationError;
 on(doc,"keydown",e=>{
  if(!e.isTrusted||!playable()||!keyboardTarget(doc.activeElement)||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.code==="Escape"){e.preventDefault();pause();return;}
  if(!keys.has(e.code))return;e.preventDefault();
  if(input.accept({type:"keydown",code:e.code,repeat:e.repeat})&&e.code==="KeyJ")newAttackOwners.add("keyboard");
 });
 on(doc,"keyup",e=>{if(e.isTrusted&&keys.has(e.code))input.accept({type:"keyup",code:e.code});});
 for(const el of Object.values(view.controls))on(el,"pointerdown",e=>{
  if(!e.isTrusted||!playable()||e.button!==0&&e.button!==undefined)return;
  const control=Number(el.dataset.bit);
  if(!input.accept({type:"pointerdown",pointerId:e.pointerId,control,button:e.button}))return;
  e.preventDefault();pointers.set(e.pointerId,control);
  if(control===16)newAttackOwners.add(e.pointerId);
  try{el.setPointerCapture(e.pointerId);}catch{}
 },{passive:false});
 for(const type of ["pointerup","pointercancel","lostpointercapture"])on(win,type,e=>{
  if(!e.isTrusted||!pointers.has(e.pointerId))return;
  input.accept({type,pointerId:e.pointerId});pointers.delete(e.pointerId);
  if(counterPointer!==e.pointerId)return;counterPointer=null;
  // Normal touch-up preserves the eligible short attack; only cancel a known launched owner.
  if(type!=="pointerup"&&playable()){
   const r=session.cancelInput({trusted:true});if(r.frame){frame=r.frame;logEvents(r.events);repaint();}
  }
 },true);
 on(doc,"focusout",e=>{
  if(playable()&&keyboardTarget(e.target)&&e.relatedTarget&&!keyboardTarget(e.relatedTarget)){
   resetInputs();input.setEnabled(true);
  }
 });
 on(win,"blur",pause);on(doc,"visibilitychange",()=>{if(doc.hidden)pause();});
 on(win,"pagehide",e=>{
  pause();if(e.persisted)return;disposed=true;stopClock();resetInputs();session.dispose();layer?.close();view.destroy();
  for(const fn of cleanup.splice(0))fn();
 });
 on(win,"pageshow",e=>{if(e.persisted&&session.getView().phase==="prepare"){session.refresh();repaint();}});
 // Leave/refresh warning is advisory on browsers; the mounted UI never offers another exit in a pending state.
 on(win,"beforeunload",e=>{
  const p=session.getView();if(p.phase!=="clear"||!p.canRetrySave&&p.award!=="saving")return;
  e.preventDefault();e.returnValue=true;
 });
 show(true);explain("正在准备原角色和试验画面…");repaint();
 if(!ctx){fault();return;}
 // Use the unchanged, original renderer resource from the qualified loopback baseline.
 void import("/ai21-render/player.mjs").then(({createOriginalPlayerLayer})=>
  createOriginalPlayerLayer(view.actorCanvas,roleId,{floor:art.camera.floorY,isCurrent:()=>!disposed})).then(p=>{
   if(disposed){p?.close();return;}if(!p){fault();return;}layer=p;
   try{if(!draw(preview)){fault();return;}loaded=true;shell.dataset.original="yes";explain(locks?"":"此环境无法确认独占保存；可以练习，奖励未确认时保留本页。");repaint();}catch{fault();}
  }).catch(()=>{if(!disposed)fault();});
}
if(typeof window!=="undefined"&&typeof document!=="undefined")boot(window,document);
