// Presentation only: one close, first, right-facing grounded tap from rest.
import * as T from "three";
import {rails} from "./contact-plan.mjs";
import {yaw} from "./pose.mjs";
const E=2e-7,lo=(x,a,b)=>Math.max(a,Math.min(b,x)),
  ease=x=>{x=lo(x,0,1);return x*x*x*(10+x*(-15+6*x));},sin=x=>Math.sin(Math.PI*lo(x,0,1))**2;
const mix=(a,b,t)=>a+(b-a)*t,keys=["L","R"];
const ZERO={x:0,y:0,z:0,roll:0,rhythm:0};
const point=(x,rail,stance=true,clearance=0)=>({x,z:rail.z,stance,clearance,pitch:0,since:null});
const eligible=q=>q&&q.id===1&&q.dir===1&&q.phase==="fight"&&q.hp>0&&Math.abs(q.y)<E&&Math.abs(q.vy)<E&&!q.run;
export function firstJab(){
 let r=null;
 function stop(){r=null;return null;}
 function assemble(q,age,mode,body,feet,hand=null){
  return {age,mode,frame:r.frame,hand,contact:{active:true,baseX:q.x,yaw:yaw(q.dir),feet,body,hasContact:feet.L.stance||feet.R.stance,
   footTrackGap:feet.L.x-feet.R.x,tick:q.tick,reason:mode}};
 }
 function start(q,p,prior,{key,foe,chain}){
  const stance=rails(1),gap=foe?foe.x-q.x:NaN;
  if(r||!eligible(p)||!eligible(q)||p.act!=="idle"||q.act!=="hit"||q.left!==17||q.len!==17||chain!==1||key!==16||
    q.tick!==p.tick+1||q.hp!==p.hp||q.freeze||q.landed||p.landed||Math.abs(q.vx)>=E||Math.abs(p.vx)>=E||
    !foe||foe.hp<=0||foe.y>E||foe.act!=="idle"||!Number.isFinite(gap)||gap<1.57||gap>1.76||Math.abs(q.x)>3.85||
    !prior?.visible||!prior.contact?.feet||prior.frame<1||prior.frame>1.45||Math.abs(q.x-p.x)>.002||
    keys.some(k=>!prior.contact.feet[k].stance||prior.contact.feet[k].clearance>E||
      Math.abs(prior.contact.feet[k].x-p.x-stance[k].x)>.014))return null;
  const feet=Object.fromEntries(keys.map(k=>[k,{...prior.contact.feet[k]}]));
  r={q,stage:stance,frame:prior.frame,feet,origin:q.x,lead:null,leadTo:null,seenHit:false};
  return assemble(q,0,"jab-chamber",{...ZERO},feet);
 }
 function advance(q,{chain,ownHit,foe}){
  if(!r||!eligible(q))return stop();
  const p=r.q;
  if(q.tick!==p.tick+1||q.hp!==p.hp||q.landed||q.x-r.origin<-.016||q.x-r.origin>.3||
    Math.abs(q.x-p.x)>.115||Math.abs(q.vx)>.012||!foe||foe.x<q.x||
    (q.act!=="hit"&&(q.act!=="idle"||p.left!==1||!r.seenHit))||
    (q.act==="hit"&&(q.len!==17||chain!==1||q.left!==p.left-1)))return stop();
  r.q=q;
  const age=q.act==="hit"?17-q.left:17;
  if(age===6){if(!ownHit)return stop();r.seenHit=true;}
  if(age===17){
   if(!r.lead||Math.abs(r.lead.x-q.x-r.stage.L.x)>.016)return stop();
   return assemble(q,17,"jab-settle",{...ZERO},
     Object.fromEntries(keys.map(k=>[k,point(q.x+r.stage[k].x,r.stage[k])])),true);
  }
  const phaseX=q.x-r.origin;
  if(age===1)r.leadTo=q.x+r.stage.L.x+.19;
  if(age>=5&&age<=6&&!r.lead)r.leadTo=q.x+r.stage.L.x;
  if(age===6)r.lead=point(r.leadTo,r.stage.L);
  const sweep=lo((age-1)/5,0,1),drag=lo((age-7)/8,0,1);
  const feet={L:r.lead??point(mix(r.feet.L.x,r.leadTo??r.feet.L.x,ease(sweep)),r.stage.L,sweep===0,.037*sin(sweep)),
    R:point(mix(r.feet.R.x,q.x+r.stage.R.x,ease(drag)),r.stage.R,drag===0||drag===1,.026*sin(drag))};
  const pulse=ease((age-2)/4)*(1-ease((age-6)/10)),coil=ease(age/2)*(1-ease((age-2)/4));
  const body={x:.028*pulse-.009*coil,y:-.035*pulse-.012*coil,z:0,roll:-.075*pulse+.03*coil,rhythm:.39*pulse,kneeOut:.15*sin(drag)};
  return assemble(q,age,age<3?"jab-chamber":age<=6?"jab-punch":"jab-reset",body,feet);
 }
 return {start,advance,stop};
}
const vec=()=>new T.Vector3(),quat=()=>new T.Quaternion(),unit=v=>v.clone().normalize();
function orient(bone,target){
 const parent=bone.parent.getWorldQuaternion(quat());
 bone.quaternion.copy(parent.invert().multiply(target)).normalize();bone.updateMatrixWorld(true);
}
// The original native arm lengths and skin weights stay fixed. The artistic
// wrist trajectory moves on the front rail, without changing the punch hitbox.
export function jabArms(model,age){
 if(age===0||age===17)return true;
 const root=model.root,b=model.bones;
 const pulse=ease((age-2)/4)*(1-ease((age-6)/10)),coil=ease(age/2)*(1-ease((age-2)/4));
 const tune={L:[.302,.194,-.049,-.048,.081,-.025],R:[.074,.136,.04,0,0,0]};
 if(Math.max(pulse,coil)<1e-7)return true;
 const lateral=new T.Vector3(1,0,0).transformDirection(root.matrixWorld);
 const returnRail=age>6?.085*sin((age-6)/11):0;
 const rearClear=.061*ease((age-2)/2)*(1-ease((age-4)/2));
 for(const k of keys){
  const amp=k==="L"?pulse:ease((pulse-.22)/.78),prep=k==="L"?coil:0;
  if(k==="R"&&amp<1e-7&&returnRail<1e-7&&rearClear<1e-7)continue;
  const [a,e,w]=[b["upper_arm."+k],b["forearm."+k],b["glove."+k]];
  if(!a||!e||!w)return false;
  const A=a.getWorldPosition(vec()),oldE=e.getWorldPosition(vec()),oldF=w.getWorldPosition(vec());
  const oldA=oldE.clone().sub(A),oldW=oldF.clone().sub(oldE),aa=oldA.length(),bb=oldW.length();
  const qA=a.getWorldQuaternion(quat()),qE=e.getWorldQuaternion(quat()),qW=w.getWorldQuaternion(quat());
  const d=tune[k],target=oldF.clone().add(new T.Vector3(
   d[0]*amp+d[3]*prep,d[1]*amp+d[4]*prep,d[2]*amp+d[5]*prep)).addScaledVector(lateral,k==="L"?(.181*coil+returnRail):(-.65*returnRail-rearClear));
  const axis=target.clone().sub(A),len=lo(axis.length(),Math.abs(aa-bb)+.035,aa+bb-.0006-.016*Math.max(amp,prep));
  if(!Number.isFinite(len)||axis.lengthSq()<1e-8)return false;
  axis.normalize();const F=A.clone().addScaledVector(axis,len);
  const lambda=(aa*aa-bb*bb+len*len)/(2*len),height=Math.sqrt(Math.max(0,aa*aa-lambda*lambda));
  const pole=oldA.clone().addScaledVector(axis,-oldA.dot(axis)).normalize();
  const out=new T.Vector3(0,-.15,k==="L"?-1:1);out.addScaledVector(axis,-out.dot(axis)).normalize();
  if(pole.lengthSq()<1e-7||out.lengthSq()<1e-7)return false;
  pole.lerp(out,.26*amp).normalize();
  const M=A.clone().addScaledVector(axis,lambda).addScaledVector(pole,height),v0=M.clone().sub(A),v1=F.clone().sub(M);
  orient(a,quat().setFromUnitVectors(unit(oldA),unit(v0)).multiply(qA));
  orient(e,quat().setFromUnitVectors(unit(oldW),unit(v1)).multiply(qE));
  const lift=quat().setFromUnitVectors(unit(oldW),unit(v1));
  orient(w,lift.multiply(qW));
  if(e.getWorldPosition(vec()).distanceTo(M)>3e-5||w.getWorldPosition(vec()).distanceTo(F)>3e-5)return false;
 }
 root.updateMatrixWorld(true);
 return true;
}


