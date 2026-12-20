// Independently testable rule prototype; not connected to any existing game entry.
export function createRidgeRun({attempt=1}={}){
 if(!Number.isSafeInteger(attempt)||attempt<1)throw new TypeError("invalid attempt");
 const levelId="lantern-ridge-l2-fixture-v0", hz=60, A=1,D=2,W=4,G=32;
 const lee=Object.freeze([244,264]), hintRange=Object.freeze([120,144]);
 const layout=Object.freeze({min:0,max:522,left:180,right:450,top:36,demoX:240,windX:270,windLead:66,
   lee,hintRange,cove:480,fork:498,exit:516});
 const L=layout;
 let tick=0,x=0,y=0,vy=0,on=true,act="idle",landed=0,last=0,seq=0,cleared=false;
 let validLanding=false,demoTick=0,warning=null,lesson=null,junction=false,detour=0;
 const announced=new Set();
 const inside=n=>L.left<n&&n<L.right;
 const onTop=()=>on&&y===L.top&&inside(x);
 const far=(xx,yy,oo)=>oo&&yy===0&&xx>=L.right;
 const snapshot=()=>Object.freeze({tick,x,y,act,landed});
 const motion=()=>Object.freeze({tick,grounded:on,vy,mask:last});
 const id=kind=>({kind,levelId,attempt,seq:++seq,tick,x});
 const live=()=>warning&&!cleared&&tick<warning.due&&!(onTop()&&lee[0]<=x&&x<=lee[1])?warning:null;
 function pending(){
  if(cleared)return null;
  const immediate=live();
  if(immediate)return announced.has(immediate.seq)?null:immediate;
  // A more specific gust permanently supersedes the general approach text.
  return lesson&&!warning&&!announced.has(lesson.seq)?lesson:null;
 }
 function cues(){
  const immediate=live();
  // The authority/event identity stays fixed; only the visible guidance follows the feet.
  const guidance=immediate?(x<lee[0]?"right":x>lee[1]?"left":"land"):null;
  const sheltered=!!(warning&&!cleared&&tick<warning.due&&onTop()&&lee[0]<=x&&x<=lee[1]);
  return Object.freeze({live:immediate,pending:pending(),guidance,sheltered});
 }
 function acceptCue(token){
  const next=pending();
  // Tokens stay within this local run and are never serialized or reissued.
  if(!next||token!==next)return null;
  announced.add(next.seq);return next;
 }
 function step(input=0){
  const out=[];
  const result=()=>Object.freeze({frame:snapshot(),events:Object.freeze(out),cleared,cues:cues()});
  if(cleared)return result();
  const raw=Number.isInteger(input)&&0<=input&&input<=511?input:0, m=raw&(A|D|W|G);
  const p={x,y,on}, wasTop=onTop(), jump=p.on&&!!(m&W)&&!(last&W);
  const dir=Number(!!(m&D))-Number(!!(m&A));
  const guarding=p.on&&!jump&&!!(m&G);
  tick++;last=m;if(landed)landed--;
  if(jump){vy=16;on=false;}
  act=guarding?"guard":on?(dir?"run":"idle"):"jump";
  let nx=Math.max(L.min,Math.min(L.max,x+dir*(guarding?2:6)));
  if(y<L.top&&x<=L.left&&nx>L.left)nx=L.left;
  if(y<L.top&&x>=L.right&&nx<L.right)nx=L.right;
  x=nx;
  if(!on||!(y===0||y===L.top&&inside(x))){
   on=false;vy=Math.max(-21,vy-1);
   const oldY=y;y+=vy;
   if(vy<=0&&inside(x)&&oldY>=L.top&&y<=L.top){y=L.top;on=true;}
   else if(y<=0){y=0;on=true;}
   if(on){vy=0;landed=7;if(act==="jump")act=dir?"run":"idle";}
  }
  const emit=(kind,more)=>{const e=Object.freeze({...id(kind),...more});out.push(e);return e;};
  if(!warning){
   const nowTop=onTop();
   if(!nowTop){validLanding=false;demoTick=0;}
   else if(!p.on){validLanding=true;demoTick=0;emit("land");}
   if(validLanding&&wasTop&&nowTop&&raw===D&&x-p.x===6){
    if(!demoTick&&x>=L.demoX){demoTick=tick;emit("preview-seam");}
    else if(demoTick&&tick>demoTick&&x>=L.windX){
     warning=emit("move-to-lee",{direction:"left",due:tick+L.windLead,lee});
    }
   }
  }
  if(warning&&tick===warning.due){
   const before=x,safe=onTop()&&lee[0]<=x&&x<=lee[1];
   if(!safe&&onTop()&&inside(x-6))x-=6;
   emit(safe?"safe":"miss",{testX:before,guarding});
  }
  const wasFar=far(p.x,p.y,p.on), nowFar=far(x,y,on);
  if(!junction&&nowFar&&x>=L.fork){junction=true;emit("fork");}
  if(junction&&detour===0&&raw===A&&wasFar&&nowFar&&p.x>=L.fork&&x<L.fork){detour=1;emit("detour");}
  if(detour===1&&raw===A&&wasFar&&nowFar&&p.x>L.cove&&x<=L.cove){detour=2;emit("optional-denied-fixture");}
  if(detour===2&&raw===D&&wasFar&&nowFar&&p.x<L.fork&&x>=L.fork){detour=3;emit("rejoin");}
  if(nowFar&&x>=L.exit){cleared=true;emit("exit");}
  if(!lesson&&on&&y===0){
   if(hintRange[0]<=x&&x<=hintRange[1])lesson=emit("approach");
   else if(x>=L.fork)lesson=emit("exit-reminder");
  }
  return result();
 }
 return Object.freeze({levelId,attempt,hz,layout,step,snapshot,motion,cues,acceptCue});
}

// Keep one session per future play view. Pause is not a restart.
export function createRidgeSession(){
 let attempt=0;
 return Object.freeze({
  startNewRun(){
   if(attempt>=Number.MAX_SAFE_INTEGER)throw new RangeError("attempt budget exhausted");
   return createRidgeRun({attempt:++attempt});
  }
 });
}
