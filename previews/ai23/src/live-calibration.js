
import * as T from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {gunzipSync} from "three/examples/jsm/libs/fflate.module.js";
import { observerBytes } from "./lulu-observer-bytes.js";
const ACT=Object.freeze({sprint:"LULU_Sprint_Forward_InPlace_4p92",guard:"LULU_Guard_Receive_Reset",run:"LULU_Forward_Advance_Brake",jump:"LULU_Jump_Landing_Recovery",hurt:"LULU_Body_Hit_Recoil_Recovery"});
const TPS=120;
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
const asName=s=>s.replace(/[^A-Za-z0-9]/g,"");
const hitTime={guard:17/60,hurt:7/60};
const rad0=.918; // legacy idle heading core in motion.js; signed by authoritative facing
const rounds=(n)=>Number(n.toFixed(8));
const a3=v=>v.toArray().map(rounds);
const norm=(n,m)=>((n%m)+m)%m;
const tag={"idle":"戒备","guard":"格挡","run":"匀速前跑","jump":"腾空","land":"落地","hurt":"受击回稳"};
const fallbackLabel=Object.freeze({hit:"普攻",one:"远程",two:"专属技",super:"必杀",dash:"冲刺",charge:"蓄力",
  hurt:"特殊受击",guard:"空中防御",run:"起步、减速或后退"});
