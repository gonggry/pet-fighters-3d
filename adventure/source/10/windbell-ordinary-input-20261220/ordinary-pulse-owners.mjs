// Stage-one user-input adapter only. No origin, role, stage/reward rules or storage.
const allowed=new Set([1,2,4,8,16,32]);

export function createOrdinaryPulseOwners(){
 // Physical holds stay in the workbench's keyboard/pointer maps. Here we remember
 // only edges awaiting their first simulation step, maintaining early valid releases.
 const pending=new Map();
 let accepted=0;
 const keyDown=bit=>{if(allowed.has(bit))accepted|=bit;};
 const pointerDown=(id,bit)=>{
  if(allowed.has(bit)&&!pending.has(id))pending.set(id,bit);
 };
 const finishPointer=(id,reason)=>{
  if(!['pointerup','pointercancel','lostpointercapture'].includes(reason))return;
  const bit=pending.get(id);
  if(!bit)return; // including a second delivery from the same bubbling event
  pending.delete(id);
  if(reason==='pointerup')accepted|=bit;
 };
 const reset=()=>{pending.clear();accepted=0;};
 const take=heldMask=>{
  let mask=heldMask|accepted;
  for(const bit of pending.values())mask|=bit;
  reset();
  return mask;
 };
 return Object.freeze({keyDown,pointerDown,finishPointer,take,reset});
}
