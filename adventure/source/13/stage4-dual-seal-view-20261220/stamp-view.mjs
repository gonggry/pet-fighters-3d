// Pure 2.5D projection. This view owns no rule, clock, input, storage or assets.
export const STAMP_CANVAS=Object.freeze({width:940,height:414,floorY:313});
export const STAMP_STAGE="dual-seal-yard";
const known=new Set(["windup","weak","countering","rest","exit","failed","cleared"]);
const palette=Object.freeze({
 sky:"#142832",shadow:"#0D2029",beam:"#203943",skyEdge:"#2B4952",deck:"#263E42",deckEnd:"#162D35",
 edge:"#A8BCB4",grain:"#3B5054",silhouette:"#162830",joint:"#92AAA2",face:"#536A68",eye:"#192D32",
 ink:"#101D24",left:"#889F9A",right:"#789294",dangerFill:"#472F31",danger:"#FFD083",dangerLine:"#A66552",
 safe:"#C6DBD1",cover:"#627872",open:"#B9D0C8",ready:"#EEF6E9",upgrade:"#CBFAE7",exit:"#DDEBDE"
});
const side=v=>v==="left"||v==="right",num=Number.isFinite;
const {width:W,height:H,floorY:G}=STAMP_CANVAS;
const span=v=>Array.isArray(v)&&v.length===2&&v.every(num)&&v[0]<v[1];

