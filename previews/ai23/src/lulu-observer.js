
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gunzipSync } from "three/examples/jsm/libs/fflate.module.js";
import { observerBytes } from "./lulu-observer-bytes.js";

export const eligibleLuLuMatch = ({freePractice, online, lesson, trial, fighter, seats}) =>
  !!freePractice && !online && !lesson && !trial && fighter===0 && seats===2;

// Return scalar metadata only. Never mutate events and never render a
// guessed contact from a held guard button or a predicted network snapshot.
export function nativeGuardEvent(fx, tick, target, afterSerial){
  for(let i=fx.length-1;i>=0;i--){
    const ev=fx[i];
    if(ev.tick<tick)break;
    if(ev.tick===tick && ev.key>afterSerial && ev.kind==="block" && ev.t===target && ev.i!==target)
      return {serial:ev.key,tick,perfect:ev.n===0};
  }
  return null;
}
const labels=Object.freeze({hurt:"实际受击 · 地面后撤与回架",jump:"实际起跳 · 起跳、落地和缓冲",hop:"动作样片 · 起跳和落地",advance:"实际前进 → 播放起步、跟步、刹停",walk:"动作样片 · 起步、前进与落稳",ready:"待命 · 成功格挡后播放",manual:"样片 · 防守、卸力、复位",block:"实战触发 · 成功格挡",perfect:"实战触发 · 精准格挡",still:"已减少动态效果 · 保留姿态"});
const clipName="LULU_Guard_Receive_Reset";
const advanceName="LULU_Forward_Advance_Brake";
const jumpName="LULU_Jump_Landing_Recovery";
const hurtName="LULU_Body_Hit_Recoil_Recovery";
const durationFPS=30, mobileFPS=24;
// Only consecutive grounded forward motion; no pushback or looping in place.
export function advanceTrigger(){
  let last=null,run=0,dist=0,armed=true,rest=0;
  function reset(){last=null;run=dist=rest=0;armed=true;}
  function track(s){
    if(!Number.isFinite(s.x)||!Number.isFinite(s.tick)){reset();return false;}
    if(last&&s.tick===last.tick)return false;
    if(last&&(s.tick!==last.tick+1 || s.dir!==last.dir)){run=dist=0;}
    const dx=last&&(s.tick===last.tick+1)&&(s.dir===last.dir)?(s.x-last.x)*s.dir:0;
    last={x:s.x,dir:s.dir,tick:s.tick};
    if(s.action!=="run"||s.y>0.005||s.phase!=="fight"||!(dx>.010&&dx<.22)){
      run=dist=0;
      if(++rest>=8)armed=true;
      return false;
    }
    rest=0;run++;dist+=dx;
    if(armed&&run>=5&&dist>=.21){armed=false;return true;}
    return false;
  }
  return {track,reset};
}

