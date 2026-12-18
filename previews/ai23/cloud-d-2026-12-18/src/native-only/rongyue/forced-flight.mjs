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
 function start(q,prior,{visible,contact,frame,priorMode,foe,impulseCue,guardInput}={},ev){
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
  // Separate captured route: a true repeat launch while the prior grounded
  // broken guard was already still visible. Retain its actual support foot
  // and the small pre-existing swing rather than inventing a neutral stance.
  const repeatNearLeft=!!q&&!!prior&&priorMode==="guard-break-absorb"&&contact?.reason==="guard-break-absorb"&&
    prior.act==="hurt"&&prior.len===43&&prior.left>12&&prior.left<33&&q.dir===1&&prior.dir===1&&
    q.x> -5.27&&q.x< -5.15&&Math.abs(q.x-prior.x)<.001&&Math.abs(prior.vx)<.002&&
    q.vx>=-.229&&q.vx<=-.221&&q.vy>=.111&&q.vy<=.113&&ev?.n>=9&&ev.n<=11&&
    frame>=23&&frame<=30&&contact.hasContact&&
    sides.every(k=>{const v=contact.feet[k],rail=rails(1)[k];return Math.abs(v.x-q.x-rail.x)<.046&&
      Math.abs(v.z-rail.z)<.023&&v.clearance<.014&&Math.abs(v.pitch)<.014;});
  // Stock third jab can interrupt an existing wall-stagger with a new launch.
  // Transfer the exact world support of that recoil instead of replanting.
  const wallRelaunch=!!q&&!!prior&&priorMode==="wall-break-steady"&&contact?.reason==="wall-break-steady"&&
    prior.act==="hurt"&&prior.len===43&&prior.left>=20&&prior.left<=33&&prior.freeze===0&&
    prior.dir===1&&q.dir===1&&q.x===LEFT_EDGE&&prior.x===LEFT_EDGE&&Math.abs(prior.vx)<.002&&
    foe?.id===5&&foe.act==="hit"&&foe.len===26&&foe.chain===3&&foe.dir===-1&&foe.y===0&&
    ev?.n>=8&&ev.n<=10&&Math.abs(q.vx+.225)<.002&&Math.abs(q.vy-.112)<.001&&
    frame>=23&&frame<=34&&sides.every(k=>{const f=contact.feet[k],rail=rails(1)[k];
      return f?.stance&&Math.abs(f.x-q.x-rail.x)<E&&Math.abs(f.z-rail.z)<E&&f.clearance<E&&Math.abs(f.pitch)<E;
    });
  // The real IceBao super sends a larger raw impulse only in this
  // pinned wall route. Keep exactly the old grounded contacts at hit-stop
  // and check the stock wall clamp. Other supers/impulses remain unsupported.
  const hardWall=!!q&&!!prior&&priorMode==="wall-break-steady"&&contact?.reason===priorMode&&
    prior.act==="hurt"&&prior.len===43&&prior.left>=11&&prior.left<=15&&prior.freeze===0&&
    prior.dir===1&&q.dir===1&&q.x===LEFT_EDGE&&prior.x===LEFT_EDGE&&Math.abs(prior.vx)<.001&&
    foe?.id===5&&foe.act==="super"&&foe.len===66&&foe.left>=36&&foe.left<=38&&foe.dir===-1&&foe.y===0&&
    Math.abs(foe.x+4.1)<.003&&impulseCue?.kind==="wave"&&impulseCue.i===ev?.i&&impulseCue.t===-1&&
    Math.abs(impulseCue.x-foe.x)<.003&&Math.abs(impulseCue.y-1.3)<E&&
    ev?.kind==="hit"&&ev.n===31&&q.hp<=5&&q.freeze===7&&Math.abs(q.vx+.47)<.003&&Math.abs(q.vy-.195)<.001&&
    frame>=26&&frame<=29.5&&sides.every(k=>{const f=contact.feet[k],rail=rails(1)[k];
      return f?.stance&&Math.abs(f.x-q.x-rail.x)<E&&Math.abs(f.z-rail.z)<E&&f.clearance<E&&Math.abs(f.pitch)<E;
    });
  // A new grounded unblocked skill while actual guard-break stun still
  // runs. The held guard bit is irrelevant until a real guard action;
  // broken-guard launches have independent length/phase and remain out.
  const guardedWall=!!q&&!!prior&&priorMode==="hold"&&contact?.hasContact&&frame===HOLD_FRAME&&guardInput===32&&
    prior.act==="guard"&&prior.left===0&&prior.shield>1&&prior.shield<=14&&!prior.freeze&&
    prior.dir===1&&q.dir===1&&q.x===LEFT_EDGE&&prior.x===LEFT_EDGE&&Math.abs(prior.vx)<.001&&
    q.act==="hurt"&&q.len===43&&q.left===43&&q.shield===0&&q.freeze===9&&
    foe?.id===5&&foe.act==="two"&&foe.len===38&&foe.left===22&&foe.dir===-1&&foe.y===0&&
    Math.abs(foe.x+4.10)<.003&&impulseCue?.kind==="wave"&&impulseCue.t===-1&&impulseCue.i===ev?.i&&
    Math.abs(impulseCue.x-foe.x)<.003&&Math.abs(impulseCue.y-.92)<E&&
    ev?.kind==="break"&&ev.n===13&&Math.abs(q.vx+.26)<.002&&Math.abs(q.vy-.128)<.001&&
    sides.every(k=>{const f=contact.feet[k],rail=rails(1)[k];
      return f?.stance&&Math.abs(f.x-q.x-rail.x)<E&&Math.abs(f.z-rail.z)<E&&f.clearance<E&&Math.abs(f.pitch)<E;
    });
  const directWall=!!q&&!!prior&&priorMode==="guard-jab-break-carry"&&contact?.reason===priorMode&&
    prior.act==="hurt"&&prior.len===43&&prior.left>=22&&prior.left<=30&&!prior.freeze&&
    prior.dir===1&&q.dir===1&&q.x===LEFT_EDGE&&prior.x===LEFT_EDGE&&Math.abs(prior.vx)<.002&&
    q.shield>prior.shield&&Math.abs(q.shield-prior.shield-.225)<E&&q.freeze===5&&
    foe?.id===5&&foe.act==="two"&&foe.len===38&&foe.left===22&&foe.dir===-1&&foe.y===0&&
    Math.abs(foe.x+4.10)<.003&&impulseCue?.kind==="wave"&&impulseCue.t===-1&&impulseCue.i===ev?.i&&
    Math.abs(impulseCue.x-foe.x)<.003&&Math.abs(impulseCue.y-.92)<E&&
    ev?.kind==="hit"&&ev.n===13&&Math.abs(q.vx+.26)<.002&&Math.abs(q.vy-.128)<.001&&
    frame>=28&&frame<=32&&sides.every(k=>{const f=contact.feet[k],rail=rails(1)[k];
      return f?.stance&&Math.abs(f.x-q.x-rail.x)<E&&Math.abs(f.z-rail.z)<E&&f.clearance<E&&Math.abs(f.pitch)<E;
    });
  if(r||!visible||!stand(prior)||!q||q.phase!=="fight"||q.hp<=0||
    (!repeatNearLeft&&!wallRelaunch&&!hardWall&&!directWall&&!["idle","guard"].includes(prior.act))||!contact||!contact.hasContact||
    q.tick!==prior.tick+1||q.dir!==prior.dir||Math.abs(q.x-prior.x)>.062||
    !ev||ev.kind!== (guardedWall?"break":"hit")||ev.n<5||(!hardWall&&ev.n>24)||q.hp!==prior.hp-ev.n||
    q.act!=="hurt"||q.len!==(guardedWall?43:26)||q.left!==q.len||q.y>E||(!hardWall&&(q.vy<.080||q.vy>.1305||Math.abs(q.vx)>.269))||
    !q.freeze||(!nearLeft&&!repeatNearLeft&&!wallRelaunch&&!hardWall&&!directWall&&!guardedWall&&Math.abs(q.x)>=4.62)||
    (!repeatNearLeft&&sides.some(k=>!contact.feet[k].stance||contact.feet[k].clearance>E||Math.abs(contact.feet[k].pitch)>.04)))
    return null;
  const dir=Math.sign(q.vx)||-q.dir,power=clip(.74+ev.n*.0105,.79,.98);
  const fs=Object.fromEntries(sides.map(k=>[k,{...contact.feet[k],x:contact.feet[k].x+(repeatNearLeft||wallRelaunch||hardWall||directWall||guardedWall?0:q.x-prior.x)}]));
  r={q,dir,power,t:q.tick,age:0,frame,from:frame,feet:fs,sourceX:q.x,
    base:rails(q.dir),startBody:Object.fromEntries(Object.keys(zero()).map(k=>[k,contact.body[k]||0])),
    landedFeet:null,land:null,peak:0,unlock:null,nearLeft:nearLeft||repeatNearLeft||wallRelaunch||hardWall||directWall||guardedWall,hardWall,directWall,guardedWall,hurtLen:q.len,fromReact:directWall||guardedWall?(contact.body.react??{stress:0,expr:0}):null};
  if(directWall||guardedWall)return nose(q,guardedWall?"lift-guard-wave-contact":"lift-direct-wave-contact",contact.body,fs,null,q.x-prior.x);
  return nose(q,hardWall?"lift-super-contact":"lift-impact",{...r.startBody,react:{expr:power*.16,stress:power*.16,force:dir}},
    fs,null,q.x-prior.x);
 }
 function advance(q,ordinaryBlock=null){
  if(!r||!q)return stop();
  const p=r.q,delta=q.x-p.x,firstLand=r.land===null&&p.y>E&&q.y<E&&q.landed===7&&p.vy<0;
  const highUnhurt=r.hardWall&&r.land===null&&!q.freeze&&!q.run&&!q.left&&q.act==="jump"&&q.y>E&&q.vy<0&&
    ((p.act==="hurt"&&p.left===1)||(p.act==="jump"&&!p.left))&&q.len===26&&!q.landed&&
    Math.abs(q.y-(p.y+p.vy))<.002&&Math.abs((q.vy-p.vy)+.012)<.001;
  const highLand=r.hardWall&&firstLand&&p.act==="jump"&&!p.left&&q.act==="idle"&&!q.left&&q.len===26&&
    q.x===LEFT_EDGE&&q.vy===0&&p.y+p.vy<.002;
  if(q.tick!==p.tick+1||q.phase!=="fight"||q.id!==RABBIT_ID||q.hp!==p.hp||
     q.dir!==p.dir||q.hp<=0||!Number.isFinite(q.y+q.vy+q.vx+delta)||
     Math.abs(delta)>.280||q.y>1.92||Math.abs(q.x)>(r.brace||r.nearLeft?5.65:5.60)||
     (r.nearLeft&&(q.x<LEFT_EDGE||q.x>-4.91||
       (r.land===null&&(delta>E||Math.abs(q.x-Math.max(LEFT_EDGE,p.x+p.vx))>.002||
       Math.abs(q.vx-p.vx*.72)>.002))||
       (r.land!==null&&Math.abs(delta)>.015)))||
     ((r.land===null||q.act==="hurt")&&q.act!=="hurt"&&!highUnhurt&&!highLand)||
     (q.act==="hurt"&&(q.len!==r.hurtLen||q.left!==p.left-1))||
     (r.land!==null&&!(q.act==="hurt"||["guard","idle"].includes(q.act)&&!q.run&&!q.left))||
     (r.land!==null&&q.y>E)||r.age>105||(r.hardWall&&r.age>=53)||
     (q.freeze&&!(ordinaryBlock&&r.land!==null&&q.act==="guard"&&q.shield>0&&Math.abs(q.vx)<.066)))return stop();
  r.q=q;r.age++;
  if(r.land===null&&!firstLand){
   if(q.y<E)return stop();
   r.peak=Math.max(r.peak,q.y);
   const fled=ease(r.age/param.riseFrames),height=ease(q.y/.59);
   const fall=q.vy<0?ease(1-q.y/(r.hardWall?.92:.55)):0;
   const envelope=fled*height*(r.hardWall?1-.42*fall:1);
   const phase=q.vy>0?(r.hardWall?"lift-super-rise":r.directWall?"lift-direct-wave-rise":r.guardedWall?"lift-guard-wave-rise":"lift-rise"):q.y>=r.peak-.021?"lift-float":r.hardWall?"lift-super-descent":r.directWall?"lift-direct-wave-descent":r.guardedWall?"lift-guard-wave-descent":"lift-descent";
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
   body.react=r.fromReact?{stress:lerp(r.fromReact.stress,stress,fled),expr:lerp(r.fromReact.expr,expr,fled),force:r.dir}:{stress,expr,force:r.dir};body.kneeOut=param.out*envelope;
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
  return nose(q,firstLand?(r.hardWall?"lift-super-land":"lift-contact"):q.act==="guard"?(r.hardWall?"lift-super-guard":"lift-guard"):"lift-recover",
    body,Object.fromEntries(sides.map(k=>[k,{...r.landedFeet[k]}])),null,delta);
 }
 return {start,advance,stop,get active(){return !!r;}};
}

