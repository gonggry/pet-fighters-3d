// Original local 1v1 contact readback. Observe the radial gap fixed by
// authority; never implement or write a new push/simulation. A tiny pair
// separation only retargets the two original root-anchored shoes.
import {reach,pets} from "../../game.js";
import {rails} from "./contact-plan.mjs";
import {HOLD_FRAME,yaw} from "./pose.mjs";
const E=2e-7, K=["L","R"], fields=["x","y","z","roll","rhythm"],A=4.4;
const cap=t=>Math.max(0,Math.min(1,t));
const smooth=t=>{const x=cap(t);return x*x*x*(10+x*(-15+x*6));};
const ground=q=>q?.id===1&&q.phase==="fight"&&q.act==="guard"&&q.hp>0&&q.y===0&&
  !q.run&&!q.landed&&!q.left&&!q.freeze&&Math.abs(q.vx)<E&&Math.abs(q.vy)<E;
const same=(q,p,m)=>ground(q)&&ground(p)&&q.tick===p.tick+1&&q.dir===p.dir&&
  q.hp===p.hp&&q.shield===p.shield&&Math.abs(q.x)<A&&Math.abs(p.x)<A&&m.key===32&&!m.combat;
function pairShift(q,p,b,f,m){
 if(!b||!f||b.id!==f.id||!Number.isFinite(reach[f.id])||b.y!==0||f.y!==0||
    b.dir!==-q.dir||f.dir!==b.dir||b.act!=="run"||f.act!=="run"||
    m.opponentKey!==(q.dir===1?1:2))return 0;
 const dx=q.x-p.x, old=(b.x-p.x)*q.dir, gap=(f.x-q.x)*q.dir,d=reach[q.id]+reach[f.id]+.17;
 if(old<d-E||old>d+.11||Math.abs(gap-d)>E||dx*q.dir>=-E)return 0;
 // Read the foe's uncrowded tendency from the equal/opposite readback.
 // There is no exposed authoritative input or target written by animation.
 const free=(f.x-b.x+dx)*q.dir;
 if(free>=-.026||free<-.111)return 0;
 if(Math.abs(dx)<=.027)return dx;
 // The observed second contact starts exactly on the legal gap. Both
 // real roots receive half the other fighter's ordinary free run step.
 // Keep this as a distinct proven contact form, not a threshold inflation:
 // positive old separation, wall, slowed/dashing opponent or side change
 // cannot be made eligible by this path.
 const step=.082*pets[f.id][7];
 const equalShares=Math.abs(dx*q.dir-free/2)<E,alreadyTouching=Math.abs(old-d)<E;
 return alreadyTouching&&equalShares&&Math.abs(-free-step)<E&&Math.abs(dx)>=.036&&Math.abs(dx)<=.041?dx:0;
}
export function midGuardBody(){
 let s=null;
 const stop=()=>{s=null;return null;};
 function render(q,age){
  const neutral=s.neutral,offset=s.startQ-q.x,mem=1-smooth(age/9),total=Math.abs(q.x-s.startQ),lone=total<=.033;
  const feet={};
  const isDone=(n,k)=>n>=(k===s.first?5:10);
  const duration=k=>k===s.first?5:5;
  for(const k of K){
   const f=s.f[k],r=s.rail[k],start=k===s.first?0:5,t=cap((age-start)/duration(k));
   if(t===0){feet[k]={...f};continue;}
   const world=q.x+r.x;
   if(t===1){
    if(s.lock[k]===undefined)s.lock[k]={x:world,since:q.tick};
    feet[k]={...f,...s.lock[k],z:r.z,clearance:0,pitch:0,stance:true};
    continue;
   }
   const u=smooth(t),arch=Math.sin(Math.PI*t)**2;
   feet[k]={x:f.x+(world-f.x)*u,z:f.z+(r.z-f.z)*u,
    clearance:(.004+Math.min(.009,total*.26))*arch,pitch:-s.side*.028*arch*Math.cos(Math.PI*t),stance:false,since:null};
  }
  const settle=age>=10&&isDone(age,"L")&&isDone(age,"R")&&K.every(k=>Math.abs(feet[k].x-q.x-s.rail[k].x)<E);
  const body=Object.fromEntries(fields.map(k=>[k,neutral[k]*mem]));
  body.x+=offset*mem;body.y-=Math.sin(Math.PI*cap(age/10))**2*(lone?.005:.009);
  body.roll-=s.side*Math.sin(Math.PI*cap(age/10))**2*.016;
  body.rhythm=-s.side*Math.sin(Math.PI*cap(age/10))**2*.13;
  const mode=settle?"mid-guard-reacquire":age===0?"mid-guard-yield":"mid-guard-shuffle";
  return {hand:settle,mode,frame:HOLD_FRAME,contact:{active:true,reason:mode,feet,body,hasContact:K.some(k=>feet[k].stance),baseX:q.x,
    travel:q.x-s.startQ,footTrackGap:feet.L.x-feet.R.x,swing:null,yaw:yaw(q.dir),tick:q.tick}};
 }
 function start(q,p,b,f,m){
  if(s||!same(q,p,m)||!m.visible||m.frame!==HOLD_FRAME||m.mode!=="hold"||!m.contact?.hasContact)return null;
  const dx=pairShift(q,p,b,f,m);if(Math.abs(dx)<.003)return null;
  const rail=rails(q.dir),initial=m.contact.feet;
  if(K.some(k=>{const a=initial[k];return !a?.stance||Math.abs(a.clearance)>E||Math.abs(a.pitch)>E||
      Math.abs(a.x-p.x-rail[k].x)>E||Math.abs(a.z-rail[k].z)>E;}))return null;
  const side=q.dir,neutral=Object.fromEntries(fields.map(k=>[k,m.contact.body[k]||0]));
  const first=K.toSorted((k,l)=>side*(rail[k].x-rail[l].x))[0];
  s={q,foe:f,origin:q.tick,startQ:p.x,side,rail,neutral,f:Object.fromEntries(K.map(k=>[k,{...initial[k]}])),first,lock:{}};
  return render(q,0);
 }
 function advance(q,m){
  if(!s)return null;
  const p=s.q,f=m.buddy,b=s.foe,d=s.origin,age=q.tick-d,dx=q.x-p.x;
  if(!same(q,p,m)||!f||!b||b.id!==f.id||age>10||Math.abs(q.x-s.startQ)>.048)return stop();
  if(Math.abs(dx)>E&&(Math.abs(pairShift(q,p,b,f,m)-dx)>E||age>=5))return stop();
  s.q=q;s.foe=f;const a=render(q,age);
  if(age===10&&!a.hand)return stop();
  if(a.hand)stop();
  return a;
 }
 return {start,advance,stop};
}

