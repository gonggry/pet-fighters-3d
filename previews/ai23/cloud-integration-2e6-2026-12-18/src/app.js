import * as career from "./career.js";
import { scorebook, entrance, resultCard } from "./showdown.js";
import qrcode from "qrcode-generator";
import { world, scenery } from "./world.js";
import { localSampler } from "./predict.js";
import { challenge, chapters, pets, stages, K, match, bot, step, training, teamOf, modes, hazardOf } from "./game.js";
import { sound, unlock, toggle, enabled, musicScene, mix, volume } from "./audio.js";
import { onlineContactAudio } from "./online-contact-audio.js";
import { connect } from "./net.js";
import { matchLinkNotice, paintLinkNotice } from "./match-link-ui.js";
import { lessons, lessonGame, passed } from "./lesson.js";
import { practiceHistory, readPractice } from "./practice-input.js";
import { practiceCue } from "./practice-cue.js";
import { jumpAllowed, jumpSession, readJump } from "./jump-practice.js";
import { guardTimingAllowed, guardTimingCue } from "./guard-timing.js";
import { hasNativeRoster, leaveNative, nativeReady, nativeStep, prepareNative, sameRoster, swapNative } from "./native-only/slots.js";
import { paceLabel, cyclePace, setPace, practiceScore } from "./practice.js";
import { isNative } from "./native-only/pins.js";
import * as identity from "./identity.js";
import * as layout from "./layout.js";
import { loadKeys, saveKeys, codesFor } from "./keymap.js";
import { keyEditor } from "./keyeditor.js";
import * as cloudApp from "./cloud.js";
import { version } from "../version.json";
const $ = (id) => document.getElementById(id);
let peerLinkHint = "", lastLinkSnapshot = NaN, linkClosed = false;
const linkHud = { timer: $("timer"), badge: $("timerSync"), hint: $("linkHint"), live: $("linkLive") };
const icons = {
  left: "M16 4 5 12l11 8V4Z",
  right: "M8 4l11 8-11 8V4Z",
  jump: "m4 14 8-8 8 8M5 20h14M12 6v11",
  dash: "m8 4 8 8-8 8m7-16 8 8-8 8M1 12h8",
  hit: "M6 15 3 9l2-5 4 1 2-2 4 1 3 1 2 5-3 6M6 15h11v6H6zM9 5v4m5-4v4m-8 2 6-1 2 3",
  guard: "m12 2 8 4v6c0 5-5 8-8 10-3-2-8-5-8-10V6Z",
  one: "m5 8-3 3m11-9L3 20l16-9-8 1 2-10ZM16 18h4m-7 3h2",
  two: "M13 2 5 9l5 2-6 9 14-8-4-2 5-7Z",
  super:
    "M13 2c2 7-9 9-5 15-2-1-3-3-3-4-3 11 16 13 15 0 0-3-1-4-3-6 1 4-2 4-2 4s2-5-2-9Z",
  bot: "M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM12 7V3m-1 0h2M8 12v2m8-2v2M1 12v3m22-3v3M10 17h4",
  users:
    "M3 20v-1a6 6 0 0 1 12 0v1M9 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8Zm7-7a4 4 0 0 1 0 7m1 3q5 1 5 6",
  world:
    "M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20Zm0 0c-6-5-6-15 0-20 6 5 6 15 0 20ZM2 12h20",
  book: "M12 6Q9 3 2 5v15q7-2 10 1 3-3 10-1V5q-7-2-10 1v15",
  sound: "M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14",
  mute: "M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m-6 0 6-6",
  full: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  pause: "M8 5v14M16 5v14",
  star: "M12 3l3 6 6 1-4.5 4.4L18 21l-6-3.2L6 21l1.5-6.6L3 10l6-1z",
  peak: "M2 20l7-13 4 7 3-5 6 11ZM9 7V2l6 2-6 2",
  rank: "M5 4h14M5 12h9M5 20h5m6-5 2-3 2 3-2 3Z",
  close: "M5 5l14 14M19 5 5 19",
  swap: "M3 7h17l-4-4M21 17H4l4 4",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  shuffle:
    "M3 6h3c6 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3M14 9q2-3 4-3h3m-3-3 3 3-3 3",
};
const svg = (k) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  icons[k] +
  '"/></svg>';
document
  .querySelectorAll("[data-icon]")
  .forEach((b) => (b.innerHTML = svg(b.dataset.icon)));
const w = world($("view"));
$("version").textContent = "BUILD " + version;
let book, showMatch;
let preview = null;
let lesson = null;
let practice = null, jumpExercise = null, timingAid = false, lastDifficulty = 1;
let calGuardTick=-1e6, calHurtTick=-1e6, calHurtSerial=0, calDamageSeen=0, calJumpTick=-1e6;
function calRead(game,slot){
  const a=game.p[slot];
  if(!a)return null;
  if(a.act==="jump")calJumpTick=game.tick;
  if(a.act!=="hurt"){calHurtTick=-1e6;calHurtSerial=0;}
  for(let i=game.fx.length-1;i>=0;i--){
    const e=game.fx[i];
    if(e.tick<game.tick-4)break;
    if(e.t!==slot||e.i===slot)continue;
    if(e.kind==="block")calGuardTick=Math.max(calGuardTick,e.tick);
    if((e.kind==="hit"||e.kind==="break"||e.kind==="counter") && e.key>calDamageSeen){
      calDamageSeen=e.key;calHurtTick=-1e6;calHurtSerial=0;
      if(e.kind==="hit" && e.n>0 && a.act==="hurt" && a.y<=.005 && a.vy<=.005){
        calHurtTick=e.tick;calHurtSerial=e.key;
      }
    }
  }
  return Object.freeze({eligible:true,tick:game.tick,phase:game.phase,self:slot,fighter:a.id,online:false,
    action:a.act,x:a.x,y:a.y,dir:a.dir,vy:a.vy,hp:a.hp,sp:a.sp,shield:a.shield,
    run:a.run,gait:a.gait,stride:a.stride,landed:a.landed,recentJump:game.tick-calJumpTick<22,
    guardTick:calGuardTick,hurtTick:calHurtTick,hurtSerial:calHurtSerial,
    currentWall:Math.abs(a.x)>5.64});
}
const luluObserve=Object.freeze({open:false,listening:false,setOpen(){}});
const luluObservationAllowed=()=>false; // Original visual preview cannot load into the native-only candidate.
let meters = [];
let owner="guest", profile=career.load(owner), starter,lowLife=false,behind=false,perfect=false;
function useAccount(){
  const key=account?.user?.id||"guest";
  if(owner!==key){
    owner=key;profile=career.load(owner);seasons=[];syncText="本机存档";
    if(owner!=="guest")syncSave();
  }
}
let seasons=[],syncText="本机存档",generation=0;
async function syncSave(force=null){
  if(owner==="guest")return;
  const uid=owner,local=profile,job=++generation;
  const stale=()=>uid!==owner||profile!==local||job!==generation;
  syncText="正在同步…";
  try{
    const current=await cloudApp.syncCareer(uid);
    if(stale())return;
    seasons=current.seasons||[];
    const dirty=local.dirty||(!local.revision&&local.total>0);
    let choice=force||career.resolution(local,current,dirty);
    if(choice==="conflict" && local.revision===current.revision)choice="upload";
    if(choice==="conflict"){
      syncText="两端都有新进度，请选择存档";
      return;
    }
    if(choice==="invalid")throw Error();
    if(choice==="download"){
      const data=career.safeProfile(current.data);
      if(!data)throw Error();
      if(dirty)career.save(uid+"-backup",local);
      profile={...data,revision:current.revision,dirty:false};
    }else{
      if(force==="upload" && current.data)career.save(uid+"-backup",current.data);
      const saved=await cloudApp.syncCareer(uid,current.revision,{...local,dirty:false});
      if(stale())return;
      if(!saved.wrote){syncText="存档已更新，请重新同步";return}
      profile={...local,revision:saved.revision,dirty:false};
    }
    career.save(uid,profile);syncText="已同步";
  }catch{if(!stale())syncText="同步不可用，已保留本机存档"}
  finally{if(job===generation&&owner===uid&&$("syncSave")&&!$("shade").hidden)cabinet("赛季")}
}
function seasonPage(){
 const {id,name}=career.seasonAt();
 const medals=seasons.map(s=>'<p>'+s.season+' · '+Number(s.games)+' 场 · 最高 '+rankTier(s.peak)+' '+Number(s.peak)+(s.season<id?' · 已获得「'+rankTier(s.peak)+'纪念章」':' · 进行中')+'</p>').join("");
 return '<h3>'+id+'　'+name+'</h3><p>每季度按北京时间结算，以已签名排位最高分授予纪念章，保留长期积分。</p>'+
 (medals||'<p>本机尚无已同步的赛季记录</p>')+(owner==="guest"?"登录后可同步成长和赛季荣誉。":
 '<div class="row"><span>'+syncText+'</span><button id="syncSave">同步</button></div>'+
 (syncText.includes("两端")?'<div class="row"><button id="pullSave">采用账号存档</button><button id="pushSave">采用本机存档</button></div>':""));
}
let run=null;
const quests={
  story:["冒险闯关","五座场馆 · 逐关完成目标"],
  boss:["双人首领","好友或电脑协作 · 跳起躲避震荡"],
  relay:["三宠接力","按顺序选三只 · 倒下自动接力"],
  survival:["生存挑战","连续迎战 · 每胜恢复 18 生命"],
  trial:["连招试炼","按提示连续命中 · 用时决定评价"]
};
let hero = 3,
  foe = 2,
  mate = 0,
  foe2 = 5,
  format = 1,
  map = 0,
  level = 1,
  mode = "ai",
  play = "classic",
  hazardOn = true,
  g = null,
  me = 0,
  net = null,
  peers = null,
  account = null,
  pendingSettle = null,
  loginTimer = null,
  ai = {},
  paused = false,
  active = false,
  last = performance.now(),
  sum = 0,
  mask = 0,
  tap = 0,
  done = false,
  editing = null,
  editDrag = null,
  editBase = {},
  toastID;
const inputs = new Map(),
  captures = new Map(),
  pressed = new Map(),
  pendingLocalTaps = new Map();
