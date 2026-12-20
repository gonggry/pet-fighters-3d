// Optional isolated lab feedback candidate. Rules and native-verified shell are not changed.
const RESULT_WINDOW=105;
const HELP="先松开跳跃，再朝台阶移动并按跳跃。";
const TEXT=Object.freeze({safe:"你已躲过阵风。",miss:"没进避风区，不扣血。继续向右走。",exit:"已到出口。"});
export function createRidgeFeedback(run){
 const known=new WeakSet(),spoken=new WeakSet();
 let before=run.snapshot(), attempted=false, droppedBack=false, everOnTop=false;
 let blocked=0,used=false,help=null,result=null,cleared=false;
 function afterStep(exactStep,mask){
  const {frame,events}=exactStep;
  // Never count document redraw, pause or a repeated delivery as a physical step.
  if(frame.tick<=before.tick)return false;
  if(frame.tick!==before.tick+1||frame.tick!==run.snapshot().tick)throw new RangeError("observe each current rule step once");
  const m=run.motion(),{left,right,top}=run.layout, L=left;
  const topNow=m.grounded&&frame.y===top&&frame.x>L&&frame.x<right;
  if(topNow){everOnTop=true;help=null;blocked=0;}
  if(before.y===0&&frame.y>0&&before.x<=L&&(mask&4)){
   attempted=true;droppedBack=false;help=null;blocked=0;
  }
  if(!everOnTop&&attempted&&before.y>0&&m.grounded&&frame.y===0&&frame.x<=L)droppedBack=true;
  const stuck=droppedBack&&!everOnTop&&m.grounded&&frame.y===0&&frame.x===L&&before.x===L&&(mask&4)&&(mask&2)&&!(mask&1);
  blocked=stuck?blocked+1:0;
  if(blocked>=4&&!used){used=true;help=Object.freeze({kind:"jump-help",text:HELP,attempt:run.attempt,tick:frame.tick});}
  else if(!stuck)help=null;
  for(const event of events)if(event?.levelId===run.levelId&&event.attempt===run.attempt&&Object.hasOwn(TEXT,event.kind)&&!known.has(event)){
   known.add(event);result={event,text:TEXT[event.kind],expiresAt:event.tick+RESULT_WINDOW};
  }
  if(exactStep.cleared){cleared=true;help=null;}
  before=frame;
  return true;
 }
 function view({paused=false}={}){
  const active=result&&(cleared||before.tick<result.expiresAt)?result:null;
  // Pause has its own wording in the shell: do not consume a cue while paused.
  return Object.freeze({help:paused?null:help,result:active?.text??null,resultEvent:paused?null:active?.event??null,
   expiresAt:active?.expiresAt??null,cleared});
 }
 function claim(token){
  if(!token||spoken.has(token))return null;
  if(token!==help&&(token!==result?.event||!known.has(token)||(!cleared&&before.tick>=result.expiresAt)))return null;
  spoken.add(token);
  return token===help?help.text:result.text;
 }
 function cancelHelp(){help=null;blocked=0;}
 return Object.freeze({afterStep,view,claim,cancelHelp});
}
