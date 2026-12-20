// An after-image of one real solo hit. No call to the reducer, no damage path, no timers.
export function createNiangaoImpact(){
 let run=null,attempt=-1,serial=-1,priorTick=-1,priorGuardHP=null,active=null;
 const finite=Number.isFinite,whole=Number.isSafeInteger;
 const eligible=s=>s?.petStyleTrial==='bridge-guard-pet-styles-v1'&&s.levelId==='windbell-crossing'&&
  s.status==='playing'&&s.players?.length===1&&s.players[0]?.id===4&&s.players[0].seat===0;
 function dismiss(){active=null;}
 function consume(s,events){
  if(run!==s||attempt!==s?.attempt){run=s;attempt=s?.attempt;serial=-1;priorTick=-1;priorGuardHP=null;dismiss();}
  if(!eligible(s)||!Array.isArray(events)||!whole(s.tick)||!whole(s.attempt)||s.attempt<1){dismiss();return false;}
  const p=s.players[0],guard=s.enemies?.find(e=>e?.key==='bridge-guard');
  const beforeHP=priorTick===s.tick-1?priorGuardHP:null;
  if(s.tick>priorTick){priorTick=s.tick;priorGuardHP=guard?.hp??null;}
  if(p.act==='hurt'||p.act==='ko'||events.some(e=>e?.kind==='retry'||e?.kind==='defeat')){dismiss();return false;}
  if(!guard||p.act!=='hit'||p.petMove!=='niangao-sweep'||p.chain!==1||!p.grounded||p.age!==10||p.len!==25||
     (p.facing!==1&&p.facing!==-1)||![p.x,p.y,guard.x,guard.y].every(finite))return false;
  const gap=(guard.x-p.x)*p.facing;
  if(gap<0||gap>142||Math.abs(guard.y-p.y)>51)return false;
  const e=events.find(e=>e?.kind==='heroStrike'&&e.outcome==='hit'&&e.moveId==='niangao-sweep'&&
   e.target==='bridge-guard'&&e.seat===0&&e.levelId===s.levelId&&e.attempt===s.attempt&&e.tick===s.tick&&
   whole(e.seq)&&e.seq>serial&&e.seq>0&&e.seq<=s.serial&&whole(e.damage)&&e.damage>0&&e.damage<=18&&
   whole(e.hpAfter)&&e.hpAfter===guard.hp&&e.hpAfter>=0&&e.hpAfter+e.damage===beforeHP&&beforeHP<=guard.maxHp);
  if(!e)return false;
  serial=e.seq;
  active=Object.freeze({heroX:p.x,heroY:p.y,targetX:guard.x,targetY:guard.y,facing:p.facing,tick:s.tick});
  return true;
 }
 function sample(s,mode){
  if(mode!=='running'||!active||s!==run||s.attempt!==attempt||!eligible(s)||s.players[0].act==='hurt'||s.players[0].act==='ko')return null;
  const age=s.tick-active.tick;
  return whole(age)&&age>=0&&age<7?Object.freeze({...active,age}):null;
 }
 return Object.freeze({consume,sample,dismiss});
}
