import {WORKSHOP as B} from "./pinebell-workshop.mjs";
const G=313,W=940,H=414,scroll=(B.exitX-W)/2,sx=x=>x-scroll;
function landmark(ctx,x){
 ctx.save();ctx.translate(x,0);ctx.fillStyle="#684b40";ctx.fillRect(-61,102,8,112);ctx.fillRect(53,102,8,112);
 ctx.fillStyle="#ae8759";ctx.fillRect(-66,102,132,12);ctx.fillRect(-2,114,4,23);
 ctx.fillStyle="#876647";ctx.beginPath();ctx.moveTo(-17,137);ctx.lineTo(17,137);ctx.lineTo(30,184);ctx.lineTo(-30,184);ctx.closePath();ctx.fill();
 ctx.fillRect(-33,184,66,6);ctx.restore();
}
export function drawPinebellWheel(ctx,f,screenX=sx,ground=G){
 if(f?.levelId!==B.stageId||!["rolling","returning"].includes(f.phase)||!Number.isFinite(f.wheelX))return false;
 const r=12;ctx.save();
 try{
  ctx.translate(screenX(f.wheelX),ground-r-1.2);ctx.lineCap="round";
  if(f.phase==="rolling"&&f.canReflect===true){
   ctx.beginPath();ctx.arc(0,0,18,.84*Math.PI,2.16*Math.PI);ctx.lineWidth=5;ctx.strokeStyle="#182432";ctx.stroke();
   ctx.lineWidth=3;ctx.strokeStyle="#fff1bf";ctx.stroke();
  }
  ctx.beginPath();ctx.arc(0,0,r,0,2*Math.PI);ctx.fillStyle="#d4a774";ctx.fill();
  ctx.lineWidth=2.4;ctx.strokeStyle="#182432";ctx.stroke();
  ctx.rotate(f.wheelX/r);ctx.beginPath();ctx.moveTo(-6,-3);ctx.lineTo(6,-3);
  ctx.lineWidth=2.8;ctx.strokeStyle="#473632";ctx.stroke();ctx.fillStyle="#ffe0b2";ctx.fillRect(-2,1,4,4);
 }finally{ctx.restore();}
 return true;
}
function badger(ctx,f){
 if(f.bossHp<=0||f.phase==="failed")return;
 const x=sx(B.bossX);
 ctx.save();ctx.translate(x,G);
 ctx.fillStyle="#573e39";ctx.beginPath();ctx.moveTo(-31,-3);ctx.lineTo(-22,-37);ctx.lineTo(-12,-48);ctx.lineTo(17,-45);ctx.lineTo(29,-26);ctx.lineTo(31,-3);ctx.closePath();ctx.fill();
 ctx.fillStyle="#e6c9ac";ctx.fillRect(-22,-31,36,12);ctx.fillStyle="#493431";ctx.fillRect(-18,-30,8,5);ctx.fillRect(7,-30,8,5);
 if(f.phase==="windup"){ctx.fillStyle="#e6b184";ctx.beginPath();ctx.arc(-23,-45,10,0,2*Math.PI);ctx.fill();}
 ctx.restore();
}
export function workshopCue(f){
 if(f.phase==="failed")return "本次未过。可以重试。";
 if(f.phase==="cleared")return "已到出口。";
 if(f.phase==="exit")return "铃匠獾已倒，向右走到出口。";
 if(f.phase==="returning")return "滚铃已被打回。";
 if(f.canReflect)return "圈亮了：按 J／「攻」打回滚铃！";
 if(f.phase==="windup")return "站到地面短标记，面朝滚铃，等提示圈亮起。";
 return f.phase==="rest"?"调整位置，准备下一枚滚铃。":"滚铃靠近中，先别出手。";
}
export function createWorkshopView(){
 let previous=null,gesture=null,needsReset=true,activeLayer=null;
 function reset(){previous=gesture=activeLayer=null;needsReset=true;}
 function accept(f,events=[]){
  if(previous?.attempt!==f.attempt){previous=null;gesture=null;needsReset=true;}
  if(events.some(e=>e.kind==="workshopReflect"))gesture={act:"hit",tick:f.tick,len:17};
  if(events.some(e=>e.kind==="workshopWheelHit"))gesture={act:"hurt",tick:f.tick,len:14};
  if(gesture&&f.tick-gesture.tick>=gesture.len)gesture=null;
  const run=Number(!!(f.last&2))-Number(!!(f.last&1));
  const act=f.hp<=0?"ko":gesture?.act??(!f.grounded?"jump":run?"run":"idle");
  const len=gesture?.act===act?gesture.len:0;
  const dx=previous?f.x-previous.x:0,gait=Number(act==="run"&&dx*f.facing>0);
  const actor={id:0,x:f.x,y:f.y,vy:f.vy,facing:f.facing,act,len,
   age:len?f.tick-gesture.tick:previous?.actor.act===act?previous.actor.age+1:0,
   chain:act==="hit"?1:0,grounded:f.grounded,run,gait,
   travel:(previous?.actor.travel??0)+gait*Math.abs(dx),landed:0};
  previous={...f,actor};
 }
 function draw(ctx,layer,paused){
  const f=previous;if(!f||!layer)return false;
  if(needsReset||layer!==activeLayer){layer.reset();activeLayer=layer;needsReset=false;}
  ctx.fillStyle="#32272b";ctx.fillRect(0,0,W,H);ctx.fillStyle="#584846";ctx.fillRect(0,G,W,H-G);
  landmark(ctx,sx(116));ctx.fillStyle="#e4ae86";ctx.fillRect(sx(B.markerX)-10,G-3,20,3);
  if(f.phase==="windup"){
   ctx.strokeStyle="#a66d58";ctx.setLineDash([7,6]);ctx.beginPath();ctx.moveTo(sx(B.markerX),G-7);ctx.lineTo(sx(B.wheelStart),G-7);ctx.stroke();ctx.setLineDash([]);
  }
  if(f.phase==="exit"||f.phase==="cleared"){ctx.fillStyle="#ffdb8e";ctx.fillRect(sx(B.exitX)-3,G-17,6,17);}
  badger(ctx,f);drawPinebellWheel(ctx,f);
  return layer.draw({attempt:f.attempt,tick:f.tick,lastMask:f.last,players:[f.actor]},{scroll,paused});
 }
 return {accept,draw,reset,boss(){
  const f=previous;return f&&f.bossHp>0&&f.phase!=="failed"?{id:B.boss,name:B.name,active:true,hp:f.bossHp,maxHp:B.bossHearts}:null;
 }};
}