let keyboard = loadKeys(), codes = codesFor(keyboard);
const labels = {
  left:"左", right:"右", jump:"跳跃", dash:"冲刺", hit:"普攻",
  guard:"防御", one:"远程", two:"专属", super:"必杀",
};
const controls = layout.ACTIONS.map(name => [name, keyboard[name], labels[name]]);
const bindings = keyEditor(controls, svg);
function showPracticeInputs() {
  const list = $("practiceInputs");
  list.replaceChildren();
  for (const [i, { move, tick }] of practice.inputs.entries()) {
    const item = document.createElement("li");
    item.dataset.move = move;
    const key = document.createElement("kbd");
    key.textContent = keyboard[move];
    const gap = i ? tick - practice.inputs[i - 1].tick : null;
    if (gap === 0) item.className = "together";
    item.setAttribute("aria-label", labels[move] + (gap === null ? "" :
      gap === 0 ? "，与上一个输入同帧" : "，距上一个输入 " + gap + " 帧"));
    item.append(key, labels[move]);
    list.append(item);
  }
}
// Free practice only: at most one non-interactive, non-flashing next-step guide.
// The current input device, not screen width, decides whether to show a key.
let cueButton=null, previousCue=null, keyboardHints=!matchMedia("(pointer:coarse)").matches;
function showPracticeCue(force=false) {
  const cue=practice && (jumpExercise?.cue || (timingAid && guardTimingCue(g)) || practiceCue(g,practice.result));
  if (!force && cue===previousCue) return;
  $("practiceRetryKey").hidden=!keyboardHints;
  previousCue=cue;
  const [action,text,timing]=cue || [];
  const next=action ? pressed.get(K[action]) : null;
  const coach=$("practiceCoach");
  if(timing) coach.dataset.timing=timing; else delete coach.dataset.timing;
  if (next!==cueButton) {
    cueButton?.classList.remove("practiceCue");
    next?.classList.add("practiceCue");
    cueButton=next;
  }
  coach.replaceChildren();
  if (!cue) return;
  if (keyboardHints && action) {
    const kbd=document.createElement("kbd");
    kbd.textContent=keyboard[action];
    coach.append(kbd," ");
  }
  coach.append(text);
}
function updatePractice() {
  const changed=readPractice(practice,g);
  const jumpChanged=readJump(jumpExercise,g);
  showPracticeCue();
  if (changed && practice.inputs[practice.inputs.length - 1]?.tick === g.tick) showPracticeInputs();
  if (changed || jumpChanged) renderPracticeResult();
}
function setJumpExercise(on) {
  jumpExercise=on && practice && !net && jumpAllowed(g) ? jumpSession(g) : null;
  showPracticeCue(true);
  if(practice?.result) renderPracticeResult();
}
function renderPracticeResult() {
  const [kind, result] = jumpExercise?.result || practice.result;
  const status = $("practiceResult");
  if (status.dataset.kind !== kind) status.dataset.kind = kind;
  if (status.textContent !== result) status.textContent = result;
}
function resetPractice(enabled = false) {
  if (enabled && document.activeElement === $("calExit")) focusArena();
  w.calibrate(false);
  $("calAnnouncement").textContent="";
  calGuardTick=calHurtTick=calJumpTick=-1e6;calHurtSerial=calDamageSeen=0;
  luluObserve.setOpen(false);
  jumpExercise = null;
  timingAid = false;
  practice = enabled ? practiceHistory() : null;
  showPracticeCue(true);
  $("practicePanel").hidden = !practice;
  $("practiceRetryNotice").textContent = "";
  $("practiceDock").classList.toggle("training", !!practice);
  $("practiceInputs").replaceChildren();
  $("practiceResult").textContent = $("practiceCoach").textContent = "";
  delete $("practiceResult").dataset.kind;
  if (practice) updatePractice();
}
function setDifficulty(value) {
  if (value === 3 && level !== 3) lastDifficulty = level;
  level = value;
}
function syncKeys(keys) {
  for (const item of controls) {
    const name = item[0], b = pressed.get(K[name]);
    item[1] = keys[name];
    b.querySelector("b").textContent = keys[name];
    b.setAttribute("aria-keyshortcuts", keys[name]);
  }
}
function toast(s) {
  $("toast").textContent = s;
  $("toast").hidden = false;
  clearTimeout(toastID);
  toastID = setTimeout(() => ($("toast").hidden = true), 3200);
}
// Keep the training overlay modal to keyboard and accessibility navigation.
// Release only the regions we suspended, including on a nested dialog swap.
const trainingBackground = [];
let trainingReturn = null;
function clearTrainingDialog() {
  const panel = $("panel");
  if (!panel.classList.contains("trainingFocus")) return;
  panel.classList.remove("trainingFocus");
  for (const attr of ["role","aria-modal","aria-labelledby","aria-describedby"]) panel.removeAttribute(attr);
  while (trainingBackground.length) trainingBackground.pop().inert = false;
}
function dialog(title, content, close = hide) {
  clearTrainingDialog();
  $("panel").scrollTop = 0;
  $("panel").innerHTML =
    "<h2>" +
    title +
    '</h2><button class="close" aria-label="关闭">' +
    svg("close") +
    "</button>" +
    content;
  $("shade").hidden = false;
  $("panel").querySelector(".close").onclick = close;
}
function focusTrainingDialog(next, extraRegions = []) {
  const panel = $("panel");
  panel.classList.add("trainingFocus");
  panel.querySelector("h2").id = "trainingDialogTitle";
  panel.setAttribute("role","dialog");
  panel.setAttribute("aria-modal","true");
  panel.setAttribute("aria-labelledby","trainingDialogTitle");
  for (const region of [$("home"), $("tools"), $("fight"), ...extraRegions]) {
    if (region.inert) continue;
    trainingBackground.push(region);
    region.inert = true;
  }
  if (next) $(next).focus({preventScroll:true});
}
function leaveTraining() {
  home();
  trainingReturn?.focus({preventScroll:true});
}
function resumeTraining() { hide(); focusArena(); }
function localTeamMatch() {
  return !net && mode === "ai" && play === "classic" && g?.p.length === 4;
}
function leaveLocalTeam() {
  home();
  $("home").querySelector('[data-mode="ai"]').focus({preventScroll:true});
}
function hide() {
  clearTrainingDialog();
  $("shade").hidden = true;
  paused = false;
}
function updateKeys(source, contribution = 0) {
  let next = 0;
  for (let k of inputs.values()) next |= k;
  if (!net) {
    const edge = next & ~mask;
    tap |= edge;
    // Retain each offline source until the next simulation update so a
    // browser cancellation can discard its own unconsumed edges, not someone
    // else's held key or an intentional tap released with pointerup.
    const pending = tap & contribution;
    if (source !== undefined && pending)
      pendingLocalTaps.set(source, (pendingLocalTaps.get(source) || 0) | pending);
  }
  mask = next;
  net?.keys(mask, source, contribution);
  for (let [k, b] of pressed) b.classList.toggle("pressed", !!(mask & k));
}
function reset() {
  bindings.cancel();
  endPad();
  for (const [id, { button }] of captures)
    if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
  captures.clear();
  inputs.clear();
  updateKeys();
  net?.discardPending();
  tap = 0;
  pendingLocalTaps.clear();
}
function home() {
  nativeOpening=null;
  leaveNative("home");
  $("nativeOnlyStatus").hidden=true;
  run=null;
  resetPractice();
  $("versus").hidden = true;
  showMatch = null;
  clearLesson();
  net?.stop();
  net = null;
  g = null;
  peers = null;
  meters = [];
  pendingSettle = null;
  peerLinkHint = ""; lastLinkSnapshot = NaN; linkClosed = false;
  active = done = false;
  paintMatchLink("");
  reset();
  hide();
  $("fight").hidden = true;
  $("home").hidden = false;
  document.body.classList.remove("playing");
}
function lineupIds() {
  if (format === 1)
    return [hero, foe === hero ? (hero + 1) % pets.length : foe];
  const used = new Set([hero]);
  const take = (pref) => {
    let v = pref;
    for (let n = 0; n < pets.length && used.has(v); n++)
      v = (v + 1) % pets.length;
    used.add(v);
    return v;
  };
  return [hero, take(mate), take(foe), take(foe2)];
}
function hpMarkup(p, i) {
  const side = (g.mode==="brawl" ? i>=2 : p.team) ? "b" : "a",
    icon = peers?.[i]?.avatar,
    bar = (c) =>
      '<div class="bar ' +
      c +
      '">' +
      (c === "life" ? "<i></i>" : "") +
      "<u></u></div>";
  return (
    '<div class="hp ' +
    side +
    '" data-i="' +
    i +
    '"><div class="fighterIcon"><img alt="' +
    pets[p.id][1] +
    '" src="' +
    w.portraits[p.id] +
    '">' +
    (icon != null && icon !== p.id && w.portraits[icon]
      ? '<img class="playerIcon" alt="玩家头像" src="' +
        w.portraits[icon] +
        '">'
      : "") +
    '<span class="midKoCue" hidden>倒地</span></div><div class="stats"><div class="name"></div>' +
    bar("life") +
    bar("mp") +
    bar("guard") +
    "</div></div>"
  );
}
function refreshHud() {
  const blocks = g.p.map((p,i)=>hpMarkup(p,i));
  $("hud").className=g.p.length>2?"hud4":"";
  $("hud").innerHTML = g.p.length>2 ? '<div class="team side-a">'+blocks.slice(0,2).join("")+'</div><div class="team side-b">'+blocks.slice(2).join("")+"</div>" : blocks.join("");
  meters=setupMeters();
  if(profile.wear.includes("frame")) $("hud").querySelector('.hp[data-i="'+me+'"] .fighterIcon').classList.add("starFrame");
}
let nativeOpening=null,nativeScope="";
function focusNativeGate(message) {
  focusTrainingDialog(null, [$("gallery"), $("wxTip")]);
  const panel=$("panel");
  panel.setAttribute("aria-describedby",message);
  // The key that launched the match must not land on a Cancel button.
  const heading=panel.querySelector("h2");
  heading.tabIndex=-1;
  heading.focus({preventScroll:true});
}
function openGame(freePractice = false, returnToDraft = null) {
  if(!g)return;
  if(!hasNativeRoster(g)){leaveNative("legacy-only lineup");nativeOpening=null;return commitOpenGame(freePractice);}
  if(nativeReady(g)){nativeOpening=null;swapNative(g,!!net);return commitOpenGame(freePractice);}
  const roster=sameRoster(g), network=net;
  if(nativeOpening?.roster===roster&&nativeOpening.network===network)return;
  const plan={roster,network,match:g};nativeOpening=plan;
  const scope=net?"local-room-unvalidated":g.bench?"local-relay":g.drill?"training":g.p.length===4?"local2v2":"local1v1";
  const launcher = document.activeElement?.closest("#home button, #tools button") ||
    (!network && (freePractice || lesson) ? trainingReturn : null) ||
    (run || play === "boss" ? $("adventure") : play !== "classic" ? $("playMode") :
      $("home").querySelector('[data-mode="' + mode + '"]'));
  const returnLabel=returnToDraft ? "返回选角" : "返回大厅";
  const leaveGate=()=>{
    if (editing) return closePadEditor(false);
    home();
    if (returnToDraft) returnToDraft();
    else launcher?.focus({preventScroll:true});
  };
  active=false;
  $("fight").hidden=true;
  dialog("正在加载新版角色",'<p id="nativeLoadMessage" role="status">正在校验新版 3D 模型。若加载失败，不会改用旧模型。</p>'+
    '<button id="nativeCancel" type="button">'+returnLabel+'</button>',leaveGate);
  $("nativeCancel").onclick=leaveGate;
  focusNativeGate("nativeLoadMessage");
  const keep=()=>nativeOpening===plan&&g&&sameRoster(g)===roster&&net===network;
  prepareNative(plan.match,!!net,scope,keep).then(ok=>{
    if(!ok||!keep())return;
    nativeOpening=null;nativeScope=scope;
    swapNative(g,!!net);
    commitOpenGame(freePractice);
  }).catch(error=>{
    if(!keep())return;
    nativeOpening=null;
    home();
    dialog("新版角色加载失败",'<p id="nativeAssetFailure" role="alert"></p>'+
      '<button id="nativeFailureBack" type="button">'+returnLabel+'</button>',leaveGate);
    $("nativeAssetFailure").textContent=String(error?.message??error)+"；未改用旧模型。";
    $("nativeFailureBack").onclick=leaveGate;
    focusNativeGate("nativeAssetFailure");
  });
}
function commitOpenGame(freePractice = false) {
  starter=g.p[me].id;lowLife=behind=perfect=false;
  hide();
  $("toast").hidden = true;
  active = true;
  sum = 0;
  done = false;
  reset();
  $("home").hidden = true;
  $("fight").hidden = false;
  document.body.classList.add("playing");
  resetPractice(freePractice && !net && !!g.drill && !lesson && !g.trial);
  applyLayout();
  refreshHud();
  // The start button belongs to the dialog after the arena in tab order.
  // Do not let the first Tab leave the page (and auto-pause). Keep focus on
  // an existing arena control during a keyboard-initiated practice reset.
  if (!net && !$("fight").contains(document.activeElement)) focusArena();
  book = scorebook();
  $("versus").className = "";
  if (net) showMatch = entrance($("versus"), g, me, peers, w.portraits, sound);
}
const orientationQuery = matchMedia("(orientation: portrait)");
orientationQuery.addEventListener("change", reset);
// 安卓微信 X5 内核锁竖屏，页面无法强制旋转，改为引导用户切换横屏
(() => {
  const guide = $("rotateGuide");
  if (!guide) return;
  const inWeChat = /MicroMessenger/i.test(navigator.userAgent);
  const dismissedKey = "rotateGuideDismissed";
  let dismissed = false;
  try {
    dismissed = sessionStorage.getItem(dismissedKey) === "1";
  } catch {}
  const sync = () => {
    const show = inWeChat && orientationQuery.matches && !dismissed;
    guide.hidden = !show;
  };
  $("rgLater").onclick = () => {
    dismissed = true;
    try {
      sessionStorage.setItem(dismissedKey, "1");
    } catch {}
    sync();
  };
  orientationQuery.addEventListener("change", sync);
  sync();
})();
let contactVisibilityEpoch=0;
document.addEventListener("visibilitychange", () => {
  contactVisibilityEpoch++;
  if (document.hidden) reset();
});
function cpu(returnToDraft = null) {
  me = 0;
  ai = {};
  if(run) { g=challenge(run.kind,run.ids,run.n,run.life); level=run.kind==="story"?Math.min(2,Math.floor(run.n/2)):run.kind==="survival"?Math.min(2,Math.floor(run.n/3)):1; return openGame(); }
  const ids = lineupIds();
  const solo = play !== "classic" ? match(ids, map, { mode: play, hazard: hazardOn }) : null;
  g = level === 3 && format === 1 ? training(ids, map) : (solo || match(ids, map));
  openGame(!!g.drill, returnToDraft);
}
function clearLesson() {
  if (!lesson) return;
  lesson = null;
  $("lesson").hidden = true;
  $("tip").hidden = false;
  for (const b of pressed.values()) b.classList.remove("targetKey");
}
const touchControls = matchMedia("(pointer:coarse), (max-width:960px)");
// Narrow desktop windows (including browser zoom) still need the bound key.
const coarseInput = matchMedia("(pointer:coarse)");
function lessonPrompt(part) {
  const key = controls.find(([action]) => action === part.key)[1];
  return part.text.replace(/ [A-Z]\b/, coarseInput.matches ? "" : " " + key);
}
coarseInput.addEventListener("change", () => {
  if (lesson && !lesson.advanceAt) $("lessonText").textContent = lessonPrompt(lessons[lesson.index]);
});
function teach(index) {
  clearLesson();
  play = "classic";
  mode = "ai";
  me = 0;
  format = 1;
  lesson = { index, advanceAt: 0 };
  g = lessonGame(lineupIds(), map, index);
  openGame();
  const part = lessons[index];
  $("lesson").hidden = false;
  $("lesson").classList.remove("success");
  $("lessonIndex").textContent = (index + 1) + " / " + lessons.length;
  $("lessonText").textContent = lessonPrompt(part);
  $("tip").hidden = true;
  pressed.get(K[part.key]).classList.add("targetKey");
  clearTouchMenuOffset();
  fitTouchMenu();
}
function checkLesson() {
  const { index, advanceAt } = lesson;
  if (!advanceAt) {
    if (passed(g, index)) {
      lesson.advanceAt = g.tick + (index === lessons.length - 1 ? 72 : 42);
      $("lesson").classList.add("success");
      $("lessonText").textContent = lessons[index].success;
      pressed.get(K[lessons[index].key]).classList.remove("targetKey");
    }
    return;
  }
  if (g.tick < advanceAt) return;
  if (index + 1 < lessons.length) return teach(index + 1);
  clearLesson();
  paused = true;
  reset();
  dialog("教学完成！", '<p class="center">五招都学会了。来打一场，试试什么时候进攻、什么时候防守。</p>' +
    '<div class="row"><button id="freePlay">自由练习</button><button id="firstFight" class="primary">挑战简单电脑</button></div>', leaveTraining);
  $("freePlay").onclick = () => { setDifficulty(3); cpu(); };
  $("firstFight").onclick = () => { level = 0; cpu(); };
  focusTrainingDialog("freePlay");
}
// Share the pause menu's existing fresh-session path. No new simulation or
// persistence fields; input capture, contact history and score reset via cpu().
function resetDrillRound() {
  const block = g.drill.block, pace = g.drill.pace || 0, jumping = !!jumpExercise, timing = timingAid;
  cpu();
  g.drill.block = block;
  if (practice && pace) setPace(g, pace);
  if (jumping) setJumpExercise(true);
  timingAid=timing && !!practice && guardTimingAllowed(g);
  if (timingAid) showPracticeCue(true);
}
function canRetryPractice() {
  return !!practice && active && !paused && !done && !net && !editing &&
    $("shade").hidden && $("rotateGuide").hidden;
}
$("practiceRetry").onclick = (e) => {
  if (!canRetryPractice()) return;
  if (e.detail) $("practiceRetry").blur();
  resetDrillRound();
  $("practiceRetryNotice").textContent = "已开始新一轮。本轮成绩已清零，陪练模式不变。";
};
function practicePauseBrief() {
  const pace = g.drill.pace;
  const level = jumpExercise ? "跳跃落地" : pace ? "接飞弹 · " + paceLabel(g) : g.drill.block ? "破防练习" : "命中练习";
  const guard = keyboardHints ? '<kbd>' + keyboard.guard + '</kbd> 防御' : "「防御」";
  const goal = jumpExercise ? "起跳、落地、放开方向站稳，做满 3 次。"
    : timingAid && pace ? "站稳观察，提示亮起后按" + guard + "。"
    : pace ? "等飞弹接近时再按" + guard + "。"
    : g.drill.block ? "连续击打，耗尽绿色护盾后再接一拳。"
    : "按高亮键靠近，先打中陪练一拳。";
  const retry = keyboardHints ? '回擂台按 <kbd>F2</kbd> 或点「再练」' : "回擂台点「再练」";
  return '<div id="practicePauseBrief" class="practiceBrief practiceHelp" aria-label="当前练习说明">' +
    '<p><strong>' + level + '</strong><span>' + goal + '</span></p>' +
    '<p><span>' + retry + '。输入栏的 ＋ 表示同帧。</span></p></div>';
}
function focusArena() { $("fight").focus({preventScroll:true}); }
function endCalibration() {
  w.calibrate(false);
  focusArena();
  $("calAnnouncement").textContent="已退出动作外观预览。训练继续。";
}
function calibrationBrief() {
  if (!luluObservationAllowed() || !paused || w.calibrationOpen) return;
  const panel=$("panel");
  const clear=()=>{
    for(const attr of ["role","aria-modal","aria-labelledby","aria-describedby"])panel.removeAttribute(attr);
    $("fight").inert=false;
  };
  const back=()=>{
    clear();
    menu();
    $("calToggle")?.focus({preventScroll:true});
  };
  dialog("噜噜 · 动作外观预览",
    '<div id="calBrief" class="practiceBrief">' +
    '<p><strong>试用新动作</strong>戒备、地面格挡、匀速前跑、跳跃落地、普通地面受击。</p>' +
    '<p><strong>其余沿用原动作</strong>例如攻击、冲刺、起步急停、后退、击飞和破防。</p>' +
    '<p><strong>只改画面</strong>不改变碰撞、伤害或得分。擂台上可随时点「退出预览」。</p></div>' +
    '<div class="row"><button id="calBack" type="button">返回训练菜单</button>' +
    '<button id="calEnable" type="button" class="primary">启用外观预览</button></div>',back);
  panel.querySelector("h2").id="calBriefTitle";
  panel.setAttribute("role","dialog");
  panel.setAttribute("aria-modal","true");
  panel.setAttribute("aria-labelledby","calBriefTitle");
  panel.setAttribute("aria-describedby","calBrief");
  $("fight").inert=true;
  $("calBack").onclick=back;
  $("calEnable").onclick=()=>{
    if(!luluObservationAllowed())return back();
    clear();
    luluObserve.setOpen(false);
    hide();
    w.calibrate(true);
    focusArena();
    $("calAnnouncement").textContent="已启用动作外观预览。仅改画面。";
  };
  $("calBack").focus({preventScroll:true});
}
$("calExit").onclick=()=>{
  if(!w.calibrationOpen || !canRetryPractice())return;
  endCalibration();
};
function menu() {
  if (!active || done) return;
  reset();
  paused = !net;
  if (lesson) {
    dialog("教学暂停", '<p class="center">' + lessonPrompt(lessons[lesson.index]) + '</p>' +
      '<div class="row"><button id="leave">回大厅</button><button id="restart">重试这步</button><button id="resume" class="primary">继续</button></div>',resumeTraining);
    $("leave").onclick = leaveTraining;
    $("restart").onclick = () => teach(lesson.index);
    $("resume").onclick = resumeTraining;
    focusTrainingDialog("resume");
    return;
  }
  // Classic solo pause should own keyboard focus just as classic team pause does.
  const localClassic = localTeamMatch() || (!net && mode === "ai" && play === "classic" &&
    !run && !g.drill && !g.trial && g.p.length === 2);
  const resume = practice || localClassic ? resumeTraining : hide;
  dialog(
    g.drill ? "练习暂停" : paused ? "对战暂停" : "联机对战仍在继续",
    "<p>" +
      skills(g.p[me].id) +
      "</p>" +
      (practice ? practicePauseBrief() : "") +
      (g.drill
        ? '<div class="row"><button id="block">陪练 · ' +
          (g.drill.pace ? "切换防御" : g.drill.block ? "持续防御" : "站立") +
          '</button>' +
          (practice ? '<button id="drillPace">飞弹 · ' + paceLabel(g) + '</button>' : "") +
          '<button id="restart">重置站位</button></div>'
        : "") +
      ((luluObservationAllowed() || practice && (jumpAllowed(g) || guardTimingAllowed(g))) ? '<div class="row">' +
        (practice && jumpAllowed(g) ? '<button id="jumpExerciseToggle" aria-pressed="' + !!jumpExercise + '">' + (jumpExercise ? '退出跳跃落地' : '练习跳跃落地') + '</button>' : "") +
        (practice && guardTimingAllowed(g) ? '<button id="guardTimingToggle" aria-pressed="' + timingAid + '">' + (timingAid ? '关闭防御时机提示' : '开启防御时机提示') + '</button>' : "") +
        (luluObservationAllowed() ? '<button id="luluObsToggle">' + (luluObserve.open ? '关闭动作观察' : '开启噜噜动作观察') + '</button>' : "") +
        '</div>' : "") +
      (luluObservationAllowed() ? '<div class="row"><button id="calToggle">'+(w.calibrationOpen?'退出动作外观预览':'动作外观预览…')+'</button></div>' : "") +
      '<div class="row">' +
      (!net ? '<button id="battlePads">调整按键</button>' : "") +
      '<button id="leave">退出对战</button><button id="resume" class="primary">继续</button></div>',
    resume,
  );
  if (g.drill) {
    if (practice) $("drillPace").onclick = () => {
      cyclePace(g);
      if (!guardTimingAllowed(g)) timingAid=false;
      if (jumpExercise) setJumpExercise(false);
      resumeTraining();
    };
    $("block").onclick = () => {
      if (practice) setPace(g, 0);
      g.drill.block = !g.drill.block;
      timingAid=false;
      if (jumpExercise) setJumpExercise(false);
      if (practice) resumeTraining(); else hide();
    };
    $("restart").onclick = resetDrillRound;
  }
  $("leave").onclick = practice ? leaveTraining : localClassic ? leaveLocalTeam : home;
  $("resume").onclick = resume;
  if (practice || localClassic) focusTrainingDialog("resume");
  if ($("guardTimingToggle")) $("guardTimingToggle").onclick = () => {
    if (!practice || net || !guardTimingAllowed(g)) return;
    timingAid=!timingAid;
    resumeTraining();
    showPracticeCue(true);
  };
  if ($("jumpExerciseToggle")) $("jumpExerciseToggle").onclick = () => {
    if (!practice || net || !jumpAllowed(g)) return;
    const on=!jumpExercise;
    resumeTraining();
    setJumpExercise(on);
  };
  if ($("luluObsToggle")) $("luluObsToggle").onclick = () => {
    if(!luluObservationAllowed())return;
    const open=!luluObserve.open;
    resumeTraining();
    if(open)w.calibrate(false);
    luluObserve.setOpen(open);
  };
  if ($("calToggle")) $("calToggle").onclick=()=>{
    if(!luluObservationAllowed())return;
    if(!w.calibrationOpen){calibrationBrief();return;}
    hide();
    endCalibration();
  };
  if ($("battlePads"))
    $("battlePads").onclick = () => {
      hide();
      openPadEditor("battle");
    };
}
function finish(receipt = null) {
  done = true;
  book.update(g);
  paintMatchLink("");
  const myTeam = teamOf(g, me),
    win = g.winner === myTeam,
    vs = g.mode==="brawl" ? (win?"最后幸存":"乱斗结束") : g.trial ? "评价 "+g.trial.grade : g.score[myTeam] + " ∶ " + g.score[1 - myTeam],
    teamMode = g.p.length > 2;
  const doSettle =
    g.winner >= 0 && pendingSettle === "rank" && account && peers && peers.length === g.p.length;
  const uids = g.p
    .map((p, i) => (p.team !== myTeam ? peers?.[i]?.uid : ""))
    .filter(Boolean);
  // 联机对局保留连接，支持原地再来一局；人机仍断开。
  const onlineMatch = !!net;
  const localTeam = localTeamMatch();
  const localSolo = !onlineMatch && mode === "ai" && play === "classic" && !run && g.p.length === 2;
  const leaveResult = localTeam || localSolo ? leaveLocalTeam : home;
  if (!onlineMatch) {
    net?.stop();
    net = null;
  }
  pendingSettle = null;
  if (doSettle) {
    const job = receipt ? cloudApp.settleReceipt(receipt) :
      teamMode && uids.length === 2
        ? cloudApp.settleTeam(uids.slice(0, 2), win ? 1 : 0)
        : !teamMode && uids.length
          ? cloudApp.settle(uids[0], win ? 1 : 0)
          : null;
    if (job)
      job
        .then((r) => {
          if (r)
            toast(
              (win ? "胜场已记 +" : "负场 -") +
                Math.abs(r.delta) +
                " 分 · " +
                r.rating +
                " 分",
            );
          refreshAccount();
          syncSave();
        })
        .catch(() => toast("积分结算失败，请确认云端已更新结算函数或稍后查看排行"));
  }
  sound(win ? "victory" : "defeat");
  // 好友房结算后仍保持连接，可原地再来一局；其余模式沿用各自的重开入口。
  const advance=run && win && (run.kind==="survival" || run.kind==="story" && run.n<chapters.length-1);
  if(run?.kind==="survival" && win) {
    try { localStorage.setItem("survivalBest",Math.max(bestSurvival(),run.n+1)); } catch {}
  }
  const replay = advance ? "进入下一关" : mode === "ai" ? "再来一场" : mode === "friend" ? "再来一局" : "再匹配一局";
  dialog(run?.kind==="survival" ? "生存挑战 · "+(run.n+Number(win))+" 胜" : run?.kind==="story" ? (win ? advance ? "闯关成功" : "全部通关" : "未达关卡目标") : g.winner < 0 ? "平局" : g.forfeit ? "对方离场 · 胜利" : win ? "胜利！" : "惜败",
    resultCard(book.stats[me], vs, w.portraits[g.p[me].id], pets[g.p[me].id][0] + "　·　" + stages[g.map], replay, win),
    leaveResult);
  if(!g.drill && !lesson){
    const previous=profile;
    const result=career.award(previous,{id:starter,win,perfect,comeback:behind,low:lowLife});
    profile=career.remember(result.c,{id:starter,win,draw:g.winner<0,damage:book.stats[me].damage,combo:book.stats[me].best,time:Date.now(),rank:doSettle});
    profile.dirty=true;
    syncSave();
    const kept=career.save(owner,profile);
    const summary=document.createElement("div");
    summary.className="reward";
    summary.textContent="Lv."+career.level(profile.xp)+"  ·  +"+result.gain+" 经验　"+pets[starter][0]+" 熟练度 +"+(win?40:20)+
      (result.earned.length?"　解锁 "+result.earned.join(" / "):"")+(kept?"":"　仅本次有效");
    $("panel").querySelector(".numbers").after(summary);
  }
  $("back").onclick = leaveResult;
  if (localTeam || localSolo) focusTrainingDialog("again");
  $("again").onclick = () => {
    if (onlineMatch && mode === "friend" && !window.PET_CONFIG.cloudEnv) {
      // 原地重开：本人投赞成票，等待所有真人玩家一致后服务端重开同一批座位。
      $("again").disabled = true;
      $("again").textContent = "等待好友确认…";
      net?.action({ rematch: true });
      return;
    }
    if(run){
      if(advance){run.n++;run.life=run.kind==="survival"?Math.min(100,g.p[0].hp+18):100;}
      else if(run.kind!=="story"){run.n=0;run.life=100;}
      return cpu();
    }
    home();
    if (mode === "ai") cpu();
    else if (mode === "friend") select(mode);
    else {
      if (mode === "rank" && !account) return select(mode);
      pendingSettle = mode === "rank" ? "rank" : null;
      online("random", undefined, true);
    }
  };
}
// A tap outside help dismisses it even on touch browsers that do not move focus.
$("shade").addEventListener("pointerdown", e => {
  const help = $("panel").querySelector(".draftControlRail details[open]");
  if (help && !help.contains(e.target)) help.open = false;
});
// Keep focus in the draft or control reference while the lobby is dimmed.
$("panel").addEventListener("keydown", e => {
  const panel=$("panel");
  if (e.repeat && (e.code === "Enter" || e.code === "NumpadEnter" || e.code === "Space") &&
      (panel.querySelector("#nativeCancel, #nativeFailureBack") || e.target?.id === "begin")) {
    // Block typematic across the draft/gate boundary, in both directions.
    e.preventDefault();
    return;
  }
  if (e.key !== "Tab" || !(panel.classList.contains("trainingFocus") ||
      panel.querySelector(".draftGrid, .manual, #calBrief"))) return;
  const items = [...panel.querySelectorAll("button:enabled, input:enabled")];
  const first = items[0], last = items.at(-1);
  const fromGateTitle = e.shiftKey && e.target === panel.querySelector("h2[tabindex='-1']");
  if (!first || (!fromGateTitle && e.target !== (e.shiftKey ? first : last))) return;
  e.preventDefault();
  (e.shiftKey ? last : first).focus();
});
function guide(previousTab, fromEditor = false) {
  const details = {
    left: "向左移动", right: "向右移动", jump: "跃过飞弹", dash: "快速接近或后撤",
    hit: "按住打出三连击", guard: "按住抵挡攻击", one: "发射飞弹",
    two: "角色独有招式", super: "紫条满时释放", pause: "调整或退出对战",
  };
  const actions = [...controls];
  actions.splice(4, 0, ["pause", "Esc", "菜单"]);
  const cards = actions.map(([action,key,name]) =>
    '<div><kbd>' + key + '</kbd>' + svg(action) + '<b>' + name + '</b><span>' +
    details[action] + '</span></div>'
  ).join("");
  dialog("操作说明",
    '<div class="manual"><div class="row manualTabs" role="group" aria-label="查看操作方式">' +
    '<button>键盘</button><button>触控</button><button>规则与技巧</button></div>' +
    '<div class="manualActions">' + cards + '</div>' +
    '<p class="manualHint"></p><div class="manualGuide">' +
    '<p><b>经典对战</b>每回合 60 秒，先胜两局获胜。时间到时血量高者赢；平血加时 15 秒，先取得血量优势者赢。仍平血则按局分结算，局分相同为平局。</p>' +
    '<p><b>连招</b>跳跃时普攻，或冲刺接普攻，再衔接技能。持续连击伤害递减。命中或受击都能积攒紫色能量。</p>' +
    '<p><b>防守</b>绿色护盾耗尽会破防，松开防御可恢复。命中前一瞬点防御可精准格挡，被击飞后下落时点冲刺可受身。</p>' +
    '<p><b>练习</b>自由练习不限时，必杀自动充能。在菜单中可以重置站位或切换陪练防御。</p>' +
    '<p><b>联机</b>好友房由房主选场地，随机匹配沿用先入队玩家的场地。打开菜单不会暂停联机对战。</p></div>' +
    '<div class="row"><button id="manualEdit">按键设置</button>' +
    '<button id="manualStart" class="primary">新手教学' + svg("right") + '</button></div></div>',
    () => { hide(); $("guide").focus({preventScroll:true}); }
  );
  const panel = $("panel").querySelector(".manual");
  const tabs = [...panel.querySelectorAll(".manualTabs button")];
  function show(index) {
    tabs.forEach((b,i) => {
      b.classList.toggle("pick", i === index);
      b.setAttribute("aria-pressed", i === index);
    });
    $("manualEdit").textContent = ["键盘改键", "屏幕布局", "按键设置"][index];
    panel.classList.toggle("manualTouch", index === 1);
    panel.querySelector(".manualActions").hidden = index === 2;
    panel.querySelector(".manualGuide").hidden = index !== 2;
    panel.querySelector(".manualHint").hidden = index === 2;
    panel.querySelector(".manualHint").textContent = index === 0
      ? "也可用 ← / → 移动，↑ 或空格跳跃。在按键设置中可以改键。"
      : "左手按住方向键，左右滑动换向、上滑起跳。右手同时按普攻，就能打出跳攻。";
  }
  tabs.forEach((button,i) => {
    button.onclick = () => show(i);
    button.onkeydown = e => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const next = (i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      show(next);
      tabs[next].focus();
    };
  });
  const initial = Number.isInteger(previousTab) ? previousTab : coarseInput.matches ? 1 : 0;
  show(initial);
  focusTrainingDialog();
  (fromEditor ? $("manualEdit") : tabs[initial]).focus({preventScroll:true});
  $("manualEdit").onclick = () => {
    const tab=tabs.findIndex(b=>b.classList.contains("pick"));
    hide();
    openPadEditor("manual",tab);
    if (tab===0) bindings.show(true);
  };
  $("manualStart").onclick = () => { trainingReturn = $("guide"); teach(0); };
}
const specials = [
  "防御＋专属蓄力，松开专属重击",
  "跑跳更高，精准格挡时间更长",
  "重击击飞，攻击额外削盾",
  "快速突进，连续攻击三次",
  "连击可提前接技能，额外回能",
  "命中后减缓对手移动",
  "向后冲刺后迅速普攻可追加伤害",
  "穿云双掌，破防时额外伤害",
];
function skills(i) {
  const p = pets[i];
  return "<b>" + p[1] + " · " + p[0] + "　" + p[2] + "</b>" + skillList(i);
}
function skillList(i) {
  const p = pets[i];
  return (
    '<span class="moveList">' +
    controls.slice(-3).map(([action,key,label], i) =>
      '<span title="' + label + '"><kbd>' + key + '</kbd>' + svg(action) + p[4+i] + '</span>'
    ).join("") +
    '</span><span class="desc">' +
    specials[i] +
    "</span>"
  );
}
import { slide, layoutPads } from "./touch.js";
function clearTouchMenuOffset() {
  for (const el of [$("pause"), $("lesson")]) el.style.removeProperty("translate");
}
// A saved layout belongs to the player. Only the menu moves, never a pad or
// its stored offsets. Measure on entry, edit completion and resize, not per tick.
function fitTouchMenu() {
  if (!active || !touchControls.matches) return;
  const pause = $("pause"), lessonBox = $("lesson");
  const rect = (el) => el.getBoundingClientRect();
  const menu = rect(pause), card = rect(lessonBox);
  const overlap = (a, b, x = 0, y = 0, gap = 0) =>
    a.left + x < b.right + gap && a.right + x > b.left - gap &&
    a.top + y < b.bottom + gap && a.bottom + y > b.top - gap;
  // In compact landscape the lesson strip surrounds pause. Move them together,
  // including the hint above the strip, so Skip cannot swallow a skill press.
  const together = !lessonBox.hidden && overlap(menu, card);
  const parts = together ? [menu, card, rect($("lessonText"))] : [menu];
  const area = {
    left: Math.min(...parts.map(r => r.left)), top: Math.min(...parts.map(r => r.top)),
    right: Math.max(...parts.map(r => r.right)), bottom: Math.max(...parts.map(r => r.bottom)),
  };
  const pads = Array.from($("controls").querySelectorAll(".pad button"), rect);
  if (!pads.some(r => overlap(area, r))) return;
  const avoid = [...pads];
  for (const el of document.querySelectorAll("#practiceDock.training,#calHud,#luluObs")) {
    const r = rect(el);
    if (r.width && r.height) avoid.push(r);
  }
  if (!together && !lessonBox.hidden) avoid.push(card);
  const lane = rect($("controls"));
  const top = Math.max(rect($("hud")).bottom, rect($("timer")).bottom) + 4;
  // The closest disjoint placement lies at the current position or on an
  // obstacle edge. Prefer the bottom lane and leave the controls' safe insets.
  const xs = [0], ys = [0];
  for (const r of avoid) {
    xs.push(r.left - area.right - 4, r.right - area.left + 4);
    ys.push(r.top - area.bottom - 4, r.bottom - area.top + 4);
  }
  let best;
  for (const y of ys) {
    if (y > 0 || area.top + y < top) continue;
    for (const x of xs) {
      if (area.left + x < lane.left || area.right + x > lane.right) continue;
      const cost = Math.abs(x) + Math.abs(y) * 2;
      if (best && cost >= best.cost) continue;
      if (!avoid.some(r => overlap(area, r, x, y, 4))) best = {x,y,cost};
    }
  }
  if (!best) return;
  pause.style.translate = "calc(-50% + " + best.x + "px) " + best.y + "px";
  if (together) lessonBox.style.translate = pause.style.translate;
}
function applyLayout() {
  clearTouchMenuOffset();
  const cfg = layout.get();
  layoutPads($("controls"), cfg, $("pause"));
  applyPadOffsets(cfg, false);
  fitTouchMenu();
}
function measurePadBase() {
  const btns = [...$("controls").querySelectorAll(".pad button")];
  // 缓存"零偏移、零缩放"的基准矩形。编辑态已禁用过渡，本次同步测量即稳定值。
  for (const b of btns) {
    b.style.removeProperty("--dx");
    b.style.removeProperty("--dy");
    b.style.removeProperty("--bs");
  }
  editBase = {};
  for (const b of btns) {
    const r = b.getBoundingClientRect();
    editBase[b.dataset.action] = {
      cx: r.left + r.width / 2,
      cy: r.top + r.height / 2,
      width: r.width,
      height: r.height,
      unit: Math.max(24, Math.min(r.width, r.height)),
    };
  }
  return btns;
}
function applyPadOffsets(cfg, useCache = true) {
  const c = $("controls");
  if (!c) return;
  const btns = [...c.querySelectorAll(".pad button")];
  if (!btns.length) return;
  const margin = 6;
  // 实战态实时测量：先禁用缩放过渡并强制重排，避免读到动画中间态导致基准偏移。
  // 这样编辑态与实战态使用同一套准确的零变换基准，设置的位置/大小才不会错位。
  if (!useCache) {
    editBase = {};
    for (const b of btns) b.style.transition = "none";
    void c.offsetWidth; // 强制同步重排，令 transition:none 立即生效
  }
  for (const b of btns) {
    const name = b.dataset.action,
      k = cfg.keys?.[name];
    // 编辑时用缓存的零变换基准，避免读到上一次 translate/scale 后的位置造成抖动/跑位。
    let base = useCache ? editBase[name] : null;
    if (!base) {
      b.style.removeProperty("--dx");
      b.style.removeProperty("--dy");
      b.style.removeProperty("--bs");
      const r = b.getBoundingClientRect();
      base = {
        cx: r.left + r.width / 2,
        cy: r.top + r.height / 2,
        width: r.width,
        height: r.height,
        unit: Math.max(24, Math.min(r.width, r.height)),
      };
    }
    if (!k || !base.width) continue;
    // hw/hh 用未缩放的基准宽高乘真实倍数，杜绝把已放大的宽度再乘一次导致过早卡边。
    const hw = (base.width * k.s) / 2,
      hh = (base.height * k.s) / 2;
    let cx = base.cx + k.x * base.unit,
      cy = base.cy + k.y * base.unit;
    cx = Math.min(Math.max(cx, margin + hw), innerWidth - margin - hw);
    cy = Math.min(Math.max(cy, margin + hh), innerHeight - margin - hh);
    b.style.setProperty("--bs", String(k.s));
    b.style.setProperty("--dx", cx - base.cx + "px");
    b.style.setProperty("--dy", cy - base.cy + "px");
  }
  if (!useCache) for (const b of btns) b.style.removeProperty("transition");
}
function openPadEditor(from, manualTab) {
  if (editing) return;
  if (from === "home" || from === "manual") {
    // 编辑器只借用练习画面，不改下一场的人数、模式或电脑难度。
    me = 0;
    ai = {};
    g = training([hero, foe === hero ? (hero + 1) % pets.length : foe], map);
    openGame();
    paused = true;
  } else paused = true;
  editing = { from, manualTab, draft: JSON.parse(JSON.stringify(layout.get())) };
  bindings.start(keyboard);
  if (!editing.draft.keys) editing.draft.keys = {};
  document.body.classList.add("pad-editing");
  clearTouchMenuOffset();
  $("editBar").hidden = false;
  measurePadBase();
  applyPadOffsets(editing.draft);
  $("editKeys").focus({ preventScroll:true });
}
function closePadEditor(save) {
  if (!editing) return;
  const { from, manualTab, draft } = editing;
  reset();
  bindings.show(false);
  editing = null;
  document.body.classList.remove("pad-editing");
  $("editBar").hidden = true;
  let message = "已取消按键调整";
  if (save) {
    layout.set(draft);
    keyboard = bindings.keys;
    codes = codesFor(keyboard);
    message = saveKeys(keyboard) ? "按键设置已保存" : "存储不可用，改键仅在本次打开时生效";
  }
  syncKeys(keyboard);
  if (practice && save) { showPracticeInputs(); showPracticeCue(true); }
  if (from === "manual" || from === "home") {
    home();
    if (from === "manual") guide(manualTab,true);
    else $("padBtn").focus({ preventScroll:true });
  } else {
    applyLayout();
    menu();
    $("resume").focus({ preventScroll:true });
  }
  toast(message);
}
function capturePad(e, button, anchor) {
  button.setPointerCapture(e.pointerId);
  captures.set(e.pointerId, { button, anchor });
}
function startPadDrag(e, b, name) {
  if (!editing || editDrag) return;
  capturePad(e, b);
  const k = editing.draft.keys[name] || { x: 0, y: 0, s: 1 };
  editDrag = {
    id: e.pointerId,
    type: "move",
    name,
    sx: e.clientX,
    sy: e.clientY,
    start: { ...k },
  };
}
function startPadResize(e, b, name) {
  if (!editing) return;
  e.preventDefault();
  e.stopPropagation();
  if (editDrag || e.button !== 0) return;
  capturePad(e, b);
  const k = editing.draft.keys[name] || { x: 0, y: 0, s: 1 };
  const r = b.getBoundingClientRect(),
    cx = r.left + r.width / 2,
    cy = r.top + r.height / 2;
  editDrag = {
    id: e.pointerId,
    type: "resize",
    name,
    cx,
    cy,
    d0: Math.max(14, Math.hypot(e.clientX - cx, e.clientY - cy)),
    start: { ...k },
  };
}
let padFrame = 0;
function movePad(e) {
  if (!editing || !editDrag || e.pointerId !== editDrag.id) return;
  // 合并帧间事件，保留最新位置。快速拖放在 pointerup 时结算最后一帧。
  editDrag.x = e.clientX;
  editDrag.y = e.clientY;
  if (!padFrame) padFrame = requestAnimationFrame(flushPad);
}
function flushPad() {
  padFrame = 0;
  if (!editing || !editDrag) return;
  const d = editDrag, unit = editBase[d.name]?.unit || 60, k = { ...d.start };
  if (d.type === "move") {
    k.x = Math.max(-4, Math.min(4, d.start.x + (d.x - d.sx) / unit));
    k.y = Math.max(-4, Math.min(4, d.start.y + (d.y - d.sy) / unit));
  } else {
    const dist = Math.hypot(d.x - d.cx, d.y - d.cy);
    k.s = Math.max(0.55, Math.min(1.8, d.start.s * (dist / d.d0)));
  }
  editing.draft.keys[d.name] = k;
  applyPadOffsets(editing.draft);
}
function endPad(e) {
  if (!editDrag || (e && e.pointerId !== editDrag.id)) return;
  if (padFrame) {
    cancelAnimationFrame(padFrame);
    if (e?.type === "pointerup") flushPad();
    padFrame = 0;
  }
  editDrag = null;
}
async function refreshAccount() {
  account = await cloudApp.session().catch(() => null);
  useAccount();
  const btn = $("accountBtn");
  if (account) {
    const me = await cloudApp.myRank().catch(() => null),
      label = identity.label(identity.get());
    btn.textContent = me ? label + " · " + me.rating : label;
    btn.classList.add("logged");
  } else {
    btn.textContent = "登录 / 绑定";
    btn.classList.remove("logged");
  }
  return account;
}
async function syncAccount() {
  const s = await cloudApp.session();
  account = s;
  useAccount();
  if (!s) return null;
  const local = identity.get();
  let row = await cloudApp.myRank().catch(() => null);
  if (!row) row = await cloudApp.attachPlayer(local.name, local.avatar).catch(() => null);
  if (row) {
    const name = row.owner_name || local.name,
      avatar = Number.isInteger(row.avatar) ? row.avatar : local.avatar;
    if (name !== local.name || avatar !== local.avatar) identity.set(name, avatar);
  }
  return row;
}
function errText(e, fallback = "请稍后重试") {
  const m = e?.message || e?.error_description || e?.msg;
  return typeof m === "string" && m ? m : fallback;
}
function accountPanel(onDone) {
  let attempt = 0;
  clearInterval(loginTimer);
  loginTimer = null;
  const closePanel = () => {
    clearInterval(loginTimer);
    loginTimer = null;
    attempt++;
    hide();
  };
  if (account) {
    const me0 = identity.get();
    dialog(
      "我的账号",
      '<p class="idTip" id="acctInfo">已登录：' +
        identity.label(me0) +
        "</p>" +
        '<p class="idTip">账号绑定后，昵称、头像、排位积分与胜场可在不同设备找回；1v1 与 2v2 共用同一套积分。</p>' +
        '<div class="row"><button id="acctLogout">退出登录</button><button id="acctBoard" class="primary">查看排行</button></div>',
    );
    $("panel").querySelector(".close").onclick = closePanel;
    cloudApp
      .myRank()
      .then((r) => {
        if (r && $("acctInfo"))
          $("acctInfo").textContent =
            "已登录：" +
            identity.label(identity.get()) +
            " · " +
            rankTier(r.rating) +
            " " +
            r.rating +
            " 分 · " +
            r.wins +
            "胜" +
            r.losses +
            "负";
      })
      .catch(() => {});
    $("acctLogout").onclick = async () => {
      await cloudApp.signOut().catch(() => {});
      account = null;useAccount();
      closePanel();
      refreshAccount();
      toast("已退出登录，本机游客身份仍可使用");
    };
    $("acctBoard").onclick = () => rankPanel();
    return;
  }
  let mode = "phone",
    pending = null,
    cooldown = 0;
  dialog(
    "绑定账号",
    '<p class="idTip">游客身份只保存在本机。使用手机号或邮箱验证码绑定账号后，排位积分与资料可跨设备同步；不登录也能玩好友房、随机匹配和人机。</p>' +
      '<div class="loginTabs"><button type="button" data-login="phone" class="pick">手机号</button><button type="button" data-login="email">邮箱</button></div>' +
      '<div class="loginForm"><label class="idLabel" id="otpLabel">手机号</label>' +
      '<input id="otpTarget" type="text" inputmode="tel" autocomplete="tel" placeholder="请输入 11 位手机号" aria-label="手机号或邮箱">' +
      '<label class="idLabel">验证码</label>' +
      '<div class="otpRow"><input id="otpCode" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 位验证码" aria-label="验证码"><button type="button" id="otpSend">获取验证码</button></div>' +
      '<p class="idTip" id="otpMsg" role="status"></p>' +
      '<button type="button" id="otpSubmit" class="primary action" disabled>登录 / 注册</button></div>',
  );
  $("panel").querySelector(".close").onclick = closePanel;
  const msg = (t) => {
    if ($("otpMsg")) $("otpMsg").textContent = t;
  };
  const setMode = (next) => {
    if (next === mode) return;
    attempt++;
    mode = next;
    pending = null;
    clearInterval(loginTimer);
    loginTimer = null;
    cooldown = 0;
    document.querySelectorAll("[data-login]").forEach((b) => {
      b.classList.toggle("pick", b.dataset.login === mode);
      b.type = "button";
    });
    $("otpLabel").textContent = mode === "phone" ? "手机号" : "邮箱";
    $("otpTarget").inputMode = mode === "phone" ? "tel" : "email";
    $("otpTarget").autocomplete = mode === "phone" ? "tel" : "email";
    $("otpTarget").placeholder =
      mode === "phone" ? "请输入 11 位手机号" : "请输入邮箱地址";
    $("otpTarget").value = "";
    $("otpCode").value = "";
    $("otpSend").disabled = false;
    $("otpSend").textContent = "获取验证码";
    $("otpSubmit").disabled = true;
    $("otpSubmit").textContent = "登录 / 注册";
    msg("");
  };
  document
    .querySelectorAll("[data-login]")
    .forEach((b) => (b.onclick = () => setMode(b.dataset.login)));
  $("otpTarget").oninput = () => {
    if (!pending || pending.target !== $("otpTarget").value.trim()) {
      attempt++;
      pending = null;
      clearInterval(loginTimer);
      $("otpSend").disabled = false;
      $("otpSend").textContent = "获取验证码";
      $("otpCode").value = "";
      $("otpSubmit").disabled = true;
    }
    msg("");
  };
  $("otpSend").onclick = async () => {
    const value = $("otpTarget").value.trim();
    if (mode === "phone" && !/^1\d{10}$/.test(value))
      return msg("请输入正确的 11 位手机号");
    if (mode === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value))
      return msg("请输入正确的邮箱地址");
    const btn = $("otpSend");
    const id = ++attempt;
    pending = null;
    $("otpSubmit").disabled = true;
    btn.disabled = true;
    btn.textContent = "发送中…";
    msg("正在发送验证码…");
    try {
      const challenge = await cloudApp.sendCode(mode, value);
      if (id !== attempt || !btn.isConnected) return;
      pending = challenge;
      $("otpSubmit").disabled = false;
      msg("验证码已发送，请查收" + (mode === "phone" ? "短信" : "邮件"));
      cooldown = 60;
      btn.textContent = "重新获取 " + cooldown + "s";
      clearInterval(loginTimer);
      loginTimer = setInterval(() => {
        if (!$("otpSend")) return clearInterval(loginTimer);
        cooldown--;
        if (cooldown <= 0) {
          clearInterval(loginTimer);
          loginTimer = null;
          btn.disabled = $("otpTarget").disabled;
          btn.textContent = "重新获取";
        } else btn.textContent = "重新获取 " + cooldown + "s";
      }, 1000);
    } catch (e) {
      if (id !== attempt || !btn.isConnected) return;
      btn.disabled = false;
      btn.textContent = "获取验证码";
      msg(
        "发送失败：" +
          errText(e) +
          (mode === "phone" ? "（可切换到邮箱验证码）" : ""),
      );
    }
  };
  $("otpSubmit").onclick = async () => {
    const code = $("otpCode").value.trim();
    if (!pending || pending.target !== $("otpTarget").value.trim())
      return msg("请先获取当前联系方式的验证码");
    if (!/^\d{4,8}$/.test(code)) return msg("请输入正确的验证码");
    const btn = $("otpSubmit");
    const id = ++attempt;
    const fields = document.querySelectorAll("[data-login], #otpTarget, #otpCode");
    fields.forEach(field => field.disabled = true);
    $("otpSend").disabled = true;
    btn.disabled = true;
    btn.textContent = "登录中…";
    try {
      await cloudApp.verifyCode(pending, code);
      const profile = await syncAccount();
      await refreshAccount();
      if (id !== attempt || !btn.isConnected) return;
      clearInterval(loginTimer);
      hide();
      toast(profile ? "登录成功，账号资料已同步" : "登录成功，但未能同步档案，请稍后重试");
      if (profile && onDone) onDone();
    } catch (e) {
      if (id !== attempt || !btn.isConnected) return;
      fields.forEach(field => field.disabled = false);
      $("otpSend").disabled = cooldown > 0;
      btn.disabled = false;
      btn.textContent = "登录 / 注册";
      msg("登录失败：" + errText(e, "验证码错误或已过期"));
    }
  };
}
function rankTier(r) {
  if (r >= 2000) return "王者";
  if (r >= 1800) return "钻石";
  if (r >= 1600) return "铂金";
  if (r >= 1400) return "黄金";
  if (r >= 1200) return "白银";
  return "青铜";
}
async function rankPanel() {
  dialog(
    "排位排行榜",
    '<div class="rankBoard"><p class="idTip">加载中…</p></div>',
  );
  try {
    const [top, mine] = await Promise.all([
      cloudApp.leaderboard(50),
      account ? cloudApp.myRank() : Promise.resolve(null),
    ]);
    const row = (p, i) =>
      '<div class="rankRow' +
      (mine && p.rating === mine.rating && p.owner_name === mine.owner_name
        ? " me"
        : "") +
      '">' +
      '<span class="rk">' +
      (i + 1) +
      "</span>" +
      '<span class="rn">' +
      (p.owner_name || "玩家") +
      "</span>" +
      '<span class="rt">' +
      rankTier(p.rating) +
      "</span>" +
      '<span class="rr">' +
      p.rating +
      "</span>" +
      '<span class="rw">' +
      p.wins +
      "胜" +
      p.losses +
      "负</span></div>";
    const body =
      (mine
        ? '<div class="rankMe">我的段位：<b>' +
          rankTier(mine.rating) +
          "</b> · " +
          mine.rating +
          " 分 · " +
          mine.wins +
          "胜" +
          mine.losses +
          "负 · 1v1 与 2v2 共用积分</div>"
        : '<p class="idTip">游客可以参加普通匹配。绑定手机号或邮箱后即可参与排位并上榜，1v1 与 2v2 共用一套积分与排行榜。</p><button id="rankBind" class="primary action">绑定账号</button>') +
      (top.length ? top.map(row).join("") : '<p class="idTip">暂无排行数据</p>');
    const box = $("panel").querySelector(".rankBoard");
    if (box) box.innerHTML = body;
    const bind = $("panel").querySelector("#rankBind");
    if (bind) bind.onclick = () => accountPanel(() => rankPanel());
  } catch (e) {
    const box = $("panel").querySelector(".rankBoard");
    if (box) box.innerHTML = '<p class="idTip">排行榜加载失败，请稍后重试</p>';
  }
}
function identityPanel() {
  const me = identity.get();
  let pick = me.avatar;
  dialog(
    "我的身份",
    '<p class="idTip">联机时对手和队友会看到这个昵称、唯一短码与头像。当前身份：<b>' +
      identity.label(me) +
      "</b></p>" +
      '<p class="idTip">游客身份保存在本机；' +
      (account ? "已绑定账号，修改后会同步云端。" : "绑定手机号或邮箱后可跨设备同步。") +
      "</p>" +
      '<label class="idLabel">昵称</label>' +
      '<input id="idName" type="text" maxlength="12" value="' +
      me.name.replace(/"/g, "&quot;") +
      '" aria-label="昵称">' +
      '<label class="idLabel">头像</label>' +
      '<div class="idAvatars">' +
      w.portraits
        .map(
          (src, i) =>
            '<button data-avatar="' +
            i +
            '" class="' +
            (i === pick ? "pick" : "") +
            '"><img src="' +
            src +
            '" alt="' +
            pets[i][0] +
            '"></button>',
        )
        .join("") +
      "</div>" +
      '<div class="row"><button id="idSave" class="primary">保存</button></div>',
  );
  document.querySelectorAll("[data-avatar]").forEach(
    (b) =>
      (b.onclick = () => {
        pick = +b.dataset.avatar;
        document
          .querySelectorAll("[data-avatar]")
          .forEach((x) => x.classList.toggle("pick", x === b));
      }),
  );
  $("idSave").onclick = () => {
    const name = $("idName").value.trim() || me.name,
      saved = identity.set(name, pick);
    hide();
    toast("身份已保存");
    if (account)
      cloudApp
        .syncProfile(saved.name, saved.avatar)
        .then(() => refreshAccount())
        .catch(() => toast("已保存到本机，云端同步失败，请稍后重试"));
    else refreshAccount();
  };
}
// ai11 娱乐玩法入口：选择玩法与机关后进入好友房（联机）或人机。
function bestSurvival(){try{return Number(localStorage.getItem("survivalBest"))||0}catch{return 0}}
function chooseRun(kind, ids=[]){
  const [title,tip]=quests[kind];
  dialog(title,'<p class="idTip">'+tip+'</p><div class="roster">'+pets.map(([name],i)=>
    '<button data-runpet="'+i+'" class="'+(ids.includes(i)?"pick":"")+'"><img src="'+w.portraits[i]+'">'+name+'</button>').join("")+
    '</div><div class="row"><label>出战</label>'+ids.map(i=>pets[i][0]).join(" → ")+
    '<button id="goRun" class="primary" '+(ids.length===(kind==="relay"?3:1)?"":"disabled")+'>开始挑战</button></div>'+
    (kind==="boss"?'<button id="inviteBoss" class="action">邀请好友 · 双人讨伐</button>':""),()=>openPlayMenu(true));
  for(const b of document.querySelectorAll("[data-runpet]"))b.onclick=()=>{
    const i=+b.dataset.runpet;
    chooseRun(kind,kind!=="relay"?[i]:ids.includes(i)?ids.filter(x=>x!==i):ids.length<3?[...ids,i]:ids);
  };
  $("goRun").onclick=()=>{
    hero=ids[0];run={kind,ids,n:0,life:100};format=kind==="boss"?2:1;mode="ai";play="classic";cpu();
  };
  if($("inviteBoss"))$("inviteBoss").onclick=()=>{play="boss";format=1;hazardOn=false;hero=ids[0]??hero;select("friend")};
}
function openPlayMenu(adventure=false) {
  if(play==="boss")play="classic";
  const featured=modes[1+career.periods()[0]%5];
  const rows = modes.map((m, i) =>
    '<button data-play="' + m.id + '" class="' + (play === m.id ? "pick" : "") +
    '">' + m.name + '<small>' + m.hint + '</small></button>').join("");
  dialog(adventure?"冒险挑战":"娱乐玩法",
    '<button class="action pick" id="today">今日轮换 · '+featured.name+'　›</button><div class="playList quests">'+Object.entries(quests).map(([id,[name,hint]])=>'<button data-quest="'+id+'">'+name+'<small>'+(id==="survival"?"最高 "+bestSurvival()+" 胜 · ":"")+hint+'</small></button>').join("")+'</div><h3>自由对战</h3>' +
    '<p class="idTip">竞技排位不含机关；娱乐玩法可使用地图机关。好友房以房主选择为准。</p>' +
    '<div class="playList">' + rows + '</div>' +
    '<label class="playHazard"><input type="checkbox" id="hazardToggle"' + (hazardOn ? " checked" : "") +
    '> 启用地图机关</label>' +
    '<div class="row"><button id="playFriend" class="primary">好友房开战</button><button id="playSolo">人机练习</button></div>',
    home);
  const panel=$("panel");
  const questBlock=panel.querySelector(".quests");
  panel.querySelector("h3").hidden=true;
  if(adventure){
    for(const el of panel.querySelectorAll("#today,.idTip,.playList:not(.quests),.playHazard,.row"))el.hidden=true;
  }else{
    const more=document.createElement("button");
    more.className="action";
    more.textContent="更多挑战 · 冒险 / 首领 / 接力 / 生存 / 试炼";
    more.onclick=()=>openPlayMenu(true);
    questBlock.hidden=true;
    panel.append(more);
  }
  $("today").onclick=()=>{play=featured.id;format=1;level=1;hazardOn=true;map=3+career.periods()[0]%9;select("ai")};
  for(const b of document.querySelectorAll("[data-quest]"))b.onclick=()=>chooseRun(b.dataset.quest);
  document.querySelectorAll("[data-play]").forEach((b) =>
    (b.onclick = () => {
      play=b.dataset.play;
      for(const x of document.querySelectorAll("[data-play]")) x.classList.toggle("pick",x===b);
    }));
  $("hazardToggle").onchange = (e) => { hazardOn = e.target.checked; };
  $("playFriend").onclick = () => { if(play==="brawl")format=2;select("friend") };
  $("playSolo").onclick = () => { mode = "ai"; format = 1; level = 2; select("ai"); };
}
// Keep all the other seats fixed when a player switches fighters. Picking an
// occupied seat swaps the pair, so rerolling the rest of a lineup is never needed.
function setFighter(slot, id) {
  const ids = lineupIds();
  const other = ids.indexOf(id);
  if (other >= 0) ids[other] = ids[slot];
  ids[slot] = id;
  if (format === 1) [hero, foe] = ids;
  else [hero, mate, foe, foe2] = ids;
}

function fighterGrid(selected, seats = []) {
  return '<div class="roster draftGrid" role="group" aria-label="选择角色">' +
    pets.map(([name], id) => {
      const seat = seats[id], native = isNative(id);
      return '<button data-pet="' + id + '" aria-pressed="' + (id === selected) +
        '" class="' + (id === selected ? "pick" : "") + '"' +
        (native ? ' aria-description="对局使用新版 3D 模型"' : "") + '>' +
        '<img alt="" src="' + w.portraits[id] + '"><span class="draftFighterName">' + name +
        (native ? '<b class="draftModelBadge" aria-hidden="true">新</b>' : "") + '</span>' +
        (seat ? '<small>' + seat + '</small>' : "") + '</button>';
    }).join("") + '</div>';
}

function fighterSpotlight(id) {
  const [name, animal, style, accent] = pets[id];
  const moves = controls.slice(-3).map(([action, key, label], i) =>
    '<span><kbd>' + key + '</kbd>' + svg(action) + label + '<b>' + pets[id][4+i] + '</b></span>'
  ).join("");
  const photo=w.fighterCards?.[id];
  return '<div class="spotlight' + (photo ? ' spotlightNative' : '') + '" style="--accent:' + accent + '">' +
    '<img alt="" decoding="async" src="' + (photo?.card || w.portraits[id]) + '"><div><strong>' + name +
    '</strong><small>' + animal + ' · ' + style + '</small></div>' +
    '<div class="draftMoves">' + moves + '</div><p>' + specials[id] + '</p></div>';
}

function draftControlRail() {
  const k=name=>'<kbd>'+keyboard[name]+'</kbd>';
  const cell=(keys,text)=>'<span class="controlChip"><span class="controlKeys">'+keys+'</span>'+text+'</span>';
  const core=cell(k("left")+k("right"),"移动")+cell(k("jump"),"跳跃")+cell(k("hit"),"普攻")+cell(k("guard"),"防御");
  const extras=cell(k("dash"),"冲刺")+cell(k("one"),"远程")+cell(k("two"),"专属")+cell(k("super"),"必杀");
  return '<section class="draftControlRail" aria-label="操作速览">'+
    '<div class="draftKeyboard"><span class="draftInputTag">键盘</span>'+core+'</div>'+
    '<div class="draftTouch"><span class="draftInputTag">触控</span><span>左：移动 / 跳跃</span><span>右：普攻 / 防御</span></div>'+
    '<details><summary>操作说明</summary><div class="draftHelpBody" tabindex="0" role="region" aria-label="键盘与触控操作">'+
    '<h3>键盘</h3><div class="draftKeysMore">'+core+extras+cell('<kbd>Esc</kbd>',"暂停 / 返回")+'</div>'+
    '<h3>触控 · 默认布局</h3><p><b>左侧</b> 移动、跳跃、冲刺<br><b>右侧</b> 普攻、防御、远程、专属、必杀</p>'+
    '<p>在大厅的「按键设置」可拖动、缩放按键。</p></div></details></section>';
}

// Direction keys follow the visible grid, including after a rotation.
function wireGrid(grid, pick) {
  const buttons = [...grid.querySelectorAll("button")];
  buttons.forEach((button, i) => {
    button.onclick = () => pick(i);
    button.onkeydown = e => {
      const cols = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
      const next = {ArrowLeft:i-1, ArrowRight:i+1, ArrowUp:i-cols,
        ArrowDown:i+cols, Home:0, End:buttons.length-1}[e.key];
      if (next == null) return;
      e.preventDefault();
      buttons[next]?.focus();
    };
  });
}

const hazardLabels = {
  ice:"局部冰面", boost:"周期加速", lava:"熔岩", wind:"阵风", bounce:"弹跳",
  lowgrav:"低重力", updraft:"风场", buff:"增益", finale:"聚光",
};
function stageLabel(i) {
  const hint = hazardOn && play !== "classic" && hazardLabels[hazardOf(i)];
  return '<strong>' + stages[i] + '</strong>' + (hint ? '<small>' + hint + '</small>' : "");
}

function setStage(button, i) {
  button.dataset.map = i;
  // Apply asset locations as DOM properties, never as interpolated markup.
  button.style.backgroundImage = 'linear-gradient(0deg,#091435ed,transparent 75%),url(' + JSON.stringify(scenery[i]) + ')';
  button.innerHTML = stageLabel(i);
}

function select(kind, code = "", launcher = null) {
  mode = kind;
  if(play==="brawl")format=2;
  if(play==="boss")format=1;
  // 快速/排位匹配强制经典无机关，保证竞技公平；娱乐玩法仅好友房与人机可用。
  if (kind === "random" || kind === "rank") { play = "classic"; }
  if ((format===2 || play!=="classic") && level===3) level=1;
  const ids = lineupIds();
  const labels = {
    ai: "人机对战",
    friend: "好友房间",
    random: "快速对战",
    rank: "排位赛",
  };
  const homeButton = launcher || (play === "classic" ? document.querySelector('[data-mode="' + kind + '"]')
    : $(play === "boss" ? "adventure" : "playMode"));
  const modeName = play === "boss" ? "双人合作 · 白虎首领" : modes.find(m => m.id === play)?.name;
  const options = (key, choices, current) => choices.map(([value, name]) =>
    '<button data-' + key + '="' + value + '" class="' +
    (value === current ? "pick" : "") + '" aria-pressed="' + (value === current) + '">' +
    name + '</button>').join("");
  const formatRow = play === "boss" || play === "brawl"
    ? '<strong>' + (play === "brawl" ? "四人乱斗 · 各自为战" : modeName) + '</strong>'
    : '<div role="group" aria-label="赛制">' + options("format", [[1,"1v1"],[2,"2v2"]], format) + '</div>';
  const aiLevels = [[0,"简单"],[1,"普通"],[2,"困难"]];
  if (format === 1 && play === "classic") aiLevels.push([3,"练习"]);
  const selectingPractice = kind === "ai" && level === 3;
  const seats = format === 1 ? [["foe", selectingPractice ? "陪练" : "对手"]] : [
    ["mate", play === "brawl" ? "对手一" : "队友"],
    ["foe", play === "brawl" ? "对手二" : "对手"],
    ["foe2", play === "brawl" ? "对手三" : "对手二"],
  ];
  const aiExtra = kind !== "ai" ? "" :
    '<div class="row draftLevels"><label>难度</label>' + options("level", aiLevels, level) +
    '</div><div class="row draftSeats">' +
    seats.map(([key, role], i) => {
      const id = ids[i+1];
      return '<div><label for="' + key + '">' + role + '</label><button id="' + key +
        '" aria-label="更换' + role + '，当前' + pets[id][0] + '"><img alt="" src="' +
        w.portraits[id] + '">' + pets[id][0] + svg("swap") + '</button></div>';
    }).join("") + '</div><button id="begin" class="primary action">' +
    (level === 3 ? "开始练习" : "开始对战") + svg("right") + '</button>';
  const extras =
    kind === "ai"
      ? aiExtra
      : kind === "friend"
        ? '<p class="idTip">' +
          (play !== "classic"
            ? "娱乐玩法 · " + (modes.find((m) => m.id === play)?.name || "双人首领") + "，以房主为准。创建房间后分享房号。"
            : format === 2
              ? "2–4 人都能玩。进房后可换队，房主确认开局，空位由电脑补齐。"
              : "可直接创建（随机房号），或填 6 位数字自设房号；把链接或房号发给好友加入。") +
          '</p><div class="row"><button id="create" class="primary">创建房间</button><input id="code" aria-label="六位房间号" type="text" inputmode="numeric" maxlength="6" placeholder="六位房间号"><button id="join">加入房间</button></div>'
        : kind === "rank"
          ? (account
              ? ""
              : '<p class="idTip">排位赛需要绑定手机号或邮箱账号，1v1 与 2v2 共用积分；游客身份仍可玩普通匹配。</p>') +
            '<button class="primary action" id="begin">开始匹配</button>'
          : '<button class="primary action" id="begin">开始匹配</button>';
  const title = (selectingPractice ? "自由练习" : labels[kind]) + (play !== "classic" && play !== "boss" && play !== "brawl" ?
    '<small> · ' + modeName + '</small>' : "");
  dialog(title,
    '<div class="draftFormat">' + formatRow + '</div>' + draftControlRail() + '<div class="matchDraft">' +
    '<div class="draftTeam">' + fighterSpotlight(hero) + '<div class="draftPickHeading"><strong>选择角色</strong><small>「新」为新版 3D</small></div>' + fighterGrid(hero) + '</div>' +
    '<div class="draftRules"><div class="stageLine">' +
    '<button id="previousMap" aria-label="上一场地">‹</button>' +
    '<button id="stageName" title="选择场地"></button>' +
    '<button id="nextMap" aria-label="下一场地">›</button></div>' +
    extras + '</div></div>',
    () => { hide(); homeButton?.focus({preventScroll:true}); }
  );
  function render(selector, typed = $("code")?.value, scroll = $("panel").scrollTop) {
    select(kind, typed, launcher);
    $("panel").scrollTop = scroll;
    $("panel").querySelector(selector).focus({preventScroll:true});
  }
  if (selectingPractice) focusTrainingDialog();
  const help = $("panel").querySelector(".draftControlRail details");
  // Help is a disclosure, not a second modal. Do not cover the next Tab target.
  help.addEventListener("focusout", e => {
    if (help.open && e.relatedTarget && !help.contains(e.relatedTarget)) help.open = false;
  });
  $("panel").querySelector("[data-pet].pick").focus({preventScroll:true});
  for (const b of document.querySelectorAll("[data-format]")) {
    b.onclick = () => {
      format = +b.dataset.format;
      render("[data-format].pick");
    };
  }
  wireGrid($("panel").querySelector(".draftGrid"), i => {
    if (kind === "ai") setFighter(0, i);
    else {
      if (i === foe) foe = hero;
      hero = i;
    }
    render("[data-pet].pick");
  });

  // A picker is a child of this draft. Escape, close and confirm all return
  // to the same seat / stage, without losing a manually entered room code.
  function choose(title, content, selector, pick) {
    const typed = $("code")?.value;
    const scroll = $("panel").scrollTop;
    const back = () => render(selector, typed, scroll);
    dialog(title, content, back);
    if (selectingPractice) focusTrainingDialog();
    const grid = $("panel").querySelector(".draftGrid");
    wireGrid(grid, i => { pick(i); back(); });
    grid.querySelector(".pick").focus();
  }

  const cycleMap = n => {
    map = (map + n + stages.length) % stages.length;
    const button = $("stageName");
    setStage(button, map);
    button.insertAdjacentHTML("beforeend", '<span>' + svg("grid") + '选场地　' + (map+1) + ' / ' + stages.length + '</span>');
  };
  cycleMap(0);
  $("previousMap").onclick = () => cycleMap(-1);
  $("nextMap").onclick = () => cycleMap(1);
  $("stageName").onkeydown = e => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    cycleMap(e.key === "ArrowLeft" ? -1 : 1);
  };
  $("stageName").onclick = () => {
    const tiles = stages.map((_, i) =>
      '<button aria-pressed="' + (i === map) + '" class="' + (i === map ? "pick" : "") + '"></button>'
    ).join("");
    choose("选择场地", '<div class="draftGrid stageGrid">' + tiles + '</div>',
      "#stageName", i => { map = i; });
    $("panel").querySelectorAll(".stageGrid button").forEach(setStage);
  };
  if (kind === "ai") {
    for (const b of document.querySelectorAll("[data-level]")) {
      b.onclick = () => {
        setDifficulty(+b.dataset.level);
        render("[data-level].pick");
      };
    }
    seats.forEach(([key, role], i) => {
      $(key).onclick = () => {
        const taken = [];
        taken[hero] = "你";
        seats.forEach(([, otherRole], j) => { taken[ids[j+1]] = otherRole; });
        choose("选择" + role, fighterGrid(ids[i+1], taken) +
          '<p class="swapHint">选择已上场的角色可互换位置</p>',
          "#" + key, id => setFighter(i+1, id));
      };
    });
    $("begin").onclick = () => {
      if (selectingPractice) trainingReturn = homeButton;
      pendingSettle = null;
      const scroll = $("panel").scrollTop;
      cpu(() => {
        select(kind, "", launcher);
        $("panel").scrollTop = scroll;
        $("begin").focus({preventScroll:true});
      });
    };
  } else if (kind === "friend") {
    $("code").value = code;
    $("code").onkeydown = (e) => {
      if (e.key === "Enter") $("join").click();
    };
    // 输入框留空则随机房号；填了 6 位数字则作为自设房号创建，好友输同号/扫链接都进同一房。
    $("create").onclick = () => {
      const typed = $("code").value.trim();
      if (typed && !/^\d{6}$/.test(typed))
        return toast("自设房号需为 6 位数字，留空则随机分配");
      online("create", typed);
    };
    $("join").onclick = () =>
      /^\d{6}$/.test($("code").value)
        ? online("join", $("code").value)
        : toast("请输入六位房间号");
  } else if (kind === "rank") {
    $("begin").onclick = () => {
      const start = () => {
        pendingSettle = "rank";
        online("random");
      };
      if (!account) accountPanel(start);
      else start();
    };
  } else
    $("begin").onclick = () => {
      pendingSettle = null;
      online("random");
    };
}
function wait(msg, extra = "") {
  dialog(
    "联机对战",
    (extra ? "" : '<div class="searchRing"><img alt="" src="' + w.portraits[hero] + '"></div>') +
    '<p class="center" id="waitMsg">' +
      msg +
      '</p><p class="center waitHint" id="waitHint"></p>' +
      extra +
      '<button class="action" id="cancel">取消</button>',
    home,
  );
  $("cancel").onclick = home;
}
// 队列心跳（服务端每秒推送）：展示已等待时长与电脑补位倒计时，排位明确不补电脑。
function noteQueue(q) {
  const el = $("waitHint");
  if (!el || !q) return;
  const waited = q.waitedMs || 0,
    sec = Math.max(0, Math.round(waited / 1000));
  let text = (q.size === 2 && q.count && !q.ranked ? q.count + " / 4 人 · " : "") + "已等待 " + sec + " 秒";
  if (q.ranked) {
    text += " · 仅匹配真人";
    if ("band" in q) text += q.band ? " · 分差范围 ±" + q.band : " · 不限分差";
  }
  else if (q.fillMs > 0) {
    const left = Math.max(0, Math.ceil((q.remainingMs ?? q.fillMs - waited) / 1000)),
      vs = q.size === 2 ? "电脑队友/对手" : "电脑对手";
    text +=
      left > 0
        ? " · " + left + " 秒后仍未匹配将安排" + vs
        : " · 正在安排" + vs;
  }
  if (el.textContent !== text) el.textContent = text;
}
function online(type, code, requeue = false) {
  if (
    location.protocol === "file:" &&
    !window.PET_CONFIG.cloudEnv &&
    !window.PET_CONFIG.ws
  ) {
    if (window.PET_CONFIG.website) {
      const site = new URL(window.PET_CONFIG.website);
      site.hash = type === "join" ? "room=" + code + (format === 2 ? "&size=2" : "") :
        ["play", mode, format, hero, map].join("-");
      location.assign(site.href);
    } else toast("请打开游戏的线上网址参加联机对战");
    return;
  }
  if (type === "create" || type === "join") pendingSettle = null;
  peerLinkHint = ""; lastLinkSnapshot = NaN; linkClosed = false;
  paintMatchLink("");
  const size = format;
  wait(
    type === "random" && size === 2
      ? "正在寻找 2v2 玩家（4 人开局）…"
      : type === "random"
        ? "正在寻找在线对手…"
        : "正在连接擂台…",
  );
  let state = "", previousLobby = "";
  // The static peer-to-peer transport keeps its existing feedback route.
  const contactAudio=window.PET_CONFIG.cloudEnv?null:onlineContactAudio(sound);
  const local = identity.get(),
    ranked = pendingSettle === "rank" && !!account,
    who = {
      ...local,
      uid: account && (ranked || !pendingSettle) ? account.user.id : "",
    };
  const leaveRoom = () => {
    net?.stop();
    net = null;
    home();
  };
  const showLobby = (lobby) => {
    // HTTP 轮询会重复送达当前房间。保留手机滚动位置和复制链接的选区。
    const signature = JSON.stringify(lobby);
    if (signature === previousLobby) return;
    const scroll = previousLobby ? $("panel").scrollTop : 0;
    previousLobby = signature;
    state = "lobby";
    const url = new URL(location.href);
    url.hash = "room=" + lobby.code + "&size=2";
    const loop =
      /^(127\.0\.0\.1|localhost|\[::1\])$/.test(url.hostname) &&
      !window.PET_CONFIG.cloudEnv;
    const { seats, you, swap, arrange } = lobby;
    const free=lobby.play==="brawl";
    const count = seats.filter(Boolean).length;
    const others = you < 2 ? [2, 3] : [0, 1];
    const vacant = others.find(i => !seats[i]);
    const seatLabel = i => (i < 2 ? "A" : "B") + (1 + i % 2);
    const seatCard = (seat) => {
      const s = lobby.seats?.[seat];
      const petId =
        s && Number.isInteger(s.pet) ? s.pet : s && Number.isInteger(s.avatar) ? s.avatar : 0;
      return (
        '<div class="seat ' +
        (s ? "filled" : "empty") + (seat === you ? " mine" : "") +
        '"><span class="seatNo">' +
        (free ? "选手 "+(seat+1) : (seat < 2 ? "A队 " : "B队 ") + ((seat % 2) + 1)) +
        "</span>" +
        (s
          ? '<img src="' +
            w.portraits[petId] +
            '" alt="' +
            (pets[petId]?.[0] || "") +
            '"><div class="seatInfo"><b><span>' +
            (s.name || "玩家") + '</span>' +
            (s.tag ? "#" + s.tag : "") +
            "</b><small>" +
            (s.bot
              ? "电脑 · " + pets[petId][0]
              : (s.seat === you ? "你 · " : "") +
                  (seat === lobby.hostSeat ? "房主 · " : "") + pets[petId][0]) +
            "</small></div>"
          : '<div class="seatInfo"><b>等待加入…</b><small>空位可由电脑补位</small></div>') +
        "</div>"
      );
    };
    const host = lobby.you === lobby.hostSeat;
    let actions = "";
    if(free)actions="各自为战，最后存活者获胜";
    else if (arrange && swap) {
      const from = seatLabel(swap.from), to = seatLabel(swap.to);
      if (you === swap.to)
        actions = '<span>' + from + ' 想和你换队</span><button id="acceptSwap" class="primary">同意</button><button id="rejectSwap">拒绝</button>';
      else if (you === swap.from)
        actions = '<span>等 ' + to + ' 确认</span><button id="rejectSwap">取消申请</button>';
      else actions = '<span>' + from + ' 和 ' + to + ' 正在确认换队</span>';
    } else if (arrange) {
      actions = '<span>你在 ' + seatLabel(you) + '</span>' +
        (vacant !== undefined
          ? '<button data-move="' + vacant + '">换到 ' + seatLabel(vacant)[0] + ' 队</button>'
          : others.map(i => '<button data-move="' + i + '">与 ' + seatLabel(i) + ' 换队</button>').join(""));
    }
    dialog(
      free?"四人乱斗":(lobby.play && lobby.play!=="classic"?modes.find(m=>m.id===lobby.play)?.name:"2v2 好友房"),
      '<div class="invite lobbyInvite"><div id="qr"></div><div class="inviteSide"><div class="roomHost">分享给好友加入</div><h1 id="roomNumber">' +
        lobby.code +
        '</h1><input readonly id="shareURL" aria-label="邀请链接"><button class="primary action" id="copy">复制邀请链接</button></div></div>' +
        '<div class="lobbyTeams"><div class="lobbyTeam"><h3>A 队</h3>' +
        seatCard(0) +
        seatCard(1) +
        '</div><div class="vs">VS</div><div class="lobbyTeam"><h3>B 队</h3>' +
        seatCard(2) +
        seatCard(3) +
        "</div></div>" +
        (actions ? '<div class="row teamActions">' + actions + '</div>' : "") +
        '<p class="idTip center" id="lobbyHint">' +
        (arrange
          ? (count + "/4 人 · " + (count < 2 ? "再邀请一名好友即可开局" :
             (host ? "由你开始" : "等待房主开始") + (count < 4 ? "，电脑补空位" : "")))
          : host
          ? "2–4 人都可开局；不足 4 人时，空位由电脑补位。"
          : "等待房主开始对战，4 人齐会自动开局。") +
        '</p><div class="row">' +
        (host ? '<button id="lobbyStart" class="primary"' + (arrange && (count < 2 || swap) ? " disabled" : "") + '>开始对战</button>' : "") +
        '<button id="lobbyLeave">离开房间</button></div>',
      leaveRoom,
    );
    if(free){
      for(const h of $("panel").querySelectorAll(".lobbyTeam h3,.vs"))h.textContent="";
    }
    $("panel").querySelector(".close").onclick = leaveRoom;
    $("panel").querySelectorAll("[data-move]").forEach(b => {
      b.onclick = () => net?.action({ moveTo: +b.dataset.move });
    });
    for (const [id, reply] of [["acceptSwap", true], ["rejectSwap", false]])
      if ($(id)) $(id).onclick = () => net?.action({ requestId: swap.id, reply });
    $("roomNumber").textContent = lobby.code;
    const field = $("shareURL");
    field.value = url.href;
    field.onclick = () => field.select();
    if (!loop && url.href.length < 1024) {
      const qr = qrcode(0, "M");
      qr.addData(url.href);
      qr.make();
      $("qr").innerHTML = qr.createSvgTag({
        cellSize: 4,
        margin: 16,
        scalable: true,
      });
    }
    $("copy").onclick = async () => {
      try {
        await navigator.clipboard.writeText(url.href);
        toast("已复制邀请链接");
      } catch {
        field.focus();
        field.select();
        toast(
          document.execCommand?.("copy") ? "已复制邀请链接" : "已选中地址，长按复制",
        );
      }
    };
    if ($("lobbyStart"))
      $("lobbyStart").onclick = () => {
        $("lobbyStart").disabled = true;
        $("lobbyStart").textContent = "正在开局…";
        net?.action({ start: true });
      };
    $("lobbyLeave").onclick = leaveRoom;
    $("panel").scrollTop = scroll;
  };
  net = connect(
    {
      mode: type,
      play, hazard: hazardOn,
      cinematic: true, requeue,
      code,
      id: hero,
      map,
      size,
      arrange: size === 2,
      ranked,
      ticketCapable: ranked,
      name: who.name,
      avatar: who.avatar,
      tag: who.tag || "",
      uid: who.uid || "",
    },
    (d,resumed) => {
      if (d.roomClosed) {
        linkClosed = true;
        paintMatchLink("");
        const button = $("again");
        if (button && mode === "friend") {
          button.disabled = false;
          button.textContent = "好友已离开 · 重新组房";
          button.onclick = () => { home(); select("friend"); };
        }
        return;
      }
      if (d.error) {
        home();
        toast(d.error);
        return;
      }
      if (d.ticketRequired && ranked) {
        if (state === "ticket") return;
        state = "ticket";
        const current = net;
        $("waitMsg").textContent = "正在核对排位积分…";
        cloudApp.rankTicket().then(ticket => current.action({ ticket })).catch(() => {
          if (net !== current) return;
          home();
          toast("暂时无法获取排位凭证，请检查登录状态后重试");
        });
        return;
      }
      if (d.lobby && !active) {
        showLobby(d.lobby);
        return;
      }
      if (d.g) {
        const rematched = done && g && g.phase === "end" && d.g.phase !== "end";
        g = d.g;
        me = d.i;
        format = g.p.length > 2 ? 2 : 1;
        const takeover = active && d.peers?.some((p, i) => p.bot && !peers?.[i]?.bot);
        if (d.peers) peers = d.peers;
        if (takeover) {
          meters = setupMeters();
          toast("玩家已离开，电脑接手本局");
        }
        if (!active || rematched || hasNativeRoster(g)&&!nativeReady(g)) openGame();
        contactAudio?.(g,{audible:active&&!done&&!document.hidden,resumed,visibilityEpoch:contactVisibilityEpoch});
        if(!active)return;
        book.update(g);
        const offline = d.offline?.map(({ seat, seconds }) => {
          const role = g.p[seat].team === g.p[me].team ? "队友" : "对手";
          return role + " " + pets[g.p[seat].id][0] + " 断线 · " + seconds + " 秒";
        }).join(" / ");
        peerLinkHint = offline || "";
        lastLinkSnapshot = performance.now();
        paintMatchLink();
        if (g.phase === "end" && !done) finish(d.receipt);
        return;
      }
      if (d.room && state !== d.room && state !== "lobby") {
        state = d.room;
        const url = new URL(location.href);
        url.hash = "room=" + state;
        const loop =
          ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) &&
          !window.PET_CONFIG.cloudEnv;
        wait(
          loop
            ? "本机预览中，另开同一网址即可加入。"
            : "好友扫码选角或输入房间号，等待加入…",
          '<div class="invite"><div id="qr"></div><div><div id="roomHost" class="roomHost"></div><h1 id="roomNumber"></h1><input readonly id="shareURL" aria-label="邀请链接"><button class="primary action" id="copy">复制邀请链接</button></div></div>',
        );
        if (d.host) {
          $("roomHost").innerHTML =
            '<img src="' +
            w.portraits[d.host.avatar || 0] +
            '" alt="">' +
            "<span>" +
            (d.host.name || "玩家") +
            (d.host.tag ? "#" + d.host.tag : "") +
            "</span>";
        }
        $("roomNumber").textContent = state;
        const field = $("shareURL");
        field.value = url.href;
        field.onclick = () => field.select();
        if (!loop && url.href.length < 1024) {
          const qr = qrcode(0, "M");
          qr.addData(url.href);
          qr.make();
          $("qr").innerHTML = qr.createSvgTag({
            cellSize: 4,
            margin: 16,
            scalable: true,
          });
        }
        $("copy").onclick = async () => {
          try {
            await navigator.clipboard.writeText(url.href);
            toast("已复制邀请链接");
          } catch {
            field.focus();
            field.select();
            toast(
              document.execCommand?.("copy")
                ? "已复制邀请链接"
                : "已选中地址，长按复制",
            );
          }
        };
      }
      if (d.waiting && state !== "q" && state !== "lobby") {
        state = "q";
        wait(
          type === "join"
            ? "正在连接房主…"
            : size === 2
              ? "已进入 2v2 队列，等待其他玩家…"
              : "正在寻找在线对手…",
        );
      }
      if (d.queue && state === "q") noteQueue(d.queue);
    },
  );
}
function paintMatchLink(status = net?.status ?? "") {
  const inMatch = active && !!net && !done && !linkClosed && g?.phase !== "end";
  const view = matchLinkNotice({ active, onlineMatch: !!net, done, terminal: linkClosed,
    phase: g?.phase, status, reconnecting: !!net?.reconnecting, ageMs: performance.now() - lastLinkSnapshot,
    remainingTicks: g?.clock ?? 0 });
  paintLinkNotice(linkHud, view, inMatch ? peerLinkHint : "");
}
// 固定身份和血条节点只在开局时创建。每帧只更新变化的数值。
function setupMeters() {
  const myTeam = teamOf(g, me);
  return g.p.map((p, i) => {
    const h = $("hud").querySelector('.hp[data-i="' + i + '"]');
    const name = h.querySelector(".name"), peer = peers?.[i];
    if(g.mode==="brawl"){
      const tint=i===me?"#ffef61":["#ff7575","#5cefff","#99ff85","#ea9eff"][i];
      h.querySelector(".fighterIcon").style.boxShadow="0 0 0 2px "+tint;
    }
    const role = g.boss && i===2 ? "首领" : me === i ? "你" : g.drill ? "陪练" : peer?.bot ? "电脑" :
      p.team === myTeam ? "队友" : peer ? "对手" : "电脑";
    const span = (cls, text) => {
      const node = document.createElement("span");
      node.className = cls;
      node.textContent = text;
      name.append(node);
      return node;
    };
    name.textContent = role + " · ";
    if (peer && !peer.bot) {
      span("hudNick", peer.name || "玩家");
      if (peer.tag) span("hudTag", "#" + peer.tag);
      span("hudPet", " · " + pets[p.id][0]);
    } else name.append(pets[p.id][0]);
    const score = span("hudScore", "");
    return { id:p.id, score, ko: h.querySelector(".midKoCue"), lag: h.querySelector(".life i"), bars: h.querySelectorAll("u") };
  });
}
function objective(){
  if(g.hazard==="lava" && g.tick%300>=145 && g.tick%300<270)return g.tick%300<210?"中央即将喷发 · 向两侧撤离":"熔岩喷发！";
  if(g.mode==="mayhem" && !g.hazard)return "无限火力 · 技能快速恢复";
  if(g.boss)return "首领 · "+g.boss+" 阶段  "+(g.boss>1 && g.tick%240>=174 ? "震荡预警 · 跳跃！":"击败凛风");
  if(g.trial)return g.trial.goal.map(a=>a==="hit"?"普攻":pets[hero][a==="one"?4:5]).join(" → ")+"  ·  "+(g.tick/60).toFixed(1)+" 秒";
  if(g.bench)return "剩余 "+(1+g.bench[0].length)+" : "+(1+g.bench[1].length)+"  ·  "+g.bench[0].map(id=>pets[id][0]).join(" → ");
  if(g.chapter!==undefined)return (g.chapter+1)+"/5  "+chapters[g.chapter][0]+" · "+chapters[g.chapter][4];
  if(run?.kind==="survival")return "第 "+(run.n+1)+" 战 · 最高 "+bestSurvival()+" 胜";
  if(g.capScore)return "占领中央  "+g.capScore.join(" : ")+"  "+(g.hold<0?"先得两分":(g.hold===teamOf(g,me)?"我方":"对方")+g.cap+"%");
  if(g.mode==="brawl")return "各自为战 · 剩余 "+g.p.filter(p=>p.hp).length;
  if(g.hazard==="finale"&&g.clock<900)return "决胜聚光 · 中央回能";
  if(g.morphAt)return Math.ceil(g.morphAt/60)+" 秒后变身";
  if(g.drops)return "绿 · 恢复　黄 · 能量　红 · 冲击　蓝 · 护盾";
  return "";
}
function teamKnockoutTitle(game) {
  return game.phase === "round" && game.p.length === 4 && !game.bench && !game.boss &&
    !game.drill && !game.timeout && (!game.mode || game.mode === "classic") && game.winner >= 0 &&
    game.p.some(p => p.team === game.winner && p.hp > 0) &&
    game.p.every(p => p.team === game.winner || p.hp === 0) && game.fx.some(e =>
      e.kind === "ko" && game.p[e.i]?.team === game.winner && game.p[e.i].hp > 0 &&
      game.tick - e.tick >= 0 && game.tick - e.tick <= 138);
}

