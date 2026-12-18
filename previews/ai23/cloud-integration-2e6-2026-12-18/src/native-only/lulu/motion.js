import {Vector3 as V,Quaternion as Q} from 'three';
import {actor,clips} from './rig.js';
const guard0=['guard',0],activeMap=['idle','run','dash','jump','hit','two','one','hurt','guard','super','ko','win'];
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x)),s=x=>{x=clamp(x);return x*x*(3-2*x)};
const pulse=(x,a,b,c,d)=>s((x-a)/(b-a))*(1-s((x-c)/(d-c)));
const axis={x:new V(1,0,0),y:new V(0,1,0),z:new V(0,0,1)},pi=Math.PI;
export async function route(bytes,koTune={}){
 clips.guard=737;clips.teamLanding=593;
 const a=await actor(bytes);
 const B=a.bones,mesh=[...a.nodes.values()];
  const cache={},point=new V(),down=new Q(); let koStarted=null, latestGuard=-Infinity, recentAttack=null, queuedLaunchSettle=false, heldGuardChain2=false, shownGuard=null, priorAct=null, guardExit=null;
 let priorRun=0, planted=null, leftRight=null, plantFrame=-Infinity, walkDistance=0, travel=0, walkAt=0,lastX=null, reverseDelta=0,reversalLean=0;
 const tread=a.nodes.get(51), sv=tread.geometry.attributes.skinIndex,sw=tread.geometry.attributes.skinWeight;
 const wear={L:[],R:[]};
 for(let j=0;j<sv.count;j++){
  let k=0;for(let m=1;m<4;m++)if(sw.array[j*4+m]>sw.array[j*4+k])k=m;
  const n=tread.skeleton.bones[sv.array[j*4+k]].name.toLowerCase().replace(/[^a-z]/g,'');
  if(n==='shoel')wear.L.push(j);if(n==='shoer')wear.R.push(j);
 }
 const sample=(side)=>{
  const b=B['shoe'+side];let min=Infinity;
  for(const j of wear[side]){tread.getVertexPosition(j,point).applyMatrix4(tread.matrixWorld);min=Math.min(min,point.y);}
  return {pos:b.getWorldPosition(new V()),rotation:b.getWorldQuaternion(new Q()),ground:min};
 };
 function anatomicallyPin(side,target,blend){
  const upper=B['thigh'+side],lower=B['shin'+side],foot=B['shoe'+side];
  const h=upper.getWorldPosition(new V()),k=lower.getWorldPosition(new V()),f=foot.getWorldPosition(new V());
  const goal=f.clone().lerp(target.pos,blend);
  const dir=goal.clone().sub(h),lift=k.clone().sub(h);
  const a=lift.length(),b=f.distanceTo(k),dist=clamp(dir.length(),Math.abs(a-b)+.00001,a+b-.00001);
  dir.normalize();const kneeT=(a*a-b*b+dist*dist)/(2*dist),rise=Math.sqrt(Math.max(0,a*a-kneeT*kneeT));
  const bend=lift.clone().addScaledVector(dir,-lift.dot(dir));
  if(bend.lengthSq()<1e-8)bend.set(0,0,1).addScaledVector(dir,-dir.z);
  const desiredKnee=h.clone().addScaledVector(dir,kneeT).addScaledVector(bend.normalize(),rise);
  function align(bone,from,to){
   const q=new Q().setFromUnitVectors(from.normalize(),to.normalize()),p=bone.parent.getWorldQuaternion(new Q());
   bone.quaternion.premultiply(p.clone().invert().multiply(q).multiply(p)).normalize();bone.updateMatrixWorld(true);
  }
  align(upper,k.clone().sub(h),desiredKnee.clone().sub(h));
  const k1=lower.getWorldPosition(new V()),f1=foot.getWorldPosition(new V()),p1=h.clone().addScaledVector(dir,dist);
  align(lower,f1.sub(k1),p1.sub(k1));
  const orientation=foot.getWorldQuaternion(new Q()).slerp(target.rotation,blend);
  foot.quaternion.copy(foot.parent.getWorldQuaternion(new Q()).invert().multiply(orientation)).normalize();foot.updateMatrixWorld(true);
 }
 function aimArchedPunch(shift){
  const u=B.armL,f=B.forearmL,g=B.gloveL,h=u.getWorldPosition(new V()),k=f.getWorldPosition(new V()),w=g.getWorldPosition(new V());
  const long=k.distanceTo(h),short=w.distanceTo(k),goal=w.clone().add(shift),to=goal.sub(h);
  const dist=clamp(to.length(),Math.abs(long-short)+.00001,long+short-.00001);
  to.normalize();
  const projection=(long*long-short*short+dist*dist)/(2*dist);
  const rise=Math.sqrt(Math.max(0,long*long-projection*projection)), bend=k.clone().sub(h);
  bend.addScaledVector(to,-bend.dot(to));
  if(bend.lengthSq()<1e-8)return;
  const desired=h.clone().addScaledVector(to,projection).addScaledVector(bend.normalize(),rise);
  const end=h.clone().addScaledVector(to,dist);
  const gloveQ=g.getWorldQuaternion(new Q());
  function twist(b,was,want){
   const x=new Q().setFromUnitVectors(was.normalize(),want.normalize()),q=b.parent.getWorldQuaternion(new Q());
   b.quaternion.premultiply(q.clone().invert().multiply(x).multiply(q)).normalize();b.updateMatrixWorld(true);
  }
  twist(u,k.clone().sub(h),desired.sub(h));const k2=f.getWorldPosition(new V());
  twist(f,g.getWorldPosition(new V()).sub(k2),end.sub(k2));
  g.quaternion.copy(g.parent.getWorldQuaternion(new Q()).invert().multiply(gloveQ)).normalize();g.updateMatrixWorld(true);
 }
 const frames={guard:[0,64,256,736],team:[0,96,272,368,528,688,928],hurt:[0,32,64,112,256,384,528],stride:[0,112,224,336,448,560,672,736],
  duel:[0,96,320,360,430,544],teamLanding:[0,32,48,128,200,256,384,518,560,592]};
 const freeze=(k,i)=>{
  a.pose(k,i,0,1,0,0);return {p:Object.values(B).map(b=>[b.position.clone(),b.quaternion.clone()]),
   face:mesh.map(b=>b.morphTargetInfluences?.slice()??null)};
 };
 for(const [k,v]of Object.entries(frames))cache[k]=Object.fromEntries(v.map(i=>[i,freeze(k,i)]));
 const key=Object.keys(B),cores=Object.values(B),localBase=cache.guard[0];
 const upper=["body","head","armL","armR","forearmL","forearmR","gloveL","gloveR"];
 let active=0,lastTick,signature,lastUnit=null,phaseStart,prev=localBase,transition=0,selected=localBase,reason=null,fbody=null;
 const dt=3;
 function L(X,Y,blend){
  if(blend===0)return X;if(blend===1)return Y;
  return {p:X.p.map(([q,v],i)=>[q.clone().lerp(Y.p[i][0],blend),v.clone().slerp(Y.p[i][1],blend)]),
   face:X.face.map((f,i)=>f?f.map((x,j)=>x+(Y.face[i][j]-x)*blend):null)};
 }
 function keyPose(set,j,next,amp){return L(cache[set][j],cache[set][next],amp);}
 function pick(P,row,u){
  const k=P.act,age=active-phaseStart,n=clamp(1-(P.left||0)/Math.max(1,P.len||17)),inAir=P.y>0;
  const shove=Math.min(1,Math.abs(P.vx||0)*4.7);
  if(k==='hurt')return inAir?keyPose('teamLanding',32,200,s(n)):keyPose('hurt',32,256,s(n));
  if(k==='guard')return keyPose('guard',0,256,s((age+1)/5));
  if(k==='win')return keyPose('guard',0,256,.23+.16*Math.sin(age*.11));
  if(k==='ko')return keyPose('hurt',64,112,.7);
  if(k==='jump')return keyPose('teamLanding',32,518,s(clamp((P.y||0)/1.1)));
  if(k==='dash')return keyPose('stride',112,448,s((age+1)/8));
  if(k==='run'&&koTune.gait)return keyPose('guard',0,64,.05);
  if(k==='run'){
    const p=((P.stride??0)/6.283185)%1,si=Math.min(5,Math.max(0,Math.floor(p*6))),steps=[0,112,224,336,448,560,672];
    return L(localBase,keyPose('stride',steps[si],steps[si+1],p*6-si),shove*.79+.20);
  }
  if(k==='hit'){
   const c=P.chain, e=pulse(n,0,.26,.36,.9);
   if(inAir)return keyPose('teamLanding',128,c===1?384:560,e);
   if(c===1)return keyPose('team',0,96,e);
   if(c===2)return keyPose('team',272,368,e);
   if(c===3)return keyPose('team',528,688,e);
  }
  if(k==='one')return keyPose('guard',0,256,pulse(n,0,.33,.56,1));
  if(k==='two')return keyPose('team',272,368,pulse(n,0,.4,.60,1)*.80);
  if(k==='super')return keyPose('team',272,688,pulse(n,0,.3,.58,1)*.81);
  return keyPose('guard',0,64,.15+.12*Math.sin(u*.04));
 }
 function render(row,x,y,d,details,opponent){
  const age=active-phaseStart;
  // A grounded fatal launch out of committed super/second-strike poses is frozen before
  // its upward velocity can advance. Keep the initial hit pose, then let the
  // same native rig release into its collapse pose before back/hip contact.
  // Round wait already advances during the result hold; do not consume game
  // ticks, unfreeze combat, move an actor origin, or reduce the floor gate.
  const launchSettling=queuedLaunchSettle&&details.act==="ko";
  const launchBlend=launchSettling?s((koStarted-row.wait-6)/4):0;
  const f=launchBlend?L(selected,keyPose("hurt",64,112,.7),launchBlend):selected;
  for(const [i,b]of cores.entries()){b.position.copy(f.p[i][0]);b.quaternion.copy(f.p[i][1]);}
  for(const [i,m]of mesh.entries())if(f.face[i])for(const [j,v]of f.face[i].entries())m.morphTargetInfluences[j]=v;
  a.root.rotation.y=d*pi/2;a.root.position.set(x,y,0);a.root.updateMatrixWorld(true);
  // Bounded, read-only contact shaping based on PRESENT opposing pose, never a lookahead.
  // No translation, no new game action; boots and role origins stay in their original lanes.
  const close=clamp((2.0-Math.abs(opponent.x-x))/.27), sameLevel=clamp(1-Math.abs(opponent.y-y)/.26);
  const incoming=1-opponent.left/Math.max(1,opponent.len||1),closing=details.act==='idle';
  const superWindup=closing&&opponent.act==='super'?pulse(incoming,.22,.37,.44,.60):0;
  const secondary=closing&&d===-1? (opponent.act==='two'?pulse(incoming,.23,.42,.52,.72):
    opponent.act==='hit'?pulse(incoming,.08,.26,.39,.61):0):0;
  const windup=Math.max(superWindup,secondary);
  const contact=details.act==='ko'?1-s((koStarted-row.wait-1)/6):0;
  const lead=Math.max(close*sameLevel*windup,close*contact);
  function flex(name,direction,degrees, mirror=true) {
   const b=B[name],p=b.parent.getWorldQuaternion(new Q()),r=new Q().setFromAxisAngle(axis[direction],degrees*(mirror?d:1)*pi/180);
   b.quaternion.premultiply(p.clone().invert().multiply(r).multiply(p)).normalize();b.updateMatrixWorld(true);
  }
  // Keep the second strike legible against Panda's raised shoe. Carry a
  // small change of shoulder pitch through contact and the first recoil;
  // no hand scaling, root shift, result hold change, or re-aimed hitbox.
  if(details.act==="hit"&&details.chain===2&&y<=.001&&opponent.id===2&&Math.sign(opponent.x-x)===d){
   const altitude=opponent.y-y,dist=Math.abs(opponent.x-x),phase=1-details.left/Math.max(1,details.len);
   const clearance=pulse(phase,.13,.33,.485,.63)*pulse(altitude,.90,1.25,1.55,1.80)*s((1.98-dist)/.30);
   if(clearance>0)flex("armR","z",-9*clearance);
  }
  const guarding=details.act==='guard'||details.act==='idle'&&row.tick-latestGuard<5;
  const shieldBrace=guarding&&opponent.act==='hit' ?
    close*sameLevel*pulse(incoming,.04,.17,.68,.92)*(details.act==='guard'?1:1-s((row.tick-latestGuard)/5)) :0;
  // Carry a real close second strike through the opponent recovery and next-chain
  // blend rather than dropping the brace at its counter reset. Only the native
  // chest, head and guard hands articulate; the shield and feet remain anchored.
  let carried=0, extraBrace=0;
  if(details.act==="guard"&&opponent.id===2&&opponent.act==="hit"&&Math.sign(opponent.x-x)===d){
   const carry=.205;
   if(opponent.chain===2)extraBrace=close*sameLevel*pulse(incoming,.145,.31,.68,.88);
   if(opponent.chain===3&&heldGuardChain2){carried=close*sameLevel*(1-s(incoming/carry));extraBrace=carried;}
  }
  const guardPressure=Math.max(shieldBrace,carried);
  if(koTune.guard && guardPressure>0){
   const [trunk,leadArm,trailArm,nod,spread]=koTune.guard;
   flex("body","z",guardPressure*trunk);
   flex("armL","z",guardPressure*leadArm);
   flex("armR","z",guardPressure*trailArm);
   flex("armL","x",guardPressure*spread,false);
   flex("armR","x",-guardPressure*spread,false);
   flex("head","z",guardPressure*nod);
  }
  if(extraBrace>0){
   const tr=B.body;
   tr.position.add(new V(-d*.075*extraBrace,0,0).applyQuaternion(tr.parent.getWorldQuaternion(new Q()).invert()));
   tr.updateMatrixWorld(true);
   flex("body","z",14*extraBrace);
   flex("head","z",14*extraBrace);
   flex("armL","z",-4*extraBrace);
   flex("armR","z",-4*extraBrace);
   // On this catch side, the left glove rests higher and slightly turned out.
   if(d===1){flex("armL","y",6*extraBrace);flex("armL","z",9*extraBrace);}
  }
  if(koTune.entry && lead>0){
   const [elbow,trail,spread,neck,trunk=0]=koTune.entry;
   flex("body","z",lead*trunk);
   flex('armL','z',lead*elbow); flex('armR','z',lead*trail);
   flex('armL','x',lead*spread,false); flex('armR','x',-lead*spread,false);
   flex('head','z',contact*close*neck);
  }
  // Offset the body's articulation, not the arena slot or the opponent.
  // Compare real active side kick and immediate KO body continuity only.
  const kick=recentAttack?.id===2&&recentAttack.act==='hit'&&recentAttack.chain===3;
  const slip=kick?close*sameLevel*Math.max(contact,closing?pulse(incoming,.08,.25,.40,.56):0):0;
  if(koTune.sideKick&&slip>0){
   const [roll,translation,yaw,tilt,fold,recoil=0,foldDown=0]=koTune.sideKick;
   const torso=B.body,control=torso.parent.getWorldQuaternion(new Q()).invert();
   torso.position.add(new V(-recoil*slip*d,-foldDown*slip,translation*slip*d).applyQuaternion(control));torso.updateMatrixWorld(true);
   flex('body','x',roll*slip);flex('body','y',yaw*slip);flex('body','z',tilt*slip);
   flex('head','x',-.36*roll*slip);
   flex('armL','x',fold*slip);flex('armR','x',-.65*fold*slip);
  }
  // Presentation-only collapse continues over the authoritative round
  // countdown even while combat freeze itself stays non-zero.
  if(details.act==='ko'){
   const age=koStarted-row.wait, step=(start,end)=>s((age-start)/(end-start)),fall=step(1,15),hip=step(6,17),release=step(12,25);
   const {roll=78,left=54,right=68,knee=12,ankle=12,arm=8,lag=7,side=8,face=12}=koTune;
   function rotate(k,axisName,angle){
    if(!angle)return;
    const b=B[k],p=b.parent.getWorldQuaternion(new Q()),r=new Q().setFromAxisAngle(axis[axisName],angle*d*pi/180);
    b.quaternion.premultiply(p.clone().invert().multiply(r).multiply(p)).normalize();b.updateMatrixWorld(true);
   }
   B.ROOT.quaternion.premultiply(down.setFromAxisAngle(axis.x,-roll*pi/180*fall)).normalize();B.ROOT.updateMatrixWorld(true);
   rotate('ROOT','x',side*step(11,19));
   rotate('thighL','z',left*hip);rotate('shinL','z',knee*step(lag,22));rotate('shoeL','z',ankle*release);
   rotate('thighR','z',right*step(lag,17));rotate('shinR','z',.85*knee*step(lag+1,22));rotate('shoeR','z',ankle*release);
   rotate('armL','z',arm*release);rotate('armR','z',-arm*.65*release);
   rotate('head','z',-face*step(10,23));
   const closed=.92*step(14,28);
   for(const m of mesh){
    const w=m.morphTargetInfluences,d=m.morphTargetDictionary;
    if(d?.Blink!==undefined){w[d.Blink]=Math.max(w[d.Blink],closed);w[d.MidBlink]=Math.max(w[d.MidBlink],.14*step(5,13)*(1-release));}
   }
   koTune.history=age;
  }
  // Begin at the prior actually drawn upper-body brace, not the unbraced
  // clip source. The current counter remains active during the handoff.
  if(guardExit&&(details.act==="hit"||details.act==="hurt")&&opponent.id===2&&opponent.act==="hit"&&opponent.chain===3&&d===guardExit.dir){
   const time=6,compression=.26,body=26,nod=2,arm=27,elbow=-6,contour=[.30,.64,.98];
   const release=clamp((active-guardExit.at+1)/time), retained=1-s(release);
   for(const [k,pos,q] of guardExit.upper){B[k].position.lerp(pos,retained);B[k].quaternion.slerp(q,retained);}
   B.body.updateMatrixWorld(true);
   const tap=1-details.left/Math.max(1,details.len);
   const counter=details.act==="hit";
   // Shape the first real wind-up samples, preserving an upward hand path
   // around the advancing shoe. On real hurt, carry the recoil as spacing opens.
   const u=tap*17,curve=u<=1?contour[0]+(contour[1]-contour[0])*s(u):contour[1]+(contour[2]-contour[1])*s(u-1);
   const strike=counter?curve*(1-s((tap-.18)/.24)):1-s((tap-.085)/.66);
   const room=counter?close:s((2.26-Math.abs(opponent.x-x))/.43);
   const h=room*sameLevel*strike;
   if(h>0){if(compression){const tr=B.body;tr.position.add(new V(-d*compression*h,0,0).applyQuaternion(tr.parent.getWorldQuaternion(new Q()).invert()));tr.updateMatrixWorld(true);}
    flex("body","z",body*h);flex("head","z",nod*h);
    const hand=elbow&&counter?s((tap+.065)/.132)*h/Math.max(.1,strike):h;
    flex("armL","z",arm*hand);
    if(elbow&&counter)flex("forearmL","z",elbow*hand);
    if(counter){
     // The preceding active samples wind up; the reached up-and-forward
     // strike starts within the authored attack phase, not on a later rule tick.
     const grow=pulse(tap,.047,.116,.17,.30);
     if(grow>0)aimArchedPunch(new V(d*.145*grow,.04*grow,-.06*grow));
    }
   }
  }
  // A counter that had time to travel farther needs its own elbow fold
  // only once a real hit interrupts it. Never arm this from a preview pose.
  if(guardExit?.interruptedAt>3&&details.act==="hurt"&&opponent.id===2&&opponent.act==="hit"&&opponent.chain===3&&d===guardExit.dir){
   const t=1-details.left/Math.max(1,details.len),late=s((guardExit.interruptedAt-3)/1);
   const room=s((2.24-Math.abs(opponent.x-x))/.45),vertical=1-s((Math.abs(opponent.y-y)-.145)/.20);
   const recoil=late*room*vertical*(1-s((t-.05)/.41));
   if(recoil>0){
    flex("armL","y",-14*recoil);flex("armL","z",17*recoil);
    flex("forearmL","z",-10*recoil);
   }
  }
  if(details.act==="guard")shownGuard={dir:d,upper:upper.map(k=>[k,B[k].position.clone(),B[k].quaternion.clone()])};
  let footAnchor=null;
  if(koTune.gait&&details.act==='run'&&y<.001&&priorRun){
    const [amplitude,rise,compress,cycle]=koTune.gait,stepFade=s(Math.min(1,walkAt/3)),phase=(walkDistance/(.082*cycle))%1;
    B.ROOT.position.y-=compress*stepFade;B.ROOT.updateMatrixWorld(true);
    flex('body','z',-(travel*4)*d*stepFade);
    flex('armL','z',Math.sin(phase*2*pi)*3.5*stepFade);
    flex('armR','z',-Math.sin(phase*2*pi)*3.5*stepFade);
    for(const [side,offset] of [['L',0],['R',.5]]){
     const p=(phase+offset)%1,stance=p<.5,u=stance?p*2:(p-.5)*2;
     const reach=stance?amplitude*(1-2*u):amplitude*(-1+2*s(u));
     const lift=stance?0:rise*Math.sin(u*pi);
     const shoe=B['shoe'+side],base=shoe.getWorldPosition(new V()),orientation=shoe.getWorldQuaternion(new Q());
     anatomicallyPin(side,{pos:base.add(new V(reach*travel*stepFade,(compress+lift)*stepFade,0)),rotation:orientation},1);
    }
    footAnchor={style:'authored-gait',phase,travel};
    const ageFromReverse=row.tick-plantFrame;
    // Tiny support-side pelvis counter-shift (bone only) lets the
    // hinge reach naturally without offsetting the visible stage actor.
    function supportShift(dx){
      if(!dx)return;
      const u=new V(dx,0,0).applyQuaternion(B.ROOT.parent.getWorldQuaternion(new Q()).invert());
      B.ROOT.position.add(u);B.ROOT.updateMatrixWorld(true);
    }
    if(koTune.plant&&planted&&ageFromReverse<4){
      const near=sample(planted.side);
      if(ageFromReverse===0){
       reverseDelta=clamp(planted.pos.x-near.pos.x,-.218,.218);
       const corrected={pos:near.pos.clone().add(new V(reverseDelta,planted.pos.y-near.pos.y,planted.pos.z-near.pos.z)),rotation:planted.rotation};
       anatomicallyPin(planted.side,corrected,1);
       const need=corrected.pos.x-sample(planted.side).pos.x;
       reversalLean=clamp(need,-.047,.047);
       if(Math.abs(reversalLean)>.001){supportShift(reversalLean);anatomicallyPin(planted.side,corrected,1);}
       const side=planted.side==='L'?'R':'L',swing=sample(side),near2=sample(planted.side),needed=near2.ground+.025-swing.ground;
       if(needed>0)anatomicallyPin(side,{pos:swing.pos.clone().add(new V(0,needed,0)),rotation:swing.rotation},1);
      }else{
       const relax=1-s(ageFromReverse/4);supportShift(reversalLean*relax);
       const d=clamp(reverseDelta*relax,-.175,.175);
       anatomicallyPin(planted.side,{pos:near.pos.clone().add(new V(d,0,0)),rotation:near.rotation},1);
      }
      footAnchor={...footAnchor,side:planted.side,ageFromReverse,reverseDelta,reversalLean};
    }
  }
  // Optional isolated motion-only heel pivot. The supporting left heel remains in the original footprint;
  // the right boot and normal floor check remain untouched. No rule, stance root, or shield changes.
  let guardHeel=null;
  if(koTune.guardLeftHeelStudy&&details.act==='guard'&&opponent.id===2&&opponent.act==='hit'&&opponent.chain===3&&Math.sign(opponent.x-x)===d&&opponent.dir===-d&&y<=.001&&opponent.y<=.001){
   const [angle,in0,in1,out0,out1,maxGap]=koTune.guardLeftHeelStudy;
   const grip=pulse(incoming,in0,in1,out0,out1)*s((maxGap-Math.abs(opponent.x-x))/.185);
   if(grip>0){
    const support=wear.L.map(j=>({j,v:tread.getVertexPosition(j,new V()).applyMatrix4(tread.matrixWorld)}));
    const low=Math.min(...support.map(p=>p.v.y));
    const bottom=support.filter(p=>p.v.y<low+.018).sort((a,b)=>d*(a.v.x-b.v.x));
    if(bottom.length>=6){
     const heel=bottom.slice(0,Math.max(3,Math.ceil(bottom.length*.30))),idx=heel.map(p=>p.j),h=heel.reduce((v,p)=>v.add(p.v),new V()).divideScalar(heel.length);
     const initial=sample('L'),turn=new Q().setFromAxisAngle(axis.y,angle*grip*pi/180);
     const goal=initial.pos.clone().sub(h).applyQuaternion(turn).add(h);
     anatomicallyPin('L',{pos:goal,rotation:turn.clone().multiply(initial.rotation)},1);
     const after=idx.reduce((v,i)=>v.add(tread.getVertexPosition(i,new V()).applyMatrix4(tread.matrixWorld)),new V()).divideScalar(idx.length);
     guardHeel={grip,angle:angle*grip,heelError:after.distanceTo(h),heel:after.toArray(),goal:goal.toArray()};
    }
   }
  }
  const nearGround=y<.001||details.act==='ko',footMeshes=details.act==='ko'?mesh:[18,39,51].map(id=>a.nodes.get(id));
  let floor=Infinity,correction=0;
  for(const o of footMeshes){
   for(let j=0;j<o.geometry.attributes.position.count;j++){
    o.getVertexPosition(j,point).applyMatrix4(o.matrixWorld);
    if(point.y<floor)floor=point.y;
   }
  }
  correction=nearGround?.0005-floor:Math.max(0,.0005-floor);
  if(Math.abs(correction)>.65)throw Error('Excessive cosmetic ground correction at '+row.tick);
  if(correction){B.ROOT.position.y+=correction;B.ROOT.updateMatrixWorld(true);}
  leftRight={L:sample("L"),R:sample("R")}; return {footAnchor,guardHeel,unit:lastUnit,age,phaseStart,tick:row.tick,freeze:row.freeze,correction,koStarted,launchBlend,identity:'LuLu-19',sameProductionRole:false};
 }
 function apply(row,me,keys,wasFrozen){
   const z=row.p[me];
   if(row.p.length!==2||z?.id!==0||!activeMap.includes(z.act)){reason='not validated anatomy context';return null;}
   const t=row.tick,tok=JSON.stringify([row,me,keys]); if(z.act==="guard")latestGuard=t; if(z.act!=="ko"){const foe=row.p[1-me];recentAttack={id:foe.id,act:foe.act,chain:foe.chain};} if(z.act==="ko"){if(koStarted===null){koStarted=row.wait;queuedLaunchSettle=(lastUnit==="super"||lastUnit==="hit-2")&&z.y<=.001&&z.vy>0;}}else{koStarted=null;queuedLaunchSettle=false;}
   if(t===lastTick&&tok!==signature){reason='conflicting host tick';return null;}
   if(t!==lastTick){
    const challenger=row.p[1-me];
    const approachingKick=1-challenger.left/Math.max(1,challenger.len);
    if(priorAct==="guard"&&z.act==="hit"&&z.chain===1&&shownGuard?.dir===z.dir&&challenger.id===2&&challenger.act==="hit"&&challenger.chain===3&&approachingKick>.12&&approachingKick<.35&&z.y<=.001&&Math.abs(challenger.y-z.y)<.04&&Math.sign(challenger.x-z.x)===z.dir&&Math.abs(z.x-challenger.x)<2){guardExit={...shownGuard,at:active+(wasFrozen?0:1)};}
    else if((z.act!=="hit"&&z.act!=="hurt")||challenger.act!=="hit"||challenger.chain!==3||z.dir!==guardExit?.dir)guardExit=null;
    if(guardExit&&priorAct==="hit"&&z.act==="hurt"){guardExit.interruptedAt=active+(wasFrozen?0:1)-guardExit.at;}
    priorAct=z.act;
    if(z.act!=="guard"||challenger.id!==2||challenger.act!=="hit"||Math.sign(challenger.x-z.x)!==z.dir)heldGuardChain2=false;
    else if(challenger.chain===2)heldGuardChain2=Math.abs(challenger.x-z.x)<2.0&&Math.abs(challenger.y-z.y)<.26;
    else if(challenger.chain!==3)heldGuardChain2=false;
    const cmd=keys[me]&3,walking=z.act==='run'&&z.y<.001&&(cmd===1||cmd===2);
    const dx=lastX===null?0:z.x-lastX;
    if(!wasFrozen){
      if(walking){
       if(walkAt===0){walkDistance=0;travel=Math.sign(dx||cmd-1.5);}
       walkAt++;walkDistance+=Math.abs(dx);if(Math.abs(dx)>.025)travel+=(Math.sign(dx)-travel)*.50;
      }else{walkAt=0;walkDistance=0;}
    }
    lastX=z.x;
    if(walking&&priorRun&&priorRun!==cmd&&leftRight&&!wasFrozen){
     const side=leftRight.L.ground<=leftRight.R.ground?'L':'R',support=leftRight[side];
     if(support.ground<.025){planted={side,...support};plantFrame=t;}
    }
    if(!walking)planted=null;
    priorRun=walking?cmd:0;
    const unit=z.act+(z.act==='hit'?'-'+z.chain:'')+(z.y>0?'/air':'');
    if(!wasFrozen){
     active++;
     if(unit!==lastUnit){lastUnit=unit;phaseStart=active;prev=selected;transition=0;}
     transition++;selected=L(prev,pick(z,row,active),s(Math.min(dt,transition)/dt));
    }else if(!lastUnit){reason='initial frozen without baseline';return null;}
    lastTick=t;signature=tok;
   }
   return render(row,z.x,z.y,z.dir,z,row.p[1-me]);
 }
 return {a,apply,get reason(){return reason;}};
}















