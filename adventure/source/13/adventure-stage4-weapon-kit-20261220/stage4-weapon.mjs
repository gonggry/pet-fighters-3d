// Fourth stage only. Pure equipment rules; receipt ownership and writes belong to settlement.
export const STAGE4_WEAPON=Object.freeze({
 stageId:"dual-seal-yard",itemId:"return-joint-weapon",label:"回榫武具",slot:"adventure-weapon",
 recordVersion:1,baseJointOpenTicks:36,maxBonusTicks:6
});
const W=STAGE4_WEAPON, extended=W.baseJointOpenTicks+W.maxBonusTicks;
const roleOK=id=>Number.isSafeInteger(id)&&id>=0&&id<=7;
const scopeOK=s=>s?.stageId===W.stageId&&s.mode==="story"&&s.transport==="local"&&s.ranked===false&&s.seat===0;
const recordFields=Object.freeze(["version","stageId","itemId","revision","equippedRoleId"]);
const makeRecord=(revision,equippedRoleId)=>Object.freeze({
 version:W.recordVersion,stageId:W.stageId,itemId:W.itemId,revision,equippedRoleId
});
const bound=id=>id===null||roleOK(id);

export function isStageFourWeaponRecord(record){
 if(!record||typeof record!=="object"||Array.isArray(record))return false;
 if(Reflect.ownKeys(record).length!==recordFields.length||
    !recordFields.every(key=>Object.hasOwn(record,key)))return false;
 return record.version===W.recordVersion&&record.stageId===W.stageId&&record.itemId===W.itemId&&
    Number.isSafeInteger(record.revision)&&record.revision>=1&&bound(record.equippedRoleId)&&
    (record.revision!==1||record.equippedRoleId===null);
}
const ownedRecord=view=>view?.status==="owned"&&isStageFourWeaponRecord(view.record)?view.record:null;
const reply=status=>Object.freeze({status});

// Return a proposal, never an ownership result. Only the storage owner may commit it.
export function proposeStageFourWeaponBinding(input={}){
 const {scope,phase,action,roleId,confirmedGear}=input??{};
 if(!scopeOK(scope)||phase!=="prepare"||!roleOK(roleId)||
    (action!=="equip"&&action!=="unequip"))return reply("ineligible");
 const before=ownedRecord(confirmedGear);
 if(!before)return reply(!confirmedGear||confirmedGear.status==="missing"?"not-owned":"unavailable");
 if(action==="unequip"&&before.equippedRoleId!==null&&before.equippedRoleId!==roleId)
  return reply("bound-to-other-role");
 const target=action==="equip"?roleId:null;
 if(before.equippedRoleId===target)return reply("unchanged");
 if(before.revision===Number.MAX_SAFE_INTEGER)return reply("revision-exhausted");
 return Object.freeze({status:"proposed",previousRevision:before.revision,
  previousEquippedRoleId:before.equippedRoleId,nextRecord:makeRecord(before.revision+1,target)});
}

const token=(roleId,active)=>Object.freeze({
 stageId:W.stageId,roleId,itemId:active?W.itemId:null,active,
 jointOpenBonusTicks:active?W.maxBonusTicks:0
});
// Static nominal tokens, not a registration table. Function calls never mutate module state.
const tokens=Object.freeze(Array.from({length:8},(_,roleId)=>
 Object.freeze({base:token(roleId,false),equipped:token(roleId,true)})));
const noRole=token(null,false);

// Call only at the boundary of a new solo attempt with a settled, confirmed storage view.
export function createStageFourWeaponSnapshot(input={}){
 const {scope,roleId,confirmedGear}=input??{};
 if(!roleOK(roleId))return noRole;
 const forRole=tokens[roleId];
 if(!scopeOK(scope))return forRole.base;
 const equipped=ownedRecord(confirmedGear)?.equippedRoleId===roleId;
 return equipped?forRole.equipped:forRole.base;
}

// Ignore numeric fields, structural lookalikes, and tokens from a different role or stage.
export function jointOpenTicksFor(snapshot,context={}){
 const roleId=context?.roleId;
 return context?.stageId===W.stageId&&roleOK(roleId)&&snapshot===tokens[roleId].equipped
  ?extended:W.baseJointOpenTicks;
}
