export const STAGE_XP=Object.freeze({"windbell-crossing":100,"lantern-ridge":150});
const FIRST="windbell-crossing",RIDGE="lantern-ridge";
const fromWindbell=v=>
  (v?.status==="unlocked"&&v.allowed===true&&Number.isSafeInteger(v.savedRevision)&&v.savedRevision>=1)?"complete":
  (v?.allowed===false&&(v.status==="missing"||v.status==="uncleared"))?"incomplete":"unknown";
const fromRidge=v=>
  (v?.status==="owned"&&v.owned===true&&v.itemId==="windbox-brace")?"complete":
  v?.status==="not-owned"&&v.owned===false?"incomplete":"unknown";

// Display only; adapters supply readRidgeGate()/readRidgeReward() outputs.
// Never reads or writes storage, supplies unlock authority, or uses equipment state.
export function projectAdventureExperience({windbell,ridge}={}){
  const stages=Object.freeze({[FIRST]:fromWindbell(windbell),[RIDGE]:fromRidge(ridge)});
  let visibleMinimum=0,fullyKnown=true;
  for(const [stage,value] of Object.entries(stages)){
    if(value==="unknown")fullyKnown=false;
    if(value==="complete")visibleMinimum+=STAGE_XP[stage];
  }
  return Object.freeze({
    status:fullyKnown?"ready":"incomplete-read",total:fullyKnown?visibleMinimum:null,
    confirmed:visibleMinimum,availableTotal:STAGE_XP[FIRST]+STAGE_XP[RIDGE],stages
  });
}

// Cosmetic +xp only for a saved crossing in this action, never from a refresh.
export function firstClearDelta(before,after,stage,saveStatus){
  if(saveStatus!=="saved"||!Object.hasOwn(STAGE_XP,stage))return 0;
  return before?.stages?.[stage]==="incomplete"&&after?.stages?.[stage]==="complete"?STAGE_XP[stage]:0;
}
