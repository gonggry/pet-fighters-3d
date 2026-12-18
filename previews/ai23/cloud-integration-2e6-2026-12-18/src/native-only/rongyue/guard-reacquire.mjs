
// A clean guard can be visibly reacquired, never retrospectively qualify
// the blocked/unknown move that preceded it. Uses a genuine same-body F1
// draw with both shoes as physical source.
import {acceptableSoles} from "./ready-bootstrap.mjs";
const E=2e-7;
const stable=(g,q,key)=>g?.p?.length===4&&g.phase==="fight"&&!g.mode&&!g.hazard&&!g.boss&&q?.id===1&&q.hp>0&&
 q.act==="guard"&&key===32&&q.y===0&&Math.abs(q.vy)<E&&Math.abs(q.vx)<E&&
 !q.freeze&&!g.freeze&&!q.left&&!q.run&&!q.landed&&q.shield>0;
const holds=(a,b)=>a?.id===b?.id&&a.dir===b.dir&&a.hp===b.hp&&a.shield===b.shield&&Math.abs(a.x-b.x)<E;
export function guardReacquire(){
 let last=null,offer=null,proof=null,used=false,count=0;
 function clear(){last=offer=proof=null;used=false;count=0;}
 function step(g,q,i,key,certified){
  if(!stable(g,q,key)||g.fx.some(e=>e.tick===g.tick&&e.t===i&&["hit","break","counter","parry","block"].includes(e.kind))){clear();return null;}
  if(last?.t===g.tick)return null;
  if(!last||last.t+1!==g.tick||!holds(q,last.q)){clear();}
  last={q:{...q},t:g.tick,i};count++;
  if(certified){offer=proof=null;used=true;return null;}
  if(used)return null;
  if(proof?.seat===i&&proof.t===g.tick-1&&holds(proof.q,q)){
   const token=proof;used=true;offer=proof=null;return token;
  }
  offer=count>=5?last:null;
  return null;
 }
 function draft(g,i){return offer?.t===g.tick&&offer.i===i?offer:null;}
 function draw(g,i,visible,soles){
  const f=draft(g,i);
  if(!f||!visible||!acceptableSoles(soles))return null;
  proof={seat:i,t:f.t,q:f.q,soles};return proof;
 }
 return {step,clear,draft,draw};
}

