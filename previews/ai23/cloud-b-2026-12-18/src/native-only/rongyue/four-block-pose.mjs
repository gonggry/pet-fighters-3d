// Presentation-only grounded block. Uses the existing Rongyue Guard track and
// the same registered, positive-scale soles/IK as R43. Not an R43 contact pass.
import {rails} from "./contact-plan.mjs";
import {yaw,HOLD_FRAME} from "./pose.mjs";
const fields=["x","y","z","roll","rhythm"],legs=["L","R"];
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*x*(10+x*(-15+x*6));};
export function blockPose(){
 let s=null;
 function stop(){s=null;return null;}
 function start(q,source,signal){
  const {contact,display,observed}=source,points=contact?.feet;
  if(!observed||!display?.clean||!contact?.hasContact||!points||
     !legs.every(k=>points[k]?.stance&&Math.abs(points[k].clearance)<2e-7&&Math.abs(points[k].pitch)<.04)||
     display.frame<13)return null;
  const stance=rails(q.dir),rear=legs.toSorted((a,b)=>signal.thrust*(stance[b].x-stance[a].x))[0];
  s={points:Object.fromEntries(legs.map(k=>[k,{...points[k]}])),baseX:q.x,baseFrame:display.frame,
    baseBody:Object.fromEntries(fields.map(k=>[k,contact.body[k]??0])),rear,stance};
  return read(q,signal);
 }
 function read(q,sig){
  if(!s)return null;
  const {stance,points,baseX,baseBody,baseFrame,rear}=s,a=sig.age, f=sig.force,
    impulse=Math.min(1,sig.amount/9),rests=a===0;
  const feet=Object.fromEntries(legs.map(k=>{
   const follow=k===rear?smooth(a/6):smooth((a-4)/7),arc=(k===rear&&a>0&&a<6?Math.sin(Math.PI*a/6)**2:k!==rear&&a>4&&a<11?Math.sin(Math.PI*(a-4)/7)**2:0),
     dest=q.x+stance[k].x;
   const desired=points[k].x+(dest-points[k].x)*follow;
   const x=rests?points[k].x:Math.max(q.x+stance[k].x-.125,Math.min(q.x+stance[k].x+.125,desired));
   return [k,{...points[k],x,z:points[k].z+(stance[k].z-points[k].z)*follow,clearance:.013*arc,
    pitch:-sig.thrust*.023*arc,stance:arc===0,since:arc===0?points[k].since:null}];
  }));
  const body=rests?baseBody:{x:Math.max(-.059,Math.min(.059,(feet.L.x+feet.R.x)/2-q.x-(stance.L.x+stance.R.x)/2))*.70,
    y:baseBody.y*(1-smooth(a/6))-.013*f*impulse,z:baseBody.z*(1-smooth(a/6)),
    roll:baseBody.roll*(1-smooth(a/6))+.045*sig.thrust*f*impulse,
    rhythm:baseBody.rhythm*(1-smooth(a/6))-.23*f,runBalance:true,kneeOut:.09*f,
    react:{stress:.36*f,expr:.2*f,force:sig.thrust,amount:sig.amount,age:a}};
  return {frame:rests?baseFrame:Math.max(1,Math.min(HOLD_FRAME,baseFrame+(HOLD_FRAME-baseFrame)*smooth(a/10)-1.8*f*impulse)),
    contact:{active:true,reason:"four-block",hasContact:legs.some(k=>feet[k].stance),baseX:q.x,tick:q.tick,
       feet,body,travel:q.x-baseX,footTrackGap:feet.L.x-feet.R.x,swing:null,yaw:yaw(q.dir)}};
 }
 return {start,read,stop};
}
