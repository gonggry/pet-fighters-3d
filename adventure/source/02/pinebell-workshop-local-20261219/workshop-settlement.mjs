// Local first clear: never receives a result from the UI; the bound run owns step().
export const WORKSHOP_SAVE_KEY='pet-fighters.adventure.workshop:v1';
export const WORKSHOP_STAGE='pinebell-workshop';
export const WORKSHOP_MATERIAL='echo-cog-fragment';
const EXIT=220;
const eventKey=WORKSHOP_STAGE+':'+WORKSHOP_MATERIAL;
const record=JSON.stringify({version:1,stageId:WORKSHOP_STAGE,materialId:WORKSHOP_MATERIAL});
const pos=n=>Number.isSafeInteger(n)&&n>0;
const reply=(status,owned=false)=>Object.freeze({status,owned,materialId:owned?WORKSHOP_MATERIAL:null});

export function readWorkshopMaterial(getStorage){
  try{
    const raw=getStorage().getItem(WORKSHOP_SAVE_KEY);
    return raw===record?reply('owned',true):reply(raw===null?'not-owned':'invalid-record');
  }catch{return reply('unavailable');}
}

function isFirstClear(result,attempt){
  const f=result?.frame, es=result?.events;
  if(!pos(attempt)||result?.cleared!==true||f?.attempt!==attempt||f.levelId!==WORKSHOP_STAGE||
     f.segment!=='arena'||f.phase!=='cleared'||f.grounded!==true||f.y!==0||f.bossHp!==0||
     !pos(f.hp)||!pos(f.tick)||!Number.isFinite(f.x)||f.x<EXIT||!Array.isArray(es))return false;
  const terminal=es.filter(e=>e?.kind==='workshopClear'||e?.kind==='rewardCandidate');
  if(terminal.length!==2)return false;
  const [clear,award]=terminal;
  const here=e=>e.levelId===WORKSHOP_STAGE&&e.attempt===attempt&&e.tick===f.tick&&pos(e.seq);
  return clear.kind==='workshopClear'&&clear.exitX===EXIT&&award.kind==='rewardCandidate'&&
    award.itemId===WORKSHOP_MATERIAL&&award.key===eventKey&&here(clear)&&here(award)&&
    award.seq===clear.seq+1&&es[es.indexOf(clear)+1]===award;
}

export function bindWorkshopSettlement(run,getStorage){
  if(run?.levelId!==WORKSHOP_STAGE||!pos(run.attempt)||typeof run.step!=='function'||
     typeof getStorage!=='function')return null;
  let pending=0, accepted=false;
  function retrySave(){
    if(!pending)return reply('no-pending');
    if(run.levelId!==WORKSHOP_STAGE||run.attempt!==pending)return reply('stale-attempt');
    try{
      const storage=getStorage(), raw=storage.getItem(WORKSHOP_SAVE_KEY);
      if(raw===record){pending=0;return reply('already-owned',true);}
      if(raw!==null)return reply('invalid-record');
      storage.setItem(WORKSHOP_SAVE_KEY,record);
      if(storage.getItem(WORKSHOP_SAVE_KEY)!==record)return reply('unsaved');
      pending=0;return reply('saved',true);
    }catch{return reply('unsaved');}
  }
  function step(mask){
    const attempt=run.attempt, result=run.step(mask);
    let settlement=null;
    if(!accepted&&run.levelId===WORKSHOP_STAGE&&run.attempt===attempt&&isFirstClear(result,attempt)){
      accepted=true;pending=attempt;settlement=retrySave();
    }
    return Object.freeze({result,settlement});
  }
  return Object.freeze({step,retrySave});
}
