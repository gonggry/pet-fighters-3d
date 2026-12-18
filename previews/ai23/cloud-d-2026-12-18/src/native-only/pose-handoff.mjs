// Presentation-only, same-seat post-render ticket. This module is not a gameplay
// clock and does not authorize an unobserved state, attack, landing, or KO.
import {Vector3} from "three";
import {K} from "../game.js";
const E=2e-7, eq=(a,b)=>Math.abs(a-b)<E,finite=x=>Number.isFinite(x);
const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
const motion=new Set(["idle","guard","run","jump","hurt"]);
const impact=new Set(["hit","break","block","parry","counter"]);
const home=g=>g?.p?.length===4&&g.phase==="fight"&&!g.mode&&!g.hazard&&!g.boss&&!g.drill&&!g.ot;
const ground=p=>p?.hp>0&&eq(p.y,0)&&eq(p.vy,0)&&!p.landed;
const safe=(g,slot)=>g.p.every((p,i)=>i===slot||p.hp<=0||
   Math.abs(p.x-g.p[slot].x)>=(p.team===g.p[slot].team?.75:1.21));
const state=(g,slot)=>{const p=g.p[slot];return {at:g.tick,round:g.round,freeze:g.freeze,
   p:Object.fromEntries(["id","team","hp","shield","act","run","x","y","vx","vy","dir","landed","left","len"].map(k=>[k,p[k]]))};};
const supportOk=q=>Array.isArray(q)&&q.length===2&&q.some(x=>x.state==="plant")&&q.every(x=>
   ["plant","swing"].includes(x.state)&&[x.x,x.y,x.z].every(finite)&&x.y>=-.013&&x.y<.26);
