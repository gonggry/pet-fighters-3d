// Presentation only. Read a genuine terminal transition from the fight rules;
// retain its known planted support. No match score, animation state, inputs,
// timers, root or intermediate simulation are authored here.
import * as T from "three";
import {rails} from "./contact-plan.mjs";
import {yaw,HOLD_FRAME,RABBIT_ID} from "./pose.mjs";
const sides=["L","R"], finite=x=>Number.isFinite(x), eps=2e-7;
const at=(a,b,t)=>a+(b-a)*t, clamp=(a,l=0,h=1)=>Math.min(h,Math.max(l,a));
const smooth=v=>{const u=clamp(v);return u*u*u*(10+u*(-15+u*6));};
const zero=()=>({x:0,y:0,z:0,roll:0,rhythm:0});
const present=(q,mode,frame,body,feet,art,hand=false)=>({mode,frame,art,hand,contact:{
 active:true,reason:mode,feet,hasContact:true,baseX:q.x,body,travel:0,
 footTrackGap:feet.L.x-feet.R.x,swing:null,yaw:yaw(q.dir),tick:q.tick
}});
const copy=feet=>Object.fromEntries(sides.map(k=>[k,{...feet[k]}]));
const grounded=q=>q&&q.id===RABBIT_ID&&q.y===0&&Math.abs(q.vy)<eps&&!q.run&&!q.landed&&!q.left;
export function koBridge(){
 let k=null;
 const stop=()=>{k=null;return null;};
 function start(q,p,s,g,raw,i,key){
  if(k||!grounded(q)||!grounded(p)||!s?.contact?.hasContact||!s.visible||s.frame!==HOLD_FRAME||
    p.phase!=="fight"||p.act!=="guard"||p.hp<=0||p.shield<=0||p.freeze||Math.abs(p.vx)>.002||
    q.tick!==p.tick+1||q.phase!=="round"||q.act!=="ko"||q.hp!==0||q.shield!==0||
    q.x!==p.x||q.dir!==p.dir||Math.sign(q.vx)!==-p.dir||Math.abs(q.vx)>.31||
    g.mode||g.p.length!==2||g.p[i].id!==RABBIT_ID||g.wait!==138||g.winner!==g.p[1-i].team||
    g.score[g.winner]!==1||g.score[g.p[i].team]!==0||key!==32)return null;
  const fresh=g.fx.filter(e=>e.tick===raw.tick),strike=fresh.find(e=>e.kind==="break"&&e.t===i&&e.i===1-i);
  if(!strike||strike.n<p.hp||strike.n>5||fresh.some(e=>e.kind==="wave"||e.kind==="cast"||e.kind==="hit")||
    !fresh.some(e=>e.kind==="ko"&&e.i===1-i&&e.t===-1))return null;
  const grid=rails(q.dir),feet=copy(s.contact.feet);
  if(sides.some(j=>{const f=feet[j]; return !f.stance||f.clearance!==0||f.pitch!==0||
      Math.abs(f.x-q.x-grid[j].x)>eps||Math.abs(f.z-grid[j].z)>eps;}))return null;
  const before={...zero(),...s.contact.body},older=s.older;
  const terminalVelocity=Object.fromEntries(Object.keys(zero()).map(n=>[n,older&&finite(older[n])?clamp(before[n]-older[n],-.018,.018):0]));
  k={raw:raw.tick,x:q.x,dir:q.dir,round:g.round,team:g.winner,scores:g.score.join("/"),freeze:g.freeze,ready:false,feet,before,terminalVelocity};
  return present(q,"ko-break-contact",HOLD_FRAME,before,copy(feet),{slump:0,recoil:0,side:q.dir});
 }
 function advance(q,g,raw,i,key){
  if(!k)return null;
  const age=raw.tick-k.raw;
  if(age<=0||g.p.length!==2||g.mode||g.score.join("/")!==k.scores||q.id!==RABBIT_ID)return stop();
  if(!k.ready&&g.phase==="round"&&q.act==="ko"&&q.hp===0&&g.wait===138-age&&age<138&&
       q.x===k.x&&q.y===0&&q.dir===k.dir&&g.winner===k.team&&g.round===k.round&&g.freeze===k.freeze){
   if(age<=k.freeze)return present(q,"ko-break-contact",HOLD_FRAME,k.before,copy(k.feet),{slump:0,recoil:0,side:q.dir});
   const a=age-k.freeze,h=smooth(a/31),r=smooth(a/8)*(1-smooth((a-10)/17)),rest=smooth((a-26)/15);
   // Carry the real source displacement and its last short velocity, then
   // decay that offset into one settled target; both registered shoes remain.
   const offset=a*(1-smooth(a/12));
   const body={x:at(k.before.x,k.dir*.010,h)-k.dir*.025*r+k.terminalVelocity.x*offset,
     y:at(k.before.y,-.064,h)-.012*r+.008*rest+k.terminalVelocity.y*offset,
     z:at(k.before.z,-.023,h)+k.terminalVelocity.z*offset,
     roll:at(k.before.roll,-k.dir*.102,h)+k.dir*.043*r+k.terminalVelocity.roll*offset,
     rhythm:at(k.before.rhythm,-k.dir*.12,h)+k.terminalVelocity.rhythm*offset,
     kneeOut:.20*h,runBalance:true,wallHem:.60*h,react:{stress:.24*r,expr:.75*Math.max(h,r),force:-k.dir}};
   return present(q,a<12?"ko-reel":a<42?"ko-fold":"ko-rest",HOLD_FRAME,body,copy(k.feet),{slump:h,recoil:r,side:q.dir});
  }
  const next=g.round===k.round+1,neutral=grounded(q)&&q.x===(i===0?-2.45:2.45)&&q.hp===100&&q.shield===100&&
    q.vx===0&&q.act==="idle"&&q.dir===(i===0?1:-1)&&!g.freeze&&g.winner===-1;
  if(!next||!neutral||key!==0)return stop();
  const grid=rails(q.dir),feet=Object.fromEntries(sides.map(j=>[j,{
       x:q.x+grid[j].x,z:grid[j].z,clearance:0,pitch:0,stance:true,since:q.tick-age+138}]));
  if(g.phase==="ready"&&g.wait===270-age&&g.wait>=1&&g.wait<=132&&(k.ready||g.wait===132)){
   k.ready=true;
   return present(q,"ko-new-round",1,zero(),feet,null);
  }
  if(k.ready&&g.phase==="fight"&&age===270&&g.wait===0){
   const s=present(q,"ko-new-round",1,zero(),feet,null,true);stop();return s;
  }
  return stop();
 }
 return {start,advance,stop};
}
const X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1);
function turn(b,axis,theta){
 if(!b||!theta)return;
 const v=b.parent.getWorldQuaternion(new T.Quaternion()),q=new T.Quaternion().setFromAxisAngle(axis,theta);
 b.quaternion.premultiply(v.clone().invert().multiply(q).multiply(v)).normalize();
 b.updateMatrixWorld(true);
}
export function koUpper(model,art){
 if(!art)return;
 const {bones,root}=model,{slump:h,recoil:r,side}=art;
 const across=X.clone().transformDirection(root.matrixWorld),up=Y.clone().transformDirection(root.matrixWorld),front=Z.clone().transformDirection(root.matrixWorld);
 turn(bones["torso.static"],across,.31*h-.055*r);
 turn(bones["head"],across,.25*h-.14*r);
 turn(bones["head"],up,-.12*h);
 turn(bones["ear.upright.tip"],across,.13*h);
 turn(bones["ear.fold.tip"],across,.09*h);
 for(const [j,s] of [["L",1],["R",-1]]){
  turn(bones["upper_arm."+j],front,s*(.16*h+.11*r));
  turn(bones["upper_arm."+j],across,(j==="L"?.16:.21)*h);
  turn(bones["forearm."+j],across,(j==="L"?.36:.42)*h-.08*r);
 }
}
