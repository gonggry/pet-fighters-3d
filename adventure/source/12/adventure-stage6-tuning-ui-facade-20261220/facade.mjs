// Presentation-only subset of the private Stage 6 authority. No storage, mutation or mount.
export const PUBLIC_ACTIONS=Object.freeze(['start','pause','resume','prepare','replay','retry-save','pick-hold-window','pick-quick-dock']);
const picks=['hold-window','quick-dock'];
const phaseNames=new Set(['prepare','playing','clear','defeat','closed']);
const playPhases=new Set(['dock','dock-rest','rising-low','rising-mid','mid-pause','rising-high','lit','countering','descending','exit']);
const stage='suspended-lamp-lift',roleOK=n=>Number.isInteger(n)&&n>=0&&n<=7;
const activeEffects=new Set(['hold-window','quick-recover']);
const unsettled=new Set(['none','saving','pending-save','record-unavailable']);
function normalized(p,frame){
 if(!p||!phaseNames.has(p.phase)||!roleOK(p.roleId)||p.phase==='closed')return 'unavailable';
 if(p.phase==='prepare')return 'prepare';
 if(!frame||frame.stageId!==stage||frame.levelId!==stage||frame.roleId!==p.roleId)return 'await-result';
 if(p.phase==='clear'){
  return frame.phase==='cleared'&&frame.paused===false&&frame.exitOpen===true&&frame.exitX===228&&Number.isFinite(frame.x)&&
   frame.x>=228&&frame.y===0&&frame.platformY===0&&frame.grounded===true&&frame.bossHp===0&&
   Number.isInteger(frame.hp)&&frame.hp>0?'clear':'await-result';
 }
 if(p.phase==='defeat')return frame.phase==='failed'&&frame.hp===0?'defeat':'await-result';
 return playPhases.has(frame.phase)?frame.paused===true?'paused':'playing':'await-result';
}
function owned(host){
 const r=host?.confirmedTuning?.record;
 return host?.confirmedTuning?.status==='owned'&&r?.version===1&&r.stageId===stage&&r.unlockId==='return-joint-tuning'&&
  Number.isSafeInteger(r.revision)&&r.revision>0&&r.selectedEffect===host.selectedEffect&&
  (r.revision===1?r.selectedEffect===null&&host.tuning==='unselected':
   picks.includes(r.selectedEffect)&&host.tuning==='selected');
}
export function projectStageSixTuningFacade({host,frame,renderReady=false}={}){
 const uiReady=renderReady===true,phase=normalized(host,frame),prep=phase==='prepare',allowed=host?.admission?.allowed===true,
  inArena=phase==='playing'||phase==='paused',checked=owned(host);
 const choice=prep&&['idle','saving','unsaved'].includes(host.choice)?host.choice:'idle';
 const tuning=Object.freeze({
  state:checked?host.tuning:host?.tuning==='locked'?'locked':'unknown',selectedEffect:checked?host.selectedEffect:null,choice
 });
 const canStart=prep&&uiReady&&allowed&&host.canStart===true&&choice!=='saving';
 const weaponAvailable=prep&&checked&&host.weaponAvailable===true;
 const canSelect=weaponAvailable&&allowed&&uiReady&&host.canSelect===true&&choice!=='saving';
 let reward='none',confirmed=false;
 if(phase==='clear'){
  if(host.award==='saved-new'||host.award==='already-owned'){
   if(checked){reward=host.award;confirmed=true;}
   else reward='record-unavailable';
  }else if(unsettled.has(host.award))reward=host.award;
 }
 const canRetrySave=phase==='clear'&&!confirmed&&host.canRetrySave===true&&
  (reward==='pending-save'||reward==='record-unavailable');
 const effective=inArena&&frame.tuningEffect===host.effective&&activeEffects.has(frame.tuningEffect)?frame.tuningEffect:null;
 const actions=[];
 if(canStart)actions.push('start');
 if(phase==='playing')actions.push('pause');
 if(phase==='paused'&&uiReady)actions.push('resume');
 if(phase==='defeat'||confirmed){actions.push('prepare');if(uiReady)actions.push('replay');}
 if(canRetrySave)actions.push('retry-save');
 if(canSelect)for(const p of picks)if(p!==tuning.selectedEffect)actions.push('pick-'+p);
 return Object.freeze({phase,roleId:roleOK(host?.roleId)?host.roleId:null,reward,tuning,
  availability:Object.freeze({admitted:allowed,weaponAvailable,canStart,canSelect,canRetrySave}),
  effective,baseNow:inArena&&effective===null,confirmed,newUnlock:confirmed&&reward==='saved-new',actions:Object.freeze(actions)});
}
