// Dedicated local-only Stage 6 v2 scope. Ordinary, PvP and the Stage 6 base controller cannot invoke this slot.
import {createSuspendedLampLift,SUSPENDED_LAMP_LIFT as B} from "./core.mjs?stage6Tuning=1";
import {TUNING_ORIGIN,LOCAL_TUNING_SCOPE,readStageSixAdmission,createStageSixLockAdapter,openStageSixTuningSession} from "./authority.mjs?stage6Tuning=1";
import {ARMOR_KEY} from "./r5-receipt.mjs?stage6Tuning=1";
import {WEAPON_KEY} from "./r4-receipt.mjs?stage6Tuning=1";
import {createSuspendedLampLiftView} from "./lift-scene.mjs?stage6Tuning=1";
import {mountLiftView} from "./view.mjs?stage6Tuning=1";
import {mountTuningCard} from "./tuning-view.mjs?stage6Tuning=1";
import {projectStageSixTuningFacade} from "./facade.mjs?stage6Tuning=1";
import {createStage4Input} from "./input.mjs?stage6Tuning=1";
import {createStage4FocusBoundary} from "./focus.mjs?stage6Tuning=1";

const ENTRY="/adventure/suspended-lamp-lift/", QUERY="?stage6Tuning=1", STEP=1000/60;
const slotKey="pet-fighters.adventure.stage6.tuning:private-preview-v2",lockName="pet-fighters.adventure.stage6.tuning:private-preview-write-v2";
const keys=new Set(["KeyA","KeyD","ArrowLeft","ArrowRight","KeyJ"]);
const roleFrom=hash=>/^#role=[0-7]$/.test(hash)?Number(hash.slice(-1)):null;
const gateText=status=>status==="missing"?"先完成铜栈雨廊并保存折棱护甲。不必装备。":"暂不能核对铜栈雨廊的保存记录。原档未改。";
const lockText="此环境无法独占保存。可练习，若调校资格待确认，请保留本页。";
const actorState=f=>({attempt:f.attempt,tick:f.tick,lastMask:f.lastMask,players:[{
 id:f.roleId,x:f.x,y:f.y,vy:f.vy,facing:f.facing,act:f.act,age:f.age,len:f.len,chain:f.chain,grounded:f.grounded,
 run:f.run,gait:f.gait,travel:f.travel,landed:0
}]});