export function shoeProbe(limbs,mesh){
 const world=new Vector3(),centers=limbs.map(()=>new Vector3());
 if(limbs.length!==2||limbs.some(x=>!x?.isBone)||mesh.some(m=>!m?.isSkinnedMesh))return ()=>null;
 return (_g,dense=false)=>{
   let physicalFloor=Infinity;
   for(let i=0;i<2;i++)limbs[i].getWorldPosition(centers[i]);
   const sides=centers.map(c=>({x:c.x,z:c.z,limit:Infinity,count:0,base:c.y}));
   for(const m of mesh){
    const n=m.geometry?.getAttribute("position")?.count;if(!n)return null;
    const jump=dense?1:Math.max(1,Math.floor(n/112)),joints=m.geometry.getAttribute("skinIndex"),weights=m.geometry.getAttribute("skinWeight"),footIndex=dense?limbs.map(o=>m.skeleton.bones.indexOf(o)):[];
    for(let i=0;i<n;i+=jump){
     m.getVertexPosition(i,world).applyMatrix4(m.matrixWorld);if(dense)physicalFloor=Math.min(physicalFloor,world.y);
     const d0=(world.x-centers[0].x)**2+(world.z-centers[0].z)**2,d1=(world.x-centers[1].x)**2+(world.z-centers[1].z)**2;
     let i0=d0<=d1?0:1;
     if(dense&&joints&&weights&&footIndex.every(a=>a>=0)){
      const labels=[joints.getX(i),joints.getY(i),joints.getZ(i),joints.getW(i)],w=[weights.getX(i),weights.getY(i),weights.getZ(i),weights.getW(i)];
      const total=footIndex.map(f=>labels.reduce((v,l,k)=>v+(l===f?w[k]:0),0));
      if(Math.max(...total)<.25)continue;
      i0=total[0]>=total[1]?0:1;
     }else if((i0===0?d0:d1)>.27**2)continue;
     const f=sides[i0];f.limit=Math.min(f.limit,world.y);if(world.y>=-.012&&world.y<=.014)f.count++;
    }
   }
   const rows=sides.map(f=>({x:f.x,z:f.z,y:f.limit,state:f.count>=3&&f.limit>=-.012&&f.limit<=.014?"plant":
    f.limit>.012&&f.limit<.26?"swing":"unknown",tag:"drawn-sole",samples:f.count}));
   if(dense)rows.physicalFloor=physicalFloor;
   return rows;
 };
}
export function poseHandoff(root,identity,guardTarget){
 const bones=[],mesh=[];
 root.traverse(o=>{if(o.isBone)bones.push(o);if(o.isSkinnedMesh&&o.morphTargetInfluences?.length)mesh.push(o);});
 const boneIndex=new Map(bones.map((o,i)=>[o.userData.name||o.name,i]));
 const expected=identity.role===0?19:20;
 const supported=bones.length===expected&&new Set(bones).size===expected;
 let host=null,enabled=false,epoch=0,last=null,older=null,previous=null,take=null,overlay=null;
 const snap=()=>({bones:bones.map(o=>[o.position.clone(),o.quaternion.clone(),o.scale.clone()]),morph:mesh.map(o=>[...o.morphTargetInfluences])});
 const apply=s=>{
  for(let i=0;i<bones.length;i++){const o=bones[i],a=s.bones[i];o.position.copy(a[0]);o.quaternion.copy(a[1]);o.scale.copy(a[2]);}
  for(let i=0;i<mesh.length;i++)for(let j=0;j<s.morph[i].length;j++)mesh[i].morphTargetInfluences[j]=s.morph[i][j];
 };
 const beginOverlay=()=>({pose:snap(),pos:root.position.clone(),rot:root.quaternion.clone(),scale:root.scale.clone(),visible:root.visible});
 const restore=()=>{if(overlay){const t=overlay;overlay=null;apply(t.pose);root.position.copy(t.pos);root.quaternion.copy(t.rot);root.scale.copy(t.scale);root.visible=t.visible;root.updateMatrixWorld(true);}};
 function reset(){restore();last=older=previous=take=null;}
 function bind(g,net){reset();epoch++;host=g;enabled=supported&&!net;}
 function step(g,keys){
  if(!enabled||g!==host||!home(g)){reset();return;}
  const slot=identity.slot,p=g.p[slot];if(p?.id!==identity.role||!p.hp){reset();return;}
  if(previous?.at===g.tick)return;
  const n=state(g,slot),old=previous;previous=n;
  if(!old||old.round!==n.round||old.at+1!==n.at){last=older=take=null;return;}
  const fresh=g.fx.filter(e=>e.tick===g.tick&&e.t===slot&&impact.has(e.kind));
  if(take){
   // A live guard was already selected by authority. This is only a short
   // visual carry across decaying residual knockback, not contact or defense logic.
   const stance=typeof guardTarget==='function'&&!fresh.length&&!n.freeze&&!old.freeze&&
     keys?.[slot]===K.guard&&ground(old.p)&&ground(p)&&p.act==='guard'&&old.p.run===0&&p.run===0&&
     old.p.shield===p.shield&&p.shield>0&&p.hp===take.hp&&old.p.hp===take.hp&&
     old.p.dir===p.dir&&p.dir===take.mark.dir&&Math.abs(old.p.vx)<=.0045&&
     eq(p.x,old.p.x+old.p.vx)&&Math.abs(p.vx)<=Math.abs(old.p.vx)+E&&safe(g,slot)&&
     take.paintedAt===old.at&&!p.left&&Math.abs(p.x)<=4.52;
   const entering=old.p.act==='hurt'&&old.p.left===1&&take.active===take.len-1&&take.exit?.at===old.at;
   const continuing=old.p.act==='guard'&&take.tailAge>0&&take.tailAge<40&&take.exit;
   if(stance&&(entering||continuing)){
     take.tailAge=(take.tailAge??0)+1;take.tick=n.at;take.freeze=0;return;
   }
   if(take.tailAge){take=null;return;}
   const same=old.freeze>0&&n.freeze===old.freeze-1&&!fresh.length&&p.act==="hurt"&&p.hp===take.hp&&
    ["x","y","vx","vy","shield","left","len","run","dir","landed"].every(k=>p[k]===old.p[k]);
   if(same){take.tick=n.at;take.freeze=n.freeze;return;}

   const sameHurt=!fresh.length&&!n.freeze&&!old.freeze&&p.act==="hurt"&&p.hp===take.hp&&p.dir===take.mark.dir&&
     ground(p)&&p.len===take.len&&p.left===old.p.left-1&&p.left>0&&Math.abs(p.x-old.p.x)<=.185&&
     eq(p.x,old.p.x+old.p.vx)&&Math.abs(p.vx)<=Math.abs(old.p.vx)+E&&safe(g,slot);
   if(sameHurt&&take.paintedAt===old.at){
    take.tick=n.at;take.freeze=0;take.active=n.p.len-n.p.left;return;
   }
   take=null;
  }
  if(!fresh.length)return;
  take=null;
  if(fresh.length!==1||!ground(old.p)||!ground(p)||old.freeze||n.freeze<2||n.freeze>9||
     p.act!=="hurt"||p.len!==p.left||p.left<=0||p.dir!==old.p.dir||p.shield!==old.p.shield||
     Math.abs(p.x-old.p.x)>.116||Math.abs(p.vx)>.185||Math.abs(p.x)>4.52||
     !safe(g,slot)||!last?.certified||last.epoch!==epoch||last.at!==old.at||last.dir!==p.dir||
     last.quality!=="authored"||!["idle","guard","run"].includes(last.action))return;
  const e=fresh[0],owner=g.p[e.i];
  if(e.kind!=="hit"||e.i===slot||!owner||owner.team===p.team||!Number.isFinite(e.n)||e.n<=0||p.hp!==old.p.hp-e.n)return;
  take={mark:last,startedFreeze:n.freeze,freeze:n.freeze,hitAt:n.at,tick:n.at,hp:p.hp,owner:e.i,amount:e.n,len:p.len,active:0,paintedAt:null};
 }
 function draw(g,record,clip,count,net,probe){
  const p=g?.p?.[identity.slot];
  if(!enabled||g!==host||!home(g)||net||count!==identity.meshCount||!root.visible||p?.id!==identity.role||
     !p.hp||!motion.has(p.act)||record?.action!==p.act||record.tick!==g.tick||clip?.terminal||clip?.koReception)return null;
  // The active cursor only crosses observed draws, not a failed skin or a
  // skipped frame. Held samples are never repurposed as locomotion sources.
  if(clip?.handoff&&take?.tick===g.tick&&clip.handoff.entered===take.hitAt){
   take.paintedAt=g.tick;
   if(!take.tailAge&&typeof guardTarget==='function'&&take.active===take.len-1&&
      clip.motionPhase==='shared-hurt-grounded-recovery'&&Math.abs(root.position.x-p.x)<E){
     const feet=probe?.(g,true);
     take.exit=supportOk(feet)&&feet.every(q=>q.state==='plant')?{at:g.tick,snapshot:snap(),feet}:null;
   }
   return null;
  }
  // Keep geometry-aware authorization separate from the fact the body drew.
  const q=ground(p)&&!!clip?probe?.(g):null;
  const good=!!clip&&supportOk(q)&&Math.abs(root.position.x-p.x)<=.10&&Math.abs(root.position.y-p.y)<=.014;
  const quality=clip?"authored":"native-neutral",stamp={at:g.tick,epoch,dir:p.dir,x:p.x,y:p.y,hp:p.hp,
    rx:root.position.x,ry:root.position.y,rz:root.position.z,
    playbackTick:finite(clip?.playbackTick)?clip.playbackTick:null,
    action:p.act,kind:clip?.motionPhase??null,certified:good,quality,support:q};
  if(last?.at===g.tick&&last.certified&&!good)return null;
  // Keep a true previous authority sample. Repeated draws may update the
  // last source to the actual presented subframe, never the previous tick.
  if(last?.at!==g.tick)older=last;
  last={...stamp,snapshot:good?snap():null,clip:good?{clip:clip.clip,clipTime:clip.clipTime}:null};
  return last.at===older?.at+1&&last.action!==older.action||good&&older?.certified!==good?
    {...stamp,context:last.at===older?.at+1?older.action:null}:null;
 }
 function paint(g,p,z,stock,net,airGap,target,probe,placeOnFloor,geometry){
  const r=take,q=g?.p?.[identity.slot];
  if(!enabled||g!==host||net||!home(g)||!r||!q||stock||airGap||
     r.tick!==g.tick||r.freeze!==g.freeze||q.hp!==r.hp||q.act!==(r.tailAge?'guard':'hurt')||!ground(q)||!safe(g,identity.slot)||
     q.dir!==r.mark.dir||Math.abs(z-r.mark.rz)>E||(!r.active&&Math.abs(q.x-r.mark.x)>.116))return null;
  if(r.tailAge){
   if(typeof guardTarget!=='function'||!r.exit||typeof probe!=='function')return null;
   overlay=beginOverlay();const desired=guardTarget();
   if(!desired){restore();return null;}
   const a=r.exit.snapshot,b=snap(),w=smooth(r.tailAge/4);
   apply({bones:a.bones.map(([x,q,k],i)=>[x.clone().lerp(b.bones[i][0],w),q.clone().slerp(b.bones[i][1],w),k.clone().lerp(b.bones[i][2],w)]),
     morph:a.morph.map((m,i)=>m.map((n,j)=>n+(b.morph[i][j]-n)*w))});
   root.position.set(q.x,q.y,z);root.updateMatrixWorld(true);root.visible=true;geometry?.conform?.();
   const feet=probe(g,true),floor=feet?.physicalFloor;
   if(!supportOk(feet)||!feet.every(p=>p.state==='plant')||!finite(floor)||floor<-.002||floor>.025||
     feet.some((p,i)=>Math.hypot(p.x-r.exit.feet[i].x,p.z-r.exit.feet[i].z)>.022)){restore();return null;}
   return {...desired,motionPhase:'shared-grounded-guard-tail',
     clipAuthoring:'Trusted rendered final hurt into actual held guard, under measured pair-of-shoes',
     handoff:{qualified:true,entered:r.hitAt,source:r.exit.at,age:r.tailAge,support:feet,soleLowest:floor,guardTail:true}};
  }
  if(r.active){
   // An adapter supplies an actual authored local-space hit / settled target.
   // The generic layer does not invent a neutral clip or maintain world pins
   // during gameplay knockback. Intentional skid follows the game root.
   if(typeof target!=="function"||typeof probe!=="function")return null;
   overlay=beginOverlay();
   const age=r.active, desired=target(age,r.len,r.amount);
   if(!desired){restore();return null;}
   const goal=snap(),origin=r.mark.snapshot,w=smooth(age/4), load=smooth((age-r.len*.58)/(r.len*.35));
   // Keep the real take lower-chain through broad skid, then settle only as its authoritative speed attenuates.
   const bound=(i)=>/root|pelvis|crouch|thigh|shin|foot|ankle|shoe|leg|heel/i.test(bones[i].name)?load:w;
   const mixed={bones:goal.bones.map(([x,q,k],j)=>{const v=bound(j);return [origin.bones[j][0].clone().lerp(x,v),origin.bones[j][1].clone().slerp(q,v),origin.bones[j][2].clone().lerp(k,v)];}),
    morph:goal.morph.map((t,j)=>t.map((x,k)=>origin.morph[j][k]+(x-origin.morph[j][k])*w))};

   apply(mixed);
   // The adapter can damp specific return joints from the real entering pose;
   // cloth driven by bone-relative corrections belongs to the resultant pose.
   geometry?.tune?.(age,r.len,(name,weight)=>{
    const i=boneIndex.get(name);
    if(i===undefined||!finite(weight)||weight<0||weight>1)return;
    const b=bones[i],from=origin.bones[i];
    b.position.lerp(from[0],1-weight);b.quaternion.slerp(from[1],1-weight);b.scale.lerp(from[2],1-weight);
   });
   root.position.set(q.x,q.y,z);root.updateMatrixWorld(true);root.visible=true;geometry?.conform?.();
   let s=probe(g,true),low=s?.physicalFloor;
   if(finite(low)&&Math.abs(low-.003)<=.050&&typeof placeOnFloor==="function"){
    placeOnFloor(.003-low);root.updateMatrixWorld(true);geometry?.conform?.();s=probe(g,true);low=s?.physicalFloor;
   }
   if(!s||!finite(low)||low<-.002||low>.025||!s.some(f=>f.state==="plant")){restore();return null;}
   return {...desired,motionPhase:"shared-hurt-grounded-recovery",
    clipAuthoring:"Accepted last-drawn pose transitions to pinned active hurt; authoritative skid and measured ground",
    reaction:{kind:"hit",sourceSlot:r.owner,phase:"active-recovery",effectTick:r.hitAt,amount:r.amount,freeze:0,age},
    handoff:{qualified:true,entered:r.hitAt,source:r.mark.at,playback:r.mark.playbackTick,sourcePhase:r.mark.kind,support:s,soleLowest:low,freeze:0,age}};
  }
  // Copy local TRS from a submitted pose and use the authoritative draw root
  // exactly. Do not preserve absolute world bones once the fighter moves.
  overlay=beginOverlay();apply(r.mark.snapshot);root.position.set(q.x,q.y,z);root.updateMatrixWorld(true);root.visible=true;
  return {...r.mark.clip,motionPhase:"shared-hurt-contact-hold",
   clipAuthoring:"Actually rendered same-seat grounded pose, original hitstop only; no claim on recovery",
   reaction:{kind:"hit",sourceSlot:r.owner,phase:r.tick===r.hitAt?"contact":"held",effectTick:r.hitAt,amount:r.amount,freeze:r.freeze},
   handoff:{qualified:true,entered:r.hitAt,source:r.mark.at,playback:r.mark.playbackTick,
    sourcePhase:r.mark.kind,support:r.mark.support,freeze:r.freeze}};
 }
 return {bind,step,draw,paint,restore};
}

