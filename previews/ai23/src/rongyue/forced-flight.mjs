/**
 * One local, observed route: a standing, already visible Rongyue is launched
 * by the opponent and recovers in the same facing without a second hit.
 * Coordinates/state remain owned by the original game and painter.
 */
import {rails} from "./contact-plan.mjs";
import {HOLD_FRAME,RABBIT_ID,yaw} from "./pose.mjs";
const E=2e-7,sides=["L","R"],clip=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
const ease=x=>{const u=clip(x);return u*u*u*(10+u*(-15+6*u));};
const zero=()=>({x:0,y:0,z:0,roll:0,rhythm:0});
const shape=(x,z,lift,pitch,stance,since=null)=>({x,z,clearance:lift,pitch,stance,since});
const LEFT_EDGE=-5.65;
const stand=q=>q&&q.id===RABBIT_ID&&q.phase==="fight"&&q.hp>0&&q.y<E&&Math.abs(q.vy)<E&&!q.run&&!q.landed;
export function forcedFlight(overrides={}){
 const param={landingFrame:31.8,airFrame:24.1,riseFrames:9.5,tuckLead:.031,tuckRear:.042,airBodyDown:.012,toe:.054,out:.23,...overrides};
 let r=null;
 const stop=()=>{r=null;return null;};
 const nose=(q,mode,body,feet,hand,travel)=>{
  const phase=r.land===null?(q.y>E?(q.vy>0?"rise":"fall"):"start"):"ground";
  const age=r.age,shock=r.power*(age<3?.16+.84*ease(age/3):1-ease((age-3)/8.5));
  return {mode,frame:r.frame,tick:q.tick,phase,age,shock,travel,rawY:q.y,rawVy:q.vy,hitAt:r.t,
   contact:{active:true,reason:mode,feet,hasContact:sides.some(k=>feet[k].stance),baseX:q.x,body,
    travel,footTrackGap:feet.L.x-feet.R.x,swing:null,yaw:yaw(q.dir),tick:q.tick},hand};
 };
 function start(q,prior,{visible,contact,frame}={},ev){
  // Left-side launch at the recorded near-wall start. Do not extrapolate
  // mirroring or accept an already pinned/different impact. The physics
  // clamps to the left edge; the observer only checks and follows it.
  const nearLeft=!!q&&!!prior&&q.dir===1&&prior.dir===1&&prior.act==="idle"&&
    q.x>=-5.01&&q.x<=-4.91&&Math.abs(q.x-prior.x)<.0005&&Math.abs(prior.vx)<E&&
    q.vx>=-.266&&q.vx<=-.254&&q.vy>=.125&&q.vy<=.130&&
    ev?.n>=17&&ev.n<=21&&frame>=1&&frame<2&&
    contact?.feet&&sides.every(k=>{
      const f=contact.feet[k],rail=rails(1)[k];
      return f?.stance&&Math.abs(f.x-q.x-rail.x)<.014&&Math.abs(f.z-rail.z)<.014;
    });
  if(r||!visible||!stand(prior)||!q||q.phase!=="fight"||q.hp<=0||
    !["idle","guard"].includes(prior.act)||!contact||!contact.hasContact||
    q.tick!==prior.tick+1||q.dir!==prior.dir||Math.abs(q.x-prior.x)>.062||
    !ev||ev.kind!=="hit"||ev.n<5||ev.n>24||q.hp!==prior.hp-ev.n||
    q.act!=="hurt"||q.len!==26||q.left!==26||q.y>E||q.vy<.080||q.vy>.1305||
    Math.abs(q.vx)>.269||!q.freeze||(!nearLeft&&Math.abs(q.x)>=4.62)||
    sides.some(k=>!contact.feet[k].stance||contact.feet[k].clearance>E||Math.abs(contact.feet[k].pitch)>.04))
    return null;
  const dir=Math.sign(q.vx)||-q.dir,power=clip(.74+ev.n*.0105,.79,.98);
  const fs=Object.fromEntries(sides.map(k=>[k,{...contact.feet[k],x:contact.feet[k].x+q.x-prior.x}]));
  r={q,dir,power,t:q.tick,age:0,frame,from:frame,feet:fs,sourceX:q.x,
    base:rails(q.dir),startBody:Object.fromEntries(Object.keys(zero()).map(k=>[k,contact.body[k]||0])),
    landedFeet:null,land:null,peak:0,unlock:null,nearLeft};
  return nose(q,"lift-impact",{...r.startBody,react:{expr:power*.16,stress:power*.16,force:dir}},
    fs,null,q.x-prior.x);
 }
 function advance(q,ordinaryBlock=null){
  if(!r||!q)return stop();
  const p=r.q,delta=q.x-p.x,firstLand=r.land===null&&p.y>E&&q.y<E&&q.landed===7&&p.vy<0;
  if(q.tick!==p.tick+1||q.phase!=="fight"||q.id!==RABBIT_ID||q.hp!==p.hp||
     q.dir!==p.dir||q.hp<=0||!Number.isFinite(q.y+q.vy+q.vx+delta)||
     Math.abs(delta)>.280||q.y>1.92||Math.abs(q.x)>(r.brace||r.nearLeft?5.65:5.60)||
     (r.nearLeft&&(q.x<LEFT_EDGE||q.x>-4.91||
       (r.land===null&&(delta>E||Math.abs(q.x-Math.max(LEFT_EDGE,p.x+p.vx))>.002||
       Math.abs(q.vx-p.vx*.72)>.002))||
       (r.land!==null&&Math.abs(delta)>.015)))||
     ((r.land===null||q.act==="hurt")&&q.act!=="hurt")||
     (q.act==="hurt"&&(q.len!==26||q.left!==p.left-1))||
     (r.land!==null&&!(q.act==="hurt"||["guard","idle"].includes(q.act)&&!q.run&&!q.left))||
     (r.land!==null&&q.y>E)||r.age>105||
     (q.freeze&&!(ordinaryBlock&&r.land!==null&&q.act==="guard"&&q.shield>0&&Math.abs(q.vx)<.066)))return stop();
  r.q=q;r.age++;
  if(r.land===null&&!firstLand){
   if(q.y<E)return stop();
   r.peak=Math.max(r.peak,q.y);
   const fled=ease(r.age/param.riseFrames),height=ease(q.y/.59),envelope=fled*height;
   const fall=q.vy<0?ease(1-q.y/.55):0;
   const phase=q.vy>0?"lift-rise":q.y>=r.peak-.021?"lift-float":"lift-descent";
   const lead=r.dir*(r.base.L.x-r.base.R.x)>0?"L":"R";
   const feet={};
   for(const k of sides){
      const f=r.feet[k],base=r.base[k],s=k===lead?1:-1;
      const x=lerp(f.x-r.sourceX-base.x,(-r.dir*.014*s)*envelope,fled);
      feet[k]=shape(q.x+base.x+x,lerp(f.z,base.z,fled),
        lerp(f.clearance,(k===lead?param.tuckLead:param.tuckRear)*envelope,fled),
        lerp(f.pitch,(-r.dir*param.toe*s)*envelope,fled),false);
   }
   const stress=r.power*(r.age<3?.16+.84*ease(r.age/3):1-ease((r.age-3)/12));
   const expr=r.power*(r.age<2?.16+.84*ease(r.age/2):1-ease((r.age-2)/8.5));
   const wanted={x:-r.dir*envelope*.022,y:-envelope*param.airBodyDown,z:0,roll:-r.dir*envelope*.105,
    rhythm:r.dir*.58*envelope};
   const body=Object.fromEntries(Object.entries(wanted).map(([k,v])=>[k,lerp(r.startBody[k],v,fled)]));
   body.react={stress,expr,force:r.dir};body.kneeOut=param.out*envelope;
   const mold=lerp(r.from,param.airFrame,fled);
   r.frame=lerp(mold,param.landingFrame,fall);
   return nose(q,phase,body,feet,null,delta);
  }
  if(firstLand){
   r.land=q.tick;r.landedFeet=Object.fromEntries(sides.map(k=>[k,shape(q.x+r.base[k].x,r.base[k].z,0,0,true,q.tick)]));
  }
  if(r.land===null)return stop();
  const age=q.tick-r.land;
  if(q.act!=="hurt"&&r.unlock===null)r.unlock=q.tick;
  const b=age<10?Math.sin(age*Math.PI/10)**2:0;
  const inertia=1-ease(age/9);
  const body={x:-r.dir*b*.013,y:-.010*inertia-b*.024,
    z:0,roll:-r.dir*.031*inertia,rhythm:r.dir*.24*inertia};
  const end=q.act==="guard"?HOLD_FRAME:q.act==="idle"?1:31.8;
  r.frame+=clip(end-r.frame,-1.25,1.25);

  // Passive corner pressure is not voluntary travel. A dash can separate
  // actor roots by ~0.09 m/step after touch-down without a run command.
  // Do not pin both soles to the original landing point and then overstretch.
  // Take a short outward catch step, gather the other boot, then recenter
  // if the opponent stopped pushing early. No game or painter state is moved.
  const sign = Math.sign(delta);
  if(!r.brace&&age>0&&age<=6&&Math.abs(q.x)>5.01&&q.dir===1&&sign===-q.dir&&
     Math.abs(delta)>.052&&Math.abs(delta)<.109&&Math.abs(q.vx)<.003&&!q.run&&q.x*sign>0){
   const lead=sign*(r.base.L.x-r.base.R.x)>0?"L":"R";
   r.brace={lead,sign,elapsed:0,swing:null};
  }
  if(r.brace){
   const a=r.brace;a.elapsed++;
   if(Math.abs(delta)>.112||a.sign*delta<-.018||Math.abs(q.vx)>.066)return stop();
   // An outward-moving first foot opens the stance. Register each new
   // world-space contact separately; only move the foot that has lifted.
   const lead=a.lead,rear=lead==="L"?"R":"L";
   const gap=k=>q.x+r.base[k].x-r.landedFeet[k].x;
   if(!a.swing){
     const first=a.elapsed===1;
     const k=first?lead:[rear,lead].sort((k,j)=>Math.abs(gap(j))-Math.abs(gap(k)))[0];
     if(first||Math.abs(gap(k))>.005){
       a.swing={k,age:0,span:first?3:Math.abs(gap(k))>.24?6:5,first,from:r.landedFeet[k].x};
     }
   }
   let strength=0;
   if(a.swing){
    const s=a.swing,k=s.k;
    const t=++s.age/s.span;
    const forecast=s.first?clip(delta*2.65,-.241,.241):0;
    const aim=clip(q.x+forecast,-5.65,5.65)+r.base[k].x;
    const goal=k==="L"?Math.max(aim,r.landedFeet.R.x+.156):Math.min(aim,r.landedFeet.L.x-.156);
    const wave=Math.sin(Math.PI*t)**2;
    const f=r.landedFeet[k];
    if(t>=1){
      r.landedFeet[k]=shape(goal,r.base[k].z,0,0,true,q.tick);a.swing=null;
    }else{
      const u=3*t*t-2*t*t*t;
      f.x=lerp(s.from,goal,s.first?u:t*(1.37-.37*t));
      f.pitch=a.sign*.033*wave*Math.cos(t*Math.PI);
      f.clearance=(s.first?.020:.019)*wave;
      f.stance=false;f.since=null;
      strength=wave;
    }
   }
   const offset=Math.max(0,a.sign*gap(rear));
   const w=clip((offset-.055)/.25);
   body.x-=a.sign*.054*ease(w);
   body.y+=strength*.008;
   body.kneeOut=.14*strength;
   body.runBalance=true;
  }
  const ready=!r.brace?.swing&&age>=10&&!q.landed&&!q.freeze&&!q.run&&!q.left&&Math.abs(q.vx)<E&&q.y<E&&["idle","guard"].includes(q.act)&&
    sides.every(k=>Math.abs(r.landedFeet[k].x-q.x-r.base[k].x)<.0051);
  if(ready){
   // At most .0051 scene units from the measured brace; re-acquire normal
   // registered guard only once velocity has really decayed.
   const grid=Object.fromEntries(sides.map(k=>[k,shape(q.x+r.base[k].x,r.base[k].z,0,0,true,r.land)]));
   return nose(q,"lift-settle",zero(),grid,{frame:r.frame},delta);
  }
  if(age>58)return stop();
  return nose(q,firstLand?"lift-contact":q.act==="guard"?"lift-guard":"lift-recover",
    body,Object.fromEntries(sides.map(k=>[k,{...r.landedFeet[k]}])),null,delta);
 }
 return {start,advance,stop,get active(){return !!r;}};
}

