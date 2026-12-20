// Render-only clock remapping. No action selection, input, events, authority or save writes.
import {contract,petMoveFor} from './pet-combat-kit.mjs';
export function poseForPetDraw(s,roleId){
 if(s?.petStyleTrial!==contract.trial||s.levelId!=='windbell-crossing'||s.players?.length!==1)return s;
 const p=s.players[0];
 if(!p||p.seat!==0||p.id!==roleId||p.chain!==1)return s;
 const m=petMoveFor(p);
 if(!m||p.len!==m.lock||!Number.isInteger(p.age)||p.age<0||p.age>=m.lock)return s;
 // Reuse ai21's jab: reach its contact pose at the actual move's damage tick, then recover.
 const age=p.age<=m.activeAt?6*p.age/m.activeAt:6+11*(p.age-m.activeAt)/(m.lock-1-m.activeAt);
 return {...s,players:[{...p,age,len:17}]};
}