function hud() {
  const mine=g.p[me];
  if(mine.hp>0 && mine.hp<=10)lowLife=true;
  if(mine.perfectAt>0)perfect=true;
  if(g.score[teamOf(g,me)]<g.score[1-teamOf(g,me)] || mine.hp<=20 && g.p.some(p=>p.team!==mine.team&&p.hp>65))behind=true;
  book.update(g);
  if (meters.some((m,i)=>m.id!==g.p[i].id)) refreshHud();
  const line = objective();
  if($("objective").textContent!==line)$("objective").textContent=line;
  if (showMatch && !showMatch(g)) showMatch = null;
  const myTeam = teamOf(g, me);
  for (let i = 0; i < g.p.length; i++) {
    const { score, ko, lag, bars } = meters[i], a = g.p[i];
    const revealKo = g.phase === "fight" && g.p.length === 4 &&
      (!g.mode || g.mode === "classic") && !g.bench && !g.boss && !g.drill &&
      a.hp === 0 && a.act === "ko";
    if (ko.hidden === revealKo) ko.hidden = !revealKo;
    const points = g.mode==="brawl" ? (a.hp?"":" 淘汰") : "　" + (g.score[a.team] ? "◆" : "◇") + (g.score[a.team] > 1 ? "◆" : "◇");
    if (score.textContent !== points) score.textContent = points;
    const hp=g.boss && i===2 ? a.hp/2.8 : a.hp;
    if (lag.style.width !== hp + "%") {
      lag.style.transition = a.hp === 100 ? "none" : "";
      lag.style.width = hp + "%";
    }
    const values = [hp, a.sp, a.shield];
    bars.forEach((b, k) => {
      const width = values[k] + "%";
      if (b.style.width !== width) b.style.width = width;
    });
  }
  $("timer").classList.toggle("overtimeClock", !!g.ot && !g.drill && g.p.length === 2);
  $("timer").firstChild.textContent = g.drill
    ? "∞"
    : g.ot
      ? "加时 " + Math.ceil((g.extra ?? 900) / 60)
      : Math.ceil(g.clock / 60);
  const roundNumber = $("timer").querySelector("small");
  const roundCaption = g.drill
    ? "练习"
    : "第 " + g.round + " 回合";
  if (roundNumber.firstChild?.nodeType === 3) roundNumber.firstChild.nodeValue = roundCaption;
  else roundNumber.prepend(roundCaption);
  let who = g.p.find((a) => a.act === "super"),
    combo = g.p.find((a) => a.combo > 1 && (a.team === myTeam || format === 1));
  const knockoutTitle = g.phase === "round" && g.p.length === 2 && g.winner >= 0 &&
    g.p.some(p => p.team !== g.winner && !p.hp) &&
    g.fx.some(e => e.kind === "ko" && g.p[e.i]?.team === g.winner && g.tick-e.tick <= 138);
  const roundMark = $("announce");
  const parked = knockoutTitle && g.wait < 108;
  const teamParked = g.wait < 108 && teamKnockoutTitle(g), timer = $("timer");
  roundMark.classList.toggle("roundFinishLabel",parked);
  roundMark.classList.toggle("teamKoFinish",teamParked);
  if (parked) roundMark.dataset.mini = g.winner === myTeam ? "胜" : "负";
  const titleSlot = teamParked ? timer : parked ? roundNumber : null;
  if (titleSlot && roundMark.parentNode !== titleSlot) titleSlot.appendChild(roundMark);
  else if (!titleSlot && (roundMark.parentNode === roundNumber || roundMark.parentNode === timer)) $("objective").after(roundMark);
  $("announce").textContent =
    g.phase === "ready"
      ? g.wait > 9
        ? (g.wait<=90 ? String(Math.ceil(g.wait/30)):"第 " + g.round + " 回合")
        : (g.mode && g.mode !== "classic" ? (g.boss?"双人首领":modes.find((m) => m.id === g.mode)?.name || "娱乐") + " · 开战！" : "开战！")
      : g.phase === "round" && g.wait < 108
        ? g.winner === myTeam
          ? "回合胜利"
          : "回合落败"
        : "";
  const self = g.p[me];
  $("tip").textContent =
    g.phase !== "fight"
      ? ""
      : practice && g.drill.pace ? practiceScore(g)
      : self.act==="charge" ? "蓄力 "+Math.floor((self.len-self.left)*100/39)+"%"
      : g.tick - self.perfectAt < 36 ? "精准格挡！"
      : g.tick - self.recovered < 36 ? "空中受身！"
      : who
        ? pets[who.id][6]
        : g.drill
          ? g.drill.block
            ? "陪练防御中"
            : g.drill.chain
              ? g.drill.chain + " 连击 · " + g.drill.damage + " 伤害"
              : practice ? "" : "自由练习"
          : combo
            ? pets[combo.id][0] + " · " + combo.combo + " 连击"
            : g.ot
              ? "加时决胜"
              : "";
  for (let [i, k] of [8, 64, 128].entries()) {
    let b = pressed.get(k),
      left = g.p[me]?.cd[i] || 0,
      label = b.querySelector("span");
    const text=left ? (left/60).toFixed(1) : b.dataset.label;
    if(label && label.textContent!==text)label.textContent=text;
  }
  pressed.get(256).classList.toggle("ready", (g.p[me]?.sp || 0) >= 100);
  if (g.phase === "end" && !done) finish();
}
for (let list of [controls.slice(0, 4), controls.slice(4)]) {
  const el = document.createElement("div");
  el.className = "pad";
  $("controls").append(el);
  for (let [name, key, label] of list) {
    const b = document.createElement("button");
    el.append(b);
    b.dataset.label = label;
    b.dataset.action = name;
    b.innerHTML =
      "<b>" +
      key +
      "</b>" +
      svg(name) +
      "<span>" +
      label +
      "</span>" +
      '<i class="pad-handle" aria-hidden="true"></i>';
    b.setAttribute("aria-label", label);
    b.setAttribute("aria-keyshortcuts", key);
    pressed.set(K[name], b);
    b.querySelector(".pad-handle").addEventListener("pointerdown", (e) => {
      if (!editing) return;
      startPadResize(e, b, name);
    });
    b.onpointerdown = (e) => {
      e.preventDefault();
      if (e.button !== 0) return;
      if (editing) {
        startPadDrag(e, b, name);
        return;
      }
      if (!active || paused || done || !$("shade").hidden) return;
      if (practice && keyboardHints) { keyboardHints=false; showPracticeCue(true); }
      const dir = name === "left" || name === "right";
      capturePad(e, b, dir ? { y: e.clientY, d: K[name] } : null);
      inputs.set(e.pointerId, K[name]);
      updateKeys(captures.get(e.pointerId), K[name]);
    };
    b.onpointermove = (e) => {
      if (editing) {
        movePad(e);
        return;
      }
      if (!inputs.has(e.pointerId)) return;
      const current = inputs.get(e.pointerId);
      const contact = captures.get(e.pointerId), origin = contact?.anchor;
      if (origin) {
        const next = slide(
          origin,
          current,
          e.clientX,
          e.clientY,
          pressed.get(K.left).getBoundingClientRect(),
          pressed.get(K.right).getBoundingClientRect(),
        );
        if (current !== next) {
          inputs.set(e.pointerId, next);
          updateKeys(contact, next);
        }
        return;
      }
      const under = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest(".pad button");
      if (under) {
        for (const [key, el] of pressed)
          if (el === under && current !== key) {
            inputs.set(e.pointerId, key);
            updateKeys(contact, key);
            break;
          }
      } else {
        let rect = b.getBoundingClientRect();
        if (
          e.clientX < rect.left - 18 ||
          e.clientX > rect.right + 18 ||
          e.clientY < rect.top - 18 ||
          e.clientY > rect.bottom + 18
        ) {
          inputs.set(e.pointerId, 0);
          updateKeys();
        }
      }
    };
    b.oncontextmenu = (e) => e.preventDefault();
  }
}
// 微信 WebView 长按按钮容易触发选字/系统菜单；输入框除外，其余区域统一拦截。
document.addEventListener(
  "selectstart",
  (e) => {
    if (!e.target?.closest?.("input,textarea,[contenteditable='true']"))
      e.preventDefault();
  },
  true,
);
document.addEventListener(
  "contextmenu",
  (e) => {
    if (!e.target?.closest?.("input,textarea,[contenteditable='true']"))
      e.preventDefault();
  },
  true,
);
// 微信 WebView 里抬起事件可能在元素外丢失，导致虚拟按键粘住持续触发。
// 用 window 捕获阶段兜底清除对应指针，并对窗口尺寸/焦点变化清空全部输入。
function clearPointer(e) {
  const contact = captures.get(e.pointerId);
  if (!contact) return;
  captures.delete(e.pointerId);
  const opening = contact.button === pauseButton;
  if (opening || contact.button === $("resume")) {
    if (e.type === "pointerup" && !contact.left && $("shade").hidden === opening &&
        contact.button.contains(document.elementFromPoint(e.clientX, e.clientY))) {
      unlock();
      sound("click");
      if (opening) {
        menu();
        // Only the Continue button created by this gesture may use the same
        // second finger. Never expand it to leave, restart or other choices.
        const resume = $("resume");
        if (resume) bindSecondaryTap(resume);
      } else contact.button.onclick?.();
    }
    return;
  }
  endPad(e);
  if (inputs.delete(e.pointerId)) updateKeys();
  if (e.type !== "pointerup") net?.discardPending(contact);
  if (e.type !== "pointerup" && pendingLocalTaps.delete(contact)) {
    tap = 0;
    for (const edge of pendingLocalTaps.values()) tap |= edge;
  }
}
addEventListener("pointerup", clearPointer, true);
addEventListener("pointercancel", clearPointer, true);
addEventListener("lostpointercapture", clearPointer, true);
let viewportW = innerWidth, portrait = innerWidth <= innerHeight;
addEventListener("resize", () => {
  if (viewportW !== innerWidth || portrait !== (innerWidth <= innerHeight)) reset();
  viewportW = innerWidth;
  portrait = innerWidth <= innerHeight;
  if (editing) {
    layoutPads($("controls"), editing.draft, $("pause"));
    measurePadBase();
    applyPadOffsets(editing.draft);
  } else if (active) applyLayout();
});
addEventListener("pagehide", reset);
addEventListener("keydown", (e) => {
  if (editing && bindings.handle(e)) {
    if ($("keyEditor").hidden) syncKeys(bindings.keys);
    e.preventDefault();
    return;
  }
  if (e.code === "Escape" && !e.repeat) {
    if (editing) closePadEditor(false);
    else if (preview) closeGallery();
    else if (!$("shade").hidden) {
      const help = $("panel").querySelector(".draftControlRail details[open]");
      if (help) {
        help.open = false;
        help.querySelector("summary").focus({preventScroll:true});
      } else $("panel").querySelector(".close").click();
    } else menu();
    return;
  }
  if (e.code === "F2" && canRetryPractice() && !e.altKey && !e.ctrlKey &&
      !e.metaKey && !e.shiftKey && !e.isComposing &&
      !e.target?.closest?.("input,textarea,select,[contenteditable]")) {
    e.preventDefault();
    if (!e.repeat) {
      keyboardHints = true;
      $("practiceRetry").click();
    }
    return;
  }
  // Space jumps from the arena, but must activate a deliberately focused
  // button. Virtual pad presses share the ordinary keyup/reset path. Never
  // let a long Enter both open the pause dialog and press its new default.
  const activate = e.code === "Space" || e.code === "Enter" || e.code === "NumpadEnter";
  if (activate && !net && active && e.repeat && e.target?.closest?.("#fight button, #panel button")) {
    e.preventDefault();
    return;
  }
  if (activate && (e.target === $("practiceRetry") || e.target === $("calExit") ||
      e.target?.closest?.("#luluObs button") ||
      (!net && (e.target === $("pause") || e.target === $("skipLesson"))))) {
    if (e.repeat) e.preventDefault();
    return;
  }
  const pad = !net && activate && e.target?.closest?.("#controls .pad button[data-action]");
  const action = pad ? K[pad.dataset.action] : codes[e.code];
  if (
    !active ||
    paused ||
    done ||
    !$("shade").hidden ||
    !action || e.altKey || e.ctrlKey || e.metaKey || e.isComposing ||
    (practice && e.target?.closest?.("input,textarea,select,[contenteditable]"))
  )
    return;
  e.preventDefault();
  if (e.repeat) return;
  if (practice && !keyboardHints) { keyboardHints=true; showPracticeCue(true); }
  inputs.set(e.code, action);
  updateKeys(e.code, action);
});
addEventListener("keyup", (e) => {
  if (inputs.delete(e.code)) updateKeys();
});
addEventListener("blur", () => {
  reset();
  if (active && !net && !done && !paused) menu();
});
document.addEventListener(
  "click",
  (e) => {
    if (e.target.closest("button") && !e.target.closest(".pad")) {
      unlock();
      sound("click");
    }
  },
  true,
);
document
  .querySelectorAll("[data-mode]")
  .forEach((b) => (b.onclick = () => {
    play = "classic";
    if (level === 3) level = lastDifficulty;
    select(b.dataset.mode);
  }));
