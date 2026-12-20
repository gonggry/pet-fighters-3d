// Stage 5 armor. No storage, input, renderer, collision tests or world effects.
export const STAGE5_ARMOR=Object.freeze({
 stageId:"copper-rain-corridor",hazardId:"copper-corridor-water",
 itemId:"folded-rib-armor",label:"折棱护甲",slot:"adventure-armor",
 recordVersion:1,maxAbsorbsPerAttempt:1
});
const A=STAGE5_ARMOR, pos=n=>Number.isSafeInteger(n)&&n>0, roleOK=id=>Number.isSafeInteger(id)&&id>=0&&id<=7;
const scopeOK=s=>s?.stageId===A.stageId&&s.mode==="story"&&s.transport==="local"&&s.ranked===false&&s.seat===0;
const recordFields=Object.freeze(["version","stageId","itemId","revision","equippedRoleId"]);
export function isStageFiveArmorRecord(record){
 return !!record&&typeof record==="object"&&!Array.isArray(record)&&
  Reflect.ownKeys(record).length===recordFields.length&&recordFields.every(key=>Object.hasOwn(record,key))&&
  record.version===A.recordVersion&&record.stageId===A.stageId&&record.itemId===A.itemId&&pos(record.revision)&&
  (record.equippedRoleId===null||record.revision>1&&roleOK(record.equippedRoleId));
}

const option=(roleId,active)=>Object.freeze({stageId:A.stageId,roleId,itemId:active?A.itemId:null,active});
const tokens=Object.freeze(Array.from({length:8},(_,id)=>Object.freeze({bare:option(id,false),equipped:option(id,true)})));
const noRole=option(null,false);

// confirmedArmor comes from a separate trusted, confirmed settlement read; do not pass UI or a write proposal.
export function createStageFiveArmorSnapshot(input={}){
 const {scope,roleId,confirmedArmor}=input??{};
 if(!roleOK(roleId))return noRole;
 const token=tokens[roleId], record=confirmedArmor?.record;
 return scopeOK(scope)&&confirmedArmor?.status==="owned"&&isStageFiveArmorRecord(record)&&record.equippedRoleId===roleId
  ?token.equipped:token.bare;
}

const mint=Object.freeze({});
class ArmorAttempt {
 #issued=true;
 constructor(key,roleId,attempt,chargesRemaining,lastContact){
  if(key!==mint)throw new TypeError("Only the Stage 5 armor module issues an attempt");
  this.stageId=A.stageId;this.roleId=roleId;this.attempt=attempt;this.chargesRemaining=chargesRemaining;
  this.lastContact=lastContact;
  Object.freeze(this);
 }
 static issued(x){return x!==null&&typeof x==="object"&&#issued in x;}
}
Object.freeze(ArmorAttempt.prototype);
Object.freeze(ArmorAttempt);

export function beginStageFiveArmorAttempt(snapshot,context={}){
 const roleId=context?.roleId,attempt=context?.attempt;
 if(context?.stageId!==A.stageId||!roleOK(roleId)||!pos(attempt))return null;
 return new ArmorAttempt(mint,roleId,attempt,snapshot===tokens[roleId].equipped?A.maxAbsorbsPerAttempt:0,null);
}

// The reducer calls at its existing, positively resolved wet-floor contact, before changing HP.
// We do not predict the collision, touch coordinates, soaked state, exit, or authored effects.
const canonicalWetContact=c=>c?.stageId===A.stageId&&c.levelId===A.stageId&&c.hazardId===A.hazardId&&
 roleOK(c.roleId)&&pos(c.attempt)&&pos(c.cycleId)&&(c.segment===1||c.segment===2)&&
 (c.slot===1||c.slot===2||c.slot===3)&&pos(c.tick)&&Number.isFinite(c.contactX)&&c.damage===1;
const result=(status,guard,damage,prevented=0)=>Object.freeze({status,guard,applyContact:status!=="duplicate",damage,prevented});

export function applyStageFiveArmorContact(guard,contact){
 if(!ArmorAttempt.issued(guard)||!canonicalWetContact(contact))return result("original",guard,contact?.damage);
 const last=guard.lastContact;
 if(contact.roleId!==guard.roleId||contact.attempt!==guard.attempt||
    last&&(contact.tick<=last.tick||contact.segment<last.segment||
           contact.segment===last.segment&&contact.cycleId<=last.cycleId))
  return result("duplicate",guard,0);
 const event=Object.freeze({tick:contact.tick,segment:contact.segment,cycleId:contact.cycleId});
 const prevented=Number(guard.chargesRemaining===1);
 const next=new ArmorAttempt(mint,guard.roleId,guard.attempt,guard.chargesRemaining-prevented,event);
 return result(prevented?"absorbed":"original",next,contact.damage-prevented,prevented);
}
