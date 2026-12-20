import {CHARM, FIRST_REWARD_STAGE, equipAdventure, freshProgression, openProgressionStore} from './index.mjs';
import {createLocalProgressionRun} from './level-session.mjs';

export const WINDBELL_GROWTH_ORIGIN='http://127.0.0.1:41774';
export const WINDBELL_GROWTH_SLOT='windbell-local-v1';
const storageErrors=new Set(['unavailable','stale','corrupt','unsupported-version']);
const prepareModes=new Set(['initial','clear']);
const noStep=status=>({status,events:[],reward:null,activation:null});

// Opt-in for a successor package only. The shipped Windbell and original ai21 never import this host.
export function createWindbellProgressionHost({enabled=false,origin,getStorage,stepLevel,
  applyLocalAdventureHeal,getScreenMode,makeRunId=()=>globalThis.crypto.randomUUID()}={}) {
  if (enabled!==true) return null;
  if (origin!==WINDBELL_GROWTH_ORIGIN) throw new Error('风铃成长档只在 '+WINDBELL_GROWTH_ORIGIN+' 启用；未访问当前存档。');
  if (typeof stepLevel!=='function'||typeof applyLocalAdventureHeal!=='function'||typeof getScreenMode!=='function')
    throw new TypeError('风铃成长需要独立的本地关卡权威与界面模式。');
  let store;
  try { store=openProgressionStore(getStorage(),WINDBELL_GROWTH_SLOT); } catch {}
  const loaded=store?.read()??{status:'unavailable'};
  let profile=loaded.profile??freshProgression(), saveStatus=loaded.status, pendingReward=null;
  let run=null, level=null, activeItem=null, spentKey=null;
  let lobby=makeRunId();
  const runKey=()=>{
    const ctx=run?.context();return ctx ? ctx.attemptId+':'+ctx.attempt : 'lobby:'+lobby;
  };
  const save=(next,prior)=>{
    const result=store?.commit(next,prior)??{status:'unavailable'};
    saveStatus=result.status;
    if(result.status==='saved') {profile=result.profile;pendingReward=null;}
    if(result.status==='stale') {
      const latest=store.read();
      if(latest.status==='ok') {
        profile=latest.profile;
        if(profile.cleared.includes(FIRST_REWARD_STAGE)){pendingReward=null;saveStatus='ok';}
      }
    }
    return result;
  };

  function mount(nextLevel) {
    if(nextLevel?.levelId!==FIRST_REWARD_STAGE || nextLevel.tick!==0) return {status:'ineligible'};
    const basis=pendingReward??profile;
    const next=createLocalProgressionRun({profile:basis,
      source:{mode:'story',transport:'local',ranked:false,seat:0,attemptId:makeRunId(),attempt:nextLevel.attempt,stageId:nextLevel.levelId},
      level:nextLevel,stepLevel,applyLocalAdventureHeal});
    if(!next)return {status:'ineligible'};
    run=next;level=nextLevel;activeItem=basis.equipped;spentKey=null;
    return {status:'mounted',attemptKey:runKey()};
  }

  function step(mask) {
    if(!run||getScreenMode()!=='running')return noStep('not-running');
    const out=run.dispatch({...run.context(),origin:'local-input',kind:'step',mask});
    if(!out.reward)return out;
    const {item,priorRevision,profile:beforeSave,event}=out.reward;
    const installed=save(beforeSave,priorRevision);
    if(installed.status==='saved') return {...out,reward:{item,event,saved:true,status:'saved'}};
    if(profile.cleared.includes(FIRST_REWARD_STAGE)) return {...out,reward:null}; // Other writer already claimed; no popup.
    pendingReward=beforeSave; // Deduplicate within this page even if this device currently cannot save.
    return {...out,reward:{item,event,saved:false,status:installed.status}};
  }

  function getView() {
    const mode=getScreenMode(), attemptKey=runKey();
    const owned=profile.cleared.includes(FIRST_REWARD_STAGE), equipped=profile.equipped===CHARM.id;
    const inventory=pendingReward&&!owned?'reward-unsaved':equipped?'equipped':owned?'owned':'locked';
    const charge=activeItem!==CHARM.id?'none':spentKey===attemptKey?'spent':'ready';
    const canEquip=prepareModes.has(mode)&&inventory==='owned';
    let availability=mode==='paused'?'paused':'not-running';
    if(mode==='running'&&level?.status==='playing') {
      if(charge==='none')availability='not-equipped';
      else if(charge==='spent')availability='spent';
      else if(level.players[0].hp===level.players[0].maxHp)availability='full';
      else if(level.players[0].hp>0&&level.players[0].hp<level.players[0].maxHp)availability='ready';
    }
    return {mode,attemptKey,inventory,charge,storageError:storageErrors.has(saveStatus)?saveStatus:null,
      owned,equipped,canEquip,canRetrySave:prepareModes.has(mode)&&inventory==='reward-unsaved',canUse:availability==='ready',spent:charge==='spent',availability,saveStatus};
  }

  function request({action,attemptKey,trusted}={}) {
    if(trusted!==true||attemptKey!==runKey()) return {status:'ineligible'};
    const mode=getScreenMode();
    if(action==='retry-save') {
      // The only retryable record came from this session's actual exit event. No caller-provided award.
      if(!prepareModes.has(mode)||!pendingReward||profile.cleared.includes(FIRST_REWARD_STAGE))return {status:'ineligible'};
      if(!store)try{store=openProgressionStore(getStorage(),WINDBELL_GROWTH_SLOT);}catch{}
      const result=save(pendingReward,pendingReward.revision-1);
      return {status:result.status==='stale'&&profile.cleared.includes(FIRST_REWARD_STAGE)?'already-saved':result.status};
    }
    if(action==='equip') {
      if(!prepareModes.has(mode)||pendingReward) return {status:'ineligible'};
      const next=equipAdventure(profile,CHARM.id);
      if(next.status!=='equipped')return {status:next.status};
      const result=save(next.profile,profile.revision);
      return {status:result.status};
    }
    if(action!=='use'||!run||mode!=='running')return {status:'ineligible'};
    const out=run.dispatch({...run.context(),origin:'local-input',kind:'use-skill',action:CHARM.skill});
    if(out.status==='applied')spentKey=attemptKey;
    return {status:out.status,activation:out.activation};
  }
  return Object.freeze({mount,step,getView,request,
    equip:input=>request({...input,action:'equip'}),use:input=>request({...input,action:'use'})});
}
