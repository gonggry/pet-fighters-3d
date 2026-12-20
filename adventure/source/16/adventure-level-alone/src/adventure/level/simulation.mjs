import { K, LEVEL } from "./layout.mjs";
export { HZ, K, LEVEL, ORIGINAL_AI21 } from "./layout.mjs";

const clamp = (x, low, high) => Math.max(low, Math.min(high, x));
const sign = (x, fallback = 1) => Math.sign(x) || fallback;
const action = (actor, act, len = 0) => {
  if (actor.act !== act || len > 0) { actor.act = act; actor.age = 0; actor.len = len; }
};
const actor = (id, x, hp, facing) => ({
  id, x, y:0, vx:0, vy:0, facing, act:"idle", age:0, len:0,
  grounded:true, landed:0, run:0, gait:0, travel:0, chain:0,
  hp, maxHp:hp,
});
const hero = (id, x) => ({...actor(id,x,LEVEL.heroHP,1), seat:0, dashCooldown:0});
const enemy = (key,id,x,hp) => ({
  ...actor(id,x,hp,-1), key, active:key === "bridge-guard",
  mode:"idle", until:0, phase:1, pattern:0, cast:null,
});
const actors = () => [
  enemy("bridge-guard",5,LEVEL.guardX,LEVEL.guardHP),
  enemy("bell-warden",2,LEVEL.bossX,LEVEL.bossHP),
];

export function createLevel({heroId=0}={}) {
  if(!Number.isInteger(heroId)||heroId<0||heroId>7) throw new RangeError("heroId must be an original ai21 role ID, 0–7");
  return {
    version:1, levelId:LEVEL.id, tick:0, attempt:1, serial:0, castSerial:0, status:"playing",
    lastMask:0, gateOpen:false, arenaEntered:false,
    checkpoint:{id:"entry", x:LEVEL.spawnX},
    players:[hero(heroId,LEVEL.spawnX)], enemies:actors(),
  };
}
const fire = (s, out, kind, detail={}) =>
  out.push({kind,levelId:s.levelId,tick:s.tick,attempt:s.attempt,seq:++s.serial,...detail});
const ground = (x, height) => LEVEL.terrain.some(t=>x>=t.left && x<=t.right && height===t.top);

