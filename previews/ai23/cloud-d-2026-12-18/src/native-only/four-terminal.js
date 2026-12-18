// Strict read-only per-seat presentation epoch. Individual death is not a
// global round. The real engine freezes both; only result wait advances
// during the round banner while g.freeze remains the value of the last hit.
const E=2e-7, sameScore=(a,b)=>a?.length===2&&b?.length===2&&a.every((x,i)=>x===b[i]);
const grounded=p=>p?.y===0&&Math.abs(p?.vy??Infinity)<=E;
const poseRow=(g,slot)=>{
 const p=g.p[slot];
 return {tick:g.tick,phase:g.phase,wait:g.wait,round:g.round,score:[...g.score],winner:g.winner,freeze:g.freeze,
    id:p.id,team:p.team,x:p.x,y:p.y,vx:p.vx,vy:p.vy,dir:p.dir,hp:p.hp,shield:p.shield,act:p.act,left:p.left,landed:p.landed};
};
export const smooth=f=>{const x=Math.max(0,Math.min(1,f));return x*x*(3-2*x);};
export function fourTerminal(slot,role){
 let before=null,track=null,resetFrom=null,verdict=null;
 function reset(){before=track=resetFrom=verdict=null;}
 function step(g,wasFrozen){
  if(g?.p?.length!==4||g.mode||g.boss||g.p[slot]?.id!==role){reset();return null;}
  const p=poseRow(g,slot),q=before;
  if(q?.tick===p.tick)return verdict;
  before=p;
  if(!q||q.tick+1!==p.tick){track=resetFrom=null;}
  const emit=x=>(verdict={...x,tick:p.tick,slot,round:p.round,winner:p.winner,score:[...p.score],HP:p.hp,x:p.x,y:p.y});
  const roundStart=p.phase==="round"&&p.wait===138&&q?.phase==="fight"&&p.round===q.round&&p.winner>=0&&p.winner<=1&&
    p.score.every((s,i)=>s===q.score[i]+Number(p.winner===i))&&g.fx.some(e=>e.kind==="ko"&&e.tick===p.tick&&e.t===-1&&g.p[e.i]?.team===p.winner);
  const roundTick=p.phase==="round"&&q?.phase==="round"&&p.round===q.round&&p.wait===q.wait-1&&p.winner===q.winner&&sameScore(p.score,q.score)&&p.freeze===q.freeze;
  const trueReset=p.phase==="ready"&&p.wait===132&&q?.phase==="round"&&q.wait===1&&p.round===q.round+1&&
    p.winner===-1&&p.freeze===0&&sameScore(p.score,q.score)&&p.team===q.team&&p.hp===100&&p.shield===100&&p.act==="idle"&&p.left===0&&grounded(p)&&p.vx===0;
  if(trueReset){track=null;resetFrom={fromRound:q.round,previousWinner:q.winner,fromHP:q.hp,at:p.tick};}
  if(resetFrom){
   const ready=p.phase==="ready"&&(trueReset||q?.phase==="ready"&&p.wait===q.wait-1);
   const go=p.phase==="fight"&&q?.phase==="ready"&&q.wait===1&&p.wait===0;
   if((ready||go)&&q&&p.hp===100&&p.shield===100&&p.act==="idle"&&grounded(p)&&p.round===resetFrom.fromRound+1&&p.winner===-1){
    const r=emit({kind:"reset",phase:go?"round-ready-to-fight":"round-rebuilt-f1",at:resetFrom.at,priorHP:resetFrom.fromHP,previousWinner:resetFrom.previousWinner});
    if(go)resetFrom=null;
    return r;
   }
   resetFrom=null;
  }
  if(p.act==="win"&&(roundStart||roundTick||p.phase==="end")){
   return emit({kind:"gap",reason:"no independently authored native victory take"});
  }
  if(p.act!=="ko"||p.hp!==0){
   track=null;
   return p.act==="ko"?emit({kind:"gap",reason:"result by timer or HP-positive team loss not authored"}):verdict=null;
  }
  if(track&&p.round===track.round&&p.dir===track.dir&&p.x===track.x){
   if(p.phase==="fight"){
    if(q?.phase!=="fight"||p.y!==0)track=null;
    else if(!wasFrozen&&p.freeze===0)track.age++;
   }else if(roundStart||roundTick){
    if(!track.inResult){track.inResult=true;track.waitAt=p.wait;track.ageAtResult=track.age;}
    track.age=Math.max(track.age,track.ageAtResult+Math.max(0,track.waitAt-p.wait-track.freezeCarry));
   }else if(p.phase!=="end")track=null;
   if(track)return emit({...track,phase:track.age===0?"ko-impact-hold":track.age<12?"ko-recoil":track.age<35?"ko-settle":"ko-still"});
  }
  if(!q||q.hp<=0||q.act==="ko"||q.phase!=="fight"||!(p.phase==="fight"||roundStart)||!grounded(q)||!grounded(p)||
     p.dir!==q.dir||Math.abs(p.x-q.x)>.055||q.freeze>0||q.landed)
   return emit({kind:"gap",reason:"not consecutive grounded fatal contact with a fresh living source pose"});
  const events=g.fx.filter(e=>e.tick===p.tick&&e.t===slot&&["hit","break","counter","block","parry"].includes(e.kind));
  const e=events[0];
  if(events.length!==1||!["hit","break"].includes(e.kind)||e.n<q.hp||g.p[e.i]?.team===p.team||!g.p[e.i]||e.i===slot||p.freeze<1)
   return emit({kind:"gap",reason:"no unique opposing lethal ordinary hit/break and true hit-stop"});
  track={kind:"ko",at:p.tick,role,sourceSlot:e.i,sourceRole:g.p[e.i].id,event:e.kind,damage:e.n,priorHP:q.hp,dir:p.dir,x:p.x,
    sourceAct:q.act,sourceX:q.x,sourceShield:q.shield,round:p.round,age:0,freezeCarry:p.freeze,
    inResult:roundStart,waitAt:roundStart?p.wait:null,ageAtResult:0,continuedTargeted:p.phase==="fight"};
  return emit({...track,phase:"ko-impact-hold"});
 }
 return {step,reset,get read(){return verdict;}};
}

