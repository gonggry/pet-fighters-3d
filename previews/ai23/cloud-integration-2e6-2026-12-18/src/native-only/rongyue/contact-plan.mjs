// World-space contact planner for the existing hand-built 20-bone skin.
// Read-only client layer. The original game owns x, y, facing, action, HP,
// inputs, impacts and hit stops. This module never feeds a value back.
import {BODY_SCALE,yaw,RABBIT_ID} from "./pose.mjs";
export const tune=Object.freeze({
  startSpan:.142,span:.184,lead:.058,turnSpan:.128,gatherSpan:.123,
  gatherStep:.021,pauseThreshold:2e-6,maxEngineStep:.046,
  maxReachOffset:.315,clearance:.048,toe:.086,maxReplans:2,minFootTrackGap:.107,
});
export const keys=["L","R"];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t;
const P = t=>t*t*t*(10+t*(-15+6*t));
const H = (a,b,m,t)=>a+(b-a)*P(t)+m*t*(1-t)**3*(1+3*t);
const eps=1e-7;
const guardActs=new Set(["idle","guard"]);
const v0=()=>({x:0,h:0,pitch:0});

// Registered world rail positions from native ankle-foot roots. These keep
// their original handedness under yaw; the target trajectory never mirrors rig.
const offsets={L:[.26899999380111694,.4259999990463257,-.04699999839067459],
             R:[-.26899999380111694,.4259999990463257,-.04699999839067459]};
export function rails(dir) {
  const s=Math.sin(yaw(dir)),c=Math.cos(yaw(dir));
  return Object.fromEntries(keys.map(k=>{
    const [x,y,z]=offsets[k];
    return [k,{x:BODY_SCALE*(c*x+s*z),z:BODY_SCALE*(-s*x+c*z),ankle:BODY_SCALE*y}];
  }));
}

