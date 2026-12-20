import {createLevel,stepLevel,LEVEL,K,HZ} from "./simulation.mjs";
import {prompts,readCombatCue,trueStrikeMessage} from "./readable-cue.mjs";
import {applyLocalAdventureHeal} from "./local-effect.mjs";
import {createWindbellProgressionHost,WINDBELL_GROWTH_ORIGIN} from "../progression/windbell-host.mjs";
import {mountAdventureCharm} from "../ui/charm-button.mjs";
import {createRoleReadyGate} from "./role-ready-gate.mjs";
import {renderLoadGate} from "../ui/role-gate-view.mjs";
const byId=id=>document.getElementById(id);
const ui=Object.fromEntries(["screen","actor-layer","art-mode","art-note","life","hp","step","boss","boss-life","phase","signal","overlay","tag","title","note","start","pause","hero"].map(id=>[id,byId(id)]));
const cx=ui.screen.getContext("2d");
const W=ui.screen.width,H=ui.screen.height,G=313, ms=1000/HZ;
const names=["噜噜","绒月","团团","绯绯","年糕","冰宝","小满","凛风"];
const tint=["#ffa560","#ff9eb8","#89cf9f","#f18875","#ffd18c","#86caee","#61d5c6","#d0bdf5"];
const binds={KeyA:K.left,ArrowLeft:K.left,KeyD:K.right,ArrowRight:K.right,KeyW:K.jump,ArrowUp:K.jump,KeyK:K.dash,ShiftLeft:K.dash,KeyJ:K.hit,KeyL:K.guard};
const buttons=[...document.querySelectorAll("[data-action]")];
const keyboard=new Map(), pointers=new Map();
let state=createLevel(), mode="initial", handle=0, prior=0, acc=0, tap=0, signal="", until=0;
const put=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
const origin=globalThis.location?.origin;
const growth=createWindbellProgressionHost({
  enabled:origin===WINDBELL_GROWTH_ORIGIN,origin,
  getStorage:()=>globalThis.localStorage,getScreenMode:()=>mode,
  stepLevel,applyLocalAdventureHeal,
});
const ridgePanelOpen=()=>mode==="initial"||mode==="clear";
let ridgeModules=null,ridgeEntry=null;
function syncRidgePanel(){
  if(!ridgeModules)return;
  if(!ridgePanelOpen()){
    ridgeEntry?.dispose();ridgeEntry=null;
    return;
  }
  if(ridgeEntry){ridgeEntry.refresh();return;}
  ridgeEntry=ridgeModules.mountRidgeEntry(ui.start.parentElement,()=>
    ridgePanelOpen()&&growth.getView().inventory!=="reward-unsaved"&&
    ridgeModules.readRidgeGate({origin,getStorage:()=>globalThis.localStorage})?.allowed===true);
}
function growthClick(action,request){
  const result=growth.request({...request,action});
  show();
  if(action==="retry-save")ridgeEntry?.refresh();
  return result;
}
const charm=growth&&mountAdventureCharm({
  root:byId("adventure-charm"),prepareRoot:ui.start.parentElement,
  onRetrySave:request=>growthClick("retry-save",request),
  onEquip:request=>growthClick("equip",request),
  onUse:request=>growthClick("use",request),
});
function advanceLevel(mask){
  if(!growth)return stepLevel(state,mask);
  const result=growth.step(mask);
  if(result.status==="authority-inconsistent"){
    tell("当前尝试未能通过本地权威核对。");
    panel("fault","冒险已暂停","请重新开一局","本次关卡不再推进，原竞技不受影响。","重新开局");
  }
  return result.events;
}
const art=ui["actor-layer"], artModule=art.dataset.module;
let playerLayer=null, roleLoaded=-1, layerTicket=null, actorRendered=false, lastViewKey="";
const roleGate=createRoleReadyGate({onLoad:loadOriginal,onEnter:enterReady,onView:renderGateState});
function renderGateState(view=roleGate.snapshot()){
  const key=[mode,view.roleId,view.requestId,view.phase,view.pendingStart,view.reason].join(":");
  if(lastViewKey===key)return;
  lastViewKey=key;art.dataset.rolePhase=view.phase;art.dataset.rolePending=String(view.pendingStart);
  renderLoadGate({view,mode,nodes:ui,roleNames:names});
}
function closeLayer(){
  const obsolete=playerLayer;playerLayer=null;roleLoaded=-1;layerTicket=null;actorRendered=false;
  if(obsolete)obsolete.close();
}
const cameraOffset=()=>Math.max(0,Math.min(LEVEL.length-W,state.players[0].x-310));
function artStatus(mode,label){
  art.dataset.status=mode;art.hidden=mode!=="original";
  put(ui["art-note"],label);
  put(ui["art-mode"],mode==="original"?"原角色":mode==="loading"?"角色加载中":mode==="error"?"角色未就绪":"几何代理");
}
function loadOriginal(ticket){
  const id=ticket.roleId;closeLayer();artStatus("loading","正在读取所选角色的 ai21 原网格和原涂层。");
  function failed(reason){
    if(!roleGate.isCurrent(ticket))return;
    artStatus("error","所选原角色未能加载，不会用占位角色开始。");
    roleGate.fail(ticket,reason);
  }
  if(!artModule){failed("no-module");return;}
  import(artModule).then(c=>c.createOriginalPlayerLayer(art,id,{floor:G,isCurrent:()=>roleGate.isCurrent(ticket)})).then(layer=>{
    if(!roleGate.isCurrent(ticket)){layer?.close();return;}
    if(!layer){failed("no-layer");return;}
    roleLoaded=id;layerTicket=ticket;playerLayer=layer;
    if(!showPlayer())return; // Download completion is not proof an old ai21 actor can draw.
    roleGate.ready(ticket);show();
  }).catch(()=>failed("load-failed"));
}
function showPlayer(){
  if(!playerLayer)return false;
  try{
    // Reading a different role on the cleared screen must not mutate the finished attempt.
    const selected=state.players[0].id===roleLoaded?state:{...state,players:[{...state.players[0],id:roleLoaded}]};
    actorRendered=playerLayer.draw(selected,{scroll:cameraOffset(),paused:mode!=="running"});
    if(!actorRendered)throw Error("原角色画层首画未成功");
    if(art.dataset.status!=="original")artStatus("original","玩家为 ai21 原角色；守卫与巡铃卫仍是原型图形。");
    return true;
  }catch{
    const t=layerTicket;closeLayer();artStatus("error","所选原角色未能绘制，请重新加载。");
    roleGate.fail(t,"draw-failed");return false;
  }
}

