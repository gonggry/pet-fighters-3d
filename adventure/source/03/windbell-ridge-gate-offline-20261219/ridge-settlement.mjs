// Local Lantern Ridge progression only. Call bindRidgeSettlement from the approved gate's local run factory.
export const RIDGE_SAVE_KEY='pet-fighters.adventure.ridge:v1';
export const RIDGE_STAGE='lantern-ridge';
export const RIDGE_ITEM='windbox-brace';
const record=JSON.stringify({version:1,stageId:RIDGE_STAGE,itemId:RIDGE_ITEM});
const pos=v=>Number.isSafeInteger(v)&&v>0;
const reply=(status,owned=false)=>Object.freeze({status,owned,itemId:owned?RIDGE_ITEM:null});

export function readRidgeReward(getStorage){
  try {
    const value=getStorage().getItem(RIDGE_SAVE_KEY);
    return value===record?reply('owned',true):reply(value===null?'not-owned':'invalid-record');
  } catch { return reply('unavailable'); }
}

export function bindRidgeSettlement(run,getStorage){
  if(run?.levelId!==RIDGE_STAGE||!pos(run.attempt)||typeof run.step!=='function'||
     typeof getStorage!=='function')return null;
  let pending=null, accepted=false;
  const retrySave=()=>{
    if(!pending)return reply('no-pending');
    try {
      const storage=getStorage(), old=storage.getItem(RIDGE_SAVE_KEY);
      if(old===record){pending=null;return reply('already-owned',true);}
      if(old!==null)return reply('invalid-record');
      storage.setItem(RIDGE_SAVE_KEY,record);
      if(storage.getItem(RIDGE_SAVE_KEY)!==record)return reply('unsaved');
      pending=null;return reply('saved',true);
    } catch { return reply('unsaved'); }
  };
  function step(mask){
    const attempt=run.attempt,result=run.step(mask),frame=result?.frame;
    let settlement=null;
    if(!accepted&&pos(attempt)&&run.attempt===attempt&&frame?.levelId===RIDGE_STAGE&&frame.segment==='arena'&&frame.phase==='cleared'&&
       frame.attempt===attempt&&frame.grounded===true&&frame.bossHp===0&&Number.isFinite(frame.x)&&pos(frame.tick)&&Array.isArray(result.events)){
      const same=e=>e?.levelId===RIDGE_STAGE&&e.attempt===attempt&&e.tick===frame.tick&&pos(e.seq);
      const ends=result.events.filter(e=>same(e)&&e.kind==='windboxClear');
      const awards=result.events.filter(e=>same(e)&&e.kind==='rewardCandidate');
      if(ends.length===1&&awards.length===1&&awards[0].seq>ends[0].seq&&
         Number.isFinite(ends[0].exitX)&&frame.x>=ends[0].exitX&&
         awards[0].itemId===RIDGE_ITEM&&awards[0].key===RIDGE_STAGE+':'+RIDGE_ITEM){
        accepted=true;pending=awards[0];settlement=retrySave();
      }
    }
    return {result,settlement};
  }
  return Object.freeze({step,retrySave});
}
