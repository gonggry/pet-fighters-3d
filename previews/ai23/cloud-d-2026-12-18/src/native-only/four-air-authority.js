
// Shared four-seat, read-only clock. An authoritative opposing launch owns
// hurt/HP and every stop. "Eligible" is only a motion route; an adapter
// must still prove its consecutive prior as a rendered authored pose.
const E=2e-7,eq=(a,b,e=E)=>Math.abs(a-b)<=e,clip=x=>Math.max(0,Math.min(1,x));
const events=new Set(["hit","block","break","counter","parry"]);
const live=new Set(["idle","guard","run","jump","hurt"]);
const sourceHeld=["x","y","vx","vy","hp","shield","left","len","act","id","dir","landed","run"];
const row=(g,slot)=>{const p=g.p[slot];return {tick:g.tick,round:g.round,x:p.x,y:p.y,vx:p.vx,vy:p.vy,hp:p.hp,left:p.left,len:p.len,shield:p.shield,
 id:p.id,team:p.team,dir:p.dir,landed:p.landed,act:p.act,run:p.run,freeze:g.freeze};};
export const fourAirEase=x=>{const u=clip(x);return u*u*u*(10+u*(-15+6*u));};

export function fourAirAuthority(slot,role){
 let prior=null,a=null,out=null,gap=null;
 function reset(){prior=a=out=gap=null;}
 function step(g,wasFrozen){
  if(g?.p.length!==4||g.phase!=="fight"||g.mode||g.boss||g.hazard||g.p[slot]?.id!==role||g.p[slot].hp<=0){reset();return null;}
  const p=prior,q=row(g,slot);
  if(p?.tick===q.tick)return out;
  prior=q;gap=null;
  if(!p||p.tick+1!==q.tick||q.round!==p.round){a=out=null;return null;}
  const impacts=g.fx.filter(e=>e.tick===q.tick&&e.t===slot&&events.has(e.kind));
  const why=(reason)=>{a=out=null;gap={reason,tick:q.tick};return null;};
  const mark=(phase)=>{
   const progress=phase==="rise"||phase==="fall"||phase==="apex"?
    clip(q.y/(a.maximum*.96)) : 0;
   return out={kind:"air-hit",phase,tick:q.tick,slot,role,at:a.at,landAt:a.land,age:a.age,landAge:a.landAge,dir:q.dir,x:q.x,y:q.y,
    vx:q.vx,vy:q.vy,hpBefore:a.hpBefore,hpAfter:a.hpAfter,amount:a.amount,sourceSlot:a.sourceSlot,sourceRole:a.sourceRole,
    side:a.side,actorAct:q.act,hitStop:a.freeze,authFreeze:q.freeze,authHurt:a.hurt,authLeft:q.left,authLanded:q.landed,
    ascentProgress:progress,shock:fourAirEase(a.age/4)*(1-fourAirEase((a.age-5)/10)),touchLoad:fourAirEase(a.landAge/2)*(1-fourAirEase((a.landAge-2)/6)),
    source:{...a.source},ageClock:"authority-after-unfreeze"};
  };
  if(impacts.length){
   const c=impacts[0],f=g.p[c.i],launch=q.act==="hurt"&&q.left===q.len&&(q.len===26||q.len===43)&&q.vy>=.075&&q.vy<=.133;
   if(!launch){if(a)return why("new independent nonlaunch impact");return out=null;}
   if(impacts.length!==1||!f||f.team===q.team||c.i===slot||!["hit","break"].includes(c.kind)||
      (c.kind==="break")!==(q.len===43)||!live.has(p.act)||p.dir!==q.dir||wasFrozen||p.freeze||
      p.y!==0||Math.abs(p.vy)>E||q.y!==0||p.landed||q.landed||Math.abs(p.vx)>.018||
      q.hp!==p.hp-c.n||c.n<5||c.n>23||q.freeze<3||q.freeze>9||
      Math.abs(q.x-p.x)>.055||Math.abs(q.vx)>.280||Math.abs(q.x)>5.65)return why("no supported genuine ground-to-air launch");
   if(c.kind==="break"&&(p.act!=="guard"||p.shield<=0||q.shield!==0))return why("not a true prelaunch broken guard");
   if(a)return why("new launch over active source requires independent take");
   // Seed14 showed authored teammate geometry intersects even in the
   // original ready lane. This narrow eligibility fence does not pretend
   // a full wide lane/camera remedy or write a collision offset.
   if(g.p.some((v,i)=>i!==slot&&v.team===q.team&&v.hp>0&&v.id===1-q.id&&Math.abs(v.x-q.x)<1.34&&Math.abs(v.y-q.y)<.83))
    return why("Two primary native teammate silhouettes are too close for the verified launch take");
   const initial=Math.max(.16,(q.vy*q.vy/(2*.012)+q.vy*.5));
   a={at:q.tick,freeze:q.freeze,hurt:q.len,age:0,land:null,landAge:0,source:p,maximum:initial,side:Math.sign(q.vx)||-q.dir,
    hpBefore:p.hp,hpAfter:q.hp,amount:c.n,sourceSlot:c.i,sourceRole:f.id};
   return mark("contact");
  }
  if(!a)return out=null;
  if(q.hp!==a.hpAfter||q.dir!==a.source.dir||q.round!==a.source.round)return why("unearned HP/facing changes");
  if(wasFrozen){
   if(!p.freeze||q.freeze!==p.freeze-1||!sourceHeld.every(k=>p[k]===q[k]))return why("non-atomic stopped authority");
   return mark(a.age?"paused": "held");
  }
  if(p.freeze||Math.abs(q.x-p.x)>.282||Math.abs(q.x)>5.65+E)return why("ground shift exceeded presentation envelope");
  a.age++;
  const incoming=a.land===null;
  if(incoming){
   const expectsY=Math.max(0,p.y+p.vy),expectsVy=expectsY>0?p.vy-.012:0;
   if(!eq(q.y,expectsY,.000015)||!eq(q.vy,expectsVy,.000015))return why("not stock gravity/real arrival");
   const inHurt=q.act==="hurt"&&q.len===a.hurt&&p.act==="hurt"&&q.left===p.left-1;
   const recovery=["idle","guard","jump"].includes(q.act)&&!q.left&&(p.act==="jump"||p.act==="hurt"&&p.left===1);
   if(!inHurt&&!recovery)return why("changed airborne act or injury timer");
   if(p.y>0&&p.vy<0&&q.y===0&&q.landed===7){a.land=q.tick;return mark("land");}
   if(q.y<=0||q.landed||q.y>1.95||a.age>44)return why("missing definite first foot contact");
   return mark(Math.abs(q.vy)<.014?"apex":q.vy>0?"rise":"fall");
  }
  a.landAge++;
  const hurt=q.act==="hurt"&&p.act==="hurt"&&q.len===a.hurt&&q.left===p.left-1&&q.left>0;
  const guardOrIdle=["guard","idle"].includes(q.act)&&!q.left&&(p.act==="hurt"&&p.left===1||["idle","guard"].includes(p.act));
  if(q.y!==0||q.run||!eq(q.vy,0)||!hurt&&!guardOrIdle||
     q.landed!==Math.max(0,p.landed-1)||Math.abs(q.x-p.x)>.075||Math.abs(q.vx-p.vx*.72)>.003)
     return why("corridor left actual stagger/landing/guard tail");
  if(!hurt&&!q.landed&&Math.abs(q.vx)<E&&a.landAge>=9){
   const done=mark("settled");a=null;return done;
  }
  if(a.landAge>48)return why("same pose exceeded bounded landing tail");
  return mark(guardOrIdle?"recover":"settle");
 }
 return {step,reset,get read(){return out;},get gap(){return gap;}};
}

