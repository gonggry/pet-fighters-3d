import {tryStartWorkshop} from "./workshop-gate.mjs";
const shell=document.getElementById("workshop-gateway"),game=document.getElementById("workshop-game"),note=document.getElementById("workshop-gate-note");
const source=Object.freeze({origin:location.origin,getStorage:()=>window.localStorage});
const gate=tryStartWorkshop(source,()=>import("./workshop-game.mjs"));
if(!gate.started)note.textContent=gate.gate.status==="ridge-clear-not-saved"?"先通关灯笼山脊并保存奖励，才能进入松钟工坊。":"无法确认二关存档，原存档未修改。";
else{
 try{
  const {mountWorkshop}=await gate.run;
  shell.hidden=true;game.hidden=false;game.inert=false;
  mountWorkshop({source});
 }catch{
  game.hidden=true;game.inert=true;shell.hidden=false;note.textContent="松钟工坊未能载入，请返回灯笼山脊。";
 }
}
