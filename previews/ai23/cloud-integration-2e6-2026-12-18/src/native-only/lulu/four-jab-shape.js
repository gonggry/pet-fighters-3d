
// LuLu's existing accepted idle-inward-then-extend shoulder articulation,
// with its original physical same-length 2-link solver. Our four-seat
// eligibility is narrower and uses the real nearest opposing participant.
import {Vector3 as V,Quaternion as Q} from "three";
const E=2e-7,clip=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),s=x=>{x=clip(x);return x*x*(3-2*x);};
export const pulse=(x,a,b,c,d)=>s((x-a)/(b-a))*(1-s((x-c)/(d-c)));
const live=(a,b)=>a.id!==undefined&&b.hp>0&&b.team!==a.team;
const floor=o=>o&&o.hp>0&&o.y===0&&Math.abs(o.vy)<E;
const input=16;
const snapshot=(g,i)=>({...g.p[i],slot:i,tick:g.tick});
const nearest=(g,me)=>g.p.map((p,i)=>({...p,slot:i})).filter(p=>live(me,p))
 .sort((a,b)=>Math.abs(a.x-me.x)-Math.abs(b.x-me.x)||a.slot-b.slot);
export function fourFirstJab(slot){
 let prior=null,a=null,read=null,gap=null;
 const reset=()=>{prior=a=read=gap=null;};
 function step(g,keys,beforeDraw,wasFrozen){
   const p=g?.p[slot];
   if(g?.p.length!==4||g.phase!=="fight"||g.mode||g.boss||g.hazard||p?.id!==0||!p.hp){reset();return null;}
   const q=snapshot(g,slot),old=prior;prior=q;gap=null;
   const why=r=>{gap={reason:r,tick:q.tick};a=read=null;return null;};
   if(q.act!=="hit"||q.chain!==1){a=read=null;return null;}
   if(!old||q.tick!==old.tick+1||!floor(q)||!floor(old)||q.hp!==old.hp||q.run||q.landed||q.dir!==old.dir)
     return why("not a consecutive grounded uninjured ordinary jab");
   const [enemy,other]=nearest(g,q);
   if(!enemy||enemy.id!==2||!floor(enemy)||Math.sign(enemy.x-q.x)!==q.dir||
      other&&Math.abs(other.x-q.x)<Math.abs(enemy.x-q.x)+.28||
      g.p.some((p,i)=>i!==slot&&p.team===q.team&&p.hp>0&&Math.abs(p.x-q.x)<1.22&&Math.abs(p.y-q.y)<.63))
     return why("target or teammate not in the proved one-opponent approach pocket");
   if(!a){
    if(old.act!=="idle"||old.run||old.landed||!(keys?.[slot]&input)||q.len!==17||q.left!==17||
       !beforeDraw||beforeDraw.tick!==old.tick||Math.abs(beforeDraw.x-old.x)>.000003||beforeDraw.dir!==old.dir||
       enemy.act!=="idle"||Math.abs(q.vx)>E||Math.abs(enemy.x-q.x)>=1.95)return why("no genuine same-rig idle-to-first-jab entry");
    a={tick:q.tick,target:enemy.slot,dir:q.dir};
   }
   if(enemy.slot!==a.target||q.len!==17||(q.left!==old.left-1&&!(old.act==="idle"&&q.left===17)&&!(wasFrozen&&q.left===old.left)))
    return why("true target or phase changed during first jab");
   const actual=g.fx.find(e=>e.tick===g.tick&&e.i===slot&&e.t===a.target&&e.kind==="hit");
   if(actual)a.touched=g.tick;
   return read={at:a.tick,phase:1-q.left/q.len,dir:a.dir,target:a.target,distance:Math.abs(enemy.x-q.x),cause:actual?.kind??null,hitAt:a.touched??null};
 }
 return {step,reset,get gap(){return gap;}};
}
function arch(actor,shift,pole){
 const B=actor.bones,u=B.armL,f=B.forearmL,g=B.gloveL,h=u.getWorldPosition(new V()),k=f.getWorldPosition(new V()),w=g.getWorldPosition(new V());
 const long=k.distanceTo(h),short=w.distanceTo(k),goal=w.clone().add(shift),to=goal.sub(h);
 if(to.length()<1e-7||long<1e-7||short<1e-7)return;
 const dist=clip(to.length(),Math.abs(long-short)+.00001,long+short-.00001);to.normalize();
 const projection=(long*long-short*short+dist*dist)/(2*dist),rise=Math.sqrt(Math.max(0,long*long-projection*projection));
 const bend=k.clone().sub(h).add(pole);bend.addScaledVector(to,-bend.dot(to));if(bend.lengthSq()<1e-8)return;
 const elbow=h.clone().addScaledVector(to,projection).addScaledVector(bend.normalize(),rise),end=h.clone().addScaledVector(to,dist),lease=g.getWorldQuaternion(new Q());
 function twist(b,a,z){const x=new Q().setFromUnitVectors(a.normalize(),z.normalize()),q=b.parent.getWorldQuaternion(new Q());b.quaternion.premultiply(q.clone().invert().multiply(x).multiply(q)).normalize();b.updateMatrixWorld(true);}
 twist(u,k.clone().sub(h),elbow.sub(h));const now=f.getWorldPosition(new V());twist(f,g.getWorldPosition(new V()).sub(now),end.sub(now));
 g.quaternion.copy(g.parent.getWorldQuaternion(new Q()).invert().multiply(lease)).normalize();g.updateMatrixWorld(true);
}
export function drawFourJab(actor,q){
 const early=pulse(q.phase,.04,.165,.215,.354),active=pulse(q.phase,.14,.315,.446,.652),gap=s((2.02-q.distance)/.30),load=Math.max(early,active)*gap,d=q.dir;
 const drag=(early*.18+active*.20)*gap,y=(active*.045+early*.12)*gap,z=(active*-.14+early*-.19)*gap;
 if(Math.abs(drag)+Math.abs(y)+Math.abs(z)>E)arch(actor,new V(-d*drag,y,d*z),new V(0,.09*load,-d*.22*load));
}

