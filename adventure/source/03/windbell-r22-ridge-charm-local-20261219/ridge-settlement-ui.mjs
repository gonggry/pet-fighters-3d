import {RIDGE_STAGE,RIDGE_ITEM} from "./ridge-settlement.mjs";

export function mountRidgeSettlement({retry,show,getAttempt,readReward,retrySave}){
  const restart=retry.textContent;
  let terminal=null,last=null;
  const safely=fn=>{try{return fn();}catch{return null;}};
  const owns=r=>r?.owned===true&&r.itemId===RIDGE_ITEM;
  const readOwned=()=>{const r=safely(readReward);return r?.status==="owned"&&owns(r);};
  function present(label,line){
    if(retry.textContent!==label)retry.textContent=label;
    if(last!==line){last=line;show(line,true);}
  }
  function saved(r){
    if(!owns(r)||!(r.status==="saved"||r.status==="already-owned"))return false;
    terminal.pending=false;delete retry.dataset.pendingSave;
    present(restart,r.status==="saved"?"通关，已获得护风扣。":"通关，已持有护风扣。");
    return true;
  }
  function pending(status){
    terminal.pending=true;retry.dataset.pendingSave="ridge";
    present("重试保存",status==="invalid-record"?"原档未改，护风扣待存。":"护风扣待保存，请留页。");
  }
  function accept({result,settlement}={}){
    const f=result?.frame;
    if(f?.levelId!==RIDGE_STAGE||f.segment!=="arena"||f.attempt!==getAttempt()||
       terminal?.attempt===f.attempt||!Number.isSafeInteger(f.attempt)||f.attempt<1||!Array.isArray(result.events))return false;
    const same=(kind,item)=>result.events.some(e=>e?.kind===kind&&e.levelId===RIDGE_STAGE&&
      e.attempt===f.attempt&&e.tick===f.tick&&(!item||e.itemId===item));
    const defeat=f.phase==="failed"&&f.hp===0&&same("windboxDefeat");
    if(!defeat&&!(f.phase==="cleared"&&f.grounded===true&&f.bossHp===0&&same("windboxClear")))return false;
    terminal={attempt:f.attempt,pending:false};
    if(defeat){present("重试战斗","本次未过，重试战斗。");return true;}
    if(same("rewardCandidate",RIDGE_ITEM)){
      if(saved(settlement))return true;
      if(settlement?.status==="unsaved"||settlement?.status==="invalid-record"){
        pending(settlement.status);return true;
      }
    }
    present(restart,settlement==null&&readOwned()?"通关，已持有护风扣。":"已通关。");
    return true;
  }
  function handleRetry(){
    if(!terminal?.pending)return false;
    if(terminal.attempt!==getAttempt())return true;
    const r=safely(retrySave);
    if(saved(r))return true;
    pending(r?.status);
    return true;
  }
  function reset(){
    if(terminal?.pending)return false;
    terminal=null;last=null;delete retry.dataset.pendingSave;
    if(retry.textContent!==restart)retry.textContent=restart;
    return true;
  }
  return {accept,handleRetry,reset,isPending:()=>terminal?.pending===true};
}