export function getStampCamera(layout){
 const a=layout?.left,b=layout?.right;
 if(!num(a)||!num(b)||b<=a||b-a>W)throw RangeError("Expected authoritative yard extents");
 const scroll=(a+b-W)/2;
 return Object.freeze({scroll,screenX:x=>x-scroll,floorY:G});
}
function readLayout(m){
 const range=([a,b])=>a>=m.left&&b<=m.right;
 if(!m||!span(m.leftPad)||!span(m.rightPad)||!range(m.leftPad)||!range(m.rightPad)||
   !num(m.splitX)||m.leftPad[1]>=m.splitX||m.rightPad[0]<=m.splitX||
   !num(m.bossX)||m.bossX<=m.left||m.bossX>=m.right||
   !num(m.exitX)||m.exitX<=m.bossX||m.exitX>m.right||!num(m.coreHeight)||m.coreHeight<=12||m.coreHeight>G-24||
   !Number.isSafeInteger(m.baseWeak)||!Number.isSafeInteger(m.boostedWeak)||m.baseWeak<1||m.boostedWeak<=m.baseWeak)throw RangeError("Expected authoritative pads, axis, Boss and exit");
 const {left,right,splitX,bossX,exitX,coreHeight,baseWeak,boostedWeak}=m, leftPad=Object.freeze([...m.leftPad]),rightPad=Object.freeze([...m.rightPad]);
 return Object.freeze({left,right,splitX,bossX,exitX,coreHeight,baseWeak,boostedWeak,leftPad,rightPad});
}
function shape(ctx,points,color){
 ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.closePath();
 ctx.fillStyle=color;ctx.fill();
}
function rail(ctx,left,right,y,color,weight){
 ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);
 ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.stroke();
}
function backdrop(ctx,L,R){
 ctx.fillStyle=palette.sky;ctx.fillRect(0,0,W,H);
 ctx.fillStyle=palette.shadow;ctx.fillRect(0,G+36,W,H-G-36);
 ctx.fillStyle=palette.beam;
 for(const x of [L-38,L+36,R-47,R+32])ctx.fillRect(x,106,7,130);
 shape(ctx,[[L-56,106],[R+54,106],[R+43,116],[L-46,116]],palette.beam);
 rail(ctx,L-46,R+43,117,palette.skyEdge,2);
 ctx.fillStyle=palette.skyEdge;ctx.fillRect(L+36,173,7,16);ctx.fillRect(R-47,172,7,16);
}
function floor(ctx,L,R,mid){
 ctx.fillStyle=palette.deckEnd;ctx.fillRect(L,G,R-L,44);
 ctx.fillStyle=palette.deck;ctx.fillRect(L,G,R-L,29);
 rail(ctx,L,R,G,palette.edge,3);rail(ctx,L,R,G+30,palette.grain,2);
 // Shallow score line below the continuous top. It is not a collision/hole.
 ctx.fillStyle=palette.grain;ctx.fillRect(mid-1,G+4,2,24);
}
function plate(ctx,left,right,tone,kind){
 const x=(left+right)/2;
 ctx.lineWidth=1.5;ctx.strokeStyle=tone;
 ctx.strokeRect(left+2,G+9,right-left-4,17);
 ctx.fillStyle=tone;
 if(kind==="left")for(const y of [G+14,G+21])ctx.fillRect(x-5,y,10,2);
 else for(const u of [-4,4]){ctx.beginPath();ctx.arc(x+u,G+17,2.5,0,Math.PI*2);ctx.fill();}
}
function verifyLocked(frame,model){
 if(frame.phase!=="windup"||!side(frame.lockedSide)||!span(frame.lockedZone))return null;
 const [a,b]=frame.lockedZone;
 if(a<model.left||b>model.right)return null;
 if(frame.lockedSide==="left"?b>model.splitX:a<model.splitX)return null;
 return frame.lockedZone;
}
function showWarning(ctx,left,right){
 const y=G+4,h=25,step=12;
 ctx.save();
 try{
  ctx.beginPath();ctx.rect(left,y,right-left,h);ctx.clip();
  ctx.fillStyle=palette.dangerFill;ctx.fillRect(left,y,right-left,h);
  ctx.strokeStyle=palette.dangerLine;ctx.lineWidth=3.5;
  ctx.beginPath();
  for(let s=left-h;s<right;s+=step){ctx.moveTo(s,y+h);ctx.lineTo(s+h,y);}
  ctx.stroke();
  ctx.beginPath();ctx.moveTo(left+2,y+h-2);ctx.lineTo(left+2,y+3);ctx.lineTo(right-2,y+3);ctx.lineTo(right-2,y+h-2);
  ctx.strokeStyle=palette.danger;ctx.lineWidth=4;ctx.stroke();
 }finally{ctx.restore();}
}
function showFootsteps(ctx,left,right){
 const x=(left+right)/2;
 shape(ctx,[[x-9,G+12],[x-5,G+10],[x-3,G+13],[x-4,G+21],[x-9,G+23]],palette.safe);
 shape(ctx,[[x+3,G+17],[x+7,G+15],[x+9,G+18],[x+8,G+26],[x+3,G+28]],palette.safe);
}
function beast(ctx,x,y,living,exposed){
 const k=y-G;
 ctx.save();
 try{
  // Original workshop-style six-sided profile; no new creature/model/asset.
  ctx.translate(x,G);
  if(!living){
   shape(ctx,[[-30,-1],[-23,-10],[-7,-14],[17,-13],[30,-5],[28,-1]],palette.silhouette);
   rail(ctx,-18,18,-3,palette.cover,3);return;
  }
  shape(ctx,[[-31,-3],[-24,k+4],[-12,k-22],[17,k-19],[29,k+12],[31,-3]],palette.silhouette);
  shape(ctx,[[-19,k-9],[-12,k-17],[12,k-17],[19,k-9],[15,k-5],[-15,k-5]],palette.face);
  ctx.fillStyle=palette.eye;ctx.fillRect(-12,k-14,6,4);ctx.fillRect(6,k-14,6,4);
  ctx.fillStyle=palette.joint;ctx.fillRect(-26,-5,13,3);ctx.fillRect(13,-5,13,3);
  if(!exposed){
   ctx.fillStyle=palette.cover;ctx.fillRect(-8,k-2,16,7);
   ctx.fillStyle=palette.silhouette;ctx.fillRect(-5,k,10,2);
  }
 }finally{ctx.restore();}
}
function weakSlot(ctx,x,y,ready,active,total,remaining,m,reducedMotion){
 ctx.lineJoin="miter";ctx.lineCap="square";
 ctx.beginPath();ctx.moveTo(x-17,y-7);ctx.lineTo(x-17,y+7);ctx.lineTo(x-11,y+7);
 ctx.moveTo(x+17,y+7);ctx.lineTo(x+17,y-7);ctx.lineTo(x+11,y-7);
 ctx.lineWidth=7;ctx.strokeStyle=palette.ink;ctx.stroke();
 ctx.lineWidth=3.5;ctx.strokeStyle=ready?palette.ready:palette.open;ctx.stroke();
 ctx.fillStyle=ready?palette.ready:palette.open;ctx.fillRect(x-7,y-4,14,8);
 ctx.fillStyle=palette.ink;ctx.fillRect(x-2,y-2,4,4);
 if(ready&&active){
  // Only this authoritative equipped attempt and legal window may own the accent.
  shape(ctx,[[x+12,y-15],[x+24,y-15],[x+24,y-5],[x+20,y-5],[x+20,y-11],[x+12,y-11]],palette.upgrade);
 }
 // Optional bar simply depicts the core's count. No countdown or window of its own.
 if(ready&&!reducedMotion&&[m.baseWeak,m.boostedWeak].includes(total)&&Number.isInteger(remaining)&&remaining>0&&remaining<=total){
  ctx.fillStyle=palette.ink;ctx.fillRect(x-12,y+11,24,4);
  ctx.fillStyle=palette.ready;ctx.fillRect(x-12,y+11,24*remaining/m.boostedWeak,4);
 }
}
function openedExit(ctx,x,open){
 if(!open)return;
 ctx.fillStyle=palette.ink;ctx.fillRect(x-6,G-19,12,19);
 ctx.strokeStyle=palette.exit;ctx.lineWidth=2.5;ctx.strokeRect(x-6,G-19,12,19);
 ctx.beginPath();ctx.moveTo(x-2,G-13);ctx.lineTo(x+3,G-9);ctx.lineTo(x-2,G-5);ctx.stroke();
}
/** Pass the exact stage core constants. Any equip option from outside the frame is ignored. */
export function createStampStageView(coreLayout){
 const m=readLayout(coreLayout),camera=getStampCamera(m),sx=camera.screenX;
 const L=sx(m.left),R=sx(m.right),weakSlotY=G-m.coreHeight;
 const pads=Object.freeze({left:m.leftPad.map(sx),right:m.rightPad.map(sx)});
 function draw(ctx,frame,{reducedMotion=false}={}){
  if(!ctx||frame?.stageId!==STAMP_STAGE||!known.has(frame.phase)||!num(frame.bossHp)||!num(frame.x))return false;
  const live=frame.bossHp>0,phase=frame.phase;
  const danger=live?verifyLocked(frame,m):null;
  const safe=live&&side(frame.safeSide)&&frame.safeSide!==frame.lockedSide&&
    (phase==="windup"||phase==="weak")?pads[frame.safeSide]:null;
  const exposed=live&&frame.weakOpen===true&&(phase==="weak"||phase==="countering");
  const ready=exposed&&phase==="weak"&&frame.canCounter===true&&frame.paused!==true;
  ctx.save();
  try{
   ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";
   backdrop(ctx,L,R);floor(ctx,L,R,sx(m.splitX));
   if(danger)showWarning(ctx,sx(danger[0]),sx(danger[1]));
   plate(ctx,...pads.left,palette.left,"left");
   plate(ctx,...pads.right,palette.right,"right");
   if(safe)showFootsteps(ctx,...safe);
   beast(ctx,sx(m.bossX),weakSlotY,live,exposed);
   if(exposed)weakSlot(ctx,sx(m.bossX),weakSlotY,ready,frame.weaponActive===true,frame.weakTotal,frame.weakRemaining,m,reducedMotion);
   openedExit(ctx,sx(m.exitX),frame.exitOpen===true&&(phase==="exit"||phase==="cleared"));
   return true;
  }finally{ctx.restore();}
 }
 return Object.freeze({draw,camera,weakSlotY});
}
