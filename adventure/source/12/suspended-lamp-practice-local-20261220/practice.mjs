// Dedicated localhost-only basic Stage 6 host. No live or simulated reward capability.
import {SUSPENDED_LAMP_LIFT,createSuspendedLampLift} from "./core.mjs?stage6Practice=1";
import {ARMOR_ORIGIN,ARMOR_KEY,readStageFiveArmor} from "./r5-receipt.mjs?stage6Practice=1";
import {createSuspendedLampLiftView} from "./lift-scene.mjs?stage6Practice=1";
import {mountLiftView} from "./view.mjs?stage6Practice=1";
import {createStage4Input} from "./input.mjs?stage6Practice=1";
import {createStage4FocusBoundary} from "./focus.mjs?stage6Practice=1";
const ENTRY="/adventure/suspended-lamp-lift/", QUERY="?stage6Practice=1", STEP=1000/60;
const keys=new Set(["KeyA","KeyD","ArrowLeft","ArrowRight","KeyJ"]);
const readRole=hash=>/^#role=[0-7]$/.test(hash)?Number(hash.slice(-1)):null;
const gateCopy=why=>why==="missing"?"先完成铜栈雨廊并保存折棱护甲。不必装备。":"暂不能核对铜栈雨廊的保存记录。原档未改。";
const frameForActor=f=>({attempt:f.attempt,tick:f.tick,lastMask:f.lastMask,
 players:[{id:f.roleId,x:f.x,y:f.y,vy:f.vy,facing:f.facing,act:f.act,age:f.age,len:f.len,chain:f.chain,grounded:f.grounded,
  run:f.run,gait:f.gait,travel:f.travel,landed:0}]});

