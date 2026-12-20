// This controller is only served by the dedicated sealed loopback practice router.
import {COPPER_RAIN_CORRIDOR,createCopperRainCorridor} from "./core.mjs?stage5Practice=1";
import {ARMOR_ORIGIN,ARMOR_KEY,LOCAL_ARMOR_SCOPE,createStageFiveLockAdapter,openStageFiveArmorSession} from "./authority.mjs?stage5Practice=1";
import {WEAPON_KEY} from "./stage4-receipt.mjs?stage5Practice=1";
import {createStage4Input} from "./input.mjs?stage5Practice=1";
import {createStage4FocusBoundary} from "./focus.mjs?stage5Practice=1";
import {createRainGalleryImpactView} from "./impact.mjs?stage5Practice=1";
import {mountRainGalleryView} from "./view.mjs?stage5Practice=1";

const ENTRY="/adventure/copper-rain-corridor/",QUERY="?stage5Practice=1",STEP=1000/60;
const keys=new Set(["KeyA","KeyD","ArrowLeft","ArrowRight","KeyJ"]);
const armorStates=new Set(["not-equipped","ready","spent"]);
const readRole=hash=>/^#role=[0-7]$/.test(hash)?Number(hash.slice(-1)):null;
const gateNotice=why=>why==="missing"?
 "先完成双印机坪并保存回榫武具。武具不用装备。":
 "暂不能核对双印机坪的保存记录。原档未改。";
const noLockNotice="此环境无法独占保存。可练习，奖励未确认时请保留本页。";
const actorFrame=f=>({attempt:f.attempt,tick:f.tick,lastMask:f.lastMask,
 players:[{id:f.roleId,x:f.x,y:f.y,vy:f.vy,facing:f.facing,act:f.act,age:f.age,len:f.len,chain:f.chain,
  grounded:f.grounded,run:f.run,gait:f.gait,travel:f.travel,landed:0}]});

