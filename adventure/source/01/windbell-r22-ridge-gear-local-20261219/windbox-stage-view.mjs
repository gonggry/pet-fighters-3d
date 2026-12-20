import {WINDBOX as B} from "./windbox-lantern-boss.mjs";

const W=940,H=414,G=313;
const SHELL={
 idle:[[-26,-2],[-24,-28],[-17,-45],[17,-45],[24,-28],[26,-2]],
 telegraph:[[-26,-2],[-22,-28],[-18,-37],[-18,-56],[-10,-56],[-7,-49],[7,-49],[10,-56],[18,-56],[18,-37],[22,-28],[26,-2]],
 wind:[[-26,-2],[-26,-16],[-20,-33],[-15,-39],[15,-39],[20,-33],[26,-16],[26,-2]],
 recover:[[-26,-2],[-24,-22],[-20,-47],[-13,-44],[-7,-31],[-7,-20],[7,-20],[7,-31],[13,-44],[20,-47],[24,-22],[26,-2]],
};
function paintBoss(ctx,x,phase){
 const points=SHELL[phase];if(!points)return;
 ctx.save();
 try{
  ctx.translate(x,G);ctx.beginPath();ctx.moveTo(...points[0]);
  for(const p of points.slice(1))ctx.lineTo(...p);
  ctx.closePath();ctx.fillStyle="#ad7b6e";ctx.fill();ctx.strokeStyle="#182432";ctx.lineWidth=2.4;ctx.lineJoin="round";ctx.stroke();
  ctx.fillStyle="#3c3041";
  if(phase==="recover"){ctx.fillRect(-8,-18,16,13);ctx.fillStyle="#ffe1b4";ctx.fillRect(-4,-16,8,10);}
  else ctx.fillRect(-14,{idle:-22,telegraph:-28,wind:-19}[phase],28,7);
 }finally{ctx.restore();}
}
export function createWindboxStageView(){
 let view=null,gesture=null,resetRig=false,prevLayer=null;
 function reset(){view=gesture=prevLayer=null;resetRig=false;}
 function accept({frame:f,events=[]},{roleId=0}={}){
  if(f?.levelId!==B.stageId||f.segment!=="arena"){reset();return null;}
  const fresh=view?.attempt!==f.attempt;
  if(!fresh&&f.tick<=view.tick)return view;
  if(fresh){gesture=null;resetRig=true;}
  const own=events.filter(e=>e?.levelId===f.levelId&&e.attempt===f.attempt&&e.tick===f.tick&&e.castId===f.castId);
  const gust=own.find(e=>e.kind==="windboxWind");
  if(gust?.outcome==="hit")gesture={act:"hurt",start:f.tick,len:14};
  if(own.some(e=>e.kind==="windboxCounter"))gesture={act:"hit",start:f.tick,len:17};
  if(gesture&&f.tick-gesture.start>=gesture.len)gesture=null;
  const scroll=f.worldLeft+(B.left+B.exit-W)/2;
  const screenX=x=>f.worldLeft+x-scroll;
  const run=Number(!!(f.last&2))-Number(!!(f.last&1)),dx=fresh?0:f.x-view.localX;
  const act=f.hp<=0?"ko":gesture?.act??(!f.grounded?"jump":(f.last&32)?"guard":run?"run":"idle");
  const len=gesture?.act===act?gesture.len:0;
  const age=len?f.tick-gesture.start:!fresh&&view.player.act===act?view.player.age+1:0;
  const gait=Number(act==="run"&&dx*f.facing>0);
  const player={id:roleId,x:f.worldLeft+f.x,y:f.y,vy:f.vy,facing:f.facing,act,len,age,chain:act==="hit"?1:0,
   grounded:f.grounded,run,gait,travel:(fresh?0:view.player.travel)+gait*Math.abs(dx),landed:0};
  const phase=f.bossHp<=0||!["windup","recover"].includes(f.phase)?"dead":
   gust?"wind":f.phase==="windup"?"telegraph":f.counterSpent===false?"recover":"idle";
  const boss=phase==="dead"?null:{id:B.boss,name:B.name,active:true,hp:f.bossHp,maxHp:B.maxHp};
  const cue=f.phase==="failed"?"挑战失败，重新开始。":f.phase==="cleared"?"已到出口。":
   f.phase==="exit"?"首领已倒，向右到出口。":
   phase==="telegraph"?"蓄风：回青色避风格，防御挡不住。":
   phase==="wind"?(gust.outcome==="hit"?(gust.braceApplied?"护风扣减轻了击退。":"阵风击退了你。"):"阵风已过。"):
   phase==="recover"?"灯芯露出：靠近，按 J／「攻」反击。":"本轮已反击，回青格。";
  return view={attempt:f.attempt,tick:f.tick,localX:f.x,player,scroll,phase,boss,cue,
   xBoss:screenX(B.body),safe:B.lee.map(screenX),exit:["exit","cleared"].includes(f.phase)?screenX(B.exit):null,
   hp:f.hp,model:{attempt:f.attempt,tick:f.tick,lastMask:f.last,players:[player]}};
 }
 function draw({ctx,layer,paused=false}){
  if(!view||!ctx||!layer)return false;
  if(resetRig||layer!==prevLayer){layer.reset();resetRig=false;prevLayer=layer;}
  ctx.save();
  try{
   ctx.fillStyle="#243346";ctx.fillRect(0,0,W,H);
   ctx.fillStyle="#424f61";ctx.fillRect(0,G,W,H-G);
   const [l,r]=view.safe;ctx.fillStyle="#9fe5d7";ctx.fillRect(l,G-5,r-l,5);
   ctx.fillStyle="#163747";ctx.fillRect(l,G-5,2,5);ctx.fillRect(r-2,G-5,2,5);
   if(view.exit!=null){ctx.fillStyle="#ffcc72";ctx.fillRect(view.exit-3,G-13,6,13);}
   paintBoss(ctx,view.xBoss,view.phase);
  }finally{ctx.restore();}
  return layer.draw(view.model,{scroll:view.scroll,paused});
 }
 return {accept,draw,reset,current:()=>view};
}