function held(){
  let result=0;
  for(const bit of keyboard.values())result|=bit;
  for(const bit of pointers.values())result|=bit;
  return result;
}
function clearInput(){keyboard.clear();pointers.clear();tap=0;acc=0;}
function panel(next,tag,title,note,button){
  mode=next;clearInput();prior=0;
  if(handle){cancelAnimationFrame(handle);handle=0;}
  ui.overlay.hidden=mode==="running";ui.pause.disabled=mode!=="running";
  ui.hero.disabled=!(mode==="initial"||mode==="clear");
  put(ui.tag,tag);put(ui.title,title);put(ui.note,note);put(ui.start,button);
  if(mode!=="initial"&&mode!=="running")ui.start.focus();
  show();
  syncRidgePanel();
}
const pause=()=>{if(mode==="running")panel("paused","暂停","铃声暂歇","继续后保留你所在的位置和读招进度。","继续挑战");};
const tell=(line,ttl=80)=>{signal=line;until=state.tick+ttl;};
// Only fill a quiet HUD; live tells, results and their timing stay authoritative.
function routeHint(){
  if(!state.gateOpen)return "向右接近守卫，横扫时面向它按住防御。";
  if(state.checkpoint.id!=="entry")return null;
  const p=state.players[0];
  if(p.x>=LEVEL.terrain[1].left)return "继续向右，踩亮中继灯。";
  if(!p.grounded&&p.y>0)return "空中继续按住向右，落到对岸。";
  return "到木板边，按住向右，再按跳跃（D＋W）。";
}
ui.pause.addEventListener("click",pause);
const startScreens=new Set(["initial","clear","fault","paused","defeat"]);
ui.hero.addEventListener("change",()=>{
  if(mode!=="initial"&&mode!=="clear")return;
  const id=Number(ui.hero.value);if(!Number.isInteger(id)||id<0||id>7)return;
  if(mode==="initial")state=createLevel({heroId:id});
  roleGate.select(id);show();
});
ui.start.addEventListener("click",()=>{
  if(!startScreens.has(mode))return;
  const id=Number(ui.hero.value);roleGate.select(id);
  if(roleGate.snapshot().phase==="error"){roleGate.retry();return;}
  roleGate.requestStart(id);
});
function enterReady(id){
  if(!startScreens.has(mode)||Number(ui.hero.value)!==id||!playerLayer||roleLoaded!==id||!actorRendered)return false;
  const before=mode;
  if(before==="initial"||before==="clear"||before==="fault"){
    const next=createLevel({heroId:Number(ui.hero.value)});
    if(growth&&growth.mount(next).status!=="mounted"){
      tell("未能开始新的本地尝试。");show();return false;
    }
    state=next;signal="";until=0;playerLayer.reset();
  }
  panel("running","","","","");
  if(before==="defeat"){
    readEvents(advanceLevel(0));
    if(mode==="running")readEvents(advanceLevel(K.jump));
  }
  ui.screen.focus();
  handle=requestAnimationFrame(frame);return true;
}
document.addEventListener("keydown",e=>{
  if(e.code==="Escape"&&roleGate.cancelStart()){e.preventDefault();return;}
  if(e.code==="Escape"&&mode==="running"){e.preventDefault();pause();return;}
  const bit=binds[e.code];
  if(mode!=="running"||!bit)return;
  e.preventDefault();
  if(e.repeat)return;
  if(!keyboard.has(e.code))tap|=bit;
  keyboard.set(e.code,bit);
});
document.addEventListener("keyup",e=>keyboard.delete(e.code));
for(const b of buttons){
  b.addEventListener("pointerdown",e=>{
    if(mode!=="running"||(e.pointerType==="mouse"&&e.button!==0))return;
    const bit=K[b.dataset.action];e.preventDefault();pointers.set(e.pointerId,bit);tap|=bit;
    if(b.setPointerCapture)try{b.setPointerCapture(e.pointerId);}catch{}
  });
  for(const type of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(type,e=>pointers.delete(e.pointerId));
}
for(const type of ["pointerup","pointercancel"])globalThis.addEventListener(type,e=>pointers.delete(e.pointerId));
globalThis.addEventListener("blur",()=>{roleGate.cancelStart();pause();});
globalThis.addEventListener("pagehide",e=>{
  roleGate.cancelStart();pause();
  if(!e.persisted){roleGate.dispose();closeLayer();}
});
document.addEventListener("visibilitychange",()=>{if(document.hidden){roleGate.cancelStart();pause();}});

function readEvents(events){
  playerLayer?.consume(state,events);
  for(const e of events){
    switch(e.kind){
      case "telegraph":tell(prompts[e.move],LEVEL.moves[e.move].tell+4);break;
      case "strike":tell(trueStrikeMessage(e.move,e.outcome),55);break;
      case "heroStrike":
        if(e.outcome==="armored")tell("等敌人收招再打。",37);
        if(e.outcome==="hit")tell("命中 · "+e.damage+"，敌人剩余 "+e.hpAfter+"。",28);
        break;
      case "barrierOpen":tell("",0);break; // Replace the finishing hit with the current bridge step.
      case "checkpoint":tell("中继灯已点亮。失败可从这里再试。",115);break;
      case "bossPhase":if(e.phase===2)tell("第二段铃声：地波不能用防御抵挡。",95);break;
      case "retry":tell(e.checkpoint==="lantern"?"回到中继灯。":"回到入口。",90);break;
      case "defeat": {
        const fell=e.cause==="pit",guard=!fell&&!state.gateOpen;
        const hint=e.checkpoint==="lantern"?"从中继灯重试，不必重打守卫。":fell?
          "到木板边再跳，空中也按住向右。":guard?
          "面向守卫按住防御，等它收招再反打。":"从入口重试，先踩亮中继灯。";
        panel("defeat","本次未过",fell?"跌下断桥":guard?"被守卫击倒":"被巡铃卫击倒",hint,"重试");
        break;
      }
      case "enemyDefeated":if(e.target==="bell-warden")tell("巡铃卫倒下了。继续向右走到出口。",180);break;
      case "cleared":tell("已抵达出口，挑战完成。");panel("clear","通关 / 01","铃声安静了","越过断桥、读懂两种预兆，你到达了渡口出口。","再玩一局");break;
    }
  }
}
const rect=(x,y,w,h,c)=>{cx.fillStyle=c;cx.fillRect(x,y,w,h);};
function oval(x,y,rx,ry,c){cx.beginPath();cx.ellipse(x,y,rx,ry,0,0,Math.PI*2);cx.fillStyle=c;cx.fill();}
function label(s,x,y,c,size=14){cx.fillStyle=c;cx.textAlign="center";cx.font="bold "+size+"px system-ui";cx.fillText(s,x,y);}
function ridge(camera,height,t,c){
  cx.beginPath();cx.moveTo(0,H);
  for(let i=0;i<10;i++){const x=i*W/9;cx.lineTo(x,height-Math.sin(x*.012+t-camera*.003)*23-Math.cos(x*.026-camera*.004)*15);}
  cx.lineTo(W,H);cx.fillStyle=c;cx.fill();
}
// Presentation only. The tell is shown within the exact authority zone, below the silhouettes.
// Flat segments = hold guard, repeated peaks = jump. Color only reinforces that distinction.
const TELL_INK = Object.freeze({
  base:"#142933",guard:"#ffe2a5",jump:"#b5ecf6",track:"#5b747e",timer:"#fff4d7",
});
function paintFloorTell(cx,cast,tick,camera,floor){
  const x=cast.zone.left-camera,w=cast.zone.right-cast.zone.left;
  if(!(w>0&&cast.due>cast.starts))return;
  const progress=Math.max(0,Math.min(1,(tick-cast.starts)/(cast.due-cast.starts)));
  cx.save();
  cx.beginPath();cx.rect(x,floor+11,w,30);cx.clip();
  cx.fillStyle=TELL_INK.base;cx.fillRect(x,floor+11,w,30);
  if(cast.guardable){
    cx.fillStyle=TELL_INK.guard;
    cx.fillRect(x,floor+15,4,15);cx.fillRect(x+w-4,floor+15,4,15);
    for(let off=7;off<w-7;off+=30)
      cx.fillRect(x+off,floor+21,Math.min(20,w-7-off),6);
  }else{
    const n=Math.max(1,Math.round(w/34)),part=w/n;
    cx.beginPath();cx.moveTo(x,floor+28);
    for(let i=0;i<n;i++){
      cx.lineTo(x+(i+.5)*part,floor+15);
      cx.lineTo(x+(i+1)*part,floor+28);
    }
    cx.lineWidth=5;cx.lineJoin="round";cx.strokeStyle=TELL_INK.jump;cx.stroke();
  }
  cx.fillStyle=TELL_INK.track;cx.fillRect(x,floor+34,w,6);
  if(progress>0){
    cx.fillStyle=TELL_INK.timer;cx.fillRect(x,floor+34,w*progress,6);
  }
  cx.restore();
}

function paint(){
  if(!cx)return;
  const p=state.players[0],camera=cameraOffset(), x=n=>n-camera;
  const sky=cx.createLinearGradient(0,0,0,H);sky.addColorStop(0,"#193849");sky.addColorStop(1,"#587a73");
  rect(0,0,W,H,sky);oval(695-camera*.18,79,33,33,"#e5c78f");
  ridge(camera,178,.9,"#31515f");ridge(camera,220,2,"#294650");ridge(camera,250,3,"#264349");
  rect(0,G+20,W,140,"#102e3c");
  for(let i=0;i<15;i++)rect((i*99-camera*.35+990)%990,G+66+(i%4)*11,32+(i%3)*11,1,"#6294a052");
  for(const t of LEVEL.terrain){
    const left=x(t.left), width=t.right-t.left;
    rect(left,G,width,63,"#554c42");rect(left,G,width,8,"#d5ad77");rect(left,G+9,width,4,"#816e5b");
    rect(left,G+54,width,8,"#333737");
    for(let i=t.left+18;i<t.right;i+=38)if(x(i)>=0&&x(i)<W)rect(x(i),G+12,2,41,"#796c5c");
  }
  if(!state.gateOpen){
    const gate=x(LEVEL.gateX);
    rect(gate-6,G-92,12,92,"#8a7060");rect(gate-11,G-91,22,5,"#f6cc86");
  }
  for(const [n,title,lit] of [[LEVEL.checkpointX,"中继灯",state.checkpoint.id==="lantern"],[LEVEL.exitX,"出口",!state.enemies[1].hp]]){
    if(x(n)<0||x(n)>W)continue;
    rect(x(n)-2,G-50,4,50,"#b89c77");oval(x(n),G-57,10,15,lit?"#f9db9e":"#6c7770");
    label(title,x(n),G-81,"#fff4db",13);
  }
  for(const e of state.enemies){
    if(!e.active||!e.cast||!e.hp)continue;
    paintFloorTell(cx,e.cast,state.tick,camera,G);
  }
  for(const a of [p,...state.enemies]){
    if(a!==p&&(!a.active||!a.hp))continue;
    const px=x(a.x),py=G-a.y,boss=a.key==="bell-warden",r=boss?32:22;
    if(px< -100||px>W+100)continue;
    oval(px,G+4,r+5,5,"#091d2588");
    if(a===p&&(actorRendered||mode!=="running")){if(actorRendered)label(names[roleLoaded],px,py-101,"#f3f5e8",13);continue;}
    oval(px,py-r-3,r*.88,r*.94,"#29444e");
    for(const s of [-1,1])oval(px+s*r*.68,py-r*2.14,6,8,tint[a.id]);
    oval(px,py-r*1.65-3,r,r*.81,boss&&a.phase===2?"#e8aaa0":tint[a.id]);
    oval(px+a.facing*r*.31,py-r*1.7-5,3,4,"#122d39");
    oval(px+a.facing*(r-3+(a.act==="hit"?Math.min(14,a.age*2):0)),py-r*1.08,8,8,"#ebd7ad");
    if(a.act==="guard"){
      cx.strokeStyle="#e1f4ca";cx.lineWidth=2;cx.beginPath();
      cx.arc(px,py-r*1.4,r+10,a.facing>0?-.98:2.1,a.facing>0?1.02:4.15);cx.stroke();cx.lineWidth=1;
    }
    label(a===p?names[a.id]:boss?"巡铃卫":"守卫",px,py-r*2.67,"#f3f5e8");
  }
}
function show(){
  const p=state.players[0],boss=state.enemies[1],keys=mode==="running"?held():0;
  if(ui.life.value!==p.hp)ui.life.value=p.hp;
  put(ui.hp,p.hp+" / "+p.maxHp);
  if(ui["boss-life"].value!==boss.hp)ui["boss-life"].value=boss.hp;
  ui.boss.hidden=!state.arenaEntered;
  put(ui.phase,boss.phase===1?"第一阶段":"第二阶段");
  put(ui.step,!state.gateOpen?"01 / 渡口守卫":state.checkpoint.id==="entry"?"02 / 跨过断桥":
    boss.hp?"03 / 巡铃卫":"04 / 抵达出口");
  let cue=mode==="running"?readCombatCue(state):null;
  if(!cue&&mode==="running"&&state.tick>=until){
    const text=routeHint();
    if(text)cue={kind:"result",text};
  }
  ui.signal.dataset.cue=cue?.kind==="warning"?(cue.guardable?"guard":"jump"):(cue?.kind||"result");
  const useResult=signal.startsWith("命中 · ")&&state.tick<until&&cue?.kind!=="warning";
  put(ui.signal,cue&&!useResult?cue.text:state.tick<until?signal:"短横线：防御 L；尖峰线：跳跃 W。");
  for(const b of buttons)b.classList.toggle("active",!!(keys&K[b.dataset.action]));
  if(charm)charm.render(growth.getView());
  showPlayer();paint();renderGateState();
}
function frame(now){
  handle=0;
  if(mode!=="running")return;
  if(!prior)prior=now;
  acc+=Math.min(90,now-prior);prior=now;
  while(acc>=ms&&mode==="running"){
    const input=held()|tap;tap=0;acc-=ms;
    readEvents(advanceLevel(input));
  }
  show();
  if(mode==="running")handle=requestAnimationFrame(frame);
}
roleGate.select(state.players[0].id);show();
if(growth){
  Promise.all([import("/adventure/ridge/ridge-gate.mjs"),import("/adventure/ridge/ridge-entry.mjs")])
    .then(([{readRidgeGate},{mountRidgeEntry}])=>{
      if(typeof readRidgeGate!=="function"||typeof mountRidgeEntry!=="function")return;
      ridgeModules={readRidgeGate,mountRidgeEntry};syncRidgePanel();
    }).catch(()=>{ridgeEntry?.dispose();ridgeEntry=null;ridgeModules=null;});
  globalThis.addEventListener("pageshow",e=>{if(e.persisted)ridgeEntry?.refresh();});
}
