// An opt-in, per-instance presentation gate. No game, AI or collision writes.
const EPS=2e-7, stance=q=>q&&q.id===1&&q.act==="idle"&&q.hp===100&&Math.abs(q.dir)===1&&
  Math.abs(q.y)<EPS&&Math.abs(q.vx)<EPS&&Math.abs(q.vy)<EPS&&!q.run&&!q.landed&&!q.left&&!q.freeze;
const aligned=(a,b)=>a.id===b.id&&a.dir===b.dir&&Math.abs(a.x-b.x)<EPS&&a.hp===b.hp;
const context=(g,seat)=>g?.p.length===4&&g.round===1&&g.p[seat]?.id===1&&!g.mode&&!g.hazard&&!g.drill&&!g.boss&&!g.freeze;

export function acceptableSoles(soles){
 if(!soles||!soles.ir||!soles.il)return false;
 const {il,ir}=soles;
 const foot=x=>Number.isInteger(x.near)&&x.near>=8&&
  Number.isFinite(x.minimum)&&x.minimum>=-.008&&x.minimum<=.010&&
  Number.isFinite(x.ankleRailError)&&x.ankleRailError<=.003;
 return foot(il)&&foot(ir)&&Number.isFinite(soles.anchorSpread)&&soles.anchorSpread>.24;
}

export function readyBootstrap(){
 let previous=null,record=null,proof=null,done=false,count=0;
 function reset(){previous=record=proof=null;done=false;count=0;}
 function observe(g,q,seat){
  if(done)return null;
  if(!context(g,seat)||!stance(q)){done=true;return null;}
  if(q.phase==="ready"){
   count=previous&&q.tick===previous.tick+1&&aligned(q,previous)?count+1:1;
   if(count===1)proof=null;
   previous={...q};
   record=count>=3&&g.wait>=1&&g.wait<=6?{...q,actualTick:g.tick,seat,count}:null;
   return null;
  }
  // At most the first real fight/idle tick; never re-enter at a later run, KO,
  // hurt, restart same round or newly opened old-body alternate path.
  done=true;
  if(q.phase!=="fight"||!previous||q.tick!==previous.tick+1||!aligned(previous,q)||
    !proof||proof.seat!==seat||q.tick-proof.tick<1||q.tick-proof.tick>4)return null;
  return proof;
 }
 function draft(g,seat){
  return !done&&context(g,seat)&&g.phase==="ready"&&record?.actualTick===g.tick&&record.seat===seat?record:null;
 }
 function actual(g,seat,drawnAndVisible,soles){
  const frame=draft(g,seat);
  if(!drawnAndVisible||!frame||!acceptableSoles(soles))return null;
  proof={tick:frame.tick,actualTick:frame.actualTick,x:frame.x,dir:frame.dir,seat,soles};
  return proof;
 }
 return {reset,observe,draft,actual};
}
