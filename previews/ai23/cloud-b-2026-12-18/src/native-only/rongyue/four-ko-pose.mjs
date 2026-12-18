// Carries the authored R35 F32 losing brace and measured two-foot rails.
// This protocol does not infer that the earlier 1v1 spatial validation
// applies to this case: actual four-seat aliases have separate gates.
import {rails} from "./contact-plan.mjs";
import {yaw,HOLD_FRAME} from "./pose.mjs";
const E=2e-7, sides=["L","R"],mix=(a,b,k)=>a+(b-a)*k;
const fade=x=>{const a=Math.max(0,Math.min(1,x));return a*a*a*(10+a*(-15+6*a));};
const floor=()=>({x:0,y:0,z:0,roll:0,rhythm:0});
const copy=p=>Object.fromEntries(sides.map(k=>[k,{...p[k]}]));
const place=(q,h,feet,body,art)=>({mode:h.phase,frame:h.kind==="reset"?1:HOLD_FRAME,art,
 contact:{active:true,reason:h.phase,feet,hasContact:true,baseX:q.x,body,travel:0,
    footTrackGap:feet.L.x-feet.R.x,swing:null,yaw:yaw(q.dir),tick:q.tick}});
export function fourKoPose(){
 let start=null;
 function clear(){start=null;}
 function next(q,h,source){
  if(h.kind==="reset"){
   clear();const r=rails(q.dir),feet=Object.fromEntries(sides.map(k=>[k,
   {x:q.x+r[k].x,z:r[k].z,clearance:0,pitch:0,stance:true,since:q.tick}]));
   return place(q,h,feet,floor(),null);
  }
  if(h.tick===h.at){
   start=null;
   if(h.sourceAct!=="guard"||h.event!=="break"||h.sourceShield<=0||q.shield!==0||
      !source?.visible||source.frame!==HOLD_FRAME||Math.abs(h.sourceX-q.x)>E||!source.contact?.hasContact)return null;
   const r=rails(q.dir),f=source.contact.feet;
   if(!sides.every(k=>f[k].stance&&Math.abs(f[k].clearance)<=E&&Math.abs(f[k].pitch)<=E&&
     Math.abs(f[k].x-q.x-r[k].x)<=E&&Math.abs(f[k].z-r[k].z)<=E))return null;
   const rest=floor(),before=Object.fromEntries(Object.keys(rest).map(k=>[k,source.contact.body[k]||0]));
   const old=source.older;
   const velocity=Object.fromEntries(Object.keys(rest).map(k=>[k,old&&Number.isFinite(old[k])?Math.max(-.018,Math.min(.018,before[k]-old[k])):0]));
   start={at:h.at,feet:copy(f),before,velocity};
  }
  if(!start||start.at!==h.at)return null;
  const {before,feet,velocity}=start,a=h.age,d=q.dir,slump=fade(a/31),recoil=fade(a/8)*(1-fade((a-10)/17)),rest=fade((a-26)/15),off=a*(1-fade(a/12));
  const body=a===0?before:{
   x:mix(before.x,d*.010,slump)-d*.025*recoil+velocity.x*off,
   y:mix(before.y,-.064,slump)-.012*recoil+.008*rest+velocity.y*off,
   z:mix(before.z,-.023,slump)+velocity.z*off,roll:mix(before.roll,-d*.102,slump)+d*.043*recoil+velocity.roll*off,
   rhythm:mix(before.rhythm,-d*.12,slump)+velocity.rhythm*off,kneeOut:.20*slump,runBalance:true,wallHem:.60*slump,
   react:{stress:.24*recoil,expr:.75*Math.max(slump,recoil),force:-d}};
  return place(q,h,copy(feet),body,{slump,recoil,side:d});
 }
 return {next,clear};
}
