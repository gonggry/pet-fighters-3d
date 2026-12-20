// Read-only Stage 6 Canvas2D projection. No media, clock, DOM, input or rule ownership.
export const LIFT_STAGE="suspended-lamp-lift";
export const LIFT_CANVAS=Object.freeze({width:940,height:414,floorY:313});
const {width:W,height:H,floorY:G}=LIFT_CANVAS;
const finite=Number.isFinite;
const phases=new Set(["dock","rising-low","rising-mid","mid-pause","rising-high","lit","countering","descending","dock-rest","exit","failed","cleared"]);
const C=Object.freeze({
 night:"#211B2E",dust:"#251E33",recess:"#2A2436",rail:"#42384E",railEdge:"#706781",
 soil:"#20192A",soilCut:"#191523",ground:"#81758B",
 deck:"#3A324B",deckEnd:"#282237",walk:"#D5CEDC",bolt:"#A99EB6",shoeRest:"#84768D",
 beast:"#4F4057",beastDown:"#352B41",dark:"#211827",edge:"#72637A",
 closed:"#A79AAF",open:"#BCAEC7",ready:"#FFF5DC",warn:"#FFD38A",warnBed:"#2B2030",
 exit:"#DDD9CB"
});
const span=v=>Array.isArray(v)&&v.length===2&&v.every(finite)&&v[0]<v[1];
const inside=(v,a,b)=>finite(v)&&v>=a&&v<=b;

function geometry(raw){
 if(raw?.stageId!==LIFT_STAGE)throw new RangeError("Expected the suspended lamp layout");
 const {left,right,floor,platformSpan,railX,boardMark,lowY,midY,highY,chestX,chestOverDeck,sweepRange,exitX}=raw;
 const insideWorld=v=>span(v)&&inside(v[0],left,right)&&inside(v[1],left,right);
 if(![left,right,floor].every(finite)||right<=left||right-left>W-48||
    !insideWorld(platformSpan)||!insideWorld(boardMark)||boardMark[0]<platformSpan[0]||
    boardMark[1]>platformSpan[1]||railX!==platformSpan[1]||boardMark[1]!==railX||
    ![lowY,midY,highY,chestOverDeck].every(finite)||!(floor<midY&&midY<lowY&&lowY<highY)||
    chestOverDeck<=0||highY+chestOverDeck>=floor+G-40||
    !inside(chestX,railX,right)||chestX===railX||!inside(exitX,chestX,right)||exitX===chestX||
    !insideWorld(sweepRange)||sweepRange[1]>platformSpan[0])throw new RangeError("Expected stable stage bounds and contact anchors");
 return Object.freeze({left,right,floor,platformSpan:Object.freeze([...platformSpan]),railX,boardMark:Object.freeze([...boardMark]),
  lowY,midY,highY,chestX,chestOverDeck,sweepRange:Object.freeze([...sweepRange]),exitX});
}
function cameraFor(m){
 const scroll=(m.left+m.right-W)/2;
 return Object.freeze({scroll,floorY:G,screenX:x=>x-scroll,screenY:y=>G-(y-m.floor)});
}
function poly(ctx,coords,fill){
 ctx.beginPath();ctx.moveTo(...coords[0]);
 for(let i=1;i<coords.length;i++)ctx.lineTo(...coords[i]);
 ctx.closePath();ctx.fillStyle=fill;ctx.fill();
}
function path(ctx,coords,stroke,width){
 ctx.beginPath();ctx.moveTo(...coords[0]);
 for(let i=1;i<coords.length;i++)ctx.lineTo(...coords[i]);
 ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();
}
function backdrop(ctx,left,right,liftLeft,liftRight,upper,lower){
 ctx.fillStyle=C.night;ctx.fillRect(0,0,W,H);
 poly(ctx,[[left-47,G],[left-47,121],[left-17,98],[right+28,98],[right+56,118],[right+56,G]],C.dust);
 ctx.fillStyle=C.recess;ctx.fillRect(liftLeft-15,upper-39,liftRight-liftLeft+30,G-upper+39);
 ctx.fillStyle=C.rail;ctx.fillRect(liftLeft-9,upper-28,5,G-upper+28);ctx.fillRect(liftRight+4,upper-28,5,G-upper+28);
 // Two permanent wall notches; deliberately no notch at the mid pause.
 ctx.fillStyle=C.railEdge;
 for(const y of [upper,lower]){
  ctx.fillRect(liftLeft-16,y+6,10,5);ctx.fillRect(liftRight+6,y+6,10,5);
 }
 ctx.fillStyle=C.soilCut;ctx.fillRect(left,G,right-left,H-G);
 ctx.fillStyle=C.soil;ctx.fillRect(left,G,right-left,30);
 ctx.fillStyle=C.ground;ctx.fillRect(left,G,right-left,3);
}
function deck(ctx,left,right,shoeRestRight,y,notch,stop){
 const width=right-left;
 // The old rig straddles the rail at x132: its visible far sole reaches x170.
 // This recessed dark metal wing supports the original shoes; the lit top
 // and the rail end at the unchanged rule boundary. It is not a walkway.
 if(shoeRestRight>right){
  poly(ctx,[[right-2,y],[shoeRestRight,y],[shoeRestRight-4,y+7],
   [right+12,y+11],[right-2,y+11]],C.deckEnd);
 }
 // Only the lit top marks the traversable edge.
 poly(ctx,[[left,y],[right,y],[right+3,y+8],[right-4,y+14],[left+4,y+14],[left-3,y+8]],C.deckEnd);
 ctx.fillStyle=C.deck;ctx.fillRect(left,y,width,10);
 ctx.fillStyle=C.walk;ctx.fillRect(left,y,width,4);
 if(shoeRestRight>right){ctx.fillStyle=C.shoeRest;ctx.fillRect(right,y,shoeRestRight-right,4);}
 ctx.fillStyle=C.bolt;ctx.fillRect(notch,y+6,right-notch,4);
 ctx.fillRect(right-2,y+4,4,8);
 if(stop){
  ctx.fillStyle=C.walk;ctx.fillRect(left-10,y+6,17,7);ctx.fillRect(right-7,y+6,17,7);
 }
}
function within(raw,zone){
 return span(raw)&&raw[0]>=zone[0]&&raw[1]<=zone[1]?raw:null;
}
function sweep(ctx,left,right,active){
 if(!(right>left))return;
 const floor=G+6,w=right-left;
 ctx.save();
 try{
  ctx.beginPath();ctx.rect(left,floor,w,18);ctx.clip();
  ctx.fillStyle=C.warnBed;ctx.fillRect(left,floor,w,18);
  if(active){
   ctx.fillStyle=C.warn;ctx.fillRect(left,floor+2,w,14);
   ctx.fillStyle=C.warnBed;ctx.fillRect(left+w*.2,floor+7,w*.6,4);
  }else{
   path(ctx,[[left+2,floor+14],[left+2,floor+3],[right-2,floor+3],[right-2,floor+14]],C.warn,4.5);
  }
 }finally{ctx.restore();}
}
function automaton(ctx,x,y,alive,open,ready){
 path(ctx,[[x,109],[x,y-23]],C.rail,3);
 poly(ctx,[[x-12,y-23],[x+12,y-23],[x+22,y-13],[x+17,y+9],[x,y+24],[x-17,y+9],[x-22,y-13]],C.dark);
 poly(ctx,[[x-9,y-20],[x+9,y-20],[x+17,y-11],[x+13,y+7],[x,y+19],[x-13,y+7],[x-17,y-11]],alive?C.beast:C.beastDown);
 path(ctx,[[x-13,y-13],[x-7,y-16],[x+7,y-16],[x+13,y-13]],C.edge,3);
 // This is the physical target itself, not either auxiliary bracket.
 if(open){
  poly(ctx,[[x,y-9],[x+11,y-2],[x+8,y+5],[x,y+9],[x-8,y+5],[x-11,y-2]],C.dark);
  poly(ctx,[[x,y-7],[x+8,y-2],[x+6,y+4],[x,y+7],[x-6,y+4],[x-8,y-2]],C.open);
 }else{
  ctx.fillStyle=C.dark;ctx.fillRect(x-10,y-6,20,12);
  ctx.fillStyle=C.closed;ctx.fillRect(x-8,y-3,16,6);
 }
 if(ready){
  path(ctx,[[x+4,y-17],[x+9,y-12],[x+14,y-17]],C.ready,5);
  path(ctx,[[x+16,y-6],[x+11,y],[x+16,y+6]],C.ready,5);
 }
}
function gate(ctx,x){
 ctx.fillStyle=C.dark;ctx.fillRect(x-7,G-25,14,25);
 path(ctx,[[x-7,G],[x-7,G-25],[x+7,G-25],[x+7,G]],C.exit,4);
 path(ctx,[[x-3,G-13],[x+2,G-9],[x-3,G-5]],C.exit,2.7);
}

