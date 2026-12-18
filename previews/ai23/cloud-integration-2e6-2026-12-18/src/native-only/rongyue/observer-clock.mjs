/**
 * Local presentation-only time basis. A stock 2v2 strike on another seat
 * freezes all players, even an airborne one. The frame in which the event is
 * made still carries movement; only the subsequent stopped ticks are repeats.
 * Never writes the authoritative actor or input.
 */
export function observerClock(){
 let previous=null,blocked=false,skip=0;
 function reset(){previous=null;skip=0;blocked=false;}
 function step(q,events,seat){
  if(!q){reset();return null;}
  const old=previous;previous=q;
  // The simulation's freeze branch only buffers keys. If it actually moved,
  // changed HP or skipped ticks, reject the assumption and start a new epoch.
  const repeated=old&&old.freeze>0&&q.tick===old.tick+1&&q.freeze===old.freeze-1&&
    ["x","y","vx","vy","id","dir","run","act","hp","left","landed","prev","shield","phase"].every(k=>q[k]===old[k]);
  if(repeated)skip++;
  if(!old || old.tick+1!==q.tick) {skip=0;blocked=false;}
  if(!repeated){
   const hit=events.some(e=>e.tick===q.tick&&e.t===seat&&["block","hit","counter","parry","break"].includes(e.kind));
   blocked=!!q.freeze&&(hit||(old&&q.hp!==old.hp));
  }
  const virtual=q.tick-skip;
  return {tick:virtual,repeated,blocked,q:{...q,tick:virtual,freeze:blocked?q.freeze:0}};
 }
 return {step,reset};
}