function boot(win,doc){
 const shell=doc.getElementById("lift-practice"),notice=doc.getElementById("lift-practice-status"),container=doc.getElementById("lift-practice-view");
 if(!shell||!notice||!container)return;
 const message=t=>{if(notice.textContent!==t)notice.textContent=t;notice.hidden=!t;};
 const exact=()=>win.location.origin===ARMOR_ORIGIN&&win.location.pathname===ENTRY&&win.location.search===QUERY;
 if(!exact()){shell.dataset.admission="wrong-origin";message("这场练习只允许从专用本机入口进入。");return;}
 const roleId=readRole(win.location.hash);
 if(roleId===null){shell.dataset.admission="invalid-role";message("未确认练习角色。请使用专用入口。");return;}
 const roleStill=()=>readRole(win.location.hash)===roleId;
 const gate=()=>readStageFiveArmor({origin:win.location.origin,getStorage(){
  const local=win.localStorage;
  return Object.freeze({getItem(key){
   if(key!==ARMOR_KEY)throw Error("Stage 6 may only read the prior armor receipt");
   return local.getItem(key);
  }});
 }});
 let admission=gate();
 if(admission.status!=="owned"){shell.dataset.admission="locked";message(gateCopy(admission.status));return;}
 shell.dataset.admission="allowed";

 const view=mountLiftView(container,{layout:SUSPENDED_LAMP_LIFT,onAction:act});
 const canvas=view.canvas,ctx=canvas.getContext("2d"),art=createSuspendedLampLiftView(SUSPENDED_LAMP_LIFT),input=createStage4Input();
 const media=win.matchMedia("(prefers-reduced-motion: reduce)"),padNodes=new Set(Object.values(view.controls));
 const teardown=[],pointers=new Map(),attackStarts=new Set();
 let run=null,frame=null,layers=null,drawn=null,raf=0,prev=null,acc=0,phase="prepare",owner=null;
 let ready=false,disposed=false,roleError=false,presentError=false,focusEpoch=0,focusFence=null;
 let lastEvent="",lastDenied="",bossDownTick=null,groundDockedTick=null,hitTick=null;
 const playing=()=>phase==="playing"&&frame?.paused!==true&&!roleError&&!presentError&&!disposed;
 const focused=()=>!doc.hidden&&doc.hasFocus();
 const acceptsKey=x=>x===canvas||padNodes.has(x)||x?.dataset?.action==="pause"&&view.element.contains(x);
 const on=(obj,ev,f,opts)=>{obj.addEventListener(ev,f,opts);teardown.push(()=>obj.removeEventListener(ev,f,opts));};
 function stopTime(){if(raf)win.cancelAnimationFrame(raf);raf=0;prev=null;acc=0;}
 function clearInput(){
  focusEpoch++;focusFence?.clear();input.setEnabled(false);input.clear();pointers.clear();attackStarts.clear();owner=null;
 }
 function render(){
  if(disposed)return;
  const state=phase==="playing"&&frame?.paused?"paused":phase;
  const m=view.render({roleId,phase:state,frame,ready:ready&&admission.status==="owned"&&!roleError&&!presentError,
   canResume:!roleError&&!presentError});
  const d=shell.dataset;d.phase=m.phase;
  const keys=["phase","tick","x","y","platformY","grounded","riding","onPlatform","settledTicks","canCounter",
   "checkpoint","lightIndex","lightOpen","lightRemaining","contactTick","hp","bossHp","exitOpen","dockWaitRemaining","attempt","tuningEffect"];
  if(frame){
   for(const k of keys)d[k==="phase"?"framePhase":k]=String(frame[k]??"none");
   d.lastEvent=lastEvent;d.deniedReason=lastDenied;
   for(const [k,v] of [["bossDownTick",bossDownTick],["groundDockedTick",groundDockedTick],["hitTick",hitTick]])
    if(v!==null)d[k]=String(v);else delete d[k];
  }else for(const k of [...keys.filter(x=>x!=="phase"),"framePhase","lastEvent","deniedReason","bossDownTick","groundDockedTick","hitTick"])delete d[k];
  return m;
 }
 function paint(f,preview=false){
  if(!f||!ctx||!layers)return false;
  if(!preview&&drawn===f)return true;
  const ok=art.draw(ctx,f,{reducedMotion:media.matches})===true&&
   layers.draw(frameForActor(f),{scroll:art.camera.scroll,paused:preview||f.paused===true})===true;
  if(ok&&!preview)drawn=f;
  return ok;
 }
 function note(r){
  if(!r?.frame)return false;
  frame=r.frame;
  if(r.events?.length){
   lastEvent=r.events.at(-1).kind;
   for(const e of r.events){
    if(e.kind==="liftAttackDenied")lastDenied=e.reason;
    else if(e.kind==="liftAttackAccepted")lastDenied="";
    if(e.kind==="liftBossDown")bossDownTick=e.tick;
    if(e.kind==="liftGroundDocked")groundDockedTick=e.tick;
    if(e.kind==="liftLampHit")hitTick=e.tick;
   }
  }
  if(frame.phase==="failed")phase="defeat";
  if(frame.phase==="cleared")phase="clear";
  return true;
 }
 function fault(){
  presentError=true;stopTime();clearInput();
  if(phase==="playing"&&!frame?.paused)note(run.pause());
  shell.dataset.original="unavailable";
  message("场景或角色没能绘制，本次练习已停止。");render();
 }
 function redraw(){
  const model=render();
  if(!presentError&&model?.inArena&&frame){
   try{if(!paint(frame))fault();}catch{fault();}
  }
 }
 function pause(){
  if(phase!=="playing"||frame?.paused)return;
  stopTime();clearInput();note(run.pause());redraw();
 }
 function loseRole(){
  if(roleError)return;roleError=true;shell.dataset.admission="invalid-role";
  pause();message("练习角色已改变，请从原入口重新打开。");render();
 }
 function animation(t){
  raf=0;
  if(!playing())return;
  if(!roleStill()||!exact()){loseRole();return;}
  if(!focused()){pause();return;}
  if(prev!==null)acc+=Math.min(STEP*4,Math.max(0,t-prev));prev=t;
  try{
   for(let n=0;n<4&&acc+1e-7>=STEP;n++){
    acc-=STEP;focusFence.beforeStep();
    const edges=[...attackStarts];attackStarts.clear();
    const r=run.step(input.consumeStep());
    if(!note(r)){fault();return;}
    if(r.events.some(e=>e.kind==="liftAttackAccepted"))
     owner=edges.length===1&&pointers.get(edges[0])===16?edges[0]:null;
    if(r.frame.phase!=="countering")owner=null;
    if(!playing()){stopTime();clearInput();break;}
   }
   redraw();
  }catch{fault();}
  if(!raf&&playing())raf=win.requestAnimationFrame(animation);
 }
 function startTime(){stopTime();input.setEnabled(true);raf=win.requestAnimationFrame(animation);}
 function focusOn(target,intent){
  if(intent?.keyboard&&intent.wasFocused&&focused()&&(doc.activeElement===doc.body||doc.activeElement===intent.originControl))
   target?.focus({preventScroll:true});
 }
 function refreshAdmission(){
  admission=gate();
  shell.dataset.admission=admission.status==="owned"?"allowed":"locked";
  if(!roleError&&!presentError)message(admission.status==="owned"?(ready?"":"正在准备原角色和升台…"):gateCopy(admission.status));
  return admission.status==="owned";
 }
 function start(intent){
  if(!ready||disposed||phase!=="prepare"||roleError||presentError||!focused())return;
  if(!roleStill()||!exact()){loseRole();return;}
  if(!refreshAdmission()){render();return;}
  clearInput();stopTime();
  let initial=null;
  if(!run){run=createSuspendedLampLift({roleId});initial=run.snapshot();}
  else initial=run.restart();
  frame=initial;phase="playing";drawn=null;lastEvent="";lastDenied="";bossDownTick=null;groundDockedTick=null;hitTick=null;
  try{layers.reset();redraw();}catch{fault();return;}
  if(!playing())return;
  focusOn(canvas,intent);startTime();
 }
 function act(id,intent){
  if(disposed)return;
  if(id==="start"){start(intent);return;}
  if(id==="pause"){pause();return;}
  if(id==="resume"){
   if(roleError||presentError||!focused()||phase!=="playing"||!frame?.paused)return;
   if(!roleStill()||!exact()){loseRole();return;}
   note(run.resume());redraw();focusOn(canvas,intent);if(playing())startTime();return;
  }
  if((id==="replay"||id==="prepare")&&["clear","defeat"].includes(phase)){
   phase="prepare";frame=null;drawn=null;lastEvent="";lastDenied="";bossDownTick=null;groundDockedTick=null;hitTick=null;
   clearInput();stopTime();refreshAdmission();render();
   if(id==="replay")start(intent);
   else focusOn(view.element.querySelector('[data-action="start"]:not(:disabled)'),intent);
  }
 }
 focusFence=createStage4FocusBoundary({isGameplay:acceptsKey,readActiveElement:()=>doc.activeElement,hasFocus:focused,
  playing,roundToken:()=>focusEpoch,clearKeyboard(){input.clearKeyboard();attackStarts.delete("keyboard");},
  clearKnownExternal(){input.clearKeyboard();attackStarts.delete("keyboard");}});
 on(doc,"focusout",e=>focusFence.observe(e));
 on(doc,"keydown",e=>{
  if(e.isTrusted!==true||!playing()||!focused()||!(acceptsKey(doc.activeElement)||doc.activeElement===doc.body)||e.altKey||e.ctrlKey||e.metaKey)return;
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
  if(owner!==e.pointerId)return;
  owner=null;if(type!=="pointerup"&&playing()&&note(run.cancelInput()))redraw();
 },true);
 on(win,"blur",pause);
 on(doc,"visibilitychange",()=>{if(doc.hidden)pause();});
 on(win,"hashchange",()=>{if(!roleStill())loseRole();});
 on(win,"storage",e=>{if(phase==="prepare"&&!roleError&&(e.key===ARMOR_KEY||e.key===null)){refreshAdmission();render();}});
 on(win,"pageshow",e=>{if(e.persisted&&phase==="prepare"&&!roleError){refreshAdmission();render();}});
 on(win,"pagehide",e=>{
  pause();if(e.persisted)return;
  disposed=true;clearInput();stopTime();layers?.close();view.destroy();
  for(const f of teardown.splice(0))f();
 });
 container.hidden=false;container.inert=false;
 message("正在准备原角色和升台…");render();
 if(!ctx){fault();return;}
 // Sample actor draw only: no steps, no access to a save or reward mechanism.
 const preview=createSuspendedLampLift({roleId}).snapshot();
 void import("/ai21-render/player.mjs").then(({createOriginalPlayerLayer})=>
  createOriginalPlayerLayer(view.actorCanvas,roleId,{floor:art.camera.floorY,isCurrent:()=>!disposed})).then(original=>{
   if(disposed){original?.close();return;}if(!original){fault();return;}
   try{
    layers=original;
    if(!paint(preview,true)){fault();return;}
    ready=true;shell.dataset.original="yes";if(!roleError)refreshAdmission();render();
   }catch{fault();}
  }).catch(()=>{if(!disposed)fault();});
}
if(typeof window!=="undefined"&&typeof document!=="undefined")boot(window,document);
