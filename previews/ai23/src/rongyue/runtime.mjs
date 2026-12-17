import {makeCuffDriver} from "./ankle-loft.mjs";
import {observerClock} from "./observer-clock.mjs";
import {contactPlan} from "./contact-plan.mjs";
import {jumpBridge} from "./jump-plan.mjs";
import {runningTouchdown} from "./run-gait.mjs";
import {solveSkin} from "./skin-motion.mjs";
import {recoilBridge,expressLightHit} from "./recoil-bridge.mjs";
import {forcedFlight} from "./forced-flight.mjs";
import {reach} from "../game.js";
import * as T from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {packet,shape,RABBIT_ID,BODY_SCALE,yaw} from "./pose.mjs";
const rawBytes=4239472,sha256="74c6bffacad3b9ef9d638c2acdc41f8dfb883182b8ed7a50c1947c7b516395f3",soleRanges={"Cashmere":[[13465,13573],[13573,13681],[14278,14318],[14318,14358],[14358,14398],[14398,14438],[14438,14478],[14478,14518],[14518,14558],[14558,14598],[14598,14638],[14638,14678],[14678,14786],[14786,14894],[15491,15531],[15531,15571],[15571,15611],[15611,15651],[15651,15691],[15691,15731],[15731,15771],[15771,15811],[15811,15851],[15851,15891]]},movingGuard=true;
const forms={
  "lift-impact":"受击 · 挑空开始", "lift-rise":"受击 · 顺势浮空",
  "lift-float":"受击 · 空中收腿","lift-descent":"受击 · 找回落脚","lift-contact":"受击 · 落地减震",
  "lift-guard":"受击 · 双脚支撑回防", "lift-recover":"受击 · 收稳","lift-settle":"受击 · 站稳",
  "light-contact":"轻击 · 保持接触", "light-absorb":"轻击 · 吸收冲量", "light-balance":"轻击 · 重心回正",
  "light-run-release":"轻击 · 接续起步", "light-guard-release":"轻击 · 接续防守", "light-guard-block":"轻击起身 · 接住后续斩击", "light-steady":"轻击 · 收稳",
  legacy:"使用整只原角色", waiting:"等待站稳", ready:"站姿", lower:"防御 · 压低重心",
  hold:"防御 · 保持护架", rise:"松开 · 收势",
  takeoff:"起跳 · 从护架带起", climb:"离地 · 屈膝", hang:"空中 · 收势",
  descend:"降落 · 放脚", contact:"接地 · 减震",
  "recover-guard":"落地 · 回到护架", recover:"落地 · 收重心",
  "run-contact":"带方向接地 · 保留重心", "run-stride":"连续奔跑 · 按实走位",
  "run-redirect":"反向 · 保持支撑", "run-gather":"松开方向 · 收步",
  "guard-after-run":"跑步压到护架", "run-wall":"已到练习边界", "run-handoff":"站稳 · 保持护架"
};
const vec=new T.Vector3();
function restoreSample(model){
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
  const clock=observerClock();let visualTick=-1;const motion=shape(),gait=contactPlan(),jump=jumpBridge(),run=runningTouchdown(),recoil=recoilBridge(),lift=forcedFlight();
  let liftPose=null,impactPose=null,current=null,prior=null,idleFrames=0,ikFailure=null,bridge=null,runner=null,lastAcceptedDraw=null,skew=0;
  let session=null,seat=-1,enabled=false,model=null,pending=null,serial=0,shown=false,lastNote="",
    display=null,actual=null,scene=null,lastCandidate=null;
  const tell=(state,label="")=>{const text=state+label;if(lastNote!==text){lastNote=text;notify(state,label);}};
  function clearRecord(){
    display=null;clock.reset();visualTick=-1;motion.reset();gait.reset();jump.reset();run.reset();recoil.stop();lift.stop();liftPose=impactPose=null;lastAcceptedDraw=null;skew=0;runner=bridge=current=prior=null;idleFrames=0;ikFailure=null;
    if(model)model.root.visible=false;
  }
  function close(){++serial;enabled=false;shown=false;lastNote="";clearRecord();}
  async function start(g,i,bytes){
    close();session=g;seat=i;const job=serial;
    if(!g||g.p.length!==2||g.p[i]?.id!==RABBIT_ID)throw Error("不支持这个对局");
    if(!model){
      pending??=decodeAsset(bytes).finally(()=>{pending=null;});
      model=await pending;
    }
    if(job!==serial||session!==g||seat!==i)return;
    enabled=true;tell("armed");
  }
  function observe(g,keys,i){
    if(g!==session||!enabled||i!==seat)return;
    const raw=packet(g,i);
    const elapsed=clock.step(raw,g.fx,i);
    if(!elapsed){clearRecord();return;}
    visualTick=elapsed.tick;
    if(elapsed.repeated)return;
    const q=elapsed.q;
    if(!movingGuard){display=motion.observe(q);return;}
    {
      const sense={contact:current,frame:display?.frame,visible:display?.clean&&lastAcceptedDraw&&prior&&prior.tick-lastAcceptedDraw.tick>=0&&prior.tick-lastAcceptedDraw.tick<=3};
      const event=raw.act==="hurt"?g.fx.findLast(e=>e.tick===raw.tick&&e.t===i&&e.kind==="hit"):null;
      const guarded=raw.act==="guard"?g.fx.findLast(e=>e.tick===raw.tick&&e.t===i&&e.kind==="block"):null;
      const fresh=lift.start(q,prior,sense,event);
      liftPose=fresh??lift.advance(q,guarded);
      if(liftPose){
        if(fresh){recoil.stop();run.reset("forced-launch");jump.reset();gait.reset();motion.reset();runner=bridge=impactPose=null;}
        current=liftPose.contact;
        display={frame:liftPose.frame,prior:display?.frame??liftPose.frame,mode:liftPose.mode,reason:liftPose.mode,clean:true,tick:q.tick};
        if(liftPose.hand){gait.resume(q,liftPose.frame);motion.resume(q,liftPose.frame);lift.stop();}
        prior=q;idleFrames=0;return;
      }
    }
    {
      const source={contact:current,frame:display?.frame,visible:display?.clean&&lastAcceptedDraw&&prior&&prior.tick-lastAcceptedDraw.tick>=0&&prior.tick-lastAcceptedDraw.tick<=3};
      const actualHit=raw.act==="hurt"?g.fx.findLast(e=>e.tick===raw.tick&&e.t===i&&e.kind==="hit"):null;
      const fresh=recoil.start(q,prior,source,actualHit&&{...actualHit,v:actualHit.n});
      const guarded=raw.act==="guard"?g.fx.findLast(e=>e.tick===raw.tick&&e.t===i&&e.kind==="block"):null;
      impactPose=fresh??recoil.advance(q,guarded);
      if(impactPose){
        if(fresh){run.reset("personal-light-hit");jump.reset();gait.reset();motion.reset();runner=bridge=null;}
        const pose=impactPose;
        current=pose.contact;
        display={frame:pose.frame,prior:display?.frame??pose.frame,mode:pose.mode,reason:pose.mode,clean:true,tick:q.tick};
        if(pose.hand?.kind==="run"){
          const seeded=run.startRecovered(q,pose,prior);
          if(seeded){runner=seeded;current=seeded.contact;}
          else display={...display,clean:false,reason:"light-run-unseeded"};
          recoil.stop();
        } else if(pose.hand?.kind==="guard"){
          gait.resume(q,pose.frame);motion.resume(q,pose.frame);recoil.stop();
        }
        prior=q;idleFrames=0;return;
      }
    }
    runner=run.advance(q);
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
       p.id!==RABBIT_ID||(!bridge&&!runner&&!impactPose&&!liftPose&&(p.y>2e-7||!["idle","guard"].includes(p.act))))return;
    if(model.root.parent!==world)world.add(model.root);
    const {root,mixer}=model;
    root.position.copy(old.position);root.rotation.set(0,yaw((bridge||runner||impactPose||liftPose)?(prior?.dir??p.dir):p.dir),0);root.scale.setScalar(BODY_SCALE);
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
      if(liftPose&&(liftPose.phase!=="ground"||old.position.y>2e-7)){
        const slide=old.position.x-current.baseX;
        const feet=Object.fromEntries(Object.entries(current.feet).map(([k,v])=>[k,{...v,x:v.x+slide}]));
        drawContact={...current,feet,visibleRootRebase:slide};
      } else if(bridge&&bridge.rootY>0){
        const slide=old.position.x-current.baseX-skew*bridge.carry;
        const feet=Object.fromEntries(Object.entries(current.feet).map(([k,v])=>[k,{...v,x:v.x+slide}]));
        drawContact={...current,feet,visibleRootRebase:slide};
      }
      if(runner?.recovered&&prior?.run&&current.body?.runBalance){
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
    if(liftPose)expressLightHit(model,liftPose.contact.body.react);
    if(impactPose)expressLightHit(model,impactPose.contact.body.react);
    if(movingGuard)model.cuff();
    root.visible=true;old.visible=false;
    lastCandidate={f,ik,drawContact};lastAcceptedDraw={tick:visualTick,x:old.position.x};
  }
  function afterDraw(){
    if(!enabled||!actual)return;
    const painted=model?.root.visible && model.root.parent===scene;
    if(painted){shown=true;const mode=display?.mode;tell("active",current?.swing&&actual.p.act==="guard"?"移动防御":forms[mode]||"已接管");}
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
  return {start,close,observe:isolated(observe),beginDraw:isolated(beginDraw),apply:isolated(apply,true),afterDraw:isolated(afterDraw)};
}