// This is the only retry path. It keeps the event identity and the reached checkpoint.
function retry(s, out) {
  s.attempt++;
  s.status="playing";
  s.gateOpen=s.checkpoint.id==="lantern";
  s.arenaEntered=false;
  s.players[0]=hero(s.players[0].id,s.checkpoint.x);
  s.enemies=actors();
  if(s.gateOpen){
    const guard=s.enemies[0];
    guard.hp=0; guard.active=false; guard.mode="defeated"; action(guard,"ko");
  }
  fire(s,out,"retry",{checkpoint:s.checkpoint.id});
}
function defeat(s, out, cause) {
  const p=s.players[0];
  p.hp=0; p.vx=0; p.vy=0; action(p,"ko");
  s.status="defeat";
  fire(s,out,"defeat",{cause,checkpoint:s.checkpoint.id});
}
function pinBodies(s,p,x) {
  if(p.y>35) return x;
  for(const e of s.enemies){
    if(!e.active || !e.hp) continue;
    if(p.x<e.x && x>e.x-36) x=e.x-36;
    else if(p.x>=e.x && x<e.x+36) x=e.x+36;
  }
  return x;
}
function heroTick(s,mask,edge,out) {
  const p=s.players[0];
  const dir=Number(!!(mask&K.right))-Number(!!(mask&K.left));
  p.run=dir;
  p.age++;
  if(p.landed) p.landed--;
  if(p.dashCooldown) p.dashCooldown--;
  if(p.len && p.age>=p.len){action(p,"idle"); p.chain=0;}
  let locked=p.act==="dash"||p.act==="hurt"||p.act==="hit";
  const jump=!locked&&p.grounded&&(edge&K.jump);
  if(jump){p.vy=16; p.grounded=false; fire(s,out,"jump",{seat:p.seat});}
  if(!locked){
    if(dir) p.facing=dir;
    if((edge&K.dash)&&!p.dashCooldown){
      action(p,"dash",12);p.dashCooldown=38;locked=true;
    }else if(p.grounded&&(mask&K.guard)){
      action(p,"guard");
    }else if(mask&K.hit){
      action(p,"hit",17);p.chain=1;locked=true;
    }else action(p,p.grounded?(dir?"run":"idle"):"jump");
  }
  p.vx=p.act==="dash"?p.facing*10:p.act==="hurt"?0:p.act==="guard"?dir*2:p.act==="hit"?dir*3:dir*6;
  const wasX=p.x;
  const minimum=s.arenaEntered&&s.enemies[1].hp>0?LEVEL.arenaStart-27:0;
  const maximum=!s.gateOpen?LEVEL.gateX-12:LEVEL.length;
  p.x=clamp(pinBodies(s,p,p.x+p.vx),minimum,maximum);
  p.vx=p.x-wasX;
  if(!p.grounded || !ground(p.x,p.y)){
    let wasY=p.y;
    p.grounded=false;
    p.vy=Math.max(-21,p.vy-1);
    p.y+=p.vy;
    const landing=p.vy<=0 && LEVEL.terrain.find(t=>p.x>=t.left && p.x<=t.right && wasY>=t.top && p.y<=t.top);
    if(landing){
      p.y=landing.top;p.vy=0;p.grounded=true;p.landed=7;
      if(p.act==="jump") action(p,dir?"run":"idle");
      fire(s,out,"land",{seat:p.seat});
    }
  }
  p.gait=p.grounded&&p.act==="run"&&dir*p.vx>0?1:0;
  if(p.gait) p.travel+=p.vx*p.facing;
  if(p.y< -112){defeat(s,out,"pit"); return;}
  if(p.act!=="hit") return;
  if(p.age===2) fire(s,out,"swish",{seat:p.seat});
  if(p.age!==6) return;
  const e=s.enemies.find(a=>a.active&&a.hp&&(a.x-p.x)*p.facing>=0&&Math.abs(a.x-p.x)<=107&&Math.abs(a.y-p.y)<=51);
  if(!e||e.mode!=="recover"){
    fire(s,out,"heroStrike",{seat:p.seat,outcome:e?"armored":"miss",target:e?.key??null});
    return;
  }
  const damage=Math.min(e.hp,LEVEL.cutDamage);
  e.hp-=damage;
  fire(s,out,"heroStrike",{seat:p.seat,outcome:"hit",target:e.key,damage,hpAfter:e.hp});
  if(!e.hp){
    e.cast=null; e.mode="defeated"; e.active=false; action(e,"ko");
    fire(s,out,"enemyDefeated",{target:e.key});
    if(e.key==="bridge-guard"){s.gateOpen=true;fire(s,out,"barrierOpen",{id:"bridge"});}
    return;
  }
  action(e,"hurt");
  if(e.key==="bell-warden"&&e.phase===1&&e.hp*2<=e.maxHp){
    e.phase=2;e.pattern=0;e.cast=null;e.mode="phase-shift";e.until=s.tick+24;
    fire(s,out,"bossPhase",{target:e.key,phase:2});
  }
}
function beginTell(s,e,p,out) {
  const move=e.key==="bridge-guard"?"tap":e.phase===1?"palm":(e.pattern++%2===0?"echo":"palm");
  const spec=LEVEL.moves[move];
  const dir=sign(p.x-e.x,e.facing);
  const other=e.x+dir*spec.reach;
  const zone=move==="echo"?{left:e.x-spec.reach,right:e.x+spec.reach,ceiling:spec.ceiling}:
    {left:Math.min(e.x,other),right:Math.max(e.x,other),ceiling:spec.ceiling};
  e.facing=dir;
  e.mode="windup"; e.until=s.tick+spec.tell; action(e,"guard");
  e.cast={id:++s.castSerial,move,starts:s.tick,due:e.until,zone,guardable:spec.guardable};
  fire(s,out,"telegraph",{castId:e.cast.id,source:e.key,move,phase:e.phase,due:e.until,zone:{...zone},guardable:spec.guardable});
}
function resolve(s,e,p,out) {
  const cast=e.cast, spec=LEVEL.moves[cast.move];
  const inside=p.x>=cast.zone.left&&p.x<=cast.zone.right&&p.y>=0;
  let outcome=inside?(p.y>cast.zone.ceiling?"evaded":"hit"):"miss";
  if(outcome==="hit"&&cast.guardable&&p.act==="guard"&&p.facing===sign(e.x-p.x,p.facing)) outcome="blocked";
  if(outcome==="hit"){
    p.hp=Math.max(0,p.hp-spec.damage);
    p.chain=0;action(p,"hurt",14);
  }
  fire(s,out,"strike",{castId:cast.id,source:e.key,move:cast.move,outcome,hpAfter:p.hp});
  e.cast=null;e.mode="recover";e.until=s.tick+spec.recovery;action(e,"hit",17);e.chain=1;
  if(!p.hp) defeat(s,out,"hit");
}
function enemyTick(s,e,p,out) {
  if(!e.active||!e.hp) return;
  e.age++;e.vx=0;e.run=0;e.gait=0;
  if(e.mode==="windup"){
    if(s.tick>=e.until) resolve(s,e,p,out);
    return;
  }
  if(e.mode==="recover"||e.mode==="phase-shift"){
    if(s.tick<e.until){
      if(e.act==="hit"&&e.age>=e.len){action(e,"idle");e.chain=0;}
      return;
    }
    e.mode="idle";e.chain=0;
  }
  const dist=Math.abs(p.x-e.x);
  e.facing=sign(p.x-e.x,e.facing);
  const max=e.key==="bridge-guard"?235:405, range=e.key==="bridge-guard"?95:121;
  if(dist<=range){beginTell(s,e,p,out); return;}
  if(dist>max){e.run=0;e.gait=0;action(e,"idle"); return;}
  const minX=e.key==="bridge-guard"?145:LEVEL.arenaStart+60;
  const maxX=e.key==="bridge-guard"?LEVEL.gateX-35:LEVEL.exitX-54;
  const was=e.x;
  e.x=clamp(e.x+e.facing*3,minX,maxX);
  e.vx=e.x-was;e.run=sign(e.vx,0);e.gait=e.vx?1:0;e.travel+=Math.abs(e.vx);
  action(e,e.vx?"run":"idle");
}

