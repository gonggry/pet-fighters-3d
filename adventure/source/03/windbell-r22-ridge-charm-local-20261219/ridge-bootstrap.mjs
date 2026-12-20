import {readRidgeGate,tryStartRidge} from "./ridge-gate.mjs";

const by=id=>document.getElementById(id);
const shell=by("ridge-gateway"),notice=by("ridge-gate-status"),lab=by("ridge-lab");
const stage=by("stage"),start=by("start"),retry=by("retry");
const source=Object.freeze({origin:location.origin,getStorage:()=>window.localStorage});
const copy=Object.freeze({
  "missing":"先通关风铃渡口并保存进度，才能进入灯笼山脊。",
  "uncleared":"先通关风铃渡口并保存进度，才能进入灯笼山脊。",
  "unavailable":"暂时读不到首关进度。返回首关检查存档，当前档不会被改动。",
  "corrupt":"首关存档无法读取。请保留原档并返回首关。",
  "unsupported-version":"首关存档版本不受支持。请保留原档，回到创建它的版本。",
  "wrong-origin":"请从原本机冒险入口进入。"
});
function lock(message){
  start.disabled=true;lab.inert=true;lab.hidden=true;
  notice.textContent=message;shell.hidden=false;
}
function guardClick(e){
  if(e.currentTarget===retry&&retry.dataset.pendingSave==="ridge")return;
  const gate=readRidgeGate(source);
  if(gate.allowed)return;
  e.preventDefault();e.stopImmediatePropagation();lock(copy[gate.status]??copy.unavailable);
}
for(const b of [start,retry])b.addEventListener("click",guardClick,true);
const decision=tryStartRidge(source,()=>{
  shell.hidden=true;lab.hidden=false;lab.inert=false;
  return import("./lab.mjs");
});
if(!decision.started)lock(copy[decision.gate.status]??copy.unavailable);
else{
  // Avoid a pre-ready queued start; the actual start and retry re-read the slot.
  const ready=()=>{
    if(!["ready","failed"].includes(stage.dataset.mode)){start.disabled=true;return;}
    const gate=readRidgeGate(source);
    if(!gate.allowed)lock(copy[gate.status]??copy.unavailable);
    else start.disabled=false;
  };
  const watch=new MutationObserver(ready);
  watch.observe(stage,{attributes:true,attributeFilter:["data-mode"]});
  try{await decision.run;ready();}
  catch{watch.disconnect();lock("第二关未能载入，首关存档未改变。");}
}