function fit(q){
  return q&&q.id===RABBIT_ID&&q.phase==="fight"&&q.hp>0&&guardActs.has(q.act)&&
    Math.abs(q.y)<eps&&Math.abs(q.vy)<eps&&!q.landed&&Math.abs(q.vx)<2e-7;
}
export function contactPlan(overrides={}) {
  const plan=Object.freeze({...tune,...overrides});
  let live=false, old=null, feet=null, ride=null, lastStep=null, set=null,
    body={x:0,y:0,z:0,roll:0,rhythm:0}, note="not-acquired",knees=0,
    present=null, tick=-1;
  function clear(why="not-acquired"){
    live=false;feet=ride=lastStep=set=old=present=null;tick=-1;note=why;
    body={x:0,y:0,z:0,roll:0,rhythm:0};
  }
  function poseFeet(q){
    set=rails(q.dir);feet=Object.fromEntries(keys.map(k=>[k,{
      x:q.x+set[k].x,z:set[k].z,h:0,pitch:0,velocity:v0(),stance:true,contactSince:q.tick,
    }]));
  }
  function choose(direction,q,first){
    if(!first&&lastStep)return lastStep==="L"?"R":"L";
    const a=feet.L.x-feet.R.x;
    return (direction*a>=0)?"L":"R";
  }
  function flight(k,kind,dir,q,span,priorX,retarget=false) {
    const f=feet[k],next=kind==="gather"?(q.x+set[k].x):
      priorX+set[k].x+dir*(span+mix(Math.min(.043,plan.lead),plan.lead,knees));
    const count=retarget?(ride?.replans??0)+1:0;
    const side=k==="L"?1:-1,other=feet[k==="L"?"R":"L"];
    const stopLine=other.x+side*plan.minFootTrackGap;
    const aim=clamp(next,q.x+set[k].x-plan.maxReachOffset,q.x+set[k].x+plan.maxReachOffset);
    // A defending shuffle is step-and-gather, not a crossover walk. The
    // support ankle keeps its world contact; only the in-flight boot's
    // landing target and its entrance tangent respect the opposing lane.
    const destination=side>0?Math.max(aim,stopLine):Math.min(aim,stopLine);
    const moment = Object.fromEntries(Object.keys(f.velocity).map(n=>[n,clamp(
      f.velocity[n]*span, n==="x"?-.19:n==="h"?-.092:-.28, n==="x"?.19:n==="h"?.092:.28)]));
    const available=Math.max(0,side*(f.x-stopLine));
    if(moment.x*side<0)moment.x=side*Math.max(-available*2.05,moment.x*side);
    ride={k,kind,dir,span,d:0,start:{x:f.x,h:f.h,pitch:f.pitch},
      side,stopLine,
      moment,end:destination,replans:count,clock:0,ageFrom:retarget?(ride?.ageFrom??q.tick):q.tick};
    f.stance=false;
  }
  function advance(q,dx,stopped){
    if(!ride)return;
    const r=ride,f=feet[r.k],prev={x:f.x,h:f.h,pitch:f.pitch};
    r.clock++;
    const d=stopped?plan.gatherStep:Math.max(0,Math.abs(dx));
    r.d=Math.min(r.span,r.d+d);
    const t=r.d/r.span,s=Math.sin(Math.PI*t),env=s*s;
    if(t>=1-eps){
      f.x=r.end;f.h=f.pitch=0;f.velocity=v0();f.stance=true;f.contactSince=q.tick;
      lastStep=r.k;ride=null;return;
    }
    const small=r.kind==="gather";
    const air=Math.max(.024,(small?.042:plan.clearance)-r.start.h*.83);
    const along=H(r.start.x,r.end,r.moment.x,t);
    f.x=r.side>0?Math.max(along,r.stopLine):Math.min(along,r.stopLine);
    f.h=Math.max(.0001,H(r.start.h,0,r.moment.h,t)+air*env);
    f.pitch=H(r.start.pitch,0,r.moment.pitch,t)+env*Math.sin(t*Math.PI*2)*plan.toe*r.dir*(small?.57:1);
    if(d>eps)for(const n of ["x","h","pitch"])f.velocity[n]=(f[n]-prev[n])/d;
  }
  function collect(q,freeze,dir,dx){
    // Gentle physical weight transfer, never cancels root movement or plants a
    // swing shoe in world space. The support point—not action frame—is stable.
    const items=keys.map(k=>feet[k]), l=items[0],r=items[1];
    const lean = ride ? (ride.k==="L"?-1:1) : 0;
    const support=lean<0?r:l;
    const supportOffset=support.x - (q.x+set[lean<0?"R":"L"].x);
    const transfer=ride ? Math.min(1,.48+ride.d/ride.span*.52):0;
    const goal={
      x:clamp(supportOffset*.24,-.044,.044)*transfer+dir*.013,
      y:-.013*transfer+ Math.max(l.h,r.h)*.30,
      z:clamp(support.z*.11,-.02,.02)*transfer,
      roll:lean*.046*transfer,
      rhythm:dir*.7+lean*.3*transfer,
    };
    if(!freeze)for(const k of Object.keys(body))body[k]=mix(body[k],goal[k],.31);
    const rows={};
    for(const k of keys){
      const f=feet[k];
      rows[k]={x:f.x,z:f.z,clearance:f.h,pitch:f.pitch,stance:f.stance,since:f.contactSince};
    }
    const currentContact=Object.values(rows).filter(f=>f.stance);
    return {active:true,reason:note,feet:rows,body:{...body},travel:dx,footTrackGap:rows.L.x-rows.R.x,
      swing:ride?{side:ride.k,kind:ride.kind,progress:ride.d/ride.span,replans:ride.replans}:null,
      hasContact:!!currentContact.length,baseX:q.x,yaw:yaw(q.dir),tick:q.tick,freeze};
  }
  function observe(q,canAcquire=false,sourceFrame=32,adjacent=false) {
    if(q?.tick===tick)return present;
    if(!fit(q)){clear(q?.act==="guard"?"impact-or-air":"outside-guard");return null;}
    if(old&&q.tick!==old.tick+1){clear("observation-gap");return null;}
    const prior=old,dx=prior?q.x-prior.x:0;
    const sameDirection=!prior||prior.dir===q.dir;
    const froze=!!(q.freeze||prior?.freeze);
    const passive=adjacent&&live&&sameDirection&&q.act==="idle"&&!q.run&&!froze&&Math.abs(dx)<=.059;
    const illegalMovement=(!passive&&Math.abs(dx)>plan.maxEngineStep)||
       (!passive&&Math.abs(dx)>plan.pauseThreshold&&(q.act!=="guard"||!q.run||Math.sign(dx)!==q.run));
    if(!sameDirection||illegalMovement){clear(sameDirection?"unqualified-root":"unqualified-facing");return null;}
    old=q;tick=q.tick;
    knees=P(clamp((sourceFrame-7)/17,0,1));
    const dir=!froze&&(q.act==="guard"||passive)&&Math.abs(dx)>plan.pauseThreshold?Math.sign(dx):0;
    if(!live){
      if(!canAcquire||q.act!=="idle"||Math.abs(dx)>plan.pauseThreshold||q.run||froze){note="wait-for-idle";return null;}
      live=true;poseFeet(q);note="acquired";present=collect(q,false,0,0);return present;
    }
    if(froze){
      // The only root correction during hit-stop is actual displacement from
      // the contact tick; no flight oscillator is advanced by cosmetic time.
      note="hit-stop";present=collect(q,true,0,dx);return present;
    }
    if(dir){
      if(!ride)flight(choose(dir,q,!lastStep),lastStep?"advance":"start",dir,q,lastStep?mix(Math.min(.166,plan.span),plan.span,knees):mix(Math.min(.137,plan.startSpan),plan.startSpan,knees),q.x-dx);
      else if(ride.kind==="gather"||ride.dir!==dir) {
        if(ride.replans<=plan.maxReplans){
          flight(ride.k,"redirect",dir,q,mix(Math.min(.121,plan.turnSpan),plan.turnSpan,knees),q.x-dx,true);
        }else if(ride.kind!=="interrupt"){
          flight(ride.k,"interrupt",dir,q,.10,q.x-dx,true);
        }
      }
      note=ride.kind;advance(q,dx,false);
    }else{
      if(ride&&ride.kind!=="gather")flight(ride.k,"gather",Math.sign(q.x+set[ride.k].x-feet[ride.k].x)||1,q,plan.gatherSpan,q.x,true);
      if(!ride){
        const [a,b]=keys.map(k=>[k,Math.abs(feet[k].x-q.x-set[k].x)]).sort((a,b)=>b[1]-a[1]);
        if(a[1]>.013){ const k=a[0];flight(k,"gather",Math.sign(q.x+set[k].x-feet[k].x)||1,q,plan.gatherSpan,q.x); }
      }
      note=ride?"gather":"set";advance(q,0,true);
      if(!ride && q.act==="idle" && keys.every(k=>Math.abs(feet[k].x-q.x-set[k].x)<=.013))lastStep=null;
    }
    present=collect(q,false,dir,dx);
    if(passive)present.pressure=true;
    for(const k of keys)if(Math.abs(present.feet[k].x-q.x-set[k].x)>plan.maxReachOffset+.018){
      clear("contact-extension-cap");return null;
    }
    return present;
  }
  function resume(q,sourceFrame){
    if(!fit(q)||q.run||q.freeze)throw Error("Cannot register an airborne guard");
    clear("touchdown-handoff");
    old=q;tick=q.tick;poseFeet(q);live=true;knees=P(clamp((sourceFrame-7)/17,0,1));
    present=collect(q,false,0,0);return present;
  }
  return {observe,reset:clear,resume,get current(){return present;},get why(){return note;}};
}







