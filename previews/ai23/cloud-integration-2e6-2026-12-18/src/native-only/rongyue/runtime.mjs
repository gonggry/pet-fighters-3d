import {guardReacquire} from "./guard-reacquire.mjs";
import {fourAirAuthority} from "../four-air-authority.js";
import {fourRabbitAirPoses} from "./four-air-poses.mjs";
import {fourTerminal} from "../four-terminal.js";
import {fourKoPose} from "./four-ko-pose.mjs";
import {canEnterSingleFold,renderSingleFold} from "./ko-single-fold.mjs";
import {fourReaction} from "../four-reaction.js";
import {blockPose} from "./four-block-pose.mjs";
import {midGuardBody} from "./mid-guard-body.mjs";
import {koBridge,koUpper} from "./ko-bridge.mjs";
import {makeCuffDriver} from "./ankle-loft.mjs";
import {observerClock} from "./observer-clock.mjs";
import {iceWaveBrace} from "./ice-wave-brace.mjs";
import {contactPlan,rails} from "./contact-plan.mjs";
import {readyBootstrap,acceptableSoles} from "./ready-bootstrap.mjs";
import {jumpBridge} from "./jump-plan.mjs";
import {runningTouchdown} from "./run-gait.mjs";
import {solveSkin} from "./skin-motion.mjs";
import {recoilBridge,expressLightHit} from "./recoil-bridge.mjs";
import {forcedFlight} from "./forced-flight.mjs";
import {passiveSeparation} from "./passive-separation.mjs";
import {firstJab,jabArms} from "./jab.mjs";
import {softCounterSwing} from "./soft-counter-swing.mjs";
import {reach} from "../../game.js";
import * as T from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {packet,shape,RABBIT_ID,BODY_SCALE,yaw} from "./pose.mjs";
const rawBytes=4239488,sha256="238acc5758206c1cfe41c03946301b1343ee8cd00f486921c702785e818fc638",soleRanges={"Cashmere":[[13465,13573],[13573,13681],[14278,14318],[14318,14358],[14358,14398],[14398,14438],[14438,14478],[14478,14518],[14518,14558],[14558,14598],[14598,14638],[14638,14678],[14678,14786],[14786,14894],[15491,15531],[15531,15571],[15571,15611],[15611,15651],[15651,15691],[15691,15731],[15731,15771],[15771,15811],[15811,15851],[15851,15891]]},movingGuard=true;
const forms={
  "mid-guard-yield":"贴身防守 · 保住脚跟","mid-guard-shuffle":"贴身防守 · 换回承重","mid-guard-reacquire":"贴身防守 · 稳住护架",
  "ko-break-contact":"破防倒地 · 保持接触","ko-reel":"破防倒地 · 失衡","ko-fold":"破防倒地 · 收落","ko-rest":"倒地 · 等候回合结算","ko-new-round":"下一回合 · 站稳",
  "wall-break-contact":"壁边破防 · 扛住余势","wall-break-absorb":"壁边破防 · 屈膝消力","wall-break-steady":"壁边破防 · 收稳重心",
  "wall-light-guard":"壁边轻击 · 收回护架","wall-light-ready":"壁边轻击 · 站稳回防",
  "wall-light-contact":"落地后受击 · 贴墙承重","wall-light-absorb":"落地后受击 · 吸收冲量","wall-light-steady":"落地后受击 · 稳住双脚",
  "verified-guard-break":"受击 · 护架被打散", "guard-break-absorb":"受击 · 后撤吸收惯性",
  "separation-block":"防御 · 吸收真实格挡冲量",
  "jab-chamber":"直拳 · 短引拳","jab-punch":"直拳 · 前手击出","jab-reset":"直拳 · 收步还原","jab-settle":"直拳 · 回到站姿",
  "lift-impact":"受击 · 挑空开始", "lift-rise":"受击 · 顺势浮空",
  "lift-float":"受击 · 空中收腿","lift-descent":"受击 · 找回落脚","lift-contact":"受击 · 落地减震",
  "lift-guard-wave-contact":"防御时被波击破盾 · 保留前姿","lift-guard-wave-rise":"破盾波击 · 空中收势","lift-guard-wave-descent":"破盾波击 · 准备落脚",
  "lift-direct-wave-contact":"未回防时再次受击 · 保留前姿","lift-direct-wave-rise":"波击挑飞 · 空中收势","lift-direct-wave-descent":"波击挑飞 · 准备落脚",
  "lift-super-contact":"超必杀受击 · 锁住支撑", "lift-super-rise":"超必杀受击 · 顺势挑飞",
  "lift-super-descent":"超必杀受击 · 调整落脚", "lift-super-land":"超必杀受击 · 双脚落地", "lift-super-guard":"超必杀受击 · 重建护架",
  "lift-guard":"受击 · 双脚支撑回防", "lift-recover":"受击 · 收稳","lift-settle":"受击 · 站稳",
  "light-contact":"轻击 · 保持接触", "light-absorb":"轻击 · 吸收冲量", "light-balance":"轻击 · 重心回正",
  "guard-jab-break-contact":"普通拳破防 · 保住双脚","guard-jab-break-absorb":"普通拳破防 · 吸震","guard-jab-break-carry":"普通拳破防 · 收稳重心",
  "shared-break-recover-guard":"破防后回到护架",
  "break-light-redirect-contact":"冰波后被轻击 · 保留原接触",
  "break-light-redirect-recover":"冰波后被轻击 · 顺势吸震","break-light-redirect-guard":"冰波后被轻击 · 重新防守",
  "ice-break-contact":"冰波破防 · 保住双脚", "ice-break-absorb":"冰波破防 · 屈肘吸震", "ice-break-carry":"冰波破防 · 稳住重心",
  "settle-hit-collect":"收步受击 · 恢复支撑", "settle-hit-guard":"收步受击 · 回到护架",
  "settle-hit-contact":"收步被击 · 保留支撑", "settle-hit-catch":"收步被击 · 换脚承重",
  "run-wall-release":"壁边回防 · 向前起步", "wall-light-to-run":"壁边回防 · 向前起步", "run-washout-step":"松键减速 · 接住对手推力",
  "light-run-release":"轻击 · 接续起步", "light-guard-release":"轻击 · 接续防守", "light-guard-block":"轻击起身 · 接住后续斩击", "light-steady":"轻击 · 收稳",
  legacy:"使用整只原角色", waiting:"等待站稳", ready:"站姿", lower:"防御 · 压低重心",
  hold:"防御 · 保持护架", rise:"松开 · 收势",
  takeoff:"起跳 · 从护架带起", climb:"离地 · 屈膝", hang:"空中 · 收势",
  descend:"降落 · 放脚", contact:"接地 · 减震",
  "recover-guard":"落地 · 回到护架", recover:"落地 · 收重心",
  "run-ground-start":"起跑 · 第一脚推进","run-contact":"带方向接地 · 保留重心", "run-stride":"连续奔跑 · 按实走位",
  "run-redirect":"反向 · 保持支撑", "run-gather":"松开方向 · 收步",
  "guard-after-run":"跑步压到护架", "run-wall":"已到练习边界", "run-handoff":"站稳 · 保持护架"
};
const vec=new T.Vector3();
function restoreSample(model){
 if(model.hemRestore){
   for(const [row,value] of model.hemRestore)row[0]=value;
   model.hemRestore=null;
 }
 if(model.faceRestore){
   const w=model.meshes.get("Skin_Lids").morphTargetInfluences;
   for(let i=0;i<w.length;i++)w[i]=model.faceRestore[i];
   model.faceRestore=null;
 }
 if(!model.poseRestore)return;
 for(const [bone,at] of model.poseOffsets.entries()){
   bone.position.fromArray(model.saved,at);bone.quaternion.fromArray(model.saved,at+3);bone.scale.fromArray(model.saved,at+7);
 }
 model.poseRestore=false;
}
function registerSample(model){
 for(const [bone,at] of model.poseOffsets.entries()){
   bone.position.toArray(model.saved,at);bone.quaternion.toArray(model.saved,at+3);bone.scale.toArray(model.saved,at+7);
 }
 model.poseRestore=true;
}
async function decodeAsset(chunk){
  if(typeof DecompressionStream!=="function" || !crypto.subtle)throw Error("浏览器缺少离线解压或校验");
  const raw=await new Response(new Blob([chunk]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  if(raw.byteLength!==rawBytes||new DataView(raw).getUint32(0,true)!==0x46546c67)throw Error("模型格式不一致");
  const hash=[...new Uint8Array(await crypto.subtle.digest("SHA-256",raw))]
    .map(n=>n.toString(16).padStart(2,"0")).join("");
  if(hash!==sha256)throw Error("模型校验失败");
  const doc=await new GLTFLoader().parseAsync(raw,"");
  const root=new T.Group(), meshes=new Map();root.name="RongyueTrainingObservation";
  root.add(doc.scene);root.visible=false;root.userData.reviewRig="rongyue-20";
  doc.scene.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    o.frustumCulled=false;
    o.castShadow=false;o.receiveShadow=false;
    meshes.set(o.name,o);
  });
  const sketch=[...meshes.values()][0]?.skeleton;
  if(meshes.size!==8 || !sketch || sketch.bones.length!==20 ||
     [...meshes.values()].some(o=>o.skeleton.bones.some((b,i)=>b!==sketch.bones[i])) ||
     doc.animations.length!==1 || doc.animations[0].name!=="Rongyue_Guard")throw Error("三维模型与动作不匹配");
  const mixer=new T.AnimationMixer(doc.scene);
  mixer.clipAction(doc.animations[0]).play();
  const ranges=Object.entries(soleRanges).map(([name,series])=>{
    const mesh=meshes.get("Skin_"+name);
    if(!mesh||series.some(([a,b])=>a<0||b>mesh.geometry.getAttribute("position").count||b<=a))
      throw Error("鞋底几何不可校验");
    return [mesh,series];
  });
  const bones=Object.fromEntries(sketch.bones.map(b=>[b.userData.name||b.name,b]));
  if(!["pelvis.crouch","ankle_foot.planted.L","ankle_foot.planted.R"].every(k=>bones[k]))throw Error("骨骼标记不匹配");
  return {root,mixer,ranges,meshes,bones,hash,cuff:makeCuffDriver(meshes.get('Skin_Jacket')),poseOffsets:new Map(Object.values(bones).map((b,i)=>[b,i*10])),saved:new Float64Array(sketch.bones.length*10),poseRestore:false};
}

