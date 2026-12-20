// Independent Copper Rain stage scene. No DOM, assets, simulation, wall clock, storage or routes.
export const RAIN_STAGE="copper-rain-corridor";
export const RAIN_CANVAS=Object.freeze({width:940,height:414,floorY:313});
const P=Object.freeze({
 sky:"#142832",far:"#192E38",post:"#203943",copperDark:"#4C443D",shadow:"#0D2029",
 deck:"#263E42",edge:"#A69A82",undertow:"#1C3035",dry:"#384C47",dryLine:"#C6D8C8",slot:"#B29A76",slotBed:"#1A2B30",
 wetBG:"#482E2D",wetHatch:"#C19067",wetEdge:"#FFD083",warning:"#F1DEAC",warnInk:"#352C30",
 dark:"#151F28",crab:"#58483F",shell:"#9B7152",shellShade:"#765B4B",eye:"#DBDFCC",valveCover:"#625F58",
 valveIdle:"#BECEC5",valveReady:"#F4EEE1",returnInk:"#182B34",returnEdge:"#9DC2C0",exit:"#DDEBDE"
});
const phaseNames=new Set(["draining","valve","countering","rewet-warning","soaked","advance","exit","failed","cleared"]);
const num=Number.isFinite;
const span=v=>Array.isArray(v)&&v.length===2&&v.every(num)&&v[0]<v[1];
const {width:W,height:H,floorY:G}=RAIN_CANVAS;
export function getRainGalleryCamera(layout){
 if(!num(layout?.left)||!num(layout?.right)||layout.right<=layout.left||layout.right-layout.left>W)
  throw RangeError("Expected authoritative gallery world extents");
 const scroll=(layout.left+layout.right-W)/2;
 return Object.freeze({scroll,floorY:G,screenX:x=>x-scroll});
}
function readLayout(m){
 if(!m||m.stageId!==RAIN_STAGE||!span(m.segmentBases)||!span(m.strikePad)||
   !Array.isArray(m.wetSlots)||m.wetSlots.length!==3||!m.wetSlots.every(span)||
   m.wetSlots.some((v,i)=>i>0&&v[0]<m.wetSlots[i-1][1])||
   !num(m.eaveX)||m.eaveX<0||m.eaveX>=m.wetSlots[0][0]||m.strikePad[0]<m.wetSlots.at(-1)[1]||
   !num(m.left)||!num(m.right)||m.segmentBases[0]<m.left||m.segmentBases[1]+m.strikePad[1]>m.right||
   !num(m.coreHeight)||m.coreHeight<=10||m.coreHeight>=G-30||
   !num(m.bossLocalX)||m.bossLocalX<m.strikePad[1]||m.segmentBases[1]+m.bossLocalX>m.right)
  throw RangeError("Expected authoritative three-slot layout/return pad and physical valve height");
 return Object.freeze({
  left:m.left,right:m.right,eaveX:m.eaveX,coreHeight:m.coreHeight,
  segmentBases:Object.freeze([...m.segmentBases]),strikePad:Object.freeze([...m.strikePad]),
  wetSlots:Object.freeze(m.wetSlots.map(v=>Object.freeze([...v])))
 });
}
function polygon(ctx,points,color){
 ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.closePath();
 ctx.fillStyle=color;ctx.fill();
}
function line(ctx,x1,y1,x2,y2,color,width){
 ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);
 ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
}
function background(ctx,L,R,eaves){
 ctx.fillStyle=P.sky;ctx.fillRect(0,0,W,H);
 polygon(ctx,[[L-62,219],[L-15,180],[L+83,168],[L+166,187],[L+222,222],[L+311,193],[R-42,162],[R+46,177],[R+77,233]],P.far);
 ctx.fillStyle=P.shadow;ctx.fillRect(0,G+34,W,H-G-34);
 for(const x of eaves){
  polygon(ctx,[[x-48,134],[x-16,110],[x+61,110],[x+80,126],[x+63,133],[x+57,127],[x-20,127],[x-35,137]],P.post);
  line(ctx,x-39,135,x+65,130,P.copperDark,2.6);
  ctx.fillStyle=P.post;ctx.fillRect(x-23,131,6,95);ctx.fillRect(x+58,133,5,103);
 }
}
function footing(ctx,L,R,leftDry,rightDry){
 ctx.fillStyle=P.undertow;ctx.fillRect(L,G,R-L,41);
 ctx.fillStyle=P.deck;ctx.fillRect(L,G,R-L,29);
 ctx.fillStyle=P.dry;
 ctx.fillRect(leftDry[0],G+3,leftDry[1]-leftDry[0],25);
 ctx.fillRect(rightDry[0],G+3,rightDry[1]-rightDry[0],25);
 line(ctx,L,G,R,G,P.edge,3);
 line(ctx,L,G+30,R,G+30,P.copperDark,2);
}
function slot(ctx,L,R){
 ctx.fillStyle=P.slotBed;ctx.fillRect(L+1,G+8,R-L-2,19);
 ctx.strokeStyle=P.slot;ctx.lineWidth=1.2;ctx.strokeRect(L+1,G+9,R-L-2,17);
 for(const y of [G+13,G+17,G+21])line(ctx,L+5,y,R-5,y,P.slot,1.8);
}
function dryPad(ctx,L,R){
 // The tiny authority-supplied pad is not widened. These vertical readings
 // indicate the actual edges, not another crossable platform or warning.
 line(ctx,L,G+4,L,G+8,P.dryLine,2);
 line(ctx,R,G+4,R,G+8,P.dryLine,2);
 line(ctx,L+1,G+8,R-1,G+8,P.dryLine,1.5);
}
function outline(ctx,L,R,on){
 const top=G+8,bot=G+25,d=Math.min(6,(R-L)*.26);
 if(on){
  ctx.fillStyle=P.wetEdge;
  ctx.fillRect(L,top,Math.min(5,R-L),bot-top);
  ctx.fillRect(Math.max(L,R-5),top,Math.min(5,R-L),bot-top);
 }else{
  const a=L+2,b=R-2;
  ctx.beginPath();ctx.moveTo(a+d,top);ctx.lineTo(a,top);ctx.lineTo(a,top+7);
  ctx.moveTo(b-d,bot);ctx.lineTo(b,bot);ctx.lineTo(b,bot-7);
  ctx.lineWidth=6;ctx.strokeStyle=P.warnInk;ctx.stroke();
  ctx.lineWidth=3.5;ctx.strokeStyle=P.warning;ctx.stroke();
 }
}
function wet(ctx,L,R){
 const y=G+10,h=14;
 ctx.save();
 try{
  ctx.beginPath();ctx.rect(L,y-2,R-L,h+4);ctx.clip();
  ctx.fillStyle=P.wetBG;ctx.fillRect(L,y-3,R-L,h+6);
  ctx.strokeStyle=P.wetHatch;ctx.lineWidth=4.3;
  ctx.beginPath();for(let s=L-h;s<R;s+=12){ctx.moveTo(s,y+h);ctx.lineTo(s+h,y);}ctx.stroke();
  outline(ctx,L,R,true);
 }finally{ctx.restore();}
}
function warned(ctx,L,R){
 ctx.save();
 try{
  ctx.beginPath();ctx.rect(L,G+4,R-L,25);ctx.clip();
  outline(ctx,L,R,false);
  // Sparse rim dots only; the reserved slash shape always means an active wet slot.
  ctx.fillStyle=P.warning;for(let x=L+8;x<R-7;x+=7)ctx.fillRect(x,G+6,2,2);
 }finally{ctx.restore();}
}
// Filter only actual ranges that the core sent. Clip to explicit physical slots,
// not to a minimum visual size.
function paintedRanges(raw,slots){
 const rows=[];if(!Array.isArray(raw))return rows;
 for(const r of raw){
  if(!span(r))continue;
  for(const [lo,hi] of slots){
   const l=Math.max(lo,r[0]),u=Math.min(hi,r[1]);if(u>l)rows.push([l,u]);
  }
 }
 return rows;
}
function crab(ctx,x,y,alive){
 ctx.save();
 try{
  ctx.translate(x,G);
  if(!alive){
   polygon(ctx,[[-34,-3],[-26,-14],[-15,-21],[15,-20],[30,-16],[34,-3]],P.crab);
   line(ctx,-20,-5,20,-5,P.shellShade,3);
   return;
  }
  const k=y-G;
  polygon(ctx,[[-30,-4],[-25,-18],[-18,-19],[-23,-4],[-9,-6],[-5,-19],[5,-19],[8,-6],[24,-4],[18,-18],[25,-18],[33,-4],[36,-2],[-36,-2]],P.dark);
  polygon(ctx,[[-24,k+14],[-19,k-16],[-12,k-23],[12,k-23],[24,k-14],[27,k+12],[18,k+25],[-16,k+26]],P.dark);
  polygon(ctx,[[-21,k+8],[-16,k-12],[-10,k-19],[9,k-19],[20,k-10],[23,k+8],[13,k+18],[-13,k+18]],P.crab);
  polygon(ctx,[[-39,k-2],[-36,k-14],[-29,k-14],[-27,k-9],[-24,k-13],[-20,k-9],[-21,k+1],[-31,k+5]],P.shellShade);
  polygon(ctx,[[39,k-2],[36,k-14],[29,k-14],[27,k-9],[24,k-13],[20,k-9],[21,k+1],[31,k+5]],P.shellShade);
  line(ctx,-12,k-14,12,k-14,P.shell,3);
  ctx.fillStyle=P.eye;ctx.fillRect(-12,k-9,4,3);ctx.fillRect(8,k-9,4,3);
 }finally{ctx.restore();}
}
function valve(ctx,x,y,exposed,legal){
 ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);
 ctx.fillStyle=exposed?(legal?P.valveReady:P.valveIdle):P.valveCover;ctx.fill();
 ctx.lineWidth=exposed?3:2;ctx.strokeStyle=P.dark;ctx.stroke();
 ctx.fillStyle=P.dark;ctx.fillRect(x-1.5,y-4,3,8);ctx.fillRect(x-4,y-1.5,8,3);
 if(exposed){
  // A small gate outline, not a reach box; the disk at the center is the valve.
  ctx.beginPath();ctx.moveTo(x-15,y-3);ctx.lineTo(x-15,y+5);ctx.lineTo(x-11,y+5);
  ctx.moveTo(x+15,y+3);ctx.lineTo(x+15,y-5);ctx.lineTo(x+11,y-5);
  ctx.lineWidth=3.5;ctx.strokeStyle=legal?P.valveReady:P.valveIdle;ctx.stroke();
 }
}
function returnEave(ctx,x,arrived){
 // On the stage deck below the actual feet, not a player sprite/effect layer.
 ctx.fillStyle=P.returnInk;ctx.fillRect(x-9,G+6,18,10);
 if(arrived)ctx.fillStyle=P.returnEdge,ctx.fillRect(x-6,G+8,12,5);
 else{
  line(ctx,x-6,G+8,x-6,G+13,P.returnEdge,2);
  line(ctx,x+6,G+8,x+6,G+13,P.returnEdge,2);
 }
}
function exitGate(ctx,x){
 ctx.fillStyle=P.shadow;ctx.fillRect(x-7,G-21,14,21);
 ctx.lineWidth=2.3;ctx.strokeStyle=P.exit;ctx.strokeRect(x-7,G-21,14,21);
 ctx.beginPath();ctx.moveTo(x-3,G-15);ctx.lineTo(x+3,G-10);ctx.lineTo(x-3,G-5);ctx.stroke();
}
function returnedHere(frame,batch,lo,hi){
 const b=Array.isArray(batch)?batch:[];
 const witness=b.find(e=>e?.kind==="rainReturnedEave"&&e.levelId===RAIN_STAGE&&
  e.attempt===frame.attempt&&e.tick===frame.tick);
 const arrived=Boolean(witness)&&num(frame.x)&&frame.x>=lo&&frame.x<hi;
 if(arrived)return {x:frame.x,arrived:true};
 if(frame.phase==="soaked"&&num(frame.returnX)&&frame.returnX>=lo&&frame.returnX<hi)
  return {x:frame.returnX,arrived:false};
 return null;
}

