// Local adventure only. An early jump is valid once, at the current signature's
// natural unlock, while the same logical control is still held. Never changes damage.
import {contract,petMoveFor} from './pet-combat-kit.mjs';
export const RECOVERY_TRIAL='pet-recovery-held-jump-v1';
const safe=Number.isSafeInteger;
export const enablesRecoveryJump=(value,style,role)=>value===RECOVERY_TRIAL&&style===contract.trial&&contract.roles.includes(role);
export function discardRecoveryJump(actor){
 if(actor&&Object.hasOwn(actor,'petRecoveryJump'))delete actor.petRecoveryJump;
}
export function cancelRecoveryJump(s){discardRecoveryJump(s?.players?.[0]);}
function trialMove(s,p){
 if(s?.petRecoveryTrial!==RECOVERY_TRIAL||s.petStyleTrial!==contract.trial||s.status!=='playing'||s.levelId!=='windbell-crossing'||s.players?.length!==1||s.players[0]!==p||p.seat!==0||!p.grounded)return null;
 const m=petMoveFor(p);
 return m&&p.chain===1&&p.len===m.lock&&safe(p.age)&&p.age>=0&&p.age<=m.lock?m:null;
}
// May be true after the finishing hit opened the bridge, until that one attack finishes.
export function keepsRecoveryPadTaps(s){return !!(s?.players?.[0]&&trialMove(s,s.players[0]));}
export function readHeldRecoveryJump(s,p,stillHeld,newJump,conflictingEdge){
 const m=trialMove(s,p);
 const remaining=m?m.lock-p.age:-1,start=s.tick-p.age;
 if(!m||stillHeld!==true||conflictingEdge||remaining<0||remaining>4){
  discardRecoveryJump(p);return false;
 }
 const armed=p.petRecoveryJump;
 if(armed&&(armed.start!==start||armed.attempt!==s.attempt||armed.move!==m.id))discardRecoveryJump(p);
 if(remaining===0){
  const valid=!!p.petRecoveryJump;
  discardRecoveryJump(p);
  return valid;
 }
 if(newJump)p.petRecoveryJump={start,attempt:s.attempt,move:m.id};
 return false;
}