export function observer(notify){
  const readyStart=readyBootstrap(), holdResume=guardReacquire();let preparedReady=null,preparedGuard=null;
  let combat=null,reaction=null,groundedCombat=null,terminal=null,terminalRead=null,airClock=null,airRead=null,airPose=null,airGap=null;const fourAir=fourRabbitAirPoses();const terminalPose=fourKoPose();const fourBlock=blockPose();
  const clock=observerClock();let visualTick=-1;const motion=shape(),gait=contactPlan(),jump=jumpBridge(),run=runningTouchdown(),recoil=recoilBridge(),lift=forcedFlight(),jab=firstJab();
  const ice=iceWaveBrace(), ko=koBridge();let icePose=null,priorIce=[],koPose=null,bodySource=null,bodyOlder=null;
  let singleFoldAt=null,singleFoldApplied=false;
  let jabPose=null,liftPose=null,impactPose=null,current=null,prior=null,idleFrames=0,ikFailure=null,bridge=null,runner=null,lastAcceptedDraw=null,skew=0;
  let session=null,seat=-1,enabled=false,model=null,pending=null,serial=0,shown=false,lastNote="",
    display=null,actual=null,scene=null,lastCandidate=null;
  const tell=(state,label="")=>{const text=state+label;if(lastNote!==text){lastNote=text;notify(state,label);}};
  function clearRecord(){
    readyStart.reset();holdResume.clear();preparedReady=preparedGuard=singleFoldAt=null;singleFoldApplied=false;
    cornerSeparate.reset();midGuard.stop();priorFoe=null;separationActive=false;ice.stop();icePose=null;priorIce=[];ko.stop();koPose=bodySource=bodyOlder=null;
    display=null;clock.reset();visualTick=-1;motion.reset();gait.reset();jump.reset();run.reset();recoil.stop();lift.stop();jab.stop();jabPose=liftPose=impactPose=null;lastAcceptedDraw=null;skew=0;runner=bridge=current=prior=null;idleFrames=0;ikFailure=null;
    combat?.reset();airClock?.reset();fourAir.reset();airRead=airPose=airGap=null;reaction=groundedCombat=terminalRead=null;terminalPose.clear();terminal?.reset();fourBlock.stop();
    if(model)model.root.visible=false;
  }
  function close(){++serial;enabled=false;shown=false;lastNote="";clearRecord();}
  async function start(g,i,bytes){
    close();session=g;seat=i;combat=g?.p.length===4?fourReaction(i,RABBIT_ID):null;terminal=g?.p.length===4?fourTerminal(i,RABBIT_ID):null;airClock=g?.p.length===4?fourAirAuthority(i,RABBIT_ID):null;const job=serial;
    if(!g||![2,4].includes(g.p.length)||g.p[i]?.id!==RABBIT_ID)throw Error("不支持这个对局");
    if(!model){
      pending??=decodeAsset(bytes).finally(()=>{pending=null;});
      model=await pending;
    }
    if(job!==serial||session!==g||seat!==i)return;
    enabled=true;tell("armed");
  }
  const cornerSeparate=passiveSeparation(),midGuard=midGuardBody();let priorFoe=null,separationActive=false,midActive=false,fourContext=null;
  function observe(g,keys,i,wasFrozen){
    if(g!==session||!enabled||i!==seat)return;
    const raw=packet(g,i);
    reaction=combat?.step(g)??null;
    terminalRead=terminal?.step(g,wasFrozen)??null;
    airRead=airClock?.step(g,wasFrozen)??null;airGap=airClock?.gap?.reason??null;
    const elapsed=clock.step(raw,g.fx,i);
    if(!elapsed){cornerSeparate.reset();priorFoe=null;clearRecord();return;}
    visualTick=elapsed.tick;
    if(elapsed.repeated&&!terminalRead&&!airRead)return;
    separationActive=midActive=false;
    const q=elapsed.q;
    const readFoe=g.p[1-i],nextFoe=readFoe?{id:readFoe.id,x:readFoe.x,y:readFoe.y,vy:readFoe.vy,dir:readFoe.dir,act:readFoe.act,left:readFoe.left,len:readFoe.len,chain:readFoe.chain}:null;
    const foeBefore=priorFoe;priorFoe=nextFoe;
    if(!movingGuard){display=motion.observe(q);return;}
    if(g.p.length===4){
      if(terminalRead){
        airPose=null;fourAir.reset();
        const t=terminalRead,n=terminalPose.next(q,t,{contact:current,frame:display?.frame,older:bodyOlder?.contact.body,
          visible:display?.clean&&lastAcceptedDraw&&prior&&prior.tick-lastAcceptedDraw.tick>=0&&prior.tick-lastAcceptedDraw.tick<=2});
        run.reset("terminal-seat");jump.reset("terminal-seat");recoil.stop();fourBlock.stop();bridge=runner=groundedCombat=null;
        if(!n||t.kind==="gap"){koPose=display=current=null;gait.reset();motion.reset();prior=q;idleFrames=0;return;}
        if(t.at===t.tick)singleFoldAt=n&&g.map===0&&!g.ot&&!g.drill&&canEnterSingleFold(g,i,t)?t.at:null;
        if(t.kind!=="ko")singleFoldAt=null;
        koPose=n;current=n.contact;display={frame:n.frame,prior:n.frame,mode:n.mode,reason:n.mode,clean:true,tick:visualTick};
        if(t.phase==="round-ready-to-fight"){gait.resume(q,n.frame);motion.resume(q,n.frame);}
        prior=q;idleFrames=0;return;
      }
      if(koPose){koPose=null;terminalPose.clear();}
      // True four-seat context. Never project an imaginary two-seat match into the authored routines.
      const bootstrap=readyStart.observe(g,q,i);
      if(bootstrap){
        current=gait.resume(q,1);motion.resume(q,1);
        display={...motion.current,mode:"ready",reason:"verified-first-fight-native-shoe-handoff"};
        lastAcceptedDraw={tick:bootstrap.tick,x:bootstrap.x,ik:null};
        idleFrames=1;prior=q;
        return;
      }
      const guardToken=holdResume.step(g,q,i,keys[i],display?.clean&&prior?.act==="guard"&&current?.hasContact&&lastAcceptedDraw?.tick===prior?.tick);
      if(guardToken){
        current=gait.resume(q,1);motion.resume(q,1);
        display={...motion.current,mode:"four-guard-rebuild",reason:"Verified same native guard re-entry"};
        prior=q;idleFrames=0;return;
      }
      const me=g.p[i],foe=g.p.map((p,j)=>({p,j})).filter(x=>x.j!==i&&x.p.team!==me.team&&x.p.hp>0)
        .sort((a,b)=>Math.abs(a.p.x-me.x)-Math.abs(b.p.x-me.x)||a.j-b.j)[0];
      fourContext=foe?{enemySlot:foe.j,enemyRole:foe.p.id,enemyTeam:foe.p.team,selfTeam:me.team}:null;
      if(airRead){
        const held=airRead.phase==="contact"||airRead.phase==="held";
        const anchored=display?.clean&&lastAcceptedDraw&&prior&&prior.tick===lastAcceptedDraw.tick;
        airPose=fourAir.step(airRead,q,{backed:anchored,contact:current,frame:display?.frame,baseX:lastAcceptedDraw?.x,older:bodyOlder?.contact});
        airGap=fourAir.gap?.reason??(!airPose?"No linked source pose for shared launch":null);
        if(airRead.phase==="contact"){run.reset("four-air-actual-contact");jump.reset();recoil.stop();fourBlock.stop();bridge=runner=groundedCombat=null;}
        if(!airPose){display=current=null;gait.reset();motion.reset();prior=q;idleFrames=0;return;}
        current=airPose.contact;display={frame:airPose.frame,prior:display?.frame??airPose.frame,mode:airPose.mode,clean:true,tick:visualTick};
        if(airPose.hand){gait.resume(q,airPose.frame);motion.resume(q,airPose.frame);}
        prior=q;idleFrames=0;return;
      }
      if(airPose){airPose=null;fourAir.reset();}
      if(q.phase==="fight"&&reaction&&reaction.kind!=="unsupported"){
        const anchored=display?.clean&&lastAcceptedDraw&&prior&&prior.tick-lastAcceptedDraw.tick>=0&&prior.tick-lastAcceptedDraw.tick<=3;
        const fresh=reaction.phase==="contact";
        if(fresh){
          if(reaction.kind==="block")groundedCombat=fourBlock.start(q,{display,contact:current,observed:anchored},reaction);
          else groundedCombat=recoil.start(q,prior,{contact:current,frame:display?.frame,visible:anchored,priorMode:display?.mode,ik:lastAcceptedDraw?.ik},
            {kind:"hit",t:i,i:reaction.sourceSlot,v:reaction.amount});
          run.reset("four-seat-grounded-reaction");jump.reset();bridge=runner=null;
        }else if(groundedCombat){
          groundedCombat=reaction.kind==="block"?fourBlock.read(q,reaction):recoil.advance(q);
        }
        if(groundedCombat){
          current=groundedCombat.contact;
          display={frame:groundedCombat.frame,prior:display?.frame??groundedCombat.frame,
            mode:reaction.kind+"-"+reaction.phase,clean:true,tick:q.tick};
          prior=q;idleFrames=0;return;
        }
        run.reset("four-seat-contact-unqualified");jump.reset("four-seat-contact-unqualified");gait.reset();motion.reset();display=current=runner=bridge=null;prior=q;idleFrames=0;return;
      }
      if(groundedCombat){groundedCombat=null;fourBlock.stop();recoil.stop();gait.reset();motion.reset();}
      if(!foe||q.phase!=="fight"||!["idle","run","jump","guard"].includes(q.act)||q.hp<=0){
        run.reset("four-seat-unsupported-action");jump.reset("four-seat-unsupported-action");gait.reset();motion.reset();display=current=runner=bridge=null;prior=q;idleFrames=0;return;
      }
      observeLocomotion(q,g,i,keys[i],foe.p);return;
    }
    {
      const source={contact:current,frame:display?.frame,older:bodyOlder?.contact.body,
        visible:display?.clean&&lastAcceptedDraw&&prior&&prior.tick-lastAcceptedDraw.tick>=0&&prior.tick-lastAcceptedDraw.tick<=2};
      const fresh=ko.start(q,prior,source,g,raw,i,keys[i]);
      koPose=fresh??ko.advance(q,g,raw,i,keys[i]);
      if(koPose){
        if(fresh){cornerSeparate.reset();ice.stop();jab.stop();recoil.stop();lift.stop();run.reset("authentic-ko");jump.reset();gait.reset();motion.reset();runner=bridge=impactPose=liftPose=jabPose=icePose=null;}
        display={frame:koPose.frame,prior:display?.frame??koPose.frame,mode:koPose.mode,reason:koPose.mode,clean:true,tick:q.tick};
        current=koPose.contact;prior=q;idleFrames=0;
        if(koPose.hand){gait.resume(q,koPose.frame);motion.resume(q,koPose.frame);}
        return;
      }
    }
    {
      const shot=priorIce.find(s=>s.i===1-i);
      priorIce=g.shots.filter(s=>s.i===1-i).map(s=>({i:s.i,x:s.x,y:s.y,v:s.v}));
      const hit=raw.act==="hurt"?g.fx.findLast(e=>e.tick===raw.tick&&e.t===i&&e.i===1-i&&e.kind==="break"):null;
      const cast=hit?g.fx.findLast(e=>e.i===1-i&&e.kind==="cast"&&e.tick<raw.tick):null;
      const fresh=ice.start(q,prior,{contact:current,mode:display?.mode,frame:display?.frame,rawTick:raw.tick,key:keys[i],
        visible:display?.clean&&lastAcceptedDraw&&prior&&prior.tick-lastAcceptedDraw.tick>=0&&prior.tick-lastAcceptedDraw.tick<=2,
        foe:nextFoe,hit:hit&&{...hit,projectileCue:!!shot||g.fx.some(e=>e.tick===raw.tick&&e.i===1-i&&["zone","wave","cast"].includes(e.kind))},cast,shot,after:priorIce});
      const follow=raw.act==="hurt"?g.fx.findLast(e=>e.tick===raw.tick&&e.i===1-i&&e.t===i&&e.kind==="hit"):null;
      const followCue=follow&&g.fx.some(e=>e.tick===raw.tick&&e.i===1-i&&["zone","wave","cast"].includes(e.kind));
      icePose=fresh??ice.advance(q,keys[i],{foe:nextFoe,hit:follow&&{...follow,projectileCue:followCue},
        visible:display?.clean&&lastAcceptedDraw&&prior&&prior.tick-lastAcceptedDraw.tick>=0&&prior.tick-lastAcceptedDraw.tick<=2});
      if(icePose){
        if(fresh){cornerSeparate.reset();recoil.stop();lift.stop();jab.stop();run.reset("ice-wave-brace");jump.reset();gait.reset();motion.reset();runner=bridge=impactPose=liftPose=jabPose=null;}
        current=icePose.contact;display={frame:icePose.frame,prior:display?.frame??icePose.frame,mode:icePose.mode,reason:icePose.mode,clean:true,tick:q.tick};
        if(icePose.hand){gait.resume(q,icePose.frame);motion.resume(q,icePose.frame);ice.stop();}
        prior=q;idleFrames=0;return;
      }
    }
    {
      const chain=g.p[i].chain,foe=g.p[1-i];
      const ownHit=g.fx.some(e=>e.tick===raw.tick&&e.i===i&&e.t===1-i&&e.kind==="hit");
      const sense={contact:current,frame:display?.frame,visible:display?.clean&&lastAcceptedDraw&&prior&&prior.tick-lastAcceptedDraw.tick>=0&&prior.tick-lastAcceptedDraw.tick<=2};
      const fresh=jab.start(q,prior,sense,{key:keys[i],foe,chain});
      jabPose=fresh??jab.advance(q,{chain,ownHit,foe});
      if(jabPose){
        if(fresh){recoil.stop();lift.stop();run.reset("jab");jump.reset();gait.reset();motion.reset();runner=bridge=impactPose=liftPose=null;}
        current=jabPose.contact;
        display={frame:jabPose.frame,prior:display?.frame??jabPose.frame,mode:jabPose.mode,reason:jabPose.mode,clean:true,tick:q.tick};
        if(jabPose.hand){gait.resume(q,jabPose.frame);motion.resume(q,jabPose.frame);jab.stop();}
        prior=q;idleFrames=0;return;
      }
    }
    {
      const sense={contact:current,frame:display?.frame,visible:display?.clean&&lastAcceptedDraw&&prior&&prior.tick-lastAcceptedDraw.tick>=0&&prior.tick-lastAcceptedDraw.tick<=3};
      const event=raw.act==="hurt"?g.fx.findLast(e=>e.tick===raw.tick&&e.t===i&&(e.kind==="hit"||e.kind==="break")):null;
      const guarded=raw.act==="guard"?g.fx.findLast(e=>e.tick===raw.tick&&e.t===i&&e.kind==="block"):null;
      const impulseCue=event&&g.fx.find(e=>e.tick===raw.tick&&e.kind==="wave"&&e.i===1-i&&e.t===-1);
      const fresh=lift.start(q,prior,{...sense,priorMode:display?.mode,foe:nextFoe,impulseCue,guardInput:keys[i]},event);
      liftPose=fresh??lift.advance(q,guarded);
      if(liftPose){
        if(fresh){cornerSeparate.reset();recoil.stop();run.reset("forced-launch");jump.reset();gait.reset();motion.reset();runner=bridge=impactPose=null;}
        current=liftPose.contact;
        display={frame:liftPose.frame,prior:display?.frame??liftPose.frame,mode:liftPose.mode,reason:liftPose.mode,clean:true,tick:q.tick};
        if(liftPose.hand){gait.resume(q,liftPose.frame);motion.resume(q,liftPose.frame);lift.stop();}
        prior=q;idleFrames=0;return;
      }
    }
    {
      const source={contact:current,frame:display?.frame,ik:lastCandidate?.ik,visible:display?.clean&&lastAcceptedDraw&&prior&&prior.tick-lastAcceptedDraw.tick>=0&&prior.tick-lastAcceptedDraw.tick<=3};
      const actualHit=raw.act==="hurt"?g.fx.findLast(e=>e.tick===raw.tick&&e.t===i&&e.kind==="hit"):null;
      const fresh=recoil.start(q,prior,{...source,priorMode:display?.mode},actualHit&&{...actualHit,v:actualHit.n});
      const guarded=raw.act==="guard"?g.fx.findLast(e=>e.tick===raw.tick&&e.t===i&&e.kind==="block"):null;
      const wallGuardBroke=g.fx.findLast(e=>e.tick===raw.tick&&e.t===i&&e.i===1-i&&e.kind==="break");
      impactPose=fresh??recoil.advance(q,guarded,{broken:wallGuardBroke,foe:nextFoe,key:keys[i]});
      if(impactPose){
        if(fresh){run.reset("personal-light-hit");jump.reset();gait.reset();motion.reset();runner=bridge=null;}
        const pose=impactPose;
        current=pose.contact;
        display={frame:pose.frame,prior:display?.frame??pose.frame,mode:pose.mode,reason:pose.mode,clean:true,tick:q.tick};
        if(pose.hand?.kind==="run"){
          const seeded=run.startRecovered(q,pose,prior,g.p[1-i]);
          if(seeded){runner=seeded;current=seeded.contact;}
          else display={...display,clean:false,reason:"light-run-unseeded"};
          recoil.stop();
        } else if(pose.hand?.kind==="guard"){
          gait.resume(q,pose.frame);motion.resume(q,pose.frame);recoil.stop();
        }
        prior=q;idleFrames=0;return;
      }
    }
    {
      const block=g.fx.findLast(e=>e.tick===raw.tick&&e.t===i&&e.i===1-i&&e.kind==="block");
      const broken=g.fx.findLast(e=>e.tick===raw.tick&&e.t===i&&e.i===1-i&&e.kind==="break");
      const sepMeta={key:keys[i],opponentKey:keys[1-i],buddy:nextFoe,block,broken,combat:g.fx.some(e=>e.tick===raw.tick&&e.t===i&&["hit","block","break"].includes(e.kind)),
        current,contact:current,frame:display?.frame,mode:display?.mode,visible:display?.clean&&lastAcceptedDraw&&prior&&prior.tick>=lastAcceptedDraw.tick&&prior.tick-lastAcceptedDraw.tick<=2};
      const midNew=midGuard.start(q,prior,foeBefore,nextFoe,sepMeta),midPose=midNew??midGuard.advance(q,sepMeta);
      if(midPose){
        separationActive=midActive=true;
        if(midNew){run.reset("mid-field-readable-guard");jump.reset();motion.reset();gait.reset();runner=bridge=null;}
        current=midPose.contact;display={frame:midPose.frame,prior:midPose.frame,mode:midPose.mode,reason:midPose.mode,clean:true,tick:q.tick};
        if(midPose.hand){gait.resume(q,midPose.frame);motion.resume(q,midPose.frame);}
        prior=q;idleFrames=0;return;
      }
      const fresh=cornerSeparate.start(q,prior,foeBefore,nextFoe,sepMeta);
      const sep=fresh??cornerSeparate.advance(q,sepMeta);
      if(sep){
        separationActive=true;
        if(fresh){run.reset("actual-opponent-separation");jump.reset();motion.reset();gait.reset();runner=bridge=null;}
        current=sep.contact;display={frame:sep.frame,prior:sep.frame,mode:sep.mode,reason:sep.mode,clean:true,tick:q.tick};
        if(sep.hand){gait.resume(q,sep.frame);motion.resume(q,sep.frame);}
        prior=q;idleFrames=0;return;
      }
    }
    observeLocomotion(q,g,i,keys[i],g.p[1-i]);
  }
  function observeLocomotion(q,g,i,rawKey,enemy){
    runner=run.advance(q,rawKey,enemy);
    if(!runner)runner=run.startStanding(q,{contact:current,frame:display?.frame,visible:display?.clean&&lastAcceptedDraw&&prior&&prior.tick-lastAcceptedDraw.tick>=0&&prior.tick-lastAcceptedDraw.tick<=2},prior,rawKey,enemy);
    bridge=runner?null:jump.advance(q,{previous:prior,contact:current,display});
    if(bridge?.mode==="run-entry"){runner=run.start(q,bridge);bridge=null;}
    if(runner){
      current=runner.contact;
      display={frame:runner.frame,prior:display?.frame??runner.frame,mode:runner.mode,reason:"observed-"+runner.mode,clean:true,tick:q.tick};
      prior=q;idleFrames=0;
      if(runner.hand){
        gait.resume(q,runner.hand.frame);
        motion.resume(q,runner.hand.frame,runner.hand.rate);
        run.reset("verified-handoff");
      }
      return;
    }
    if(bridge){
      if(bridge.mode==="takeoff")skew=lastAcceptedDraw?.tick===prior?.tick?lastAcceptedDraw.x-prior.x:0;
      current=bridge.contact;
      display={frame:bridge.frame,prior:display?.frame??bridge.frame,mode:bridge.mode,reason:"observed-"+bridge.mode,clean:true,tick:q.tick};
      idleFrames=0;prior=q;
      if(bridge.hand){
        gait.resume(q,bridge.hand.frame);
        motion.resume(q,bridge.hand.frame,bridge.hand.rate);
        jump.reset("verified-handoff");
      }
      return;
    }
    const idle=q&&q.act==="idle"&&Math.abs(q.y)<1e-7&&Math.abs(q.vy)<1e-7&&!q.landed&&
      Math.abs(q.vx)<2e-7&&!q.run&&!q.freeze&&(!prior||
        (q.tick===prior.tick+1&&q.dir===prior.dir&&Math.abs(q.x-prior.x)<2e-7&&!prior.freeze));
    idleFrames=idle?idleFrames+1:0;
    const adjacent=prior&&q.act==="idle"&&prior.act==="idle"&&q.hp===prior.hp&&q.dir===prior.dir&&Math.abs(q.x-prior.x)<=.059&&g.p.some((p,j)=>j!==i&&p.hp>0&&p.team!==g.p[i].team&&Math.abs(p.y-q.y)<1.32&&Math.abs(Math.abs(p.x-q.x)-(reach[q.id]+reach[p.id]+.17))<.025);
    prior=q;
    current=gait.observe(q,idleFrames>=3,motion.current.frame,adjacent);
    display=motion.observe(q,!!current);
    if(!current||!display.clean)display={...display,clean:false,reason:gait.why};
  }
  function beginDraw(){
    if(model)model.root.visible=false;
    actual=null;lastCandidate=null;ikFailure=null;
  }
  function apply(world,old,p,i,game,paused,sub){
    if(i!==seat||!game||![2,4].includes(game.p.length))return;
    actual={old,p,game,paused,sub};scene=world;
    if(!enabled||!model||!display?.clean||display.tick!==visualTick||
       p.id!==RABBIT_ID||(!airPose&&!groundedCombat&&!separationActive&&!bridge&&!runner&&!impactPose&&!liftPose&&!jabPose&&!icePose&&!koPose&&(p.y>2e-7||!["idle","guard"].includes(p.act))))return;
    if(model.root.parent!==world)world.add(model.root);
    const {root,mixer}=model;
    if(terminalRead||groundedCombat&&reaction?.age===0||airPose?.phase==="frozen"||airPose&&airRead?.phase==="paused"){
      // This is the generated native-only presentation anchor, not a legacy root or game state.
      old.position.set(game.p[i].x,game.p[i].y,old.position.z);
    }
    root.position.copy(old.position);root.rotation.set(0,yaw((bridge||runner||impactPose||liftPose||icePose)?(prior?.dir??p.dir):p.dir),0);root.scale.setScalar(BODY_SCALE);
    // This is a late render of a real 60 Hz step, not a prediction. A fixed
    // source sample also preserves the exact last pose across hit-stop.
    const f=display.frame;
    restoreSample(model);
    mixer.setTime((f-1)/60);
    root.updateMatrixWorld(true);
    let ik=null,drawContact=current;
    if(movingGuard&&current){
      registerSample(model);
      // The real app already interpolates/extrapolates a presentation root
      // between completed steps. Do not edit that root. Rebase *airborne*
      // ankle targets to the root actually painted; carry the prior ankle-to-root
      // relation on the first frame, then blend that visual phase offset out.
      if((airPose&&airPose.phase==="rise"||airPose&&["fall","apex"].includes(airPose.phase))||liftPose&&(liftPose.phase!=="ground"||old.position.y>2e-7)){
        const slide=old.position.x-current.baseX, airDraw=old.position.y>2e-7;
        // The original interpolation has already lifted the visual actor.
        // A registered floor contact cannot still be reported as planted on
        // that draw, though the following real simulation state confirms it.
        const feet=Object.fromEntries(Object.entries(current.feet).map(([k,v])=>[k,
          {...v,x:v.x+slide,stance:airDraw?false:v.stance,since:airDraw?null:v.since}]));
        drawContact={...current,feet,hasContact:!airDraw&&current.hasContact,visibleRootRebase:slide};
      } else if(bridge&&bridge.rootY>0){
        const slide=old.position.x-current.baseX-skew*bridge.carry;
        const feet=Object.fromEntries(Object.entries(current.feet).map(([k,v])=>[k,{...v,x:v.x+slide}]));
        drawContact={...current,feet,visibleRootRebase:slide};
      }
      if(runner?.fromStanding&&prior?.run&&current.body?.runBalance){
        const advance=prior.run*Math.max(0,Math.min(.087,prior.run*(old.position.x-current.baseX)));
        // Raise the center slightly as startup takes its first planted weight.
        // This leaves space between the rear of the jacket and the shorts,
        // without relocating either locked sole.
        const onset=Math.sin(Math.PI*Math.min(5,runner.fromTouch)/5)**2*.016;
        const trail=runner.contact.swing;
        const receiveSide=prior.dir===-1&&prior.run===-1?'L':'R';
        const weightLift=receiveSide==='L'?.027:.023;
        const age=runner.contact.tick-(runner.contact.feet[receiveSide].since??-100);
        const stepLoad=runner.fromTouch>2?trail?.side===receiveSide?weightLift*Math.max(0,(trail.progress-.40)/.60):Math.max(0,1-age*.65)*weightLift:0;
        const receive=Math.max(onset,stepLoad);
        drawContact={...current,body:{...current.body,x:current.body.x-advance*.93,y:current.body.y+receive,kneeOut:.2}};
      }else if(runner?.fromStanding&&prior.dir===-1&&!prior.run&&current.swing?.kind==="gather"){
        // Take the residual load over the existing support at left-facing release.
        const settle=.018*(1-current.swing.progress**2);
        drawContact={...current,body:{...current.body,y:current.body.y-settle}};
      }else if((runner?.recovered||impactPose)&&!prior?.run&&current.body?.runBalance&&current.body.wallHem>0){
        const actualLead=Math.max(-.052,Math.min(.052,old.position.x-current.baseX));
        // Counter the renderer lead in the hips. The actor and both
        // registered ankle targets are still drawn in their true places.
        drawContact={...current,body:{...current.body,x:current.body.x-actualLead*.72}};
      }else if(runner?.recovered&&prior?.run&&current.body?.runBalance){
        const backwards=prior.run!==prior.dir, phase=Math.max(-.088,Math.min(.088,old.position.x-current.baseX));
        drawContact={...current,body:{...current.body,x:current.body.x-phase*(backwards?.75:.62),
          kneeOut:Math.max(current.body.kneeOut,(backwards?.49:.32)*(.7+.3*Math.min(runner.fromTouch/3,1)))} };
      } else if(runner && prior?.dir===-1 && prior.run===1 && current.body?.runBalance){
        // The original painter extrapolates the actor at most one simulation
        // increment ahead. The two soles are registered at completed ticks.
        // Absorb 3/4 of this lead in the hips, not in the registered support.
        // Leaving 1/4 of it visible preserves sub-tick weight transfer.
        const lead=Math.max(0,Math.min(.08528,old.position.x-current.baseX));
        if(lead>0)drawContact={...current,body:{...current.body,x:current.body.x-lead*.75},hipLead:lead*.75};
      }
      ik=solveSkin(model,drawContact,{y:old.position.y,z:old.position.z});
      if(ik.grade!=="ready"){
        ikFailure=ik;
        if(airPose){airGap="Shared launch native leg solve rejected: "+ik.grade;fourAir.reset();airPose=null;display={...display,clean:false};}
        if(midActive){midGuard.stop();midActive=false;display={...display,clean:false,reason:"mid-guard-geometry-latch"};}
        if(koPose){ko.stop();koPose=null;display={...display,clean:false,reason:"ko-geometry-latch"};}
        if(icePose){ice.stop();icePose=null;display={...display,clean:false,reason:"ice-brace-geometry-latch"};}
        if(liftPose){lift.stop();run.reset("unavailable-launch-pose");gait.reset();motion.reset();liftPose=runner=null;display={...display,clean:false,reason:"lift-geometry-latch"};}
        if(impactPose){
          recoil.stop();run.reset("unavailable-recovery-pose");gait.reset();motion.reset();impactPose=runner=null;display={...display,clean:false,reason:"light-geometry-latch"};
        }
        if(runner){
          // Do not flicker between costumes if any full-speed support pose
          // falls outside the reach envelope. Wait for a fresh ground acquire.
          run.reset("unavailable-run-pose");gait.reset();motion.reset();idleFrames=0;
          runner=null;display={...display,clean:false,reason:"run-geometry-latch"};
        }
        return;
      }
    }
    if(runner?.fromStanding)softCounterSwing(model,runner);
    if(jabPose&&!jabArms(model,jabPose.age)){jab.stop();jabPose=null;return;}
    if(koPose){koUpper(model,koPose.art);expressLightHit(model,koPose.contact.body.react);}

    if(liftPose)expressLightHit(model,liftPose.contact.body.react);
    if(airPose?.contact.body.react)expressLightHit(model,airPose.contact.body.react);
    if(icePose)expressLightHit(model,icePose.contact.body.react);
    if(separationActive&&p.act==="hurt")expressLightHit(model,current?.body.react);
    if(impactPose)expressLightHit(model,impactPose.contact.body.react);
    if(groundedCombat)expressLightHit(model,groundedCombat.contact.body.react);
    // Existing native authored clearance contour for loaded garment; gently
    // hold it only while this catch step bends through the thicker shorts.
    if((airPose||runner||impactPose||koPose)&&drawContact?.body.wallHem>0){
      model.hemRestore=[];
      for(const label of ["Skin_Jacket","Skin_Ribbon"]){
        const row=model.meshes.get(label).morphTargetInfluences,base=row[0];
        model.hemRestore.push([row,base]);
        row[0]=Math.max(base,drawContact.body.wallHem);
      }
    }
    if(movingGuard)model.cuff();
    // Keep the standard cuff fit before this final presentation-only pose.
    singleFoldApplied=!!koPose&&singleFoldAt===terminalRead?.at&&terminalRead?.kind==="ko"&&terminalRead.age>0&&renderSingleFold(model,terminalRead.age);
    root.visible=true;old.visible=false;
    lastCandidate={f,ik,drawContact};lastAcceptedDraw={tick:visualTick,x:old.position.x,ik};
    if(drawContact&&bodySource?.tick!==visualTick){bodyOlder=bodySource;bodySource={tick:visualTick,contact:drawContact};}
  }
  function afterDraw(){
    if(!enabled||!actual)return;
    const painted=model?.root.visible && model.root.parent===scene;
    if(painted){shown=true;const mode=display?.mode;tell("active",runner?.fromStanding&&runner.hand&&actual.p.act==="idle"?"站稳 · 回到待机":current?.swing&&actual.p.act==="guard"?"移动防御":forms[mode]||"已接管");}
    else if(shown){tell("suspended");}
  }
  function isolated(fn, restore){
    return (...params)=>{
      try{return fn(...params);}
      catch(e){
        // An optional presentation layer must never prevent the next input
        // tick or the original requestAnimationFrame from being scheduled.
        try{if(restore&&params[1])params[1].visible=true;}catch{}
        if(model)model.root.visible=false;
        close();try{tell("failed");}catch{}
      }
    };
  }
  async function nativePrime(bytes){model??=await decodeAsset(bytes);return model.hash;}
  function nativeRoot(){return model?.root??null;}
  function nativeNeutral(p,z){if(!model)throw Error("native root is absent");restoreSample(model);model.mixer.setTime(0);const o=model.root;o.position.set(p.x,p.y,z);o.rotation.set(0,yaw(p.dir),0);o.scale.setScalar(BODY_SCALE);o.visible=true;o.updateMatrixWorld(true);}
  function nativeRead(){return lastCandidate&&model?.root.visible?{clip:"Rongyue_Guard",clipTime:(lastCandidate.f-1)/60,motionPhase:display?.mode,playbackTick:visualTick,clipAuthoring:singleFoldApplied?"R35 plus exact scoped single-seat low pose":"author guard track plus existing R41 ankle/hip solve",cut:actual?.game?.p.length===4?"four-seat-minimum":null,selectedEnemy:actual?.game?.p.length===4?fourContext:null,ikGrade:lastCandidate.ik?.grade??null,reaction:groundedCombat&&reaction?.kind!=="unsupported"?reaction:null,airReaction:airPose?airRead:null,terminal:koPose&&terminalRead?.kind!=="gap"?terminalRead:null}:null;}
 function nativeReadyPaint(g,z){
  preparedReady=null;
  const frame=readyStart.draft(g,seat); if(!frame||!model)return null;
  const soles=readBothSoles(frame,z);
  preparedReady={g,soles};
  if(!acceptableSoles(soles))return null;
  return {clip:"Rongyue_Guard",clipTime:0,motionPhase:"bootstrap-ready-f1",clipAuthoring:"original GLB F1 source; both native soles checked",sourceSamples:[1]};
 }
 function readBothSoles(frame,z){
  nativeNeutral(frame,z);
  const rail=rails(frame.dir), planar=(v,w)=>Math.hypot(v.x-w.x,v.z-w.z);
  const feet={},sample={};
  for(const k of ["L","R"]){
   const b=model.bones["ankle_foot.planted."+k];
   if(!b)return null;
   feet[k]=b.getWorldPosition(new T.Vector3());
   sample[k]={minimum:Infinity,near:0,ankleRailError:planar(feet[k],{x:frame.x+rail[k].x,z:z+rail[k].z})};
  }
  const pos=new T.Vector3();
  for(const [mesh,ranges] of model.ranges)for(const [a,b] of ranges)for(let j=a;j<b;j++){
   mesh.getVertexPosition(j,pos).applyMatrix4(mesh.matrixWorld);
   const side=planar(pos,feet.L)<=planar(pos,feet.R)?"L":"R";
   if(planar(pos,feet[side])>.22)continue;
   const q=sample[side],relative=pos.y-frame.y;
   q.minimum=Math.min(q.minimum,relative);if(Math.abs(relative)<=.010)q.near++;
  }
  return {il:sample.L,ir:sample.R,anchorSpread:planar(feet.L,feet.R)};
 }
 function nativeGuardPaint(g,z){
  preparedGuard=null;
  const p=holdResume.draft(g,seat);if(!p||!model)return false;
  const soles=readBothSoles(p.q,z);preparedGuard={g,soles};
  return true;
 }
 function nativeGuardDraw(g,visible){
  if(preparedGuard?.g!==g)return null;
  const feet=preparedGuard.soles;preparedGuard=null;
  return holdResume.draw(g,seat,visible,feet);
 }


 function nativeHandoffShoeProbe(g){
  if(g!==session||!model?.ranges?.length||!model.root.visible)return null;
  const c=["L","R"].map(k=>model.bones["ankle_foot.planted."+k]);
  if(c.some(k=>!k))return null;
  const world=new T.Vector3(),soles=c.map(b=>{const p=b.getWorldPosition(new T.Vector3());return {x:p.x,z:p.z,y:Infinity,n:0};});
  let floor=Infinity;
  for(const [mesh,ranges] of model.ranges){
    const a=mesh.geometry.getAttribute("skinIndex"),w=mesh.geometry.getAttribute("skinWeight"),ids=c.map(b=>mesh.skeleton.bones.indexOf(b));
    if(!a||!w||ids.some(i=>i<0))return null;
    for(const [lo,hi] of ranges)for(let i=lo;i<hi;i++){
     mesh.getVertexPosition(i,world).applyMatrix4(mesh.matrixWorld);
     floor=Math.min(floor,world.y);
     const js=[a.getX(i),a.getY(i),a.getZ(i),a.getW(i)],ws=[w.getX(i),w.getY(i),w.getZ(i),w.getW(i)];
     const p0=ids.map(b=>js.reduce((n,j,k)=>n+(j===b?ws[k]:0),0));
     const f=p0[0]>=p0[1]?0:1;
     if(p0[f]<.25)continue;
     const q=soles[f];q.y=Math.min(q.y,world.y);if(world.y>=-.012&&world.y<=.014)q.n++;
    }
  }
  const o=soles.map(p=>({...p,state:p.n>=3&&p.y>=-.012&&p.y<=.014?"plant":p.y>.012&&p.y<.26?"swing":"unknown",tag:"native-shoe-weight"}));
  o.physicalFloor=floor;return o;
 }
 function nativePlaceRecoveryFloor(delta){
   const b=model?.bones["pelvis.crouch"];if(!b?.parent)return;
   const w=b.getWorldPosition(new T.Vector3());w.y+=delta;b.position.copy(b.parent.worldToLocal(w));b.updateMatrixWorld(true);
 }

 const nativeRecoveryGeometry={
  tune(age,len,rebase){
   if(!Number.isFinite(len)||len<2)return;
   const a=Math.max(0,Math.min(1,(age/(len-1)-.40)/.58));
   const weight=.65+.35*a*a*(3-2*a);
   rebase("forearm.L",weight);rebase("forearm.R",weight);
  },
  conform(){model?.cuff();}
 };
 function nativeGuardTailTarget(){
   if(!model||session?.p?.[seat]?.act!=='guard')return null;
   model.mixer.setTime(0);return {clip:'Rongyue_Guard',clipTime:0};
 }
 function nativeRecoveryTarget(age,len,amount){
   const p=session?.p?.[seat];
   if(!model||!p||p.act!=="hurt"||p.y!==0||!Number.isFinite(age)||age<1||age>=len)return null;
   const ease=u=>{u=Math.min(1,Math.max(0,u));return u*u*(3-2*u);};
   const s=ease(age/3)*(1-ease((age-4)/Math.max(1,len-5)))*Math.min(.88,.53+.021*amount),sgn=Math.sign(p.vx)||-p.dir;
   const frame=1+2.8*s;
   model.mixer.setTime((frame-1)/60);
   for(const [name,angle] of [["torso.static",-.115*s*sgn],["head",.055*s*sgn],["upper_arm.L",.068*s*p.dir],["upper_arm.R",.054*s*p.dir]]){
    const b=model.bones[name];if(!b?.parent||!angle)continue;
    const q=b.parent.getWorldQuaternion(new T.Quaternion()).invert();
    const axis=new T.Vector3(0,0,1).applyQuaternion(q).normalize();
    b.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis,angle)).normalize();b.updateMatrixWorld(true);
   }
   model.root.updateMatrixWorld(true);model.cuff();
   return {clip:"Rongyue_Guard",clipTime:(frame-1)/60};
 }
 function nativeHandoffSupport(g){
   const c=lastCandidate?.drawContact, ik=lastCandidate?.ik;
   if(g!==session||!lastCandidate||!c?.feet||ik?.grade!=="ready")return null;
   const z=model.root.position.z;
   return ["L","R"].map(k=>{
    const f=c.feet[k];return {state:f.stance&&Math.abs(f.clearance)<2e-7?"plant":f.clearance>.001?"swing":"unknown",x:f.x,z:z+f.z,y:f.clearance,tag:"native-ik"};
   });
 }
 function nativeReadyDraw(g,visible){
  if(preparedReady?.g!==g)return null;
  const soleProof=preparedReady.soles;preparedReady=null;
  return readyStart.actual(g,seat,visible,soleProof);
 }
  function nativeVerdict(){return reaction;}
  function nativeTerminal(){return terminalRead;}
  function nativeDispose(){if(!model)return;close();model.mixer.stopAllAction();const all=new Set();model.root.traverse(o=>{if(o.geometry)all.add(o.geometry);if(o.material)all.add(o.material);if(o.skeleton)all.add(o.skeleton);});for(const each of all)each.dispose();model.root.removeFromParent();model=null;}
  return {start,close,observe:isolated(observe),beginDraw:isolated(beginDraw),apply:isolated(apply,true),afterDraw:isolated(afterDraw),nativePrime,nativeRoot,nativeNeutral,nativeRead,nativeReadyPaint,nativeReadyDraw,nativeGuardPaint,nativeGuardDraw,nativeHandoffSupport,nativeHandoffShoeProbe,nativeRecoveryTarget,nativePlaceRecoveryFloor,nativeRecoveryGeometry,nativeGuardTailTarget,nativeAirGap:()=>airGap,nativeVerdict,nativeTerminal,nativeDispose};
}