/** Only consumes the provided, run-owned snapshot and optional matching return event.
 *  The caller owns role rendering and can share this camera without ever mounting a page. */
export function createRainGalleryView(coreLayout){
 const m=readLayout(coreLayout),camera=getRainGalleryCamera(m),sx=camera.screenX,weakSlotY=G-m.coreHeight;
 const L=sx(m.left),R=sx(m.right),eaves=m.segmentBases.map(b=>sx(b+m.eaveX));
 function draw(ctx,frame,{events=[]}={}){
  if(!ctx||frame?.stageId!==RAIN_STAGE||!phaseNames.has(frame.phase)||(frame.segment!==1&&frame.segment!==2))return false;
  const phase=frame.phase,index=frame.segment-1,base=m.segmentBases[index],finish=m.segmentBases[index+1]??m.right;
  const slots=m.wetSlots.map(([a,b])=>[base+a,base+b]),pad=m.strikePad.map(x=>base+x);
  const leftDry=[base,slots[0][0]],rightDry=[slots.at(-1)[1],finish];
  const waters=phase==="draining"?paintedRanges(frame.wetRanges,slots):[];
  const warns=phase==="rewet-warning"?paintedRanges(frame.rewetWarningRanges,slots):[];
  const returns=returnedHere(frame,events,...leftDry);
  const hasBoss=num(frame.bossX)&&frame.bossX>=m.left&&frame.bossX<=m.right&&typeof frame.bossAlive==="boolean";
  const exposed=hasBoss&&frame.bossAlive&&frame.valveOpen===true&&(phase==="valve"||phase==="countering");
  const legal=exposed&&phase==="valve"&&frame.canCounter===true&&frame.paused!==true;
  ctx.save();
  try{
   ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";
   // Reduced motion is inherently the same scene: these are all static state shapes.
   background(ctx,L,R,eaves);footing(ctx,L,R,leftDry.map(sx),rightDry.map(sx));
   for(const [l,r] of slots)slot(ctx,sx(l),sx(r));
   for(const [l,r] of warns)warned(ctx,sx(l),sx(r));
   for(const [l,r] of waters)wet(ctx,sx(l),sx(r));
   dryPad(ctx,...pad.map(sx));
   if(returns)returnEave(ctx,sx(returns.x),returns.arrived);
   if(hasBoss){
    const x=sx(frame.bossX);
    crab(ctx,x,weakSlotY,frame.bossAlive);
    if(frame.bossAlive)valve(ctx,x,weakSlotY,exposed,legal);
   }
   if(frame.exitOpen===true&&(phase==="exit"||phase==="cleared")&&num(frame.exitX)&&frame.exitX>=m.left&&frame.exitX<=m.right)
    exitGate(ctx,sx(frame.exitX));
   return true;
  }finally{ctx.restore();}
 }
 return Object.freeze({draw,camera,weakSlotY});
}
