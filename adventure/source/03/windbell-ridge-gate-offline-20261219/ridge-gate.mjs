import {CHARM,FIRST_REWARD_STAGE,openProgressionStore} from '../r1-first-player-guidance/R2/preview-source/adventure-level-alone/src/adventure/progression/index.mjs';
import {WINDBELL_GROWTH_ORIGIN,WINDBELL_GROWTH_SLOT} from '../r1-first-player-guidance/R2/preview-source/adventure-level-alone/src/adventure/progression/windbell-host.mjs';
export const RIDGE_BACK='/adventure/level/';
const reply=(status,profile=null)=>Object.freeze({
  allowed:status==='unlocked',status,back:RIDGE_BACK,
  equipped:profile?.equipped===CHARM.id,savedRevision:profile?.revision??null,
});
export function readRidgeGate({origin,getStorage}={}){
  if(origin!==WINDBELL_GROWTH_ORIGIN)return reply('wrong-origin');
  try{
    const storage=getStorage();
    const {status,profile}=openProgressionStore(
      Object.freeze({getItem:key=>storage.getItem(key)}),WINDBELL_GROWTH_SLOT
    ).read();
    if(status!=='ok')return reply(status);
    if(!profile.cleared.includes(FIRST_REWARD_STAGE))return reply('uncleared');
    return reply('unlocked',profile);
  }catch{return reply('unavailable');}
}
export function tryStartRidge(source,start){
  const gate=readRidgeGate(source);
  if(!gate.allowed)return Object.freeze({started:false,gate});
  if(typeof start!=='function')throw new TypeError('a stage-two start adapter is required');
  return Object.freeze({started:true,gate,run:start(gate)});
}
