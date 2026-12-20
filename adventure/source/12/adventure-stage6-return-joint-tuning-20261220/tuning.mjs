// Isolated Stage 6 tuning policy. No persistence, route, reward, UI, or combat writes.
import {isStageFourWeaponRecord} from "../adventure-stage4-weapon-kit-20261220/stage4-weapon.mjs";
export const STAGE6_TUNING=Object.freeze({
 stageId:"suspended-lamp-lift",unlockId:"return-joint-tuning",weaponItemId:"return-joint-weapon",
 recordVersion:1,candidateTicks:6
});
const T=STAGE6_TUNING, fields=Object.freeze(["version","stageId","unlockId","revision","selectedEffect"]);
const runtime=Object.freeze({"hold-window":"hold-window","quick-dock":"quick-recover"});
const chosen=x=>typeof x==="string"&&Object.hasOwn(runtime,x);
const pos=x=>Number.isSafeInteger(x)&&x>0;
const roleOK=x=>Number.isSafeInteger(x)&&x>=0&&x<=7;
const scopeOK=s=>s?.stageId===T.stageId&&s.mode==="story"&&s.transport==="local"&&s.ranked===false&&s.seat===0;
const reply=status=>Object.freeze({status});
const record=(revision,selectedEffect)=>Object.freeze({
 version:T.recordVersion,stageId:T.stageId,unlockId:T.unlockId,revision,selectedEffect
});
export function isStageSixTuningRecord(value){
 if(!value||typeof value!=="object"||Array.isArray(value)||Reflect.ownKeys(value).length!==fields.length||
    !fields.every(k=>Object.hasOwn(value,k)))return false;
 return value.version===T.recordVersion&&value.stageId===T.stageId&&value.unlockId===T.unlockId&&pos(value.revision)&&
  (value.revision===1?value.selectedEffect===null:chosen(value.selectedEffect));
}
const fromTuning=v=>v?.status==="owned"&&isStageSixTuningRecord(v.record)?v.record:null;
// The old item must actually be held; its earlier equippedRoleId belongs to Stage 4 only.
const ownsWeapon=v=>v?.status==="owned"&&isStageFourWeaponRecord(v.record);
export function proposeStageSixTuningChoice(input={}){
 const {scope,phase,roleId,selectedEffect,confirmedTuning,confirmedWeapon}=input??{};
 if(!scopeOK(scope)||phase!=="prepare"||!roleOK(roleId)||!chosen(selectedEffect))return reply("ineligible");
 const previous=fromTuning(confirmedTuning);
 if(!previous)return reply(!confirmedTuning||confirmedTuning.status==="missing"?"not-owned":"unavailable");
 if(!ownsWeapon(confirmedWeapon))return reply("weapon-unavailable");
 if(previous.selectedEffect===selectedEffect)return reply("unchanged");
 if(previous.revision===Number.MAX_SAFE_INTEGER)return reply("revision-exhausted");
 return Object.freeze({status:"proposed",previousRevision:previous.revision,
  previousSelectedEffect:previous.selectedEffect,nextRecord:record(previous.revision+1,selectedEffect)});
}
const mint=Object.freeze({});
class AttemptTuning {
 #plan;
 constructor(key,plan){
  if(key!==mint)throw new TypeError("Only the Stage 6 tuning policy can issue a snapshot");
  this.#plan=plan;Object.freeze(this);
 }
 static read(x){return x!==null&&typeof x==="object"&&#plan in x?x.#plan:null;}
}
Object.freeze(AttemptTuning.prototype);Object.freeze(AttemptTuning);
export function createStageSixTuningSnapshot(input={}){
 const {scope,roleId,attempt,confirmedTuning,confirmedWeapon}=input??{};
 if(!scopeOK(scope)||!roleOK(roleId)||!pos(attempt)||!ownsWeapon(confirmedWeapon))return null;
 const saved=fromTuning(confirmedTuning);
 if(!saved||!chosen(saved.selectedEffect))return null;
 return new AttemptTuning(mint,Object.freeze({
  stageId:T.stageId,roleId,attempt,effect:runtime[saved.selectedEffect],ticks:T.candidateTicks
 }));
}
// The reviewed reducer uses this once per attempt boundary. Absent/out-of-date means baseline, not a guessed perk.
export function resolveStageSixTuning(snapshot,context={}){
 const p=AttemptTuning.read(snapshot);
 return p&&context?.stageId===T.stageId&&context.roleId===p.roleId&&context.attempt===p.attempt?p:null;
}
