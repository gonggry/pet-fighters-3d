// Isolated Bellwright encounter. Feed the existing adventure key mask, one call per fixed step.
export const WORKSHOP=Object.freeze({
  stageId:"pinebell-workshop", boss:"bellwright-badger", name:"铃匠獾", item:"echo-cog-fragment",
  left:0, spawnX:24, markerX:72, playerLimit:104, wheelStart:160, bossX:176, exitX:220,
  heroes:3, bossHearts:2, lead:42, rest:24, roll:2, rebound:6, reach:56, contact:8
});
const B=WORKSHOP,A=1,D=2,W=4,J=16,L=32;
const maskOf=raw=>Number.isInteger(raw)&&0<=raw&&raw<=511?raw&(A|D|W|J|L):0;
const empty=Object.freeze([]);
const fire=(s,out,kind,more={})=>out.push(Object.freeze({
  kind,levelId:B.stageId,attempt:s.attempt,tick:s.tick,seq:++s.seq,...more
}));
const canReflect=s=>{
  const delta=s.wheelX-s.x;
  return s.phase==="rolling"&&s.grounded&&s.facing===1&&!(s.last&L)&&B.contact<delta&&delta<=B.reach;
};
const startTell=(s,out)=>{
  s.phase="windup";s.due=s.tick+B.lead;s.castId++;
  fire(s,out,"workshopTell",{castId:s.castId,due:s.due});
};
const rest=(s)=>{
  s.phase="rest";s.due=s.tick+B.rest;s.wheelX=null;
};
const frame=s=>Object.freeze({...s,canReflect:canReflect(s)});
function initial(attempt){
  return frame({attempt,levelId:B.stageId,segment:"arena",worldLeft:0,tick:0,seq:0,castId:1,
    phase:"windup",due:B.lead,wheelX:null,x:B.spawnX,y:0,vy:0,grounded:true,facing:1,last:0,
    hp:B.heroes,bossHp:B.bossHearts});
}
function next(s,raw,eligible){
  if(s.phase==="failed"||s.phase==="cleared")return {state:s,events:empty};
  const m=maskOf(raw),edge=m&~s.last,n={...s,last:m,tick:s.tick+1},out=[];
  const dir=Number(Boolean(m&D))-Number(Boolean(m&A));
  if(dir)n.facing=dir;
  // Same flat-ground movement and jump arc used by Lantern Ridge; no new movement system.
  const jump=s.grounded&&Boolean(edge&W),guard=s.grounded&&!jump&&Boolean(m&L);
  n.x=Math.max(B.left,Math.min(s.phase==="exit"?B.exitX:B.playerLimit,s.x+dir*(guard?2:6)));
  if(jump){n.vy=16;n.grounded=false;}
  if(!n.grounded){
    n.vy=Math.max(-21,n.vy-1);n.y+=n.vy;
    if(n.y<=0){n.y=0;n.vy=0;n.grounded=true;}
  }
  if(s.phase==="windup"){
    if(s.tick===0)fire(n,out,"workshopTell",{castId:n.castId,due:n.due});
    if(n.tick===s.due){
      n.phase="rolling";n.wheelX=B.wheelStart;n.due=null;
      fire(n,out,"workshopRoll",{castId:n.castId,x:n.wheelX});
    }
  }else if(s.phase==="rolling"){
    // Sample J against the last visible wheel position before moving it toward the player.
    if((edge&J)&&canReflect(n)){
      n.phase="returning";
      fire(n,out,"workshopReflect",{castId:n.castId,x:n.wheelX});
    }else{
      n.wheelX=s.wheelX-B.roll;
      if(n.grounded&&Math.abs(n.x-n.wheelX)<=B.contact){
        n.hp--;
        fire(n,out,"workshopWheelHit",{castId:n.castId,x:n.wheelX,hp:n.hp});
        rest(n);
        if(!n.hp){n.phase="failed";n.due=null;fire(n,out,"workshopDefeat");}
      }else if(n.wheelX<=B.left){
        fire(n,out,"workshopRollPast",{castId:n.castId});
        rest(n);
      }
    }
  }else if(s.phase==="returning"){
    n.wheelX=s.wheelX+B.rebound;
    // Each roll can only damage this boss once, after the returned wheel actually reaches him.
    if(s.wheelX<B.bossX&&n.wheelX>=B.bossX){
      n.bossHp--;
      fire(n,out,"workshopBossHit",{castId:n.castId,x:B.bossX,bossHp:n.bossHp});
      rest(n);
      if(!n.bossHp){n.phase="exit";n.due=null;fire(n,out,"workshopBossDown");}
    }
  }else if(s.phase==="rest"&&n.tick===s.due)startTell(n,out);
  else if(s.phase==="exit"&&n.grounded&&n.x>=B.exitX){
    n.phase="cleared";
    fire(n,out,"workshopClear",{exitX:B.exitX});
    if(eligible)fire(n,out,"rewardCandidate",{itemId:B.item,key:B.stageId+":"+B.item});
  }
  return {state:frame(n),events:Object.freeze(out)};
}
export function createPinebellWorkshopStage({alreadyOffered=false}={}){
  if(typeof alreadyOffered!=="boolean")throw new TypeError("alreadyOffered");
  let state=initial(1),offered=alreadyOffered;
  const snapshot=()=>state;
  function restart(){
    if(state.attempt>=Number.MAX_SAFE_INTEGER)throw new RangeError("attempt limit");
    state=initial(state.attempt+1);return state;
  }
  function step(raw=0){
    const r=next(state,raw,!offered);state=r.state;
    if(r.events.some(e=>e.kind==="rewardCandidate"))offered=true;
    return Object.freeze({frame:state,events:r.events,cues:null,cleared:state.phase==="cleared"});
  }
  return Object.freeze({levelId:B.stageId,get attempt(){return state.attempt;},step,snapshot,restart,
    getRidgeView:()=>null,acceptRidgeCue:()=>null});
}
