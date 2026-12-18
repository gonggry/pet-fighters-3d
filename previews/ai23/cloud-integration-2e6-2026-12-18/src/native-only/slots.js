import {Vector3} from "three";
import { nativePins,isNative,audit,audited } from "./pins.js";
import { route } from "./lulu/motion.js";
import { finishMaterial } from "./lulu/materials.js";
import { observer } from "./rongyue/runtime.mjs";
import { luluFour } from "./four-lulu.js";
import {fourKoReceivingRoute} from "./ko-receive-route.mjs";
import {poseHandoff,shoeProbe} from "./pose-handoff.mjs";

const tune={roll:89,left:22,right:27,knee:9,ankle:12,arm:6,lag:7,side:8,face:12,entry:[18,0,0,3,14],gait:[.107,.043,.030,6],plant:true,guard:[12,18,10.8,3,0],sideKick:[-23,-.18,-8,22,-8,.33,0]};
const hashes=new Map();
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
const sha=async bytes=>hex(await crypto.subtle.digest("SHA-256",bytes));
function confinedResponse(res, path,pin) {
 const u=new URL(path,location.origin);
 if(u.origin!==location.origin||res.status!==200||res.redirected||res.url!==u.href||!res.body||
   (res.headers.get("content-type")??"").split(";",1)[0].trim().toLowerCase()!=="application/octet-stream"||
   Number(res.headers.get("content-length"))!==pin.gzipBytes)throw Error("原生资源响应校验失败");
}
async function bounded(stream, limit) {
 const reader=stream.getReader(), data=new Uint8Array(limit);let used=0;
 try{
  while(true){const {done,value}=await reader.read();if(done)break;
   if(used+value.byteLength>limit)throw Error("原生资源超出长度");data.set(value,used);used+=value.byteLength;}
 }finally{await reader.cancel().catch(()=>{});}
 if(used!==limit)throw Error("原生资源缺损");return data;
}
async function asset(role) {
 if(hashes.has(role))return hashes.get(role);
 if(!globalThis.isSecureContext||!crypto.subtle||typeof DecompressionStream!=="function")throw Error("此页面无法校验原生模型，请用本机预览入口");
 const p=nativePins[role];
 const task=(async()=>{
  audit("asset-request",{role,path:p.path,assetSha:p.assetSha,gzipSha:p.gzipSha});
  const res=await fetch(p.path,{mode:"same-origin",credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",cache:"no-store"});
  confinedResponse(res,p.path,p);
  const gzip=await bounded(res.body,p.gzipBytes);
  if(await sha(gzip)!==p.gzipSha)throw Error("原生资源指纹不一致");
  let raw=null;
  if(role===0){
   raw=await bounded(new Blob([gzip]).stream().pipeThrough(new DecompressionStream("gzip")),p.rawBytes);
   if(await sha(raw)!==p.assetSha||new DataView(raw.buffer).getUint32(0,true)!==0x46546c67)throw Error("原生模型指纹不一致");
  }
  return {gzip,raw};
 })().catch(e=>{hashes.delete(role);audit("asset-failed",{role,path:p.path,reason:String(e?.message??e)});throw e;});
 hashes.set(role,task);return task;
}
const sample=(p)=>({t:Math.max(0,(p.len||0)-(p.left||0)),hands:[0,0],ult:false,skill:false,cast:false,wind:0,force:0,follow:0,kick:false});
function anchor(p,z){return new Vector3(p.x,p.y,z);}
function readSkins(root,pin,id){
 const drawn=new Set(),proof=new Map();let found=0;
 root.userData.nativeRole=id;root.userData.nativeRig=pin.rigId;
 root.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  o.userData.nativeRole=id;o.frustumCulled=false;found++;
  const prev=o.onAfterRender;
  o.onAfterRender=function(...params){drawn.add(this.id);if(audited()&&!proof.has(this.id)){const a=this.geometry.getAttribute("position");if(a){const xyz=[];for(let j=0;j<24;j++){const i=Math.floor((a.count-1)*j/23);xyz.push(a.getX(i),a.getY(i),a.getZ(i));}proof.set(this.id,{mesh:this.name,geomId:this.geometry.id,count:a.count,positionCount:a.count,xyz,positions:xyz});}}if(prev)prev.apply(this,params);};
 });
 if(found!==pin.meshCount)throw Error("原生网格数量不相符");
 return {drawn,proof};
}
let instanceCounter=0;
async function make(role,slot,scope,session) {
 const pin=nativePins[role], payload=await asset(role);
 let root,bind,neutral,dispose,interpreted,readSupport;
 if(role===0){
  const d=await route(payload.raw.buffer.slice(0),tune), a=d.a;root=a.root;
  for(const [i,o]of a.nodes)finishMaterial(o.material,a.asset.parser.json.nodes[i].name);
  neutral=(p,z)=>a.pose("guard",0,p.x,p.dir,p.y,z);
  const can=(g,net)=>!net&&g?.p.length===2;
  const four=luluFour(a,slot);
  let last=null;
  // Retain evening integration’s Promise contract for every slot binder.
  bind=async()=>{last=null;four.reset();};
  function read(g,keys,frozen){
   if(!can(g,false)||!keys)return;
   try{last=d.apply(g,slot,keys,frozen);}catch(e){last=null;}
  }
  interpreted={
   step:(g,keys,frozen)=>{if(g?.p.length===4)four.step(g,frozen,keys);else read(g,keys,frozen);},
   verdict:four.verdict,recoveryTarget:four.nativeRecoveryTarget,placeFloor:four.placeHandoffOnFloor,terminal:four.terminal,airGap:four.airGap,attackGap:four.attackGap,
   apply:(g,p,z,net)=>{
    if(!net&&g?.p.length===4){const fill=four.paint(g,p,z);if(fill)return fill;neutral(p,z);return null;}
    if(can(g,net)&&last?.tick===g.tick&&last.identity===pin.rigId){
     root.position.set(p.x,p.y,z);
     return {clip:String(last.unit||"authored"),clipTime:Number.isFinite(last.frame)?last.frame:(last.age??0),detail:last.phaseStart??null};
    }
    neutral(p,z);return null;
   }
  };
  readSupport=shoeProbe([a.bones.shoeL,a.bones.shoeR],[18,39,51].map(i=>a.nodes.get(i)));
  dispose=a.dispose;
 }else{
  const d=observer(()=>{});
  await d.nativePrime(payload.gzip);
  root=d.nativeRoot();
  if(!root)throw Error("绒月已解码但没有原生根");
  let host=null;
  bind=async (g,net)=>{d.close();host=null;if([2,4].includes(g?.p.length)&&!net){await d.start(g,slot,payload.gzip);host=g;}};
  neutral=(p,z)=>d.nativeNeutral(p,z);
  const dummy={position:new Vector3(),visible:false};
  interpreted={
   step:(g,keys,frozen)=>{if(g===host&&keys)d.observe(g,keys,slot,frozen);},
   verdict:d.nativeVerdict,recoveryTarget:d.nativeRecoveryTarget,placeFloor:d.nativePlaceRecoveryFloor,recoveryGeometry:d.nativeRecoveryGeometry,guardTail:d.nativeGuardTailTarget,readyDraw:(g,present)=>d.nativeReadyDraw(g,present),guardDraw:(g,present)=>d.nativeGuardDraw(g,present),terminal:d.nativeTerminal,airGap:d.nativeAirGap,
   apply:(g,p,z,net,scene,paused,sub)=>{
    if(g===host&&!net){
     if(g.phase==="ready"){const stood=d.nativeReadyPaint(g,z);if(stood)return stood;}
     d.beginDraw();dummy.position.copy(anchor(p,z));dummy.visible=false;
     d.apply(scene,dummy,p,slot,g,paused,sub);const marked=d.nativeRead();
     if(marked)return marked;
     if(g.p.length===4&&g.phase==="fight"&&d.nativeGuardPaint(g,z))return null;
    }
    neutral(p,z);return null;
   }
  };
  readSupport=(g,dense)=>dense?d.nativeHandoffShoeProbe(g):d.nativeHandoffSupport(g);
  dispose=d.nativeDispose;
 }
 const opaque="native-"+(++instanceCounter),{drawn,proof}=readSkins(root,pin,role),observedBones=[],upperBones=[];
 root.traverse(o=>{if(o.isBone&&/(thigh|shin|shoe|ankle|crouch|leg|pelvis|^ROOT$)/i.test(o.name))observedBones.push(o);});
 root.traverse(o=>{if(o.isBone&&/(spine|body|arm|head|fore|chest|neck|paw|glove)/i.test(o.name))upperBones.push(o);});
 // Rabbit performs its own bounded SHA-indexed raw verification in nativePrime; both have passed before recording.
 const identity={role,slot,session,assetSha:pin.assetSha,gzipSha:pin.gzipSha,rigId:pin.rigId,meshCount:pin.meshCount,instanceId:opaque};
 audit("asset-verified",{role,path:pin.path,assetSha:pin.assetSha,gzipSha:pin.gzipSha});
 audit("native-construct",identity);
 const reception=fourKoReceivingRoute(root,role,slot), handoff=poseHandoff(root,identity,interpreted.guardTail);
 let record=null,gap=null,paintGame=null,paintClip=null,paintOnline=false;
 return {native:true,root,identity,dataId:role,drawn,bind:async(...args)=>{reception.clear();handoff.bind(args[0],!!args[1]);return bind(...args);},dispose,scope,
  step(g,keys,frozen){handoff.step(g,keys);interpreted.step(g,keys,frozen);reception.observe(g,interpreted.terminal());},
  paint(p,g,z,net,scene,paused,sub){
   handoff.restore();root.visible=true;paintGame=g;paintOnline=!!net;
   const stock=interpreted.apply(g,p,z,net,scene,paused,sub);
   const ko=reception.paint(g,p,stock,z,net);
   const clipped=ko??stock;
   const clip=paintClip=handoff.paint(g,p,z,clipped,net,interpreted.airGap?.(),interpreted.recoveryTarget,readSupport,interpreted.placeFloor,interpreted.recoveryGeometry)??clipped;
   const category=clip?.koReception?.phase==="stowed"?"native-ko-stowed":clip?"native-authored-sample":"native-unvalidated";
   const reaction=g?.p.length===4?interpreted.verdict():null,terminal=g?.p.length===4?interpreted.terminal():null;
   const flightGap=g?.p.length===4?interpreted.airGap?.():null;
   const attackGap=g?.p.length===4?interpreted.attackGap?.():null;
   const why=clip?null:flightGap??attackGap??(reaction?.reason??(reaction?"no eligible native contact pose":null)??(!g?"no match":g.phase==="ready"?"studio-ready only":g.p.length!==2?"four-seat minimum has no matching locomotion phase":net?"network pose not validated":"no matching original authored pose"));
   record={...identity,tick:g?.tick??null,action:p.act,phase:g?.phase,backend:"native-authored-v1",motion:category,clip:clip?.clip??"neutral-same-native",clipTime:clip?.clipTime??0,motionPhase:clip?.motionPhase??null,sourceSamples:clip?.sourceSamples??null,reaction:clip?.reaction??null,airReaction:clip?.airReaction??null,airGap:flightGap,attack:clip?.attack??null,attackGap,reactionGap:clip?.airReaction||clip?.handoff?.qualified?null:reaction?.reason??(reaction&&!clip?"no eligible native contact pose":null),terminal:clip?.terminal??null,terminalGap:terminal?.reason??(terminal&&!clip?"eligible terminal event had no safe original native pose":null),floorCorrection:clip?.floorCorrection??null,clipAuthoring:clip?.clipAuthoring??null,landingTick:clip?.landingTick??null,selectedEnemy:clip?.selectedEnemy??null,ikGrade:clip?.ikGrade??null,coverage:g?.p.length===4?"four-seat-locomotion-and-light-reaction-prototype":"structure-author-sample",authoritySlotCount:g?.p.length??0,authorityX:g?.p[slot]?.x,authorityY:g?.p[slot]?.y,authorityVy:g?.p[slot]?.vy,authorityLanded:g?.p[slot]?.landed,fallback:false,reason:why,x:p.x,y:p.y,z};
   record.paintedRootX=root.position.x;record.paintedRootY=root.position.y;record.paintedRootZ=root.position.z;
   record.koReception=clip?.koReception??null;record.handoff=clip?.handoff??null;
   const unresolved=record.terminalGap??record.airGap??record.reactionGap??why,next=unresolved&&p.act+":"+unresolved;
   if(next&&next!==gap)audit("pose-gap",record);
   gap=next;
   return sample(p);
  },
  finalizeReception(g,cam){
   const out=reception.finalize(g,cam);
   if(out&&record){record.koReception=out;record.motionPhase='ko-reception-stowed';record.motion='native-ko-stowed';}
  },
  frame(){
   const visible=drawn.size===pin.meshCount&&root.visible;

   if(visible&&record&&paintGame){
    reception.remember(paintGame,interpreted.terminal(),record,visible);
    const entered=handoff.draw(paintGame,record,paintClip,drawn.size,paintOnline,readSupport);
    if(entered&&audited()&&(entered.certified||entered.context))audit("pose-ticket-verified",{...identity,...entered});
   }

   if(visible&&record?.motionPhase==="bootstrap-ready-f1"&&paintGame){
    const source=interpreted.readyDraw?.(paintGame,visible);
    if(source&&audited())audit("bootstrap-ready",{...identity,tick:source.actualTick,sourceFrame:1,bothSolesVerified:true,
      actualMainPass:true,soles:source.soles});
   }
   if(visible&&paintGame&&record?.action==="guard"&&record?.motion==="native-unvalidated"){
    const guard=interpreted.guardDraw?.(paintGame,visible);
    if(guard&&audited())audit("guard-source-verified",{...identity,tick:guard.t,sourceFrame:1,actualMainPass:true,soles:guard.soles});
   }
   let descendantsLegacy=0,hasLegacyAncestor=false;
   root.traverse(o=>{if(o.userData?.legacyRole!==undefined)descendantsLegacy++;});
   for(let p=root.parent;p;p=p.parent)if(p.userData?.legacyRole!==undefined)hasLegacyAncestor=true;
   return {...record,renderedMeshes:drawn.size,visible:root.visible,hasLegacyAncestor,descendantsLegacy,attributedGeometry:audited()?[...drawn].map(id=>proof.get(id)).filter(Boolean):undefined,legPose:audited()?observedBones.map(o=>({name:o.name,quat:o.quaternion.toArray(),pos:o.position.toArray()})):undefined,upperPose:audited()&&record?.reaction?upperBones.map(o=>({name:o.name,quat:o.quaternion.toArray(),pos:o.position.toArray()})):undefined};
  }
 };
}
function plans(g){
 const rows=[];
 for(let slot=0;slot<g.p.length;slot++){
  const p=g.p[slot];
  for(const id of new Set([p.id,...(g.p.length===2?(g.bench?.[slot]??[]):[])])){
   if(isNative(id))rows.push({slot,role:id});
  }
 }
 return rows;
}
function key(p){return p.slot+":"+p.role;}
let serial=0, bank=null;
function trim(set){
 for(const o of set?.actors.values()??[]){o.root.removeFromParent();o.dispose();}
}
export function leaveNative(reason="leave"){
 ++serial;
 if(bank){audit("entry-exit",{session:bank.session,reason});trim(bank);}
 bank=null;
}
export function sameRoster(g){return plans(g).map(key).sort().join(",");}
export function hasNativeRoster(g){return plans(g).length>0;}
export function nativeReady(g){return !!bank&&plans(g).every(x=>bank.actors.has(key(x)));}
export function pullNative(slot,role){return bank?.actors.get(key({slot,role}));}
export async function prepareNative(game,online,scope,keep){
 leaveNative("replace");
 const generation=serial,session="local-native-"+generation;
 const rows=plans(game), actors=new Map();
 const box={session,actors,scope,net:online,lastGame:game};
 const verdict=await Promise.allSettled(rows.map(async row=>{
  const o=await make(row.role,row.slot,scope,session);
  actors.set(key(row),o);
 }));
 const bad=verdict.find(x=>x.status==="rejected");
 if(generation!==serial||!keep()){trim(box);return false;}
 if(bad){trim(box);audit("entry-failed",{session,scope,slots:rows,reason:String(bad.reason?.message??bad.reason)});throw bad.reason;}
 for(const row of rows){
  if(game.p[row.slot]?.id===row.role)await actors.get(key(row)).bind(game,online);
 }
 if(generation!==serial||!keep()){trim(box);return false;}
 bank=box;
 audit("entry-ready",{session,scope,slots:rows,active:game.p.map(p=>p.id),nativeOnly:true});
 return true;
}
export function nativeStep(g,keys,frozen){
 if(bank&&audited())audit("step",{session:bank.session,tick:g.tick,state:g,keys});
 if(!bank)return;
 for(const [i,p] of g.p.entries())pullNative(i,p.id)?.step(g,keys,frozen);
}
export function swapNative(g, net) {
 if(!bank)return;
 if(g===bank.lastGame)return;
 bank.lastGame=g;
 if(!net)for(const [i,p] of g.p.entries())if(isNative(p.id))void pullNative(i,p.id)?.bind(g,net).catch(e=>audit("pose-gap",{session:bank.session,slot:i,role:p.id,reason:String(e),motion:"native-unvalidated"}));
}
export function nativeAuditFrame(g,frame,scope){
 if(!bank||!g)return;
 const showProof=audited();
 if(showProof)audit("frame",{session:bank.session,tick:g.tick,scope,phase:g.phase,slots:frame});
 const note=document.getElementById("nativeOnlyStatus");
 // Development validation remains visible and recorded in the existing QA observer.
 // It is not part of the ordinary arena HUD; entry failures still show via openGame.
 if(note&&!showProof){if(!note.hidden)note.hidden=true;return;}
 if(note){
  const fallen=frame.filter(x=>x?.backend==="native-authored-v1"&&(x.motion==="native-unvalidated"||x.reactionGap||x.terminalGap));
  const state=fallen.length?"原生模型已显示 · 该动作尚未通过（未换回旧体）":"已采样原生动作 · 完整动作验收未通过";
  if(note.textContent!==state)note.textContent=state;
  note.hidden=false;
 }
}

