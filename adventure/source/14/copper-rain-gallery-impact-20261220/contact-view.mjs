// Independent presentation adapter. Reuses the unmodified original Rain Gallery
// renderer and its existing project attribution; no redrawn asset, rules or I/O.
import {RAIN_STAGE,createRainGalleryView} from "../copper-rain-gallery-canvas-20261220/rain-gallery-view.mjs";

const stepNumber=v=>Number.isSafeInteger(v)&&v>=0;
const battleFrame=f=>f?.stageId===RAIN_STAGE&&f.levelId===RAIN_STAGE&&stepNumber(f.tick)&&
 stepNumber(f.attempt)&&f.attempt>0;
const freeze=Object.freeze;
function witnessed(event,before,hit,activeAt){
 return event?.kind==="rainBossHit"&&event.stageId===RAIN_STAGE&&event.levelId===RAIN_STAGE&&
  before?.tick===hit.tick-1&&event.tick===hit.tick&&stepNumber(event.seq)&&event.seq>before.seq&&event.seq<=hit.seq&&
  event.attempt===before.attempt&&event.attempt===hit.attempt&&event.roleId===before.roleId&&event.roleId===hit.roleId&&
  event.segment===before.segment&&event.segment===hit.segment&&event.cycleId===before.cycleId&&event.cycleId===hit.cycleId&&
  before.phase==="countering"&&before.valveOpen===true&&before.bossAlive===true&&before.contactTick===hit.tick&&
  before.act==="hit"&&before.age===activeAt-1&&before.bossX===event.x&&Number.isFinite(event.x)&&
  hit.act==="hit"&&hit.age===activeAt&&event.attackAge===activeAt&&event.startTick+activeAt===hit.tick&&
  event.bossHp===hit.bossHp&&before.bossHp===hit.bossHp+1&&
  (event.bossHp>0?hit.phase==="advance":hit.phase==="exit");
}

/** Pure display adapter, not an authority. Feed every real step result,
 * including results from a fixed-step loop that paints only once per batch.
 * drawActor receives the recorded real actor frame, never a modified rule frame.
 */
export function createRainGalleryImpactView(coreLayout){
 if(!stepNumber(coreLayout?.activeAt)||coreLayout.activeAt<1)throw RangeError("Need the core-defined contact frame");
 const original=createRainGalleryView(coreLayout),activeAt=coreLayout.activeAt;
 let attempt=null,previous=null;
 const waiting=[],seen=new Set();
 function reset(){
  attempt=null;previous=null;waiting.length=0;seen.clear();
 }
 function switchTo(frame){
  if(!battleFrame(frame)||attempt!==null&&frame.attempt<attempt)return false;
  if(frame.attempt!==attempt){reset();attempt=frame.attempt;}
  return true;
 }
 function observeStep(packet){
  const f=packet?.frame;
  if(!switchTo(f))return 0;
  if(f.paused===true){waiting.length=0;return 0;}
  if(previous&&f.tick<=previous.tick)return 0;
  const events=Array.isArray(packet?.events)?packet.events:[];
  let kept=0;
  for(const event of events){
   if(!witnessed(event,previous,f,activeAt)||seen.has(event.seq))continue;
   // The previous scene and the true contact actor are kept together. We never
   // teleport a live model or construct a fake hit/valve state from the event.
   if(!Object.isFrozen(previous)||!Object.isFrozen(f))continue;
   const note=freeze({attempt,eventSeq:event.seq,tick:event.tick,segment:event.segment,worldX:event.x});
   waiting.push(freeze({scene:previous,actor:f,note}));
   seen.add(event.seq);kept++;
  }
  previous=f;
  return kept;
 }
 function paint(ctx,latest,{drawActor,events=[],reducedMotion=false}={}){
  if(typeof drawActor!=="function")throw new TypeError("Need the real actor draw callback to confirm visible painting");
  if(!switchTo(latest))return freeze({painted:false,held:null});
  if(latest.paused===true)waiting.length=0;
  const old=waiting[0],p=old&&old.actor.tick<=latest.tick?old:null;
  const shownActor=p?.actor??latest,shownScene=p?.scene??latest;
  if(original.draw(ctx,shownScene,{events:p?[]:events,reducedMotion})!==true||
    drawActor(shownActor,original.camera)!==true)return freeze({painted:false,held:null});
  // No wall clock, timeout, or equality to latest tick. Only a completed
  // scene+actor paint consumes this witness; even skipped logical ticks are held once.
  if(p&&waiting[0]===p)waiting.shift();
  return freeze({painted:true,held:p?.note??null,actorTick:shownActor.tick,sceneTick:shownScene.tick});
 }
 return freeze({observeStep,paint,reset,camera:original.camera,weakSlotY:original.weakSlotY});
}