function boot(win,doc){
 const shell=doc.getElementById("lift-practice"),notice=doc.getElementById("lift-practice-status"),viewRoot=doc.getElementById("lift-practice-view");
 if(!shell||!notice||!viewRoot)return;
 const text=x=>{if(notice.textContent!==x)notice.textContent=x;notice.hidden=!x;};
 const exact=()=>win.location.origin===TUNING_ORIGIN&&win.location.pathname===ENTRY&&win.location.search===QUERY;
 if(!exact()){shell.dataset.admission="wrong-origin";text("只能从专用本机调校入口进入。");return;}
 const roleId=roleFrom(win.location.hash);
 if(roleId===null){shell.dataset.admission="invalid-role";text("未确认练习角色，请从专用入口进入。");return;}
 const inScope=()=>exact()&&roleFrom(win.location.hash)===roleId;
 // The capability suppresses every previous-slot write and refuses unrelated reads.
 const source=Object.freeze({enabled:true,origin:win.location.origin,scope:LOCAL_TUNING_SCOPE,slotKey,lockName,roleId,getStorage(){
  const store=win.localStorage;
  return Object.freeze({getItem(key){
   if(key!==ARMOR_KEY&&key!==WEAPON_KEY&&key!==slotKey)throw Error("Not a sixth-stage authority dependency");
   return store.getItem(key);
  },setItem(key,value){
   if(key!==slotKey)throw Error("Cannot change earlier receipts");
   store.setItem(key,value);
  }});
 }});
 const gate=readStageSixAdmission(source);
 if(!gate.allowed){shell.dataset.admission="locked";text(gateText(gate.status));return;}
 let lockAdapter=null;
 try{lockAdapter=createStageSixLockAdapter({origin:source.origin,lockName,locks:win.navigator.locks});}catch{}
 const session=openStageSixTuningSession({...source,lockAdapter});
 if(!session){shell.dataset.admission="locked";text(gateText("unavailable"));return;}
 shell.dataset.admission="allowed";

 const view=mountLiftView(viewRoot,{layout:B,onAction:nativeAction});
 const prep=view.element.querySelector(".sl6-prep"),ending=view.element.querySelector(".sl6-finish");
 const endActions=ending.querySelector(".sl6-actions"),tuneRoot=doc.createElement("div");
 tuneRoot.className="sl6-tune-mount";prep.append(tuneRoot);
 const tune=mountTuningCard(tuneRoot,{onIntent:tuningAction});
 const canvas=view.canvas,ctx=canvas.getContext("2d"),art=createSuspendedLampLiftView(B),input=createStage4Input();
 const media=win.matchMedia("(prefers-reduced-motion: reduce)"),padNodes=new Set(Object.values(view.controls));
 const teardown=[],pointers=new Map(),attackStarts=new Set();
 let frame=null,layer=null,drawn=null,raf=0,lastTime=null,acc=0,owner=null,starting=null;
 let loaded=false,disposed=false,roleError=false,drawError=false,focusEpoch=0,focusFence=null;
 let lastEvent="",lastDenied="",hitTick=null,bossDownTick=null,groundDockedTick=null;
 const focused=()=>!doc.hidden&&doc.hasFocus();
 const playing=()=>!disposed&&!roleError&&!drawError&&session.getView().phase==="playing"&&frame?.paused!==true;
 const belongs=x=>x===canvas||padNodes.has(x)||x?.dataset?.action==="pause"&&view.element.contains(x);
 const on=(n,k,f,o)=>{n.addEventListener(k,f,o);teardown.push(()=>n.removeEventListener(k,f,o));};
 const projection=()=>projectStageSixTuningFacade({host:session.getView(),frame,renderReady:loaded&&!starting&&!roleError&&!drawError});
 function stopTime(){if(raf)win.cancelAnimationFrame(raf);raf=0;lastTime=null;acc=0;}
 function resetInput(){focusEpoch++;focusFence?.clear();input.setEnabled(false);input.clear();pointers.clear();attackStarts.clear();owner=null;}
 function resetNotes(){lastEvent="";lastDenied="";hitTick=null;bossDownTick=null;groundDockedTick=null;}
 function render(){
  if(disposed)return;
  const s=projection(),host=session.getView();
  const model=view.render({roleId,phase:host.phase,frame,ready:s.availability.canStart,
   canResume:s.actions.includes("resume"),canReplay:s.actions.includes("replay"),canPrepare:s.actions.includes("prepare")});
  if(s.phase==="clear"&&tuneRoot.parentElement!==ending)endActions.before(tuneRoot);
  else if(s.phase==="prepare"&&tuneRoot.parentElement!==prep)prep.append(tuneRoot);
  tune.render(s);
  const d=shell.dataset;
  d.phase=model.phase;d.award=s.reward;d.tuning=s.tuning.state;d.choice=s.tuning.choice;
  d.selectedEffect=s.tuning.selectedEffect??"none";d.effective=s.effective??"none";
  const fields=["phase","tick","x","y","platformY","settledTicks","checkpoint","grounded","riding","hp","bossHp","exitOpen",
   "lightIndex","lightOpen","lightRemaining","lightWindow","canCounter","contactTick","tuningEffect","attempt","dockWaitRemaining"];
  if(frame){
   for(const k of fields)d[k==="phase"?"framePhase":k]=String(frame[k]??"none");
   d.lastEvent=lastEvent;d.deniedReason=lastDenied;
   for(const [k,v] of [["hitTick",hitTick],["bossDownTick",bossDownTick],["groundDockedTick",groundDockedTick]])
    if(v!==null)d[k]=String(v);else delete d[k];
  }else for(const k of [...fields.filter(x=>x!=="phase"),"framePhase","lastEvent","deniedReason","hitTick","bossDownTick","groundDockedTick"])delete d[k];
  return model;
 }
 function paint(f,preview=false){
  if(!f||!ctx||!layer)return false;
  if(!preview&&drawn===f)return true;
  const ok=art.draw(ctx,f,{reducedMotion:media.matches})===true&&
   layer.draw(actorState(f),{scroll:art.camera.scroll,paused:preview||f.paused===true})===true;
  if(ok&&!preview)drawn=f;
  return ok;
 }
 function note(out){
  if(!out?.frame)return false;
  frame=out.frame;
  if(out.events?.length){
   lastEvent=out.events.at(-1).kind;
   for(const e of out.events){
    if(e.kind==="liftAttackDenied")lastDenied=e.reason;
    else if(e.kind==="liftAttackAccepted")lastDenied="";
    if(e.kind==="liftBossDown")bossDownTick=e.tick;
    if(e.kind==="liftGroundDocked")groundDockedTick=e.tick;
    if(e.kind==="liftLampHit")hitTick=e.tick;
   }
  }
  return true;
 }
 function fault(){
  drawError=true;stopTime();resetInput();
  if(session.getView().phase==="playing"&&!frame?.paused)note(session.pause({trusted:true}));
  shell.dataset.original="unavailable";text("没能绘制场景或角色。本局已停止，若结算待确认，请保留本页。");render();
 }
 function update(){
  const model=render();
  if(model?.inArena&&frame&&!drawError)try{if(!paint(frame))fault();}catch{fault();}
 }
 function observe(p){
  if(!p)return;
  void Promise.resolve(p).then(()=>{if(!disposed)update();},()=>{
   if(!disposed){text("暂未核对到保存结果，请保留当前页。");render();}
  });
 }
 function pause(){
  if(session.getView().phase!=="playing"||frame?.paused===true)return;
  stopTime();resetInput();note(session.pause({trusted:true}));update();
 }
 function loseRole(){
  if(roleError)return;
  roleError=true;shell.dataset.admission="invalid-role";pause();text("练习角色已变化，请用原入口重新打开。");render();
 }
 function loop(t){
  raf=0;if(!playing())return;
  if(!inScope()){loseRole();return;}
  if(!focused()){pause();return;}
  if(lastTime!==null)acc+=Math.min(4*STEP,Math.max(0,t-lastTime));lastTime=t;
  try{
   for(let n=0;n<4&&acc+1e-7>=STEP;n++){
    acc-=STEP;focusFence.beforeStep();
    const edges=[...attackStarts];attackStarts.clear();
    const out=session.step(input.consumeStep());
    if(!note(out)){fault();return;}
    if(out.events.some(e=>e.kind==="liftAttackAccepted"))
     owner=edges.length===1&&pointers.get(edges[0])===16?edges[0]:null;
    if(frame.phase!=="countering")owner=null;
    if(out.reward)observe(out.reward);
    if(!playing()){stopTime();resetInput();break;}
   }
   update();
  }catch{fault();}
  if(!raf&&playing())raf=win.requestAnimationFrame(loop);
 }
 function startTime(){stopTime();input.setEnabled(true);raf=win.requestAnimationFrame(loop);}
 function focusIntent(target,from){
  if(from?.keyboard&&from.wasFocused&&focused()&&(doc.activeElement===doc.body||doc.activeElement===from.originControl))
   target?.focus({preventScroll:true});
 }
 function updateGate(){
  const s=session.refresh();
  shell.dataset.admission=s.admission.allowed?"allowed":"locked";
  if(!roleError&&!drawError)text(s.admission.allowed?(loaded?(lockAdapter?"":lockText):"正在准备原角色和升台…"):gateText(s.admission.status));
  return s.admission.allowed;
 }
 function start(intent){
  if(disposed||starting||!loaded||roleError||drawError||!focused()||session.getView().phase!=="prepare")return;
  if(!inScope()){loseRole();return;}
  if(!updateGate()||!projection().actions.includes("start")){render();return;}
  const tag={};starting=tag;resetInput();stopTime();
  const attempt=session.start({trusted:true});render();
  void Promise.resolve(attempt).then(out=>{
   if(disposed||starting!==tag)return;
   starting=null;
   if(out.status!=="started"){
    updateGate();if(out.status==="stale")text("调校记录刚变化。请核对后再开战。");render();return;
   }
   drawn=null;resetNotes();note(out);
   if(!inScope()){loseRole();return;}
   try{layer.reset();update();}catch{fault();return;}
   if(drawError)return;
   text(lockAdapter?"":lockText);
   if(!focused()){pause();return;}
   focusIntent(canvas,intent);if(playing())startTime();
  },()=>{if(!disposed&&starting===tag){starting=null;text("未能开始本次挑战。请重试。");render();}});
 }
 function nativeAction(id,intent){
  if(disposed||!projection().actions.includes(id))return;
  if(id==="start"){start(intent);return;}
  if(id==="pause"){pause();return;}
  if(id==="resume"){
   if(!inScope()){loseRole();return;}
   if(!focused()||roleError||drawError)return;
   note(session.resume({trusted:true}));update();focusIntent(canvas,intent);if(playing())startTime();return;
  }
  if(id==="prepare"||id==="replay"){
   if(!inScope()){loseRole();return;}
   if(session.prepareAgain({trusted:true}).status!=="prepared"){render();return;}
   resetInput();stopTime();frame=null;drawn=null;resetNotes();updateGate();render();
   if(id==="replay")start(intent);
   else focusIntent(view.element.querySelector('[data-action="start"]:not(:disabled)'),intent);
  }
 }
 function tuningAction(id,event){
  if(disposed||event.isTrusted!==true||!inScope()||!projection().actions.includes(id))return;
  const current=session.getView();
  if(id==="retry-save"){
   const work=session.retrySave({trusted:true,attemptKey:current.attemptKey});render();observe(work);return;
  }
  if(id==="pick-hold-window"||id==="pick-quick-dock"){
   const work=session.selectEffect({trusted:true,roleId:current.roleId,revision:current.revision,
    attemptKey:current.attemptKey,selectedEffect:id==="pick-hold-window"?"hold-window":"quick-dock"});
   render();observe(work);
  }
 }
 focusFence=createStage4FocusBoundary({isGameplay:belongs,readActiveElement:()=>doc.activeElement,hasFocus:focused,playing,
  roundToken:()=>focusEpoch,clearKeyboard(){input.clearKeyboard();attackStarts.delete("keyboard");},
  clearKnownExternal(){input.clearKeyboard();attackStarts.delete("keyboard");}});
 on(doc,"focusout",e=>focusFence.observe(e));
 on(doc,"keydown",e=>{
  if(e.isTrusted!==true||!playing()||!focused()||!(belongs(doc.activeElement)||doc.activeElement===doc.body)||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.code==="Escape"){e.preventDefault();pause();return;}
  if(!keys.has(e.code))return;
  focusFence.beforeStep();e.preventDefault();
  if(input.accept({type:"keydown",code:e.code,repeat:e.repeat})&&e.code==="KeyJ")attackStarts.add("keyboard");
 });
 on(doc,"keyup",e=>{if(e.isTrusted===true&&keys.has(e.code))input.accept({type:"keyup",code:e.code});});
 for(const pad of padNodes)on(pad,"pointerdown",e=>{
  if(e.isTrusted!==true||!playing()||!focused()||(e.button!==0&&e.button!==undefined))return;
  const control=Number(pad.dataset.bit);
  if(!input.accept({type:"pointerdown",pointerId:e.pointerId,control,button:e.button}))return;
  e.preventDefault();pointers.set(e.pointerId,control);if(control===16)attackStarts.add(e.pointerId);
  try{pad.setPointerCapture(e.pointerId);}catch{}
 },{passive:false});
 for(const type of ["pointerup","pointercancel","lostpointercapture"])on(win,type,e=>{
  if(e.isTrusted!==true||!pointers.has(e.pointerId))return;
  input.accept({type,pointerId:e.pointerId});pointers.delete(e.pointerId);
  if(owner!==e.pointerId)return;owner=null;
  if(type!=="pointerup"&&playing()&&note(session.cancelInput({trusted:true})))update();
 },true);
 on(win,"blur",pause);on(doc,"visibilitychange",()=>{if(doc.hidden)pause();});
 on(win,"hashchange",()=>{if(!inScope())loseRole();});
 on(win,"storage",e=>{if(session.getView().phase==="prepare"&&!roleError&&[ARMOR_KEY,WEAPON_KEY,slotKey,null].includes(e.key)){updateGate();render();}});
 on(win,"pageshow",e=>{if(e.persisted&&session.getView().phase==="prepare"&&!roleError){updateGate();render();}});
 on(win,"beforeunload",e=>{
  const current=session.getView();
  if(current.phase==="clear"&&(current.canRetrySave||current.award==="saving")){e.preventDefault();e.returnValue=true;}
 });
 on(win,"pagehide",e=>{
  pause();if(e.persisted)return;
  disposed=true;starting=null;stopTime();resetInput();session.dispose();layer?.close();tune.destroy();view.destroy();
  for(const clean of teardown.splice(0))clean();
 });
 viewRoot.hidden=false;viewRoot.inert=false;
 text("正在准备原角色和升台…");render();
 if(!ctx){fault();return;}
 // Intro pose never enters the authority and can neither earn nor select anything.
 const preview=createSuspendedLampLift({roleId}).snapshot();
 void import("/ai21-render/player.mjs").then(({createOriginalPlayerLayer})=>
  createOriginalPlayerLayer(view.actorCanvas,roleId,{floor:art.camera.floorY,isCurrent:()=>!disposed})).then(p=>{
   if(disposed){p?.close();return;}if(!p){fault();return;}
   layer=p;
   try{if(!paint(preview,true)){fault();return;}loaded=true;shell.dataset.original="yes";if(!roleError)updateGate();render();}
   catch{fault();}
  }).catch(()=>{if(!disposed)fault();});
}
if(typeof window!=="undefined"&&typeof document!=="undefined")boot(window,document);
