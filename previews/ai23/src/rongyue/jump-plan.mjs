import {rails,tune} from "./contact-plan.mjs";
import {yaw,RABBIT_ID,HOLD_FRAME,LAST_FRAME} from "./pose.mjs";
const EPS=2e-7;
const keys=["L","R"];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>{const s=clamp(t);return s*s*s*(10+s*(-15+6*s));};
const blank={x:0,y:0,z:0,roll:0,rhythm:0};
const foot=(x,z,clearance=0,pitch=0,stance=false,since=null)=>({x,z,clearance,pitch,stance,since});
const stable=q=>q&&q.id===RABBIT_ID&&q.phase==="fight"&&q.hp>0&&Math.abs(q.vx)<EPS&&!q.left;
const air=q=>q.act==="jump"&&q.y>EPS;
const ground=q=>!q.run&&Math.abs(q.y)<EPS&&Math.abs(q.vy)<EPS&&["guard","idle"].includes(q.act);

// Pure presentation. Takes the exact guard pose as takeoff tangent. No
// partial skeleton, root re-positioning, injected crouch key or planned
// landing collision. The actual simulation's q.y, q.vy and landed flag
// govern the only accepted phase edges.
export function jumpBridge(){
 let old=null,entry=null,current=null,groundAge=0,frame=1,rate=0,steps=0,cut="not-acquired";
 const reset=(why="not-acquired")=>{old=entry=current=null;groundAge=steps=0;frame=1;rate=0;cut=why;};
 const flight=(q,source,easeIn,read)=>{
  const {contact:p,frame:from,rails:r}=entry;
  const apex=entry.apex=Math.max(entry.apex,q.y);
  // The easing envelope uses actual measured height. The body is opening
  // during rise, reaches an asymmetrical tuck at apex, unfolds smoothly
  // within the observed descent and has no extra heel lift at full contact.
  const low=ease(q.y/.80),desc=q.vy<0?ease(1-q.y/.72):0;
  const envelope=low*easeIn,vector=q.dir;
  const relief=p.feet.L.clearance>=p.feet.R.clearance?"L":"R";
  const bodyForecast={x:vector*.019*envelope,y:-.019*envelope,z:0,
    roll:-vector*.039*envelope,rhythm:vector*.48*envelope};
  const body=Object.fromEntries(Object.keys(blank).map(k=>[k,mix(p.body[k],bodyForecast[k],easeIn)]));
  const feet={};
  for(const k of keys){
   const s=k==="L"?1:-1, f=p.feet[k], h=k===relief?.047:.033;
   feet[k]=foot(q.x+r[k].x+mix(f.x-entry.x-r[k].x,s*.012*envelope,easeIn),
    mix(f.z,r[k].z,easeIn),mix(f.clearance,h*envelope,easeIn),
    mix(f.pitch,vector*s*.062*envelope,easeIn));
  }
  frame=mix(mix(from,24,easeIn),HOLD_FRAME,desc);
  return collect(q,read||(q.vy>0?"rise":q.y>=apex-.034?"hang":"descend"),body,feet,null,q.x-source.x,1-easeIn);
 };
 function collect(q,mode,body,feet,hand,travel=0,carry=0) {
   const retargetable=feet.L.x-feet.R.x>=tune.minFootTrackGap-1.5e-8;
   if(!retargetable){reset("jump-foot-lane");return null;}
   const stances=Number(feet.L.stance)+Number(feet.R.stance);
   const contact={active:true,reason:mode,feet,body,travel,footTrackGap:feet.L.x-feet.R.x,
    swing:null,hasContact:!!stances,baseX:q.x,yaw:yaw(q.dir),tick:q.tick,freeze:false};
   current={mode,frame,contact,rootY:q.y,observedVy:q.vy,groundAge,hand,carry,tick:q.tick};
   return current;
 }
 function advance(q,{previous:p,contact,display}={}){
  if(q?.tick===old?.tick&&current)return current;
  if(!entry){
   if(!stable(q)||!stable(p)||!air(q)||p.act!=="guard"||p.y>EPS||p.landed||
      q.tick!==p.tick+1||q.dir!==p.dir||p.freeze||q.freeze||
      q.hp!==p.hp || Math.abs(q.x-p.x)>.12||
      !contact?.hasContact||!display?.clean||display.tick!==p.tick||contact.tick!==p.tick)
    return null;
   entry={x:p.x,rails:rails(q.dir),contact,frame:display.frame,apex:q.y,landing:null};
   old=q;steps=1;
   return flight(q,p,0,"takeoff");
  }
  if(!stable(q)||q.tick!==old.tick+1||q.dir!==old.dir||q.hp!==old.hp||q.freeze||old.freeze||
     Math.abs(q.x-old.x)>.12){reset("jump-unsupported");return null;}
  const delta=q.x-old.x, before=old;old=q;
  if(air(q)&&!entry.landing){
    return flight(q,before,ease((++steps-1)/9));
  }
  // If the engine already clamped this airborne left-facing retreat to
  // the right boundary there is no x delta on touchdown. Admit only this
  // exact grounded transition, never interpret a body push as wall contact.
  const atRightWall=before.x===5.65&&q.x===5.65&&before.dir===-1&&q.dir===-1&&
    before.run===1&&q.run===1&&before.vy<0&&!(q.prev&32)&&delta===0;
  if(!entry.landing&&air(before)&&Math.abs(q.y)<EPS&&Math.abs(q.vy)<EPS&&
     q.landed===7&&q.act==="run"&&(q.run===Math.sign(delta)||atRightWall)){
    const inherited={mode:"run-entry",atRightWall,frame,rootY:q.y,tick:q.tick};
    reset("moving-touchdown");return inherited;
  }
  if(!ground(q)||Math.abs(delta)>EPS|| (!entry.landing && (q.landed!==7||!air(before)))){
    reset("landing-unsupported");return null;
  }
  if(!entry.landing)entry.landing=q.tick;
  groundAge=q.tick-entry.landing;
  const t=groundAge,init=.009*(1-ease((t-1)/6)),
    press=t>0&&t<9?.035*Math.sin(Math.PI*t/9)**2:0;
  const measure={x:0,y:-init-press,z:0,roll:q.dir*.015*(1-ease(t/7)),rhythm:q.dir*.22*(1-ease(t/7))};
  const feet=Object.fromEntries(keys.map(k=>[k,foot(q.x+entry.rails[k].x,entry.rails[k].z,0,0,true,entry.landing)]));
  const target=q.act==="guard"?HOLD_FRAME:1, diff=target-frame;
  if(Math.abs(diff)<.00001){frame=target;rate=0;}
  else{
   const next=clamp(Math.sign(diff)*Math.min(1.25,Math.sqrt(Math.abs(diff)))-rate,-.5,.5);
   rate+=next;
   const f=clamp(frame+rate,1,LAST_FRAME);
   if((diff>0&&f>=target)||(diff<0&&f<=target)){frame=target;rate=0;}
   else frame=f;
  }
  const hand=t>=10&&!q.landed?{frame,rate,tick:q.tick}:null;
  return collect(q,hand?"handoff":t===0?"contact":q.act==="guard"?"recover-guard":"recover",measure,feet,hand);
 }
 return {advance,reset,get current(){return current;},get cut(){return cut;}};
}