export function createSuspendedLampLiftView(layout){
 const m=geometry(layout),camera=cameraFor(m),sx=camera.screenX,sy=camera.screenY;
 const left=sx(m.left),right=sx(m.right),[liftLeft,liftRight]=m.platformSpan.map(sx);
 const shoeRestRight=Math.max(liftRight,Math.min(liftRight+40,sx(m.chestX)-6));
 // Reduced motion uses the exact same static state forms. Only the rule moves the deck.
 function draw(ctx,frame,{reducedMotion:_reducedMotion=false}={}){
  if(!ctx||frame?.stageId!==LIFT_STAGE||frame.levelId!==LIFT_STAGE||!phases.has(frame.phase)||
     !inside(frame.platformY,m.floor,m.highY))return false;
  const docked=(frame.phase==="lit"||frame.phase==="countering")&&
   ((frame.checkpoint==="low"&&frame.platformY===m.lowY)||(frame.checkpoint==="high"&&frame.platformY===m.highY));
  const warn=frame.sweepActive===true?null:within(frame.sweepWarningRange,m.sweepRange);
  const active=frame.sweepActive===true?within(frame.sweepActiveRange,m.sweepRange):null;
  const hasChest=frame.chestVisible===true&&frame.chestX===m.chestX&&
   (frame.chestY===m.lowY+m.chestOverDeck||frame.chestY===m.highY+m.chestOverDeck)&&typeof frame.bossAlive==="boolean";
  const open=hasChest&&frame.bossAlive===true&&frame.lightOpen===true;
  const ready=open&&frame.canCounter===true&&frame.paused!==true&&frame.phase==="lit";
  ctx.save();
  try{
   ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";
   ctx.lineCap="butt";ctx.lineJoin="round";
   backdrop(ctx,left,right,liftLeft,liftRight,sy(m.highY),sy(m.lowY));
   deck(ctx,liftLeft,liftRight,shoeRestRight,sy(frame.platformY),sx(m.boardMark[0]),docked);
   if(warn)sweep(ctx,sx(warn[0]),sx(warn[1]),false);
   if(active)sweep(ctx,sx(active[0]),sx(active[1]),true);
   if(hasChest)automaton(ctx,sx(frame.chestX),sy(frame.chestY),frame.bossAlive,open,ready);
   if(frame.exitOpen===true&&(frame.phase==="exit"||frame.phase==="cleared")&&frame.exitX===m.exitX)gate(ctx,sx(frame.exitX));
   return true;
  }finally{ctx.restore();}
 }
 return Object.freeze({camera,draw});
}