// Read only stable solved forward speed; no start, braking, wall or backwards assumptions.
export function steadySprint(){
  let last=null,votes=0;
  function reset(){last=null;votes=0}
  function sample(a){
    if(!a?.eligible||a.action!=="run"||a.run!==a.dir||a.y>.005||a.currentWall||a.gait<.94){reset();return false}
    if(last&&a.tick===last.tick)return votes>=4;
    if(last){
      const gap=a.tick-last.tick,move=(a.x-last.x)*a.dir;
      const actual=move/gap;
      if(gap<1||gap>4||a.dir!==last.dir||actual<.0807||actual>.0833)votes=0;
      else votes+=gap;
    }
    last={tick:a.tick,x:a.x,dir:a.dir};
    return votes>=4;
  }
  return{sample,reset};
}
export function calibrationProfile(a,c){
  if(!a || !c?.eligible || c.fighter!==0 || c.online || c.phase!=="fight" || c.hp<=0)return {fallback:"非封闭训练"};
  if(c.action==="idle" && c.landed>0 && c.recentJump)return {name:"jump",phase:"land",time:(50+(7-c.landed)*2.25)/60};
  if(c.action==="idle")return {name:"guard",phase:"idle",time:0};
  if(c.action==="run"){
    if(c.run!==c.dir || c.y>0.005)return {fallback:"后退或空中移动未校准"};
    if(c.gait<.2)return {fallback:"移动刚起步，沿用原角色"};
    if(!c.steady4p92)return {fallback:"起步、急停或速度不足仍用原角色"};
    // Game stride is radians per 1.64 world units, matching a full 20-tick gait.
    const cadence=norm(c.stride/(2*Math.PI),1);
    return {name:"sprint",phase:"run",time:cadence*a.sprint.duration};
  }
  if(c.action==="jump"){
    const up=c.vy>=0;
    const u=clamp(1-c.vy/.19,0,1), v=clamp(-c.vy/.20,0,1);
    const f=up?23.25+(37-23.25)*u:37+(50.5-37)*v;
    return {name:"jump",phase:"jump",time:(f-1)/60};
  }
  if(c.action==="guard"){
    if(c.y>0.005)return {fallback:"空中防御未校准"};
    const age=c.tick-c.guardTick;
    return {name:"guard",phase:"guard",time:age>=0&&age<=48?Math.min(a.guard.duration,hitTime.guard+age/60):0};
  }
  if(c.action==="hurt"){
    if(c.y>0.005 || c.vy>0.005 || !c.hurtSerial || c.tick-c.hurtTick>24)
      return {fallback:"击飞、破防或攻击类型未校准"};
    return {name:"hurt",phase:"hurt",time:Math.min(a.hurt.duration,hitTime.hurt+Math.max(0,c.tick-c.hurtTick)/60)};
  }
  return {fallback:"原角色 · "+c.action};
}
const bounded=(n,l,h)=>Number.isFinite(n)?clamp(n,l,h):l;
function promiseTick(){return new Promise(ok=>requestAnimationFrame(ok));}
// GLB source positions are baked onto one skin. Only runtime transforms are
// changed, never any collision, health, feedback or renderer-wide settings.
export function makeLiveCalibration(scene,statsElem,payload){
  let group=null,model=null,mixer=null,clips=null,rootBone=null,table=null;
  let loading=null;
  let opened=false,token=0,ready=false,err=null,scale=null,lastKey="",lastSlice=null,lastPhase="",frame=null;
  let meshes=[],shoeSupport={};
  const history=[];let stats={mode:"off"};
  const gaitGate=steadySprint(); let sprintGround=0;
  const qa=new URL(location.href).searchParams.has("calqa");
  const v=new T.Vector3(),w=new T.Vector3(),pivot=new T.Vector3();
  const quat=new T.Quaternion(),forward=new T.Vector3();
  const first=new T.Vector3();
  if(qa)window.ai23CalProbe=Object.freeze({get:()=>structuredClone(stats),trace:()=>structuredClone(history),clear:()=>history.splice(0)});
  function status(s,mode){
    if(!statsElem)return;
    if(statsElem.textContent!==s)statsElem.textContent=s;
    if(statsElem.dataset.mode!==mode)statsElem.dataset.mode=mode;
  }
  function disposeActor(actor){
    if(!actor)return;
    const mats=new Set(),buf=new Set(),skeletons=new Set();
    actor.traverse(o=>{if(o.geometry)buf.add(o.geometry);if(o.material)for(const m of (Array.isArray(o.material)?o.material:[o.material]))mats.add(m);if(o.skeleton)skeletons.add(o.skeleton);});
    for(const o of [...mats,...buf,...skeletons])o.dispose();
  }
  function unload(){
    loading?.abort();loading=null;
    ready=false;scale=null;lastKey="";lastSlice=null;gaitGate.reset();
    if(group)scene.remove(group);
    if(model && mixer){mixer.stopAllAction();mixer.uncacheRoot(model);}
    disposeActor(model);
    group=model=mixer=clips=rootBone=table=null;meshes=[];shoeSupport={};
  }
  function setPose(name,t){
    if(name!==lastKey){mixer.stopAllAction();lastSlice=null;lastKey=name;}
    if(lastSlice===t)return;
    const a=mixer.clipAction(clips[name]);
    a.reset().setLoop(T.LoopOnce,1);
    a.clampWhenFinished=true;a.play();mixer.setTime(t);
    lastSlice=t;
    model.updateMatrixWorld(true);
  }
  function calcLocalPose(name,t){
    setPose(name,t);
    const origin=rootBone.getWorldPosition(v).clone();
    const floors=[],feet=[];
    for(const k of ["L","R"]){
      let low=Infinity,n=0;
      const center=new T.Vector3();
      for(const pair of shoeSupport[k]){
        const o=pair[0],i=pair[1];
        o.getVertexPosition(i,w).applyMatrix4(o.matrixWorld);
        low=Math.min(low,w.y);
        if(pair[2]){center.add(w);n++;}
      }
      floors.push(low);feet.push(n?center.multiplyScalar(1/n):center);
    }
    return {root:origin,floor:Math.min(...floors),feet,t};
  }
  async function loadCalibrationBytes(){
    if(!payload?.dataset?.observerSrc)return observerBytes(payload);
    const controller=new AbortController();loading=controller;
    const timer=setTimeout(()=>controller.abort(),18000);
    try{return await observerBytes(payload,{signal:controller.signal});}
    finally{clearTimeout(timer);if(loading===controller)loading=null;}
  }
  async function activate(value){
    if(value===opened)return;
    opened=value;token++;
    stats={mode:value?"loading":"off"};
    statsElem.hidden=!value;
    if(!value){unload();return;}
    err=null;
    status("载入中 · 暂用原角色","loading");
    const id=token;
    try{
      await promiseTick();await promiseTick();
      if(id!==token)return;
      const b=await loadCalibrationBytes();
      if(id!==token)return;
      const asset=await new GLTFLoader().parseAsync(gunzipSync(b).buffer,"");
      if(id!==token){disposeActor(asset.scene);return;}
      model=asset.scene;group=new T.Group();group.visible=false;group.name="AI23_Offline_Calibration_Only";group.add(model);
      // Not added to the game scene until profile computation is finished.
      mixer=new T.AnimationMixer(model);
      clips=Object.fromEntries(Object.entries(ACT).map(([name,label])=>[name,asset.animations.find(c=>c.name===label)]));
      if(Object.values(clips).some(a=>!a))throw Error("missing packed clip");
      if(clips.hurt.duration<1.04||clips.hurt.duration>1.06)throw Error("invalid hit timing");
      model.traverse(o=>{if(o.isSkinnedMesh){o.frustumCulled=false;o.castShadow=false;o.receiveShadow=false;meshes.push(o);}});
      rootBone=meshes[0].skeleton.bones.find(b=>b.name==="ROOT");
      if(!rootBone)throw Error("missing packed skeleton root");
      for(const side of ["L","R"]){
        shoeSupport[side]=[];
        for(const o of meshes){
          const a=o.geometry.attributes.skinIndex;
          const accepting=new Set(o.skeleton.bones.map((b,i)=>asName(b.name)==="shoe"+side?i:-1));
          for(let i=0;i<a.count;i++)if(accepting.has(a.getX(i)))shoeSupport[side].push([o,i,o.name==="LuLu_Tread"]);
        }
        if(shoeSupport[side].length<500)throw Error("bad packed shoe geometry");
      }
      table={};
      for(const [name,clip] of Object.entries(clips)){
        table[name]=[];
        for(let i=0;i<=Math.ceil(TPS*clip.duration);i++){
          if(id!==token)return;
          table[name].push(calcLocalPose(name,Math.min(i/TPS,clip.duration)));
          if(i%19===18)await promiseTick();
        }
      }
      sprintGround=Math.min(...table.sprint.map(p=>p.floor));
      lastKey="";lastSlice=null;setPose("guard",0);
      if(id!==token)return;
      scene.add(group);ready=true;
      status("封闭动作校准 · 静态待检","ready");
    }catch(e){
      if(id!==token)return;
      err=String(e?.message||e);stats={mode:"error",error:err};unload();
      status("校准资源不可用 · 继续显示原角色","fallback");
    }
  }
  function publish(s){
    stats=s;if(!qa)return;
    if(lastPhase===s.tick+":"+s.mode+":"+s.phase)return;
    lastPhase=s.tick+":"+s.mode+":"+s.phase;
    history.push(s);
    if(history.length>1600)history.shift();
  }
  function update(context,legacy,depth){
    if(group)group.visible=false;
    if(!opened)return false;
    if(!context?.eligible){gaitGate.reset();status("仅限噜噜的离线自由训练","fallback");return false;}
    if(!ready){
      publish({mode:"loading",tick:context.tick,logical:context});
      return false;
    }
    const steady4p92=gaitGate.sample(context);
    const p=calibrationProfile(clips,{...context,steady4p92});
    const anchor=[context.x,context.y,depth].map(rounds);
    if(p.fallback){
      status("沿用原角色 · "+(fallbackLabel[context.action] || "未支持的动作"),"fallback");
      publish({mode:"fallback",reason:p.fallback,phase:context.action,tick:context.tick,anchor,logical:context,legacyVisible:legacy.root.visible,skinnedVisible:false});
      return false;
    }
    if(!scale){
      if(context.y>0.005 || context.action==="hurt"){
        status("先回到地面稳定姿势再校准","ready");
        return false;
      }
      group.position.setScalar(0);group.rotation.set(0,0,0);group.scale.setScalar(1);
      model.position.setScalar(0);setPose("guard",0);scene.updateMatrixWorld(true);
      const oldBox=new T.Box3().setFromObject(legacy.root,true),newBox=new T.Box3().setFromObject(model,true);
      const before=oldBox.max.y-oldBox.min.y,after=newBox.max.y-newBox.min.y;
      scale=clamp(before/after,.76,1.24);
      first.set(before,after,scale);
    }
    const i=bounded(Math.round(p.time*TPS),0,table[p.name].length-1);
    const config=table[p.name][i];
    group.visible=true;
    group.position.set(context.x,context.y,depth);
    const sprint=p.name==="sprint";
    // Gait is authored at world unit scale. Do NOT reuse portrait yaw or
    // snap its brief swing/flight to the floor each frame.
    const poseScale=sprint?1:scale;
    group.scale.setScalar(poseScale);
    group.rotation.set(0,context.dir*(sprint?Math.PI/2:rad0),0);
    model.position.set(-config.root.x,-(sprint?sprintGround:config.floor),-config.root.z);
    setPose(p.name,config.t);
    group.updateMatrixWorld(true);
    status("外观预览 · "+tag[p.phase],"active");
    if(qa){
      const liveRoot=rootBone.getWorldPosition(v).clone(), groundModel=group.getWorldPosition(w);
      const centerY=liveRoot.y;
      pivot.set(0,0,1).applyQuaternion(group.getWorldQuaternion(quat));
      const fx=rounds(pivot.x);
      const staticFloor=group.position.y+poseScale*(config.floor+model.position.y);
      const oldRoot=legacy.root.getWorldPosition(v);
      const measured= context.tick%4===0 ? Math.min(...["L","R"].map(side=>{
        let y=Infinity;
        for(const [o,i] of shoeSupport[side]){
          o.getVertexPosition(i,pivot).applyMatrix4(o.matrixWorld);y=Math.min(pivot.y,y);
        }
        return y;
      })) : null;
      publish({mode:"active",phase:p.phase,action:context.action,tick:context.tick,clip:ACT[p.name],
        sampleT:rounds(config.t),sourceFrame:rounds(1+60*config.t),anchor,logical:context,drawnAnchor:a3(groundModel),legacyAnchor:a3(oldRoot),
        skinRootCenterY:rounds(centerY),horizontalRoot:[rounds(liveRoot.x),rounds(liveRoot.z)],
        facing:context.dir,forwardX:fx,floorY:rounds(staticFloor),actualGround:measured===null?null:rounds(measured),
        posedFeet:config.feet.map(f=>a3(f.clone().add(model.position).applyMatrix4(group.matrixWorld))),
        cancelledRoot:a3(config.root),calibratedScale:rounds(scale),originalVisualHeight:rounds(first.x),packedVisualHeight:rounds(first.y),legacyVisible:false,skinnedVisible:true});
    }
    return true;
  }
  function dormant(){
    if(group)group.visible=false;
  }
  return {activate,update,dormant,get open(){return opened;}};
}