// Advances only the caller-owned adventure state. Returns a fresh batch for this tick.
export function stepLevel(s,input=0) {
  if(s.status==="cleared") return [];
  const mask=Number.isInteger(input)&&input>=0&&input<=511 ? input&63 : 0;
  const edge=mask&~s.lastMask;
  s.lastMask=mask;s.tick++;
  const out=[];
  if(s.status==="defeat"){
    if(edge&K.jump) retry(s,out);
    return out;
  }
  heroTick(s,mask,edge,out);
  if(s.status!=="playing") return out;
  const p=s.players[0];
  if(s.gateOpen&&p.grounded&&p.x>=LEVEL.checkpointX&&s.checkpoint.id==="entry"){
    s.checkpoint={id:"lantern",x:LEVEL.checkpointX};
    p.hp=p.maxHp;
    fire(s,out,"checkpoint",{id:s.checkpoint.id});
  }
  if(p.x>=LEVEL.arenaStart&&!s.arenaEntered){
    s.arenaEntered=true;s.enemies[1].active=true;
    fire(s,out,"bossPhase",{target:s.enemies[1].key,phase:1});
  }
  for(const e of s.enemies){
    if(s.status!=="playing") break;
    enemyTick(s,e,p,out);
  }
  if(s.status==="playing"&&s.enemies[1].hp===0&&p.x>=LEVEL.exitX){
    s.status="cleared";
    fire(s,out,"cleared");
  }
  return out;
}
