// Stage 4 only: deterministic ownership and fixed-step edges, without DOM,
// clocks, rule reducers, persistence, or an entry point.
export const STAGE4_CONTROL = Object.freeze({left:1,right:2,attack:16});
const {left,right,attack}=STAGE4_CONTROL;
const KEYS=Object.freeze({KeyA:left,ArrowLeft:left,KeyD:right,ArrowRight:right,KeyJ:attack});
const sample=(move,attack)=>Object.freeze({move,attack});
const FRAMES=[-1,0,1].map(move=>[sample(move,false),sample(move,true)]);
const NEUTRAL=FRAMES[1][0];
const isBit=bit=>bit===left||bit===right||bit===attack;
const isId=id=>Number.isSafeInteger(id)&&id>=0;

export function createStage4Input(){
 const keys=new Map(),pointers=new Map();
 let enabled=false,pending=false,completed=false;
 function held(){
  let result=0;
  for(const bit of keys.values())result|=bit;
  for(const bit of pointers.values())result|=bit;
  return result;
 }
 function acquire(owners,id,bit){
  if(!isBit(bit)||owners.has(id))return false;
  // Multiple owners of the same held action share one rising edge.
  if(bit===attack&&!(held()&attack))pending=true;
  owners.set(id,bit);
  return true;
 }
 function release(owners,id,canceled){
  const bit=owners.get(id);
  if(!owners.delete(id))return false;
  if(bit===attack&&pending){
   // A real release commits the short press. A different canceled owner
   // cannot undo it, but a lone cancellation must not emit a ghost edge.
   if(!canceled)completed=true;
   else if(!completed&&!(held()&attack))pending=false;
  }
  return true;
 }
 function clear(){
  keys.clear();pointers.clear();
  pending=false;completed=false;
 }
 function setEnabled(next){
  if(typeof next!=="boolean")throw new TypeError("Stage 4 input enablement is boolean");
  if(next===enabled)return;
  clear();enabled=next;
 }
 function accept(event){
  if(!enabled||event===null||typeof event!=="object")return false;
  switch(event.type){
   case "keydown":
    if(typeof event.code!=="string"||!Object.hasOwn(KEYS,event.code)||
       (event.repeat!==undefined&&event.repeat!==false)||event.altKey||event.ctrlKey||event.metaKey)return false;
    return acquire(keys,event.code,KEYS[event.code]);
   case "keyup":
    return typeof event.code==="string"&&release(keys,event.code,false);
   case "pointerdown":
    if(!isId(event.pointerId)||(event.button!==undefined&&event.button!==0))return false;
    return acquire(pointers,event.pointerId,event.control);
   case "pointerup":
    return isId(event.pointerId)&&release(pointers,event.pointerId,false);
   case "pointercancel":
   case "lostpointercapture":
    return isId(event.pointerId)&&release(pointers,event.pointerId,true);
   default: return false;
  }
 }
 function consumeStep(){
  if(!enabled)return NEUTRAL;
  const mask=held(),move=Number(!!(mask&right))-Number(!!(mask&left));
  const out=FRAMES[move+1][Number(pending)];
  pending=false;completed=false;
  return out;
 }
 return Object.freeze({accept,setEnabled,clear,consumeStep});
}
