// Standalone original encounter. Exact loopback only; no storage, session transfer, or outside links.
import {PAPER_LANTERN_FORK as L,createPaperLanternFork} from './paper-lantern-fork.mjs?paperForkPractice=1';
import {mountPaperLanternForkView as mountView} from './fork-view.mjs?paperForkPractice=1';
import {createPaperLanternForkView as createScene} from './fork-scene.mjs?paperForkPractice=1';
import {createStage4Input} from './one-finger-input.mjs?paperForkPractice=1';

export const ORIGIN='http://127.0.0.1:41774',ENTRY='/adventure/paper-lantern-fork/',QUERY='?paperForkPractice=1';
const keys=new Set(['KeyA','KeyD','ArrowLeft','ArrowRight','KeyJ']);
const terminals=new Set(['cleared','failed']);
const W=1000/L.hz;
const readRole=hash=>/^#role=[0-7]$/.test(hash)?Number(hash.slice(-1)):null;
const asField=x=>String(x??'');

export function mountPaperForkPractice(win,doc){
 const shell=doc.getElementById('paper-fork-practice'),notice=doc.getElementById('paper-fork-status'),
  target=doc.getElementById('paper-fork-view');
 if(!shell||!notice||!target||shell.dataset.mounted==='yes')return null;
 shell.dataset.mounted='yes';
 const msg=text=>{if(notice.textContent!==text)notice.textContent=text;notice.hidden=!text;};
 const allowed=()=>win.location.origin===ORIGIN&&win.location.pathname===ENTRY&&win.location.search===QUERY;
 if(!allowed()){shell.dataset.admission='locked';msg('请从本机纸灯岔桥练习入口打开。');return null;}
 const role=readRole(win.location.hash);
 if(role===null){shell.dataset.admission='invalid-role';msg('没有确认练习角色，请从原练习入口重新打开。');return null;}
 const inScope=()=>allowed()&&readRole(win.location.hash)===role;
 const focused=()=>!doc.hidden&&doc.hasFocus()===true;
 const view=mountView(target,{layout:L,onAction:handleAction}),input=createStage4Input(),scene=createScene(L),
  r=createPaperLanternFork({roleId:role});
 const {canvas,actorCanvas}=view,ctx=canvas.getContext('2d');
 let frame=r.snapshot(),layer=null,loaded=false,closed=false,entered=false,exitConfirmed=false,error=false;
 let handle=0,lastTime=null,acc=0,pointer=null,keyboardOwned=new Set(),pendingFocus=false;
 let actorTravel=0,hurtAt=null,lastEvent=null;
 const cleanups=[];
 function on(node,event,action,opts){
  node.addEventListener(event,action,opts);cleanups.push(()=>node.removeEventListener(event,action,opts));
 }
 const isBattleNode=node=>node===canvas||Object.values(view.controls).includes(node);
 const canRun=()=>inScope()&&!closed&&!error&&loaded&&entered&&!frame.paused&&!terminals.has(frame.phase);
 function snapshot(){
  if(closed)return;
  const vm=view.render({roleId:role,frame,entered,ready:loaded&&!error&&inScope(),
   canResume:loaded&&!error&&inScope(),exitConfirmed});
  const d=shell.dataset;
  for(const [k,x] of Object.entries({roleId:role,phase:vm?.phase,framePhase:frame.phase,tick:frame.tick,
   attempt:frame.attempt,x:frame.x,y:frame.y,hp:frame.hp,bossHp:frame.bossHp,grounded:frame.grounded,
   route:frame.route,canAttack:frame.canAttack,exitOpen:frame.exitOpen,targetId:frame.target?.id,
   lastEvent:lastEvent?.kind,lastEventSeq:lastEvent?.seq}))d[k]=asField(x);
 }
 function draw(){
  if(error||!ctx||!layer||!inScope()||frame.roleId!==role)return false;
  const act=frame.act,hit=act==='hit',hurt=act==='hurt',run=act==='run';
  const avatar={id:role,x:frame.x,y:frame.y,vy:0,facing:frame.facing,grounded:frame.grounded,act,
   age:hit?frame.attackAge:hurt&&hurtAt!==null?frame.tick-hurtAt:0,len:hit?L.attackLock:hurt?L.hurtTicks:0,
   chain:hit?1:0,run:run?frame.facing:0,gait:run?1:0,travel:actorTravel,landed:0};
  const original={attempt:frame.attempt,tick:frame.tick,lastMask:run?(frame.facing===1?2:1):0,players:[avatar]};
  const reduce=win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true;
  return scene.draw(ctx,frame,{reducedMotion:reduce})===true&&
   layer.draw(original,{scroll:scene.camera.scroll,paused:frame.paused||!entered})===true;
 }
 function stop(){
  if(handle)win.cancelAnimationFrame(handle);
  handle=0;lastTime=null;acc=0;
  const active=pointer;pointer=null;keyboardOwned.clear();pendingFocus=false;
  input.setEnabled(false);
  if(active)try{active.control.releasePointerCapture?.(active.id);}catch{}
 }
 function fault(text='角色或桥面没能绘制。请重新打开练习。'){
  error=true;loaded=false;shell.dataset.original='unavailable';
  if(entered&&!terminals.has(frame.phase))frame=r.pause();
  stop();msg(text);snapshot();
 }
 function safeDraw(){
  try{if(draw())return true;}catch{}
  fault();return false;
 }
 function paused(){
  if(!canRun())return;
  stop();frame=r.pause();safeDraw();snapshot();
 }
 function cueFocus(n,intent){
  // A user's Start/Resume deliberately gives the game keyboard focus; never on passive loading.
  if(!intent?.event||!focused())return;
  try{n?.focus({preventScroll:true});}catch{}
 }
 function review(out){
  const past=frame;frame=out.frame;
  if(frame.act==='run'&&frame.scene===past.scene&&frame.attempt===past.attempt)actorTravel+=Math.abs(frame.x-past.x);
  if(frame.scene!==past.scene)actorTravel=0;
  if(frame.act==='hurt'&&past.act!=='hurt')hurtAt=frame.tick;
  if(frame.act!=='hurt')hurtAt=null;
  if(out.events.length)lastEvent=out.events.at(-1);
  if(frame.phase==='cleared'){
   const e=out.events.filter(x=>x.kind==='paperForkCleared'&&x.stageId===L.stageId&&x.route===frame.route&&
    x.attempt===frame.attempt&&x.tick===frame.tick&&x.exitX===L.exitX&&x.grounded===true);
   exitConfirmed=e.length===1&&frame.grounded===true&&frame.y===0&&frame.x===L.exitX&&frame.exitOpen===true;
  }
 }
 function raf(now){
  handle=0;
  if(!inScope()){fault('练习角色已变化，请从原入口重新打开。');return;}
  if(!canRun())return;
  if(!focused()){paused();return;}
  if(lastTime===null){lastTime=now;handle=win.requestAnimationFrame(raf);return;}
  acc+=Math.max(0,Math.min(80,now-lastTime));lastTime=now;
  let advanced=false;
  while(acc+1e-6>=W&&canRun()){
   if(pendingFocus){
    pendingFocus=false;
    if(!isBattleNode(doc.activeElement)&&keyboardOwned.size){
     // Do not accidentally complete a held J on a same-document focus boundary.
     const active=pointer;pointer=null;
     input.clear();keyboardOwned.clear();
     if(active)try{active.control.releasePointerCapture?.(active.id);}catch{}
    }
   }
   acc-=W;review(r.step(input.consumeStep()));advanced=true;
  }
  if(terminals.has(frame.phase))stop();
  if(advanced){if(!safeDraw())return;snapshot();}
  if(canRun())handle=win.requestAnimationFrame(raf);
 }
 function begin(intent){
  stop();entered=true;
  if(!safeDraw())return;
  snapshot();cueFocus(canvas,intent);
  if(!canRun()||!focused())return;
  input.setEnabled(true);handle=win.requestAnimationFrame(raf);
 }
 function cleanAttempt(){
  stop();frame=r.restart();actorTravel=0;hurtAt=null;lastEvent=null;exitConfirmed=false;
  layer?.reset?.();
 }
 function handleAction(id,intent){
  if(!inScope()||closed||error||!loaded||!focused())return;
  if(id==='start'&&!entered){begin(intent);return;}
  if(id==='pause'){paused();return;}
  if(id==='resume'&&entered&&frame.paused&&!terminals.has(frame.phase)){
   frame=r.resume();begin(intent);return;
  }
  if((id==='replay'||id==='prepare')&&entered&&terminals.has(frame.phase)&&
     (frame.phase==='failed'||exitConfirmed)){
   if(id==='replay'){cleanAttempt();begin(intent);return;}
   cleanAttempt();entered=false;
   if(!safeDraw())return;
   snapshot();if(intent?.keyboard)cueFocus(view.start,intent);
  }
 }
 for(const control of Object.values(view.controls)){
  on(control,'pointerdown',e=>{
   if(e.isTrusted!==true||!canRun()||!focused()||pointer||(e.button!==undefined&&e.button!==0))return;
   if(!input.accept({type:'pointerdown',pointerType:e.pointerType,control:Number(control.dataset.bit),pointerId:e.pointerId,button:e.button}))return;
   pointer={id:e.pointerId,control};
   e.preventDefault();try{control.setPointerCapture?.(e.pointerId);}catch{}
  },{passive:false});
  on(control,'lostpointercapture',end);
 }
 function end(e){
  if(e.isTrusted!==true||!pointer||pointer.id!==e.pointerId)return;
  input.accept({type:e.type,pointerId:e.pointerId});pointer=null;
 }
 on(win,'pointerup',end,true);on(win,'pointercancel',end,true);
 on(doc,'keydown',e=>{
  if(e.isTrusted!==true||!canRun()||!focused()||!isBattleNode(doc.activeElement)||e.altKey||e.ctrlKey||e.metaKey)return;
  if(!keys.has(e.code))return;
  e.preventDefault();
  if(input.accept(e))keyboardOwned.add(e.code);
 });
 on(doc,'keyup',e=>{
  if(e.isTrusted!==true||!keyboardOwned.has(e.code))return;
  input.accept(e);keyboardOwned.delete(e.code);
 });
 on(doc,'focusout',e=>{
  if(e.isTrusted===true&&canRun()&&isBattleNode(e.target)&&!isBattleNode(e.relatedTarget))pendingFocus=true;
 });
 on(win,'blur',paused);on(doc,'visibilitychange',()=>{if(doc.hidden)paused();});
 on(win,'hashchange',()=>{if(!inScope()&&!error)fault('练习角色已变化，请从原入口重新打开。');});
 function dispose(){
  if(closed)return;
  closed=true;stop();layer?.close();view.dispose();
  for(const c of cleanups.splice(0))c();
 }
 on(win,'pagehide',e=>{if(e.persisted)paused();else dispose();});
 shell.dataset.admission='allowed';target.hidden=false;target.inert=false;snapshot();
 if(!ctx){fault();return Object.freeze({ready:Promise.resolve(false),dispose});}
 const ready=import('/ai21-render/player.mjs').then(({createOriginalPlayerLayer})=>
  createOriginalPlayerLayer(actorCanvas,role,{floor:scene.camera.floorY,isCurrent:()=>!closed&&inScope()})).then(p=>{
   if(closed||!inScope()||error){p?.close();return false;}
   if(!p){fault();return false;}
   layer=p;
   if(!safeDraw())return false;
   loaded=true;shell.dataset.original='yes';msg('');snapshot();return true;
  }).catch(()=>{if(!closed)fault();return false;});
 return Object.freeze({ready,dispose});
}
if(typeof window!=='undefined'&&typeof document!=='undefined')mountPaperForkPractice(window,document);
