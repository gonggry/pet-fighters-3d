// Independent fictional 2.5D encounter, fixed 60 Hz. No routing, renderer, storage, inventory, score, or RNG.
const pair=(lo,hi)=>Object.freeze([lo,hi]);
const box=(id,kind,x,lo,hi,facing)=>Object.freeze({id,kind,x,y:55,stand:pair(lo,hi),facing});
const threat=(id,shape,min,max,trigger,resetX,lead)=>Object.freeze({id,shape,min,max,trigger,resetX,lead});
const rails=Object.freeze([
 box('strip-latch','latch',60,24,36,1),
 box('fold-latch','latch',102,120,138,-1)
]);
const ramps=Object.freeze([box('ramp-latch','latch',-144,-132,-102,-1)]);
const links=Object.freeze([
 box('west-tether','tether',78,42,66,1),
 box('east-tether','tether',204,168,192,1)
]);
const cores=Object.freeze([
 box('lamp-core-west','core',156,120,144,1),
 box('lamp-core-east','core',156,168,192,-1)
]);
const shortThreats=Object.freeze([
 threat('short-strip','bar',42,60,12,12,48),
 threat('short-fold','corner',84,114,78,72,48)
]);
const bossThreats=Object.freeze([
 threat('kite-wing-west','wing',102,114,96,84,54),
 threat('kite-wing-east','wing',198,216,174,162,54)
]);
export const PAPER_LANTERN_FORK=Object.freeze({
 stageId:'paper-lantern-fork',title:'纸灯岔桥',hz:60,width:940,height:414,floor:313,
 bounds:Object.freeze({fork:pair(-36,36),shortcut:pair(0,174),detour:pair(-360,0),boss:pair(0,228)}),
 forkX:0,shortcutExitX:174,detourExitX:-360,arenaStartX:24,exitX:228,
 moveSpeed:6,attackActiveAt:6,attackLock:17,hurtTicks:18,hazardActiveTicks:10,hazardResetTicks:24,maxHp:3,
 boss:Object.freeze({id:'fold-lamp-kite',name:'折灯鹞',x:156,y:55,maxHp:2}),
 targets:Object.freeze({shortcut:rails,detour:ramps,tethers:links,cores}),
 threats:Object.freeze({shortcut:shortThreats,boss:bossThreats})
});
const L=PAPER_LANTERN_FORK;
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
const inside=(x,lo,hi)=>lo<=x&&x<=hi;
const frozenResult=(frame,events=[])=>Object.freeze({frame,events:Object.freeze(events)});