function boot(win,doc){
 const shell=doc.getElementById("rain-practice"),container=doc.getElementById("rain-practice-view"),notice=doc.getElementById("rain-practice-status");
 if(!shell||!container||!notice)return;
 function message(t){if(notice.textContent!==t)notice.textContent=t;notice.hidden=!t;}
 if(win.location.origin!==ARMOR_ORIGIN||win.location.pathname!==ENTRY||win.location.search!==QUERY){
  shell.dataset.admission="wrong-origin";message("此练习只允许从专用本机入口进入。");return;
 }
 const roleId=readRole(win.location.hash);
 if(roleId===null){
  shell.dataset.admission="invalid-role";message("未确认练习角色。请使用专用入口。");return;
 }
 const sameRole=()=>readRole(win.location.hash)===roleId;
 // Least privilege at the actual storage capability: only a read of the Fourth receipt,
 // and reads/writes for this Fifth slot. No clearing, inventory migration or fallback lock.
 const source=Object.freeze({origin:win.location.origin,getStorage(){
  const store=win.localStorage;
  return Object.freeze({getItem(key){
   if(key!==WEAPON_KEY&&key!==ARMOR_KEY)throw Error("Not a Fifth-stage receipt");
   return store.getItem(key);
  },setItem(key,value){
   if(key!==ARMOR_KEY)throw Error("Cannot write an earlier receipt");
   store.setItem(key,value);
  }});
 }});
 let lockAdapter=null;
 try{lockAdapter=createStageFiveLockAdapter({origin:source.origin,locks:win.navigator.locks});}catch{}
 const session=openStageFiveArmorSession({...source,enabled:true,scope:LOCAL_ARMOR_SCOPE,lockAdapter,roleId});
 if(!session){shell.dataset.admission="locked";message(gateNotice("unavailable"));return;}
 const gate=session.getView().admission;
 if(!gate.allowed){shell.dataset.admission="locked";message(gateNotice(gate.status));session.dispose();return;}
 shell.dataset.admission="allowed";

 const view=mountRainGalleryView(container,{onAction:act}),canvas=view.canvas,ctx=canvas.getContext("2d");
 const art=createRainGalleryImpactView(COPPER_RAIN_CORRIDOR),input=createStage4Input();
 const media=win.matchMedia("(prefers-reduced-motion: reduce)"),cleanup=[];
 const pointers=new Map(),newAttackOwners=new Set();
 const pressKeys=new Set(Object.values(view.controls));
 let pendingStart=null,raf=0,lastTime=null,acc=0,focusEpoch=0,focusFence=null;
 let layer=null,loaded=false,disposed=false,presentationError=false,roleError=false;
 let packet=null,owner=null,lastEvent="",latestPresentation=null;
 const playing=()=>!disposed&&!presentationError&&!roleError&&session.getView().phase==="playing"&&packet?.frame?.paused!==true;
 const gameplayTarget=x=>x===canvas||pressKeys.has(x)||x?.dataset?.action==="pause"&&view.element.contains(x);
 const keyboardActive=()=>gameplayTarget(doc.activeElement)||doc.activeElement===doc.body;
 const focused=()=>!doc.hidden&&doc.hasFocus();
 const on=(node,type,f,options)=>{node.addEventListener(type,f,options);cleanup.push(()=>node.removeEventListener(type,f,options));};
 function clearInputs(){
  focusEpoch++;focusFence?.clear();input.setEnabled(false);input.clear();
  pointers.clear();newAttackOwners.clear();owner=null;
 }
 function stopTime(){if(raf)win.cancelAnimationFrame(raf);raf=0;lastTime=null;acc=0;}
 function render(){
  if(disposed)return;
  const s=session.getView(),f=packet?.frame,phase=s.phase==="playing"&&f?.paused===true?"paused":s.phase;
  const model=view.render({...s,phase,frame:f,events:packet?.events,
   ready:loaded&&!presentationError&&!roleError&&!pendingStart&&s.canStart,
   canResume:!presentationError&&!roleError,
   canBind:loaded&&!presentationError&&!roleError&&s.canBind,
   canUnbind:loaded&&!presentationError&&!roleError&&s.canUnbind});
  const d=shell.dataset;
  d.phase=model.phase;d.award=s.award;d.armor=s.armor;d.binding=s.binding;d.equippedRoleId=String(s.equippedRoleId??"");
  if(f){
   for(const k of ["phase","tick","x","y","grounded","hp","bossHp","segment","cycleId","canCounter","valveRemaining","needsRelease","attempt"])
    d[k==="phase"?"framePhase":k]=String(f[k]);
   d.lastEvent=lastEvent;
   if(armorStates.has(f.armorState))d.armorState=f.armorState;else delete d.armorState;
  }else{
   for(const k of ["framePhase","tick","x","y","grounded","hp","bossHp","segment","cycleId","canCounter","valveRemaining","needsRelease","attempt","lastEvent","armorState","hitTick","hitSeq"])delete d[k];
  }
  return model;
 }
 function paint(current,preview=false){
  if(!ctx||!layer||!current?.frame)return false;
  if(!preview&&latestPresentation===current)return true;
  const viewResult=art.paint(ctx,current.frame,{events:current.events,reducedMotion:media.matches,
   drawActor:(f,camera)=>layer.draw(actorFrame(f),{scroll:camera.scroll,paused:preview||f.paused===true})});
  if(viewResult.painted!==true)return false;
  latestPresentation=viewResult.held?null:current;
  if(viewResult.held){
   shell.dataset.hitTick=String(viewResult.held.tick);
   shell.dataset.hitSeq=String(viewResult.held.eventSeq);
  }
  return true;
 }
 function note(next,logical=false){
  if(!next?.frame)return false;
  packet=next;
  if(next.events?.length)lastEvent=next.events.at(-1).kind;
  if(logical)art.observeStep(next); // Called once per actual reducer step, even when a RAF batches steps.
  return true;
 }
 function fault(){
  presentationError=true;clearInputs();stopTime();
  if(session.getView().phase==="playing")note(session.pause({trusted:true}));
  shell.dataset.original="unavailable";
  message("场景或原角色没能绘制，已停止操作。若奖励待保存，请保留当前页。");
  render();
 }
 function repaint(){
  const model=render();
  if(!presentationError&&model?.inArena&&packet){
   try{if(!paint(packet))fault();}catch{fault();}
  }
 }
 function settle(resultPromise){
  if(!resultPromise)return;
  void Promise.resolve(resultPromise).then(()=>{
   if(!disposed)repaint();
  },()=>{
   if(!disposed){message("暂未核对到保存结果，请保留此页。");render();}
  });
 }
 function pause(){
  if(session.getView().phase!=="playing"||packet?.frame?.paused===true)return;
  clearInputs();stopTime();note(session.pause({trusted:true}));repaint();
 }
 function invalidateRole(){
  if(roleError)return;
  roleError=true;shell.dataset.admission="invalid-role";
  if(session.getView().phase==="playing")pause();
  message("练习角色已改变，请使用原入口重新打开。现有存档不会被替换。");render();
 }
 function animation(now){
  raf=0;
  if(!playing())return;
  if(!sameRole()){invalidateRole();return;}
  if(!focused()){pause();return;}
  if(lastTime!==null)acc+=Math.min(STEP*4,Math.max(0,now-lastTime));
  lastTime=now;
  try{
   for(let n=0;n<4&&acc+1e-7>=STEP;n++){
    acc-=STEP;focusFence.beforeStep();
    const edges=[...newAttackOwners];newAttackOwners.clear();
    const next=session.step(input.consumeStep());
    if(!note(next,true)){fault();return;}
    if(next.events.some(e=>e.kind==="rainCounterStart"))owner=edges.length===1&&pointers.get(edges[0])===16?edges[0]:null;
    if(next.frame.phase!=="countering")owner=null;
    if(next.reward)settle(next.reward);
    if(!playing()){clearInputs();stopTime();break;}
   }
   repaint();
  }catch{fault();}
  if(!raf&&playing())raf=win.requestAnimationFrame(animation);
 }
 function startTime(){stopTime();input.setEnabled(true);raf=win.requestAnimationFrame(animation);}
 function focusAfter(target,intent){
  if(!intent?.keyboard||!intent.wasFocused||!focused())return;
  if(doc.activeElement===doc.body||doc.activeElement===intent.originControl)target?.focus({preventScroll:true});
 }
 function start(intent){
  if(pendingStart||!loaded||presentationError||roleError||!focused())return;
  if(!sameRole()){invalidateRole();return;}
  const serial={};pendingStart=serial;
  clearInputs();stopTime();
  const next=session.start({trusted:true});render();
  void Promise.resolve(next).then(r=>{
   if(disposed||pendingStart!==serial)return;
   pendingStart=null;
   if(r.status!=="started"){
    const gateNow=session.getView().admission;
    message(!gateNow.allowed?gateNotice(gateNow.status):r.status==="stale"?"装备记录刚变化，请确认后再开始。":"未能开始本关，请重试。");render();return;
   }
   if(!sameRole()){note(r);invalidateRole();return;}
   art.reset();latestPresentation=null;owner=null;lastEvent="";
   delete shell.dataset.hitTick;delete shell.dataset.hitSeq;
   try{layer.reset();note({...r,events:[]},true);repaint();}catch{fault();return;}
   if(presentationError)return;
   message(lockAdapter?"":noLockNotice);
   if(!focused()){pause();return;}
   focusAfter(canvas,intent);startTime();
  },()=>{
   if(disposed||pendingStart!==serial)return;
   pendingStart=null;message("未能开始本关，请重试。");render();
  });
 }
 function prepareAgain(replay,intent){
  const r=session.prepareAgain({trusted:true});if(r.status!=="prepared"){repaint();return;}
  clearInputs();stopTime();art.reset();packet=null;latestPresentation=null;lastEvent="";
  repaint();
  if(replay)start(intent);
  else focusAfter(view.element.querySelector('[data-action="start"]:not(:disabled)'),intent);
 }
 function act(id,intent){
  if(disposed)return;
  if(id==="start"){start(intent);return;}
  if(id==="pause"){pause();return;}
  if(id==="resume"){
   if(presentationError||roleError||!focused())return;
   if(!sameRole()){invalidateRole();return;}
   if(note(session.resume({trusted:true}))){repaint();focusAfter(canvas,intent);if(playing())startTime();}
   return;
  }
  const s=session.getView();
  if(id==="retry-save"){const p=session.retrySave({trusted:true,attemptKey:s.attemptKey});render();settle(p);return;}
  if(id==="prepare"||id==="replay"){prepareAgain(id==="replay",intent);return;}
  if((id==="equip-current"||id==="unequip-current")&&!roleError&&!presentationError){
   if(!sameRole()){invalidateRole();return;}
   const p=session.bind({trusted:true,action:id==="equip-current"?"equip":"unequip",roleId:s.roleId,revision:s.revision,attemptKey:s.attemptKey});
   render();settle(p);
  }
 }
 focusFence=createStage4FocusBoundary({isGameplay:gameplayTarget,readActiveElement:()=>doc.activeElement,
  hasFocus:focused,playing,roundToken:()=>focusEpoch,clearKeyboard(){input.clearKeyboard();newAttackOwners.delete("keyboard");},
  clearKnownExternal(){input.clearKeyboard();newAttackOwners.delete("keyboard");}});
 on(doc,"focusout",e=>focusFence.observe(e));
 on(doc,"keydown",e=>{
  if(e.isTrusted!==true||!playing()||!focused()||!keyboardActive()||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.code==="Escape"){e.preventDefault();pause();return;}
  if(!keys.has(e.code))return;
  focusFence.beforeStep();e.preventDefault();
  if(input.accept({type:"keydown",code:e.code,repeat:e.repeat})&&e.code==="KeyJ")newAttackOwners.add("keyboard");
 });
 on(doc,"keyup",e=>{if(e.isTrusted===true&&keys.has(e.code))input.accept({type:"keyup",code:e.code});});
 for(const pad of pressKeys)on(pad,"pointerdown",e=>{
  if(e.isTrusted!==true||!playing()||!focused()||(e.button!==0&&e.button!==undefined))return;
  const control=Number(pad.dataset.bit);
  if(!input.accept({type:"pointerdown",pointerId:e.pointerId,control,button:e.button}))return;
  e.preventDefault();pointers.set(e.pointerId,control);
  if(control===16)newAttackOwners.add(e.pointerId);
  try{pad.setPointerCapture(e.pointerId);}catch{}
 },{passive:false});
 for(const type of ["pointerup","pointercancel","lostpointercapture"])on(win,type,e=>{
  if(e.isTrusted!==true||!pointers.has(e.pointerId))return;
  input.accept({type,pointerId:e.pointerId});pointers.delete(e.pointerId);
  if(owner!==e.pointerId)return;
  owner=null;
  if(type!=="pointerup"&&playing()&&note(session.cancelInput({trusted:true})))repaint();
 },true);
 on(win,"blur",pause);
 on(doc,"visibilitychange",()=>{if(doc.hidden)pause();});
 on(win,"hashchange",()=>{if(!sameRole()&&session.getView().phase!=="clear")invalidateRole();});
 on(win,"storage",e=>{
  if(session.getView().phase==="prepare"&&[WEAPON_KEY,ARMOR_KEY,null].includes(e.key)){
   const s=session.refresh();
   if(!s.admission.allowed)message(gateNotice(s.admission.status));
   else if(!roleError&&!presentationError&&loaded)message(lockAdapter?"":noLockNotice);
   render();
  }
 });
 on(win,"beforeunload",e=>{
  const s=session.getView();
  if(s.phase!=="clear"||(!s.canRetrySave&&s.award!=="saving"))return;
  e.preventDefault();e.returnValue=true;
 });
 on(win,"pagehide",e=>{
  pause();if(e.persisted)return;
  disposed=true;pendingStart=null;clearInputs();stopTime();session.dispose();layer?.close();view.destroy();
  for(const detach of cleanup.splice(0))detach();
 });
 on(win,"pageshow",e=>{if(e.persisted&&session.getView().phase==="prepare"){session.refresh();repaint();}});
 container.hidden=false;container.inert=false;
 message("正在准备原角色和铜栈雨廊…");
 render();
 if(!ctx){fault();return;}
 const preview={frame:createCopperRainCorridor({roleId}).snapshot(),events:[]};
 // The illustrative preview is never stepped and is never passed to the persistence authority.
 void import("/ai21-render/player.mjs").then(({createOriginalPlayerLayer})=>
  createOriginalPlayerLayer(view.actorCanvas,roleId,{floor:art.camera.floorY,isCurrent:()=>!disposed})).then(result=>{
   if(disposed){result?.close();return;}
   if(!result){fault();return;}
   try{
    layer=result;if(!paint(preview,true)){fault();return;}
    latestPresentation=null;loaded=true;shell.dataset.original="yes";
    message(roleError?"练习角色已改变，请使用原入口重新打开。":lockAdapter?"":noLockNotice);render();
   }catch{fault();}
  }).catch(()=>{if(!disposed)fault();});
}
if(typeof window!=="undefined"&&typeof document!=="undefined")boot(window,document);
