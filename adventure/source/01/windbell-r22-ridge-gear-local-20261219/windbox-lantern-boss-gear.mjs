// Put beside the pinned lantern-ridge-core.mjs. Local rules only.
import {createRidgeRun} from "./lantern-ridge-core.mjs";

export const WINDBOX=Object.freeze({
  stageId:"lantern-ridge", boss:"windbox-lantern", name:"风匣灯偶", maxHp:2, item:"windbox-brace",
  left:0, entry:12, body:108, exit:156, floor:0, lee:Object.freeze([36,60]),
  lead:46, recovery:31, reach:30
});
const B=WINDBOX,A=1,D=2,W=4,J=16,L=32,MAX_HEARTS=3;
const WIND_PUSH=18,BRACE_PUSH=8;
const keys=n=>Number.isInteger(n)&&0<=n&&n<=511?n&(A|D|W|J|L):0;
const empty=Object.freeze([]);
const emits=(s,events,kind,extra={})=>events.push(Object.freeze({
  kind,levelId:B.stageId,attempt:s.attempt,tick:s.tick,seq:++s.seq,...extra
}));
const tell=(s,out)=>{
  s.phase="windup";s.due=s.tick+B.lead;s.counterSpent=false;s.castId++;
  emits(s,out,"windboxTell",{castId:s.castId,due:s.due,lee:B.lee,guardable:false});
};
function arrive(attempt,held,ridgeExit){
  const out=[],s={attempt,levelId:B.stageId,tick:0,seq:0,castId:0,segment:"arena",worldLeft:ridgeExit-B.entry,x:B.entry,y:0,vy:0,
    grounded:true,facing:1,last:keys(held),hp:MAX_HEARTS,bossHp:B.maxHp};
  emits(s,out,"windboxEntered");
  tell(s,out);
  return {s:Object.freeze(s),out:Object.freeze(out)};
}
function advance(s,raw,eligible,heal,braceReady){
  if(s.phase==="failed"||s.phase==="cleared")return {s,out:empty};
  const m=keys(raw),edge=m&~s.last,n={...s,last:m,tick:s.tick+1},out=[];
  if(heal){
    n.hp=s.hp+1;
    emits(n,out,"windboxCharmHeal",{hpBefore:s.hp,hpAfter:n.hp,amount:1});
  }
  const dir=Number(Boolean(m&D))-Number(Boolean(m&A));
  if(dir)n.facing=dir;
  const jumping=s.grounded&&Boolean(edge&W);
  const guarding=s.grounded&&!jumping&&Boolean(m&L);
  n.x=Math.max(B.left,Math.min(s.phase==="exit"?B.exit:B.exit-6,s.x+dir*(guarding?2:6)));
  if(jumping){n.vy=16;n.grounded=false;}
  if(!n.grounded){n.vy=Math.max(-21,n.vy-1);n.y+=n.vy;
    if(n.y<=0){n.y=0;n.vy=0;n.grounded=true;}}
  if(s.phase==="windup"&&n.tick===s.due){
    const safe=n.grounded&&n.x>=B.lee[0]&&n.x<=B.lee[1];
    const braceApplied=!safe&&braceReady, atImpact=n.x;
    if(!safe){n.hp--;n.x=Math.max(B.left,n.x-(braceApplied?BRACE_PUSH:WIND_PUSH));}
    emits(n,out,"windboxWind",{castId:s.castId,outcome:safe?"sheltered":"hit",hp:n.hp,
      ...(braceApplied?{braceApplied:true,pushBack:BRACE_PUSH,actualPushBack:atImpact-n.x}:{})});
    n.phase=n.hp?"recover":"failed";n.due=n.hp?n.tick+B.recovery:null;
    if(!n.hp)emits(n,out,"windboxDefeat");
  }else if(s.phase==="recover"){
    if(n.tick>=s.due)tell(n,out);
    else if(s.hp&&!s.counterSpent&&(edge&J)&&!(m&L)&&n.grounded&&
        Math.abs(B.body-n.x)<=B.reach&&(B.body-n.x)*n.facing>=0){
      n.counterSpent=true;n.bossHp--;
      emits(n,out,"windboxCounter",{castId:s.castId,bossHp:n.bossHp});
      if(!n.bossHp){n.phase="exit";n.due=null;emits(n,out,"windboxDown");}
    }
  }else if(s.phase==="exit"&&n.grounded&&n.x>=B.exit){
    n.phase="cleared";
    emits(n,out,"windboxClear",{exitX:B.exit});
    if(eligible)emits(n,out,"rewardCandidate",{itemId:B.item,key:B.stageId+":"+B.item});
  }
  return {s:Object.freeze(n),out:Object.freeze(out)};
}
// Owns the original route; accepts keys, never a caller-provided exit or result.
export function createLanternRidgeBossStage({alreadyOffered=false,equippedCharm=false,equippedBrace=false}={}){
  if(typeof alreadyOffered!=="boolean")throw new TypeError("alreadyOffered");
  if(typeof equippedCharm!=="boolean")throw new TypeError("equippedCharm");
  if(typeof equippedBrace!=="boolean")throw new TypeError("equippedBrace");
  let attempt=0,ridge,ridgeView,arena,offered=alreadyOffered,healUsed=false,healQueued=false,braceUsed=false,braceInRun=equippedBrace;
  const canHeal=()=>Boolean(equippedCharm&&!healUsed&&arena&&arena.hp>0&&arena.hp<MAX_HEARTS&&
    (arena.phase==="windup"||arena.phase==="recover"));
  const snapshot=()=>{
    const frame=arena??Object.freeze({
      ...ridge.snapshot(),grounded:ridge.motion().grounded,segment:"ridge",phase:"route",levelId:B.stageId,attempt
    });
    if(!equippedCharm&&!braceInRun)return frame;
    return Object.freeze({...frame,
      ...(equippedCharm?{charmEquipped:true,charmUsed:healUsed,charmCanHeal:!healQueued&&canHeal()}:{}),
      ...(braceInRun?{braceEquipped:true,braceUsed}:{})});
  };
  function requestHeal(){
    if(healQueued||!canHeal())return false;
    healQueued=true;return true;
  }
  function cancelHeal(){const queued=healQueued;healQueued=false;return queued;}
  function restart(nextBrace=braceInRun){
    if(typeof nextBrace!=="boolean")throw new TypeError("nextBrace");
    if(attempt>=Number.MAX_SAFE_INTEGER)throw new RangeError("attempt limit");
    braceInRun=nextBrace;
    ridge=createRidgeRun({attempt:++attempt});arena=null;healUsed=healQueued=braceUsed=false;
    ridgeView=Object.freeze({levelId:ridge.levelId,attempt:ridge.attempt,layout:ridge.layout,
      snapshot:ridge.snapshot,motion:ridge.motion,cues:ridge.cues});
    return snapshot();
  }
  restart();
  const reply=(events,cues=null)=>Object.freeze({
    frame:snapshot(),events,cues,cleared:arena?.phase==="cleared"
  });
  function step(raw=0){
    if(!arena){
      // J belongs only to the arena; preserve the old route’s exact raw D/A triggers.
      const r=ridge.step(Number.isInteger(raw)&&0<=raw&&raw<=511?raw&~J:raw);
      if(!r.cleared)return reply(r.events,r.cues);
      const exit=r.events.find(e=>e.kind==="exit"&&e.levelId===ridge.levelId&&
        e.attempt===attempt&&e.tick===r.frame.tick&&e.x>=ridge.layout.exit);
      if(!exit||!ridge.motion().grounded||r.frame.y!==0)throw new Error("ridge exit invariant");
      const b=arrive(attempt,raw,ridge.layout.exit);arena=b.s;
      return reply(Object.freeze([...r.events.filter(e=>e!==exit),...b.out]));
    }
    const heal=healQueued&&canHeal();healQueued=false;
    const b=advance(arena,raw,!offered,heal,braceInRun&&!braceUsed);arena=b.s;
    if(heal)healUsed=true;
    if(b.out.some(e=>e.kind==="windboxWind"&&e.braceApplied===true))braceUsed=true;
    if(b.out.some(e=>e.kind==="rewardCandidate"))offered=true;
    return reply(b.out);
  }
  return Object.freeze({levelId:B.stageId,get attempt(){return attempt;},
    step,snapshot,restart,requestHeal,cancelHeal,getRidgeView:()=>arena?null:ridgeView,
    acceptRidgeCue:token=>!arena?ridge.acceptCue(token):null});
}
