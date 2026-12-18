/** One ordinary left-boundary IceBao projectile break, presentation only. */
import {rails} from "./contact-plan.mjs";
import {HOLD_FRAME,yaw} from "./pose.mjs";
const E=2e-7,K=["L","R"],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};
const smooth=v=>{v=clamp(v,0,1);return v*v*v*(10+v*(-15+v*6));};
const floor=q=>q?.phase==="fight"&&q.hp>0&&q.dir===1&&q.x===-5.65&&q.y===0&&!q.run&&!q.landed&&Math.abs(q.vy)<E;
const fields=["x","y","z","roll","rhythm"];
export function iceWaveBrace(){
 let r=null;
 const stop=()=>{r=null;return null;};
 function pose(q,age){
   const tail=1-smooth((age-12)/18),receive=ease(age/3)*(1-ease((age-3)/10));
   const flare=ease(age/4)*(1-ease((age-6)/12));
   const fade=1-ease(age/8);
   const body={x:r.body.x*fade-.012*receive,y:r.body.y*fade-.015*receive,z:r.body.z*fade,
     roll:r.body.roll*fade-.059*receive,rhythm:r.body.rhythm*fade-.32*receive,runBalance:false,kneeOut:0,
     react:{stress:.16*tail+.59*flare,expr:.11*tail+.49*receive,force:-1,age,amount:r.amount}};
   const feet=Object.fromEntries(K.map(k=>[k,{...r.feet[k]}]));
   const mode=r.source==="ice"?(age===0?"ice-break-contact":age<=6?"ice-break-absorb":"ice-break-carry"):
     age===0?"guard-jab-break-contact":age<=6?"guard-jab-break-absorb":"guard-jab-break-carry";
   return {mode,age,tick:q.tick,frame:r.frame-6.2*flare,contact:{active:true,reason:mode,feet,hasContact:true,baseX:q.x,body,
     travel:0,footTrackGap:feet.L.x-feet.R.x,swing:null,yaw:yaw(q.dir),tick:q.tick}};
 }
 function start(q,prior,ctx){
   const {contact,mode,frame,visible,key,foe,hit,shot,rawTick,cast,after}=ctx;
   const alreadySeen=shot&&cast&&rawTick-cast.tick>=4&&rawTick-cast.tick<=7&&
     Math.abs(shot.y-1.16)<E&&Math.abs(shot.v+.13)<E&&shot.i===hit?.i&&
     shot.x-prior?.x>0.97&&shot.x-prior?.x<1.08&&
     !after.some(x=>x.i===shot.i&&Math.abs(x.v-shot.v)<E);
   const fromIce=alreadySeen&&prior?.shield>=7.5&&prior.shield<=10&&hit?.n===9&&Math.abs(q.vx+.157)<.001&&
     foe?.id===5&&foe.act==="one"&&foe.y===0&&foe.dir===-1&&foe.len===30&&foe.left>=12&&foe.left<=14;
   const fromJab=!alreadySeen&&!hit?.projectileCue&&hit?.n===5&&prior?.shield>3&&prior.shield<=13&&
     Math.abs(q.vx+.066)<.002&&foe?.id===5&&foe.act==="hit"&&foe.chain===1&&foe.len===17&&foe.left===11&&
     foe.dir===-1&&foe.y===0&&Math.abs(foe.x+4.1)<.002;
   if(r||(!fromIce&&!fromJab)||!visible||!floor(prior)||!floor(q)||q.tick!==prior.tick+1||key!==32||
      mode!=="hold"||frame!==HOLD_FRAME||prior.act!=="guard"||prior.left||Math.abs(prior.vx)>E||
      q.shield!==0||q.freeze!==9||q.act!=="hurt"||q.len!==43||q.left!==43||
      hit?.kind!=="break"||q.hp!==prior.hp-hit.n||!contact?.hasContact||
      !K.every(k=>contact.feet[k].stance&&contact.feet[k].clearance<=E&&
          Math.abs(contact.feet[k].pitch)<=E&&Math.abs(contact.feet[k].x-q.x-rails(1)[k].x)<=E&&
          Math.abs(contact.feet[k].z-rails(1)[k].z)<=E))return null;
   r={q,frame,source:fromIce?"ice":"jab",amount:hit.n,feet:Object.fromEntries(K.map(k=>[k,{...contact.feet[k]}])),
      body:Object.fromEntries(fields.map(k=>[k,contact.body[k]||0]))};
   return pose(q,0);
 }
 function redirectStart(q,p,info){
   const a=p.len-p.left,hit=info.hit,foe=info.foe;
   if(r.source!=="ice"||r.redirect||!info.visible||a<13||a>32||p.left>30||
      !floor(q)||q.tick!==p.tick+1||q.act!=="hurt"||q.len!==14||q.left!==14||q.freeze!==3||
      hit?.kind!=="hit"||hit.n!==5||hit.projectileCue||q.hp!==p.hp-hit.n||Math.abs(q.vx+.066)>.002||
      foe?.id!==5||foe.act!=="hit"||foe.chain!==1||foe.len!==17||foe.left!==11||foe.dir!==-1||foe.y!==0||
      !K.every(k=>r.feet[k].stance&&r.feet[k].clearance<=E&&Math.abs(r.feet[k].pitch)<=E))return null;
   const source=pose(p,a),older=pose(p,a-1);
   const v=Object.fromEntries(fields.map(k=>[k,clamp(source.contact.body[k]-older.contact.body[k],-.01,.01)]));
   r.redirect={source,v,q,start:q.tick};r.q=q;
   return {...source,tick:q.tick,mode:"break-light-redirect-contact",contact:{...source.contact,tick:q.tick,reason:"break-light-redirect-contact"}};
 }
 function redirectTail(q,key){
   const a=r.redirect,p=r.q,n=q.tick-a.start;
   if(!floor(q)||q.tick!==p.tick+1||q.hp!==p.hp||q.freeze||Math.abs(q.vx-p.vx*.72)>E||n>45)return stop();
   const hurt=p.act==="hurt"&&q.act==="hurt"&&q.len===14&&q.left===p.left-1&&q.left>0;
   const guard=q.act==="guard"&&key===32&&q.shield>1&&!q.left&&q.len===14&&(p.act==="hurt"&&p.left===1||p.act==="guard");
   if(!hurt&&!guard)return stop();
   const src=a.source,mem=1-smooth(n/11),kick=smooth(n/4)*(1-smooth((n-4)/8)),offset=n*mem;
   const body=Object.fromEntries(fields.map(k=>[k,src.contact.body[k]*mem+a.v[k]*offset]));
   body.y-=kick*.016;body.x-=kick*.008;body.roll-=kick*.062;body.rhythm-=kick*.31;
   const expr=src.contact.body.react;
   body.react={stress:expr.stress*mem+kick*.56,expr:expr.expr*mem+kick*.48,force:-1,age:n,amount:5};
   const mode=guard?"break-light-redirect-guard":"break-light-redirect-recover",hand=guard&&Math.abs(q.vx)<E;
   const frame=HOLD_FRAME+(src.frame-HOLD_FRAME)*mem-4.1*kick;
   r.q=q;return {...src,frame,mode,tick:q.tick,hand,contact:{...src.contact,body,tick:q.tick,reason:mode}};
 }
 function advance(q,key,info={}){
   if(!r)return null;
   if(r.redirect)return redirectTail(q,key);
   if(info.hit){const redirected=redirectStart(q,r.q,info);if(redirected)return redirected;}
   const p=r.q,age=q.len-q.left;
   if(!floor(q)||q.tick!==p.tick+1||q.hp!==p.hp||q.freeze||Math.abs(q.vx-p.vx*.72)>E)return stop();
   if(q.act==="guard"&&key===32&&q.shield>1&&!q.left&&q.len===43&&p.act==="hurt"&&p.left===1&&Math.abs(q.vx)<E){
      return {...pose(q,43),mode:"shared-break-recover-guard",hand:true};
   }
   if(q.act!=="hurt"||q.len!==43||q.left!==p.left-1||age>42)return stop();
   r.q=q;return pose(q,age);
 }
 return {start,advance,stop};
}
