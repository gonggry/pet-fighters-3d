// Isolated first-Start construction seam. No gear writer, route, UI, save handling or input rules.
const STAGE='lantern-ridge';
const fn=x=>typeof x==='function';
const pristine=(run,steps)=>{
 const s=steps.snapshot();
 return run.levelId===STAGE&&run.attempt===1&&s?.levelId===STAGE&&s.tick===0&&s.attempt===1&&
   s.segment==='ridge'&&s.phase==='route'&&steps.ridgeView()?.attempt===1;
};

// The host must have admitted the local stage and use its original ready/focus Start gate.
// Pass the existing canonical reader/factories, never a checkbox state or an arbitrary equipment boolean.
export function createRidgeFirstStartSeam({createStage,bindSettlement,createSteps,captureGear,getStorage,alreadyOffered,equippedCharm}={}){
 if(![createStage,bindSettlement,createSteps,captureGear,getStorage].every(fn)||
    typeof alreadyOffered!=='boolean'||typeof equippedCharm!=='boolean')throw new TypeError('Missing approved Ridge construction parts');
 function captured(){
  const v=captureGear(getStorage);
  if(typeof v?.braceEquipped!=='boolean')throw new TypeError('Expected the canonical Ridge gear snapshot');
  return v.braceEquipped;
 }
 function bundle(braceEquipped){
  const run=createStage({alreadyOffered,equippedCharm,equippedBrace:braceEquipped});
  const settlement=bindSettlement(run,getStorage);
  if(!fn(settlement?.step)||!fn(settlement.retrySave))throw new TypeError('Invalid Ridge settlement');
  const steps=createSteps(run,settlement.step);
  if(!pristine(run,steps)||Boolean(steps.snapshot().braceEquipped)!==braceEquipped)
   throw new Error('Ridge first-Start can only select a pristine attempt one');
  return {run,settlement,steps,braceEquipped};
 }
 let current=bundle(captured()),locked=false;
 function status(kind,rebuilt=false){
  return Object.freeze({status:kind,rebuilt,attempt:current.run.attempt,braceEquipped:current.braceEquipped});
 }
 function lockFirstStart(){
  if(locked)return status('already-locked');
  if(!pristine(current.run,current.steps))return status('not-pristine');
  try{
   const wanted=captured();
   const replace=wanted!==current.braceEquipped;
   if(replace){
    const next=bundle(wanted); // prepare together; do not publish partial or remake a running session.
    current=next;
   }
   locked=true;
   return status('locked',replace);
  }catch{return status('unavailable');}
 }

 // These handles must live across a pre-Start replacement. In particular, UI often captures retrySave as a bare callback.
 const stageRun=Object.freeze({
  get levelId(){return current.run.levelId;},
  get attempt(){return current.run.attempt;},
  requestHeal:()=>locked?current.run.requestHeal():false,
  cancelHeal:()=>current.run.cancelHeal()
 });
 const binder=Object.freeze({retrySave:()=>current.settlement.retrySave()});
 const steps=Object.freeze({
  fixed:sample=>{
   if(!locked)throw Error('Ridge is still in preparation');
   return current.steps.fixed(sample);
  },
  // Caller retains the original explicit Retry gate; this starts a NEW attempt, never first Start.
  restart:nextBrace=>{
   if(!locked)throw Error('No Ridge attempt has entered yet');
   const frame=current.steps.restart(nextBrace);
   current.braceEquipped=frame.braceEquipped===true;
   return frame;
  },
  snapshot:()=>current.steps.snapshot(),
  ridgeView:()=>current.steps.ridgeView(),
  acceptRidgeCue:token=>locked?current.steps.acceptRidgeCue(token):null
 });
 return Object.freeze({lockFirstStart,stageRun,binder,steps});
}