/** The input adapter has already reduced attack to one short edge. This is not a held-key API. */
export function createPaperLanternFork({roleId=0}={}){
 if(!Number.isInteger(roleId)||roleId<0||roleId>7)throw new RangeError('Expected one original role 0–7');
 let s;
 const pristine=attempt=>({
  attempt,tick:0,seq:0,phase:'fork',scene:'fork',route:null,paused:false,x:L.forkX,facing:1,lastMove:0,
  hp:L.maxHp,clearedLatches:0,bossHp:L.boss.maxHp,coreOpen:false,
  attack:null,hurtUntil:0,needsRelease:false,warning:null,warningAfter:0
 });
 s=pristine(1);
 const terminal=()=>s.phase==='failed'||s.phase==='cleared';
 const round=()=>L.boss.maxHp-s.bossHp;
 const target=()=>s.phase==='shortcut'?rails[s.clearedLatches]??null:
  s.phase==='detour'?ramps[s.clearedLatches]??null:
  s.phase==='boss'?(s.coreOpen?cores[round()]:links[round()]):null;
 const hazard=()=>s.phase==='shortcut'?shortThreats[s.clearedLatches]??null:
  s.phase==='boss'?bossThreats[round()]??null:null;
 const hurting=()=>s.tick<s.hurtUntil;
 const fits=t=>t!==null&&s.facing===t.facing&&inside(s.x,...t.stand);
 const isReady=()=>!s.paused&&!terminal()&&!s.attack&&!hurting()&&!s.needsRelease&&fits(target());
 function snapshot(){
  const w=s.warning,b=s.scene==='boss'?Object.freeze({
   ...L.boss,hp:s.bossHp,round:Math.min(L.boss.maxHp,round()+1),coreOpen:s.coreOpen,alive:s.bossHp>0
  }):null;
  const act=terminal()?(s.phase==='failed'?'ko':'idle'):hurting()?'hurt':s.attack?'hit':s.lastMove?'run':'idle';
  return Object.freeze({
   stageId:L.stageId,roleId,attempt:s.attempt,tick:s.tick,seq:s.seq,scene:s.scene,phase:s.phase,route:s.route,paused:s.paused,
   x:s.x,y:0,grounded:true,facing:s.facing,hp:s.hp,maxHp:L.maxHp,bossHp:b?.hp??null,boss:b,
   target:target(),canAttack:isReady(),warning:w?Object.freeze({
    id:w.id,shape:w.shape,min:w.min,max:w.max,phase:s.tick<w.due?'warning':'active',due:w.due
   }):null,
   needsRelease:s.needsRelease,act,attackAge:s.attack?s.tick-s.attack.started:null,
   exitOpen:s.phase==='exit'||s.phase==='cleared',exitX:L.exitX
  });
 }
 function emit(events,kind,extra={}){
  events.push(Object.freeze({kind,stageId:L.stageId,attempt:s.attempt,tick:s.tick,seq:++s.seq,...extra}));
 }
 const clearWarning=()=>{s.warning=null;s.warningAfter=0;};
 function choose(move,events){
  s.route=move===1?'shortcut':'detour';s.phase=s.scene=s.route;
  emit(events,'paperRouteChosen',{route:s.route,x:s.x});
 }
 function travel(move){
  const source=L.bounds[s.scene];
  // Until the real latch has been struck, the visible shutter is a hard stop.
  const min=s.phase==='detour'&&s.clearedLatches===0?-150:source[0];
  const max=s.phase==='shortcut'&&s.clearedLatches<2?[60,144][s.clearedLatches]:source[1];
  s.x=clamp(s.x+move*L.moveSpeed,min,max);
  if(move)s.facing=move;
 }
 function enterBoss(events){
  s.phase=s.scene='boss';s.x=L.arenaStartX;s.lastMove=0;s.facing=1;s.attack=null;s.needsRelease=false;
  clearWarning();
  emit(events,'paperBossEntered',{route:s.route,x:s.x,hp:s.hp,bossHp:s.bossHp});
 }
 function strike(events,move){
  const current=target(),ticket=s.attack;
  const success=move===0&&current!==null&&ticket.target===current.id&&fits(current);
  emit(events,'paperStrike',{targetId:success?current.id:null,targetKind:success?current.kind:null,
   outcome:success?'hit':'miss',x:s.x,damage:success&&current.kind==='core'?1:0,activeAt:L.attackActiveAt});
  if(!success)return;
  switch(current.kind){
   case 'latch':
    s.clearedLatches++;clearWarning();
    emit(events,'paperLatchCut',{latchId:current.id,x:current.x,route:s.route});
    break;
   case 'tether':
    s.coreOpen=true; // No global vulnerability countdown; the struck tether keeps the cover open.
    emit(events,'paperTetherCut',{tetherId:current.id,x:current.x,round:round()+1});
    break;
   case 'core':{
    const beaten=round()+1;
    s.bossHp--;s.coreOpen=false;clearWarning();
    emit(events,'paperBossHit',{bossId:L.boss.id,coreId:current.id,bossHp:s.bossHp,damage:1,round:beaten,x:current.x});
    if(s.bossHp===0){
     s.phase='exit';
     emit(events,'paperBossDown',{bossId:L.boss.id,exitX:L.exitX});
    }
    break;
   }
  }
 }
 function hazardStep(events){
  const h=hazard();
  if(!h){clearWarning();return;}
  if(s.warning&&s.tick>=s.warning.due+L.hazardActiveTicks){
   s.warning=null;s.warningAfter=s.tick+L.hazardResetTicks;
  }
  if(!s.warning&&!s.needsRelease&&!hurting()&&s.tick>=s.warningAfter&&s.x>=h.trigger){
   s.warning={...h,due:s.tick+h.lead,spent:false};
   emit(events,'paperWarning',{hazardId:h.id,shape:h.shape,min:h.min,max:h.max,due:s.warning.due});
  }
  const w=s.warning;
  if(!w||w.spent||s.tick<w.due||!inside(s.x,w.min,w.max)||hurting())return;
  w.spent=true;
  const fromX=s.x;
  s.hp--;s.x=w.resetX;s.lastMove=0;s.attack=null;s.needsRelease=true;s.hurtUntil=s.tick+L.hurtTicks;
  emit(events,'paperHazardHit',{hazardId:w.id,shape:w.shape,fromX,resetX:s.x,hp:s.hp,damage:1});
  if(s.hp===0){
   s.phase='failed';clearWarning();
   emit(events,'paperForkFailed',{hazardId:w.id,route:s.route,x:s.x});
  }
 }
 function step(input){
  if(s.paused||terminal())return frozenResult(snapshot());
  const events=[],requested=input?.move,move=requested===1||requested===-1?requested:0;
  const press=input?.attack===true;
  s.tick++;s.lastMove=0;
  if(s.attack&&s.tick-s.attack.started>=L.attackLock)s.attack=null;
  if(s.phase==='fork'){
   if(move){choose(move,events);travel(move);s.lastMove=move;}
   return frozenResult(snapshot(),events);
  }
  if(hurting()){hazardStep(events);return frozenResult(snapshot(),events);}
  if(s.needsRelease){
   if(move===0)s.needsRelease=false;
   hazardStep(events);
   return frozenResult(snapshot(),events); // Re-arm only; no inherited hit or travel from the stagger.
  }
  if(s.phase!=='exit'&&press&&!s.attack){
   const cur=target();
   s.attack={started:s.tick,target:move===0&&fits(cur)?cur.id:null};
  }
  if(move){travel(move);s.lastMove=move;}
  if(s.attack&&s.tick-s.attack.started===L.attackActiveAt)strike(events,move);
  hazardStep(events);
  const shortDone=s.phase==='shortcut'&&s.clearedLatches===2&&s.x===L.shortcutExitX;
  const longDone=s.phase==='detour'&&s.clearedLatches===1&&s.x===L.detourExitX;
  if(shortDone||longDone)enterBoss(events);
  if(s.phase==='exit'&&s.x===L.exitX){
   s.phase='cleared';s.lastMove=0;s.attack=null;
   emit(events,'paperForkCleared',{route:s.route,exitX:s.x,grounded:true});
  }
  return frozenResult(snapshot(),events);
 }
 return Object.freeze({stageId:L.stageId,roleId,
  get attempt(){return s.attempt;},step,snapshot,
  pause(){if(!terminal())s.paused=true;return snapshot();},
  resume(){if(!terminal())s.paused=false;return snapshot();},
  restart(){
   if(s.attempt>=Number.MAX_SAFE_INTEGER)throw new RangeError('Attempt exhausted');
   s=pristine(s.attempt+1);return snapshot();
  }
 });
}