// An actual resolved, grounded non-lethal hit, excluding guard breaks/throws and KO.
export function nativeGroundHit(sample,afterSerial){
  if(sample.action!=="hurt"||sample.y>.005||sample.vy>.01||sample.hp<=0)return null;
  for(let i=sample.events.length-1;i>=0;i--){
    const e=sample.events[i];
    if(e.tick<sample.tick)break;
    if(e.tick===sample.tick&&e.key>afterSerial&&e.kind==="hit"&&e.t===sample.target&&e.i!==sample.target&&e.n>0)
      return {serial:e.key,tick:e.tick};
  }
  return null;
}
export function luluMotionObserver({root,stage,status,sample,walk,hop,angle,close,payload}){
  const cadenceGate=advanceTrigger();
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let generation=0, open=false, ready=false, failed=false, paused=false, perspective=31, loading=null;
  let lastSerial=0, lastDraw=-Infinity, draws=0, logicalTime=0, playing=null, projectAir=false;
  let renderer, camera, scene, mixer, group, action, guardClip, advanceClip, jumpClip, hurtClip, duration=0, resized=true, sensor=null;
  const disposeActor=actor=>{
    const materials=new Set(), geo=new Set(), skeletons=new Set();
    actor?.traverse(o=>{
      if(o.geometry)geo.add(o.geometry);
      if(o.material)for(const m of (Array.isArray(o.material)?o.material:[o.material]))materials.add(m);
      if(o.skeleton)skeletons.add(o.skeleton);
    });
    for(const o of [...geo,...materials,...skeletons])o.dispose();
  };
  const syncState=mode=>{
    status.textContent=labels[mode]??mode;
    root.dataset.source=mode;
  };
  const prepare=()=>{
    renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:"low-power"});
    renderer.setClearColor(0,0);
    renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.24;
    stage.replaceChildren(renderer.domElement);
    renderer.domElement.setAttribute("aria-hidden","true");
    renderer.domElement.addEventListener("webglcontextlost",lost);
    camera=new T.OrthographicCamera(-2,2,1.47,-1.47,.05,50);
    scene=new T.Scene();
    scene.add(new T.HemisphereLight(0xffecda,0x8d8194,2.3));
    for(const [c,n,x,y,z] of [[0xffdebf,2.85,4.2,5,4.5],[0xbbd8fc,1.45,-5,2,3],[0xffbc8b,1.65,2.8,3,-4]]){
      const l=new T.DirectionalLight(c,n);l.position.set(x,y,z);scene.add(l);
    }
  };
  function lost(ev){
    ev.preventDefault();
    teardown();
    failed=true;
    status.textContent="动作窗口暂不可用，当前练习可继续。";
    root.dataset.state="error";
  }
  const teardown=()=>{
    loading?.abort();loading=null;
    playing=null;ready=false;scene?.remove(group);sensor?.disconnect();sensor=null;
    if(action&&mixer&&group){mixer.stopAllAction();mixer.uncacheRoot(group);}
    disposeActor(group);
    renderer?.domElement.removeEventListener("webglcontextlost",lost);
    if(renderer){renderer.dispose();renderer.forceContextLoss();}
    stage.replaceChildren();
    renderer=camera=scene=mixer=group=action=null;
    sample.disabled=true;walk.disabled=true;hop.disabled=true;angle.disabled=true;cadenceGate.reset();projectAir=false;
  };
  function setOpen(value){
    if(value===open)return;
    open=value;generation++;
    root.hidden=!value||paused;
    if(!value){
      teardown();
      root.dataset.state="closed";
      root.dataset.source="";
      root.dataset.phase="stopped";
      delete root.dataset.triggerSerial;
      return;
    }
    const version=generation;
    lastDraw=-Infinity;draws=0;logicalTime=0;lastSerial=0;
    failed=false;resized=true;
    root.dataset.phase="stopped";
    root.dataset.state="loading";
    root.dataset.renderCount="0";
    root.dataset.time="0";
    status.textContent="正在载入独立蒙皮样件…";
    const load=async()=>{
      if(version!==generation||!open)return;
      const controller=new AbortController();loading=controller;
      // Use the same controller for cancel and timeout. Inline files need no network deadline.
      const timeout=payload?.dataset?.observerSrc ? setTimeout(()=>controller.abort(),18000) : null;
      try{
        const compressed=await observerBytes(payload,{signal:controller.signal});
        if(version!==generation||!open)return;
        const glb=gunzipSync(compressed);
        new GLTFLoader().parse(glb.buffer,"",asset=>{
          if(version!==generation||!open){disposeActor(asset.scene);return;}
          try{
            prepare();
            group=asset.scene;scene.add(group);
            group.traverse(o=>{if(o.isSkinnedMesh)o.frustumCulled=false;});
            guardClip=asset.animations.find(a=>a.name===clipName);
            advanceClip=asset.animations.find(a=>a.name===advanceName);
            jumpClip=asset.animations.find(a=>a.name===jumpName);
            hurtClip=asset.animations.find(a=>a.name===hurtName);
            if(!guardClip||!(guardClip.duration>1&&guardClip.duration<1.1)||!advanceClip||!(advanceClip.duration>1.95&&advanceClip.duration<2.02)||!jumpClip||!(jumpClip.duration>1.37&&jumpClip.duration<1.40)||!hurtClip||!(hurtClip.duration>1.04&&hurtClip.duration<1.07))throw Error("unexpected action asset");
            mixer=new T.AnimationMixer(group);
            select("guard");
            ready=true;sample.disabled=false;walk.disabled=false;hop.disabled=false;angle.disabled=false;
            root.dataset.state="ready";
            syncState("ready");
            sensor=new ResizeObserver(()=>{resized=true;});sensor.observe(stage);
            frame(performance.now(),paused);
          }catch(error){report(error);}
        },report);
      }catch(error){report(error);}
      finally{clearTimeout(timeout);if(loading===controller)loading=null;}
    };
    const report=error=>{
      if(version!==generation||!open)return;
      teardown();
      failed=true;
      root.dataset.state="error";
      status.textContent="动作窗口暂不可用，练习可继续。关闭后可重试。";
    };
    // No geometry decoding or second WebGL context before deliberate opt-in.
    requestAnimationFrame(()=>requestAnimationFrame(load));
  }
  function render(t){
    const width=stage.clientWidth,height=stage.clientHeight;
    if(!width||!height)return;
    if(resized){
      const ratio=Math.max(.75,Math.min(devicePixelRatio,1.35,430/Math.max(width,height)));
      renderer.setPixelRatio(ratio);
      renderer.setSize(width,height,false);
      camera.left=-1.47*width/height;camera.right=-camera.left;camera.updateProjectionMatrix();
      const rad=T.MathUtils.degToRad(perspective);
      camera.position.set(Math.sin(rad)*6,1.42,Math.cos(rad)*6);
      camera.lookAt(0,1.23,-.015);
      resized=false;
    }
    action.reset().setLoop(T.LoopOnce,1);
    action.clampWhenFinished=true;
    action.play();
    mixer.setTime(t);
    renderer.render(scene,camera);
    root.dataset.renderCount=String(++draws);
    root.dataset.calls=String(renderer.info.render.calls);
    root.dataset.triangles=String(renderer.info.render.triangles);
    root.dataset.time=t.toFixed(3);
  }
  function select(type){
    mixer.stopAllAction();
    const clip=type==="advance"?advanceClip:type==="jump"?jumpClip:type==="hurt"?hurtClip:guardClip;
    action=mixer.clipAction(clip);duration=clip.duration;resized=true;
    root.dataset.clip=type;
  }
  function start(mode,now,serial=null){
    if(!ready||paused)return;
    const isAdvance=mode==="advance"||mode==="walk";
    const isJump=mode==="jump"||mode==="hop";
    const isHurt=mode==="hurt";
    select(isHurt?"hurt":isJump?"jump":isAdvance?"advance":"guard");
    if(serial==null)delete root.dataset.triggerSerial;
    else root.dataset.triggerSerial=String(serial);
    syncState(mode);
    if(reduced.matches && mode!=="manual" && mode!=="walk" && mode!=="hop"){
      playing=null;
      logicalTime=(isAdvance||isJump)?duration:isHurt?11/60:17/60;
      resized=true;
      root.dataset.phase="still";
      return;
    }
    // Guard events are already resolved on the arena clock. Enter the sample
    // at contact; only the manually requested study begins with anticipation.
    logicalTime=serial===null?0:isHurt?7/60:17/60;
    playing={elapsed:logicalTime,at:now};
    root.dataset.phase="playing";
    lastDraw=-Infinity;
  }
  function onFrameEvent(sample){
    if(!ready||paused||!sample||!open)return;
    if(sample.fighter!==0||sample.phase!=="fight"){cadenceGate.reset();return;}
    const walking=cadenceGate.track(sample);
    const justJumped=!projectAir && sample.action==="jump" && sample.y>.005 && sample.vy>0;
    projectAir=sample.y>.005;
    if(sample.y<=0.005&&sample.action==="guard"){
      const ev=nativeGuardEvent(sample.events,sample.tick,sample.target,lastSerial);
      if(ev){lastSerial=ev.serial;start(ev.perfect?"perfect":"block",performance.now(),ev.serial);return;}
    }
    const hit=nativeGroundHit(sample,lastSerial);
    if(hit){lastSerial=hit.serial;start("hurt",performance.now(),hit.serial);return;}
    if(justJumped)start("jump",performance.now());
    else if(walking)start("advance",performance.now());
  }
  function frame(now,hideForPanel){
    const changed=paused!==hideForPanel;
    paused=hideForPanel;
    if(!open)return;
    if(root.hidden!==paused)root.hidden=paused;
    if(!ready||failed||paused){if(playing)playing.at=now;return;}
    if(changed && playing)playing.at=now;
    if(playing){
      playing.elapsed+=Math.max(0,Math.min(now-playing.at,150))/1000;
      playing.at=now;
    }
    if(!resized && !playing)return;
    const cadence=stage.clientWidth<=190?mobileFPS:durationFPS;
    if(!resized && now-lastDraw<1000/cadence-1)return;
    lastDraw=now;
    logicalTime=playing?Math.min(duration,playing.elapsed):logicalTime;
    render(logicalTime);
    if(playing && duration-logicalTime<1e-5){
      playing=null;
      root.dataset.phase="ended";
    }
  }
  sample.onclick=e=>{if(e.detail)sample.blur();start("manual",performance.now());};
  walk.onclick=e=>{if(e.detail)walk.blur();start("walk",performance.now());};
  hop.onclick=e=>{if(e.detail)hop.blur();start("hop",performance.now());};
  angle.onclick=e=>{
    if(e.detail)angle.blur();
    perspective=perspective===31?90:31;
    angle.setAttribute("aria-pressed",String(perspective===90));
    angle.textContent=perspective===90?"斜前":"侧面";
    resized=true;
  };
  close.onclick=()=>setOpen(false);
  return {setOpen,onFrameEvent,frame,get open(){return open;},get listening(){return open&&ready&&!paused;}};
}