$("audio").innerHTML = svg(enabled ? "sound" : "mute");
$("audio").onclick = () => {
  dialog("声音设置",["music","effects"].map((key,i)=>
    '<label class="mixer">'+(i?"音效":"音乐")+'<input type="range" min="0" max="100" id="'+key+'" value="'+mix[key]+'"><output>'+mix[key]+'</output></label>'
  ).join("")+'<button id="mute" class="action">'+(enabled?"全部静音":"恢复声音")+'</button>');
  for(const k of Object.keys(mix)) $(k).oninput = e=>{
    volume(k,+e.target.value);
    e.target.nextElementSibling.textContent = mix[k];
  };
  $("mute").onclick=()=>{
    $("audio").innerHTML=svg(toggle() ? "sound" : "mute");
    $("mute").textContent=enabled?"全部静音":"恢复声音";
  };
};
$("guide").onclick = guide;
$("learn").onclick = () => { trainingReturn = $("learn"); teach(0); };
$("training").onclick = () => {
  dialog("训练基地",
    '<div id="practiceLaunchBrief" class="practiceBrief">' +
    '<p><strong>自由练习 · 起手目标</strong><span>按高亮键靠近陪练，先命中一拳。</span></p>' +
    '<p><span>想重来，可点「再练」或按键盘 <kbd>F2</kbd>。陪练模式不变。</span></p>' +
    '</div><div class="row"><button id="tutorial">新手教学</button>' +
    '<button class="primary" id="drills" aria-describedby="practiceLaunchBrief">自由练习</button></div>',
    () => { hide(); $("training").focus({preventScroll:true}); });
  focusTrainingDialog("drills");
  $("tutorial").onclick = () => { trainingReturn = $("training"); teach(0); };
  $("drills").onclick = () => {
    play = "classic";
    format = 1;
    setDifficulty(3);
    select("ai", "", $("training"));
  };
};
$("skipLesson").onclick = leaveTraining;
$("padBtn").onclick = () => openPadEditor("home");
$("editKeys").onclick = () => {
  if (!editing) return;
  reset();
  const show = $("keyEditor").hidden;
  bindings.show(show);
  if (!show) syncKeys(bindings.keys);
};
$("adventure").onclick=()=>openPlayMenu(true);
$("playMode").onclick = () => openPlayMenu();
$("editReset").onclick = () => {
  if (!editing) return;
  if (!$("keyEditor").hidden) return bindings.restore();
  // Reset is a preview: discard a pending drag and its cached transforms.
  // Only Save commits; Cancel must still return to the previous layout.
  endPad();
  editing.draft = layout.normalize(null);
  layoutPads($("controls"), editing.draft, $("pause"));
  measurePadBase();
  applyPadOffsets(editing.draft);
  toast("已恢复默认布局，点击保存生效");
};
$("editCancel").onclick = () => closePadEditor(false);
$("editSave").onclick = () => closePadEditor(true);
$("identityOpen").onclick = identityPanel;
$("rankBoardBtn").onclick = rankPanel;
$("accountBtn").onclick = () => accountPanel();
(() => {
  const tip = $("wxTip");
  if (!tip) return;
  const inWeChat = /MicroMessenger/i.test(navigator.userAgent);
  if (inWeChat) document.body.classList.add("wechat");
  let dismissed = false;
  try {
    dismissed = sessionStorage.getItem("wxTipDismissed") === "1";
  } catch {}
  const sync = () => {
    tip.hidden = !inWeChat || dismissed;
  };
  $("wxTipClose").onclick = () => {
    dismissed = true;
    try {
      sessionStorage.setItem("wxTipDismissed", "1");
    } catch {}
    sync();
  };
  sync();
})();
// Browsers may omit click for a second thumb while a fight pad is held.
// Reuse pad capture so a rotation, blur or cancellation also disarms this tap.
const pauseButton = $("pause");
function bindSecondaryTap(button) {
  button.onpointerdown = (e) => {
    if (e.pointerType !== "touch" || e.isPrimary || e.button !== 0 ||
        !active || done || editing) return;
    if (button === pauseButton ? !captures.size || paused || !$("shade").hidden
      : $("shade").hidden || button !== $("resume")) return;
    e.preventDefault();
    capturePad(e, button);
  };
  button.onpointermove = (e) => {
    const contact = captures.get(e.pointerId);
    if (contact?.button === button &&
        !button.contains(document.elementFromPoint(e.clientX, e.clientY))) contact.left = true;
  };
}
bindSecondaryTap(pauseButton);
pauseButton.onclick = () => { if ($("shade").hidden) menu(); };
function cabinet(page="任务",id=hero){
 const c=profile, tabs=["任务","熟练度","成就","背包","战绩","赛季"];
 const meter=(name,n,max,extra)=>'<div class="xpLine"><b>'+name+'</b><span>'+Math.min(n,max)+' / '+max+' · '+extra+'</span><progress max="'+max+'" value="'+n+'"></progress></div>';
 const content={
  赛季:seasonPage,
  战绩:()=>'<p>胜率 '+(c.total?(100*c.wins/c.total).toFixed(1)+"%":"—")+"　常用 "+(c.usage?.some(Boolean)?pets[c.usage.indexOf(Math.max(...c.usage))][0]:"—")+
   "　总伤害 "+(c.damage||0)+"　最高连击 "+(c.combo||0)+"</p>"+
   ((c.records||[]).map(r=>'<p class="record"><b>'+(r.draw?"平局":r.win?"胜":"负")+'</b> '+pets[r.id][0]+(r.rank?" · 排位":"")+"　"+r.damage+" 伤害 · "+r.combo+" 连击　"+new Date(r.time).toLocaleDateString()+"</p>").join("")||"完成对局后显示最近 50 场"),
  任务:()=>career.tasks(c,id).map(([label,n,goal,xp])=>meter(label,n,goal,n>=goal?"已领取":"+"+xp+" 经验")).join("")+'<p>每日零点、每周一按北京时间刷新。完成后自动领取。</p>',
  熟练度:()=>pets.map(([name],i)=>meter(name+" Lv."+career.level(c.mastery[i]),c.mastery[i],200,c.mastery[i]>=200?career.titles[i]:"称号待解锁")).join(""),
  成就:()=>["三连胜","逆风翻盘","完美格挡","极限反击"].map((m,i)=>'<p>'+(c.medals.includes(m)?"★ ":"◇ ")+m+" · "+["连赢三场","落后再取胜","成功精准格挡","低至 10 生命并完成精准格挡后取胜"][i]+"</p>").join(""),
  背包:()=>'<div class="playList">'+career.outfits.map(([key,name,price])=>'<button data-wear="'+key+'" '+(c.xp<price?"disabled":"")+'>'+name+'<small>'+(c.xp<price?price+" 经验解锁":c.wear.includes(key)?"已装备 · 点击卸下":"装备")+"</small></button>").join("")+'</div><p>仅改变本机显示，不影响对战属性。</p>'
 };
 dialog("成长背包",'<div class="profile"><img src="'+w.portraits[id]+'"><div><b id="playerLabel"></b><br>Lv.'+career.level(c.xp)+'　'+c.xp+' 经验　'+c.wins+' 胜 / '+c.total+' 场</div></div>'+
   '<div class="row tabs">'+tabs.map(t=>'<button data-tab="'+t+'" class="'+(page===t?"pick":"")+'">'+t+'</button>').join("")+'</div><section class="journal">'+content[page]()+'</section><button id="switch" class="action">更换大厅阵容</button>');
 $("playerLabel").textContent=identity.get().name+" · "+pets[id][0];
 for(const el of document.querySelectorAll("[data-tab]"))el.onclick=()=>cabinet(el.dataset.tab,id);
 for(const el of document.querySelectorAll("[data-wear]"))el.onclick=()=>{
   const key=el.dataset.wear;
   c.wear=c.wear.includes(key)?c.wear.filter(k=>k!==key):[...c.wear,key];
   c.dirty=true;career.save(owner,c);syncSave();cabinet(page,id);
 };
 if($("syncSave"))$("syncSave").onclick=()=>syncSave();
 if($("pullSave"))$("pullSave").onclick=()=>syncSave("download");
 if($("pushSave"))$("pushSave").onclick=()=>syncSave("upload");
 $("switch").onclick=()=>{switchPair();hide()};
}
$("career").onclick=()=>cabinet();
function switchPair(){
  const pairs = [
    [3, 2],
    [1, 7],
    [4, 5],
    [0, 6],
  ];
  [hero, foe] =
    pairs[(pairs.findIndex((a) => a[0] === hero) + 1) % pairs.length];
  map = (map + 1) % stages.length;
};
function showPet(id) {
  hero = id;
  if (foe === hero) foe = (hero + 1) % pets.length;
  updateViewLabel();
  const p = pets[id];
  $("petName").textContent = p[0];
  $("className").textContent = p[1] + " · " + p[2];
  $("catalog").style.setProperty("--accent", p[3]);
  $("techs").innerHTML = skillList(id);
  for (const [i, b] of Array.from($("faces").children).entries()) {
    b.classList.toggle("pick", i === hero);
    b.setAttribute("aria-pressed", String(i === hero));
  }
}
const turntable = $("turntable");
const views = Array.from($("rotateHint").querySelectorAll("button"));
const quarter = Math.PI / 2;
const reducedTurn = matchMedia("(prefers-reduced-motion: reduce)");
function updateViewLabel() {
  const label = views[preview.side]?.textContent || "自由视角";
  turntable.setAttribute("aria-label", pets[hero][0] + " · " + label + "，拖动旋转");
  views.forEach((b, i) => b.setAttribute("aria-pressed", String(i === preview.side)));
}
function turnTo(side) {
  if (!preview) return;
  preview.side = side;
  updateViewLabel();
  // Take the short arc, even after dragging around the model several times.
  const target = side * quarter, delta = target - preview.angle;
  const travel = Math.atan2(Math.sin(delta), Math.cos(delta));
  if (reducedTurn.matches || Math.abs(travel) < 0.001) {
    preview.angle = target;
    preview.turn = null;
  } else {
    preview.turn = { start: performance.now(), from: preview.angle, travel };
  }
}
function animateTurn(now) {
  const { start, from, travel } = preview.turn;
  const t = Math.max(0, now - start) / (150 + 45 * Math.abs(travel));
  if (t >= 1 || reducedTurn.matches) {
    preview.angle = preview.side * quarter;
    preview.turn = null;
  } else preview.angle = from + travel * t * t * (3 - 2 * t);
}
views.forEach((button, i) => button.onclick = () => turnTo(i));
$("rotateHint").onkeydown = (e) => {
  if (!preview || e.ctrlKey || e.altKey || e.metaKey) return;
  const current = preview.side ?? Math.round(preview.angle / quarter);
  let next;
  if (e.key === "ArrowRight") next = current + 1;
  else if (e.key === "ArrowLeft") next = current - 1;
  else if (e.key === "Home") next = 0;
  else if (e.key === "End") next = views.length - 1;
  else return;
  e.preventDefault();
  next = ((next % views.length) + views.length) % views.length;
  turnTo(next);
  views[next].focus({ preventScroll: true });
};
function closeGallery() {
  preview = null;
  $("gallery").hidden = true;
  $("home").hidden = false;
  $("galleryOpen").focus({ preventScroll: true });
}
$("galleryOpen").onclick = () => {
  $("home").hidden = true;
  $("gallery").hidden = false;
  preview = { angle: 0, side: 0 };
  showPet(hero);
  views[0].focus({ preventScroll: true });
};
for (const [i, p] of pets.entries()) {
  const b = document.createElement("button");
  b.dataset.model = i;
  const img = new Image();
  img.src = w.portraits[i];
  img.alt = p[1] + " " + p[0];
  b.append(img);
  b.onclick = () => showPet(i);
  $("faces").append(b);
}
$("galleryClose").onclick = closeGallery;
$("tryout").onclick = () => {
  trainingReturn = $("galleryOpen");
  closeGallery();
  play = "classic";
  mode = "ai";
  format = 1;
  setDifficulty(3);
  pendingSettle = null;
  cpu();
};
turntable.onpointerdown = (e) => {
  if (!preview || !e.isPrimary || e.button !== 0) return;
  turntable.setPointerCapture(e.pointerId);
  preview.start = e.clientX;
  preview.anchor = preview.angle;
};
turntable.onpointermove = (e) => {
  if (!preview || !turntable.hasPointerCapture(e.pointerId)) return;
  if (preview.side != null) {
    if (Math.abs(e.clientX - preview.start) < 3) return;
    preview.turn = null;
    preview.side = null;
    updateViewLabel();
  }
  preview.angle =
    preview.anchor +
    ((e.clientX - preview.start) * Math.PI * 2) /
      Math.max(240, Math.min(innerWidth * 0.73, innerHeight * 0.76));
};
$("full").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    toast("此浏览器无法切换全屏，请使用横屏模式");
  }
};
const sampleLocal = localSampler();
let shownTick, shownGame, shownSub = 0, lastRender=-100;
function loop(now) {
  // Limit idle GPU work. Never throttle an active fight or the turntable.
  if((!g && !preview || paused || done) && now-lastRender<(paused?95:31)){
    requestAnimationFrame(loop);
    return;
  }
  lastRender=now;
  const dt = Math.min(180, now - last);
  last = now;
  if (g && active && !paused && !net && !done) {
    sum += dt;
    while (!paused && sum >= 1000 / 60) {
      const keys = g.p.map((p, i) =>
        i === me
          ? mask | tap
          : g.drill
            ? 0
            : bot(g, level, (ai[i] ??= {}), Math.random, i),
      );
      const wasFrozen=!!g.freeze;
      step(g, keys);
      if(hasNativeRoster(g)&&!nativeReady(g)){openGame(!!g.drill);break;}
      nativeStep(g,keys,wasFrozen);
      if (practice) updatePractice();
      if (luluObserve.listening && practice && !net && !editing && g.drill) {
        // Scalars and read-only event observations; this panel never writes to g.
        const actor=g.p[me];
        luluObserve.onFrameEvent({events:g.fx,tick:g.tick,target:me,fighter:actor.id,x:actor.x,dir:actor.dir,y:actor.y,vy:actor.vy,hp:actor.hp,action:actor.act,phase:g.phase});
      }
      book.update(g);
      tap = 0;
      pendingLocalTaps.clear();
      sum -= 1000 / 60;
      if (lesson) checkLesson();
    }
  }
  musicScene(active?g:null);
  if (g && active && !paused && (g!==shownGame || g.tick!==shownTick)) hud();
  if (!paused || g !== shownGame || g?.tick !== shownTick) {
    shownSub =
      !net && g?.phase === "fight" && !g.freeze ? sum / (1000 / 60) : 0;
    shownGame = g;
    shownTick = g?.tick;
  }
  const state =
    g && active ? (net ? net.view(g, performance.now()) : sampleLocal(g, shownSub)) : null;
  const quality = net?.status ?? "";
  paintMatchLink(quality);
  if ($("quality").textContent !== quality) $("quality").textContent = quality;
  if (preview?.turn) animateTurn(now);
  if(luluObserve.open){
    if(!luluObservationAllowed() || done)luluObserve.setOpen(false);
    else luluObserve.frame(now,paused||!!editing||!$("shade").hidden||!$("rotateGuide").hidden||document.hidden);
  }
  if(w.calibrationOpen && (!luluObservationAllowed() || done))w.calibrate(false);
  const calContext=w.calibrationOpen && g && !preview && !paused && !editing && $("shade").hidden && !document.hidden ? calRead(g,me):null;
  w.draw(
    state,
    [hero, foe],
    g?.map ?? map,
    now / 1000,
    sound,
    paused,
    preview,
    shownSub,
    me,profile.wear,calContext,{authority:active?g:null,online:!!net,scope:nativeScope,onlineContacts:!!net&&!window.PET_CONFIG.cloudEnv},
  );
  requestAnimationFrame(loop);
}
applyLayout();
home();
loop(performance.now());
$("loading").hidden = true;
// 恢复已有账号会话并同步云端档案；未登录时保持本机游客身份。
(async () => {
  const r = await cloudApp
    .restoreAuth()
    .catch(() => ({ session: null, error: null }));
  if (r.error) toast("登录状态恢复失败：" + r.error);
  if (r.session) {
    try {
      await syncAccount();
    } catch {}
  }
  await refreshAccount();
})();
function clearEntrypointHash() {
  try {
    history.replaceState(null, "", location.pathname + location.search);
  } catch (e) {
    // Some browser contexts deny a History update; the invite is still usable.
    if (e?.name !== "SecurityError") throw e;
  }
}
function readInvite() {
  const play = location.hash.match(/^#play-(random|rank|friend)-([12])-([0-7])-(\d+)$/);
  if (play && !active && !net && location.protocol !== "file:") {
    clearEntrypointHash();
    format = +play[2];
    hero = +play[3];
    map = +play[4] < stages.length ? +play[4] : 0;
    select(play[1]);
    if (play[1] === "random") $("begin").click();
    return;
  }
  const invite = location.hash.match(/^#room=(\d{6})(?:&size=(2))?$/);
  if (!invite || active || net) return;
  if (preview) closeGallery();
  format = invite[2] ? 2 : 1;
  select("friend", invite[1]);
  // Reopening the same link after cancelling should trigger another hash change.
  if (location.protocol !== "file:")
    clearEntrypointHash();
}
addEventListener("hashchange", readInvite);
readInvite();
