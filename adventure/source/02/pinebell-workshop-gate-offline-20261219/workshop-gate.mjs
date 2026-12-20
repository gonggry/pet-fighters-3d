import {readRidgeReward,RIDGE_ITEM} from "../windbell-r22-ridge-gear-local-20261219/ridge-settlement.mjs";
import {WINDBELL_GROWTH_ORIGIN} from "../r1-first-player-guidance/R2/preview-source/adventure-level-alone/src/adventure/progression/windbell-host.mjs";

export const WORKSHOP_BACK="/adventure/ridge/";
const reply=status=>Object.freeze({allowed:status==="unlocked",status,back:WORKSHOP_BACK});

// Only the persisted final Ridge exit receipt opens the workshop; equipment is optional.
export function readWorkshopGate({origin,getStorage}={}){
  if(origin!==WINDBELL_GROWTH_ORIGIN)return reply("wrong-origin");
  const ridge=readRidgeReward(()=>{
    const storage=getStorage();
    return Object.freeze({getItem:key=>storage.getItem(key)});
  });
  if(ridge.status==="owned"&&ridge.owned===true&&ridge.itemId===RIDGE_ITEM)return reply("unlocked");
  if(ridge.status==="not-owned")return reply("ridge-clear-not-saved");
  return reply(ridge.status==="invalid-record"?"invalid-record":"unavailable");
}

export function tryStartWorkshop(source,start){
  const gate=readWorkshopGate(source);
  if(!gate.allowed)return Object.freeze({started:false,gate});
  if(typeof start!=="function")throw new TypeError("a Workshop start adapter is required");
  return Object.freeze({started:true,gate,run:start(gate)});
}
