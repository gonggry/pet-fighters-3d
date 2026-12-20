// Input ownership only. Call once per actually executed fixed step.
const ATTACK=16;
export const RIDGE_KEYS=Object.freeze({
 KeyA:1,ArrowLeft:1,KeyD:2,ArrowRight:2,KeyW:4,ArrowUp:4,KeyJ:ATTACK,KeyL:32
});
export function createRidgeInput(){
 const keyboard=new Map(), pointers=new Map(), allowed=new Set([1,2,4,ATTACK,32]);
 let enabled=false,jumpQueued=false,sentJump=false,attackQueued=false,sentAttack=false;
 const mask=()=>[...keyboard.values(),...pointers.values()].reduce((m,k)=>m|k,0);
 function put(store,id,bit){
  if(!enabled||store.has(id)||!allowed.has(bit))return false;
  const held=mask();
  store.set(id,bit);
  if(bit===4&&!(held&4))jumpQueued=true;
  if(bit===ATTACK&&!(held&ATTACK))attackQueued=true;
  return true;
 }
 function remove(store,id,canceled){
  const bit=store.get(id);
  if(!store.delete(id))return false;
  // A canceled last owner cannot leave a pending action.
  if(canceled&&bit===4&&!(mask()&4))jumpQueued=false;
  if(canceled&&bit===ATTACK&&!(mask()&ATTACK))attackQueued=false;
  return true;
 }
 function setEnabled(next,{newAttempt=false}={}){
  next=Boolean(next);
  if(next===enabled&&!newAttempt)return;
  keyboard.clear();pointers.clear();jumpQueued=false;attackQueued=false;enabled=next;
  if(newAttempt){sentJump=false;sentAttack=false;}
 }
 function consume(){
  if(!enabled)return 0;
  let m=mask()&~ATTACK;
  if(jumpQueued&&sentJump){
   // If a complete re-press or pause/resume occurs between physics steps,
   // supply the required release edge first and retain the new press.
   m&=~4;
  }else if(jumpQueued){
   m|=4;jumpQueued=false;
  }
  sentJump=!!(m&4);
  // A distinct re-press gets a new edge, even if it arrived just after a strike edge.
  if(attackQueued&&!sentAttack){m|=ATTACK;attackQueued=false;}
  sentAttack=!!(m&ATTACK);
  return m;
 }
 return Object.freeze({
  setEnabled,
  keyDown(code,{repeat=false}={}){return !repeat&&Object.hasOwn(RIDGE_KEYS,code)&&put(keyboard,code,RIDGE_KEYS[code]);},
  keyUp(code,{canceled=false}={}){return remove(keyboard,code,canceled);},
  pointerDown(id,bit){return Number.isInteger(id)&&put(pointers,id,bit);},
  pointerUp(id,{canceled=false}={}){return remove(pointers,id,canceled);},
  // Call one of these per step. Keep ATTACK out of movement-only raw comparisons.
  consumeStep(){return consume()&~ATTACK;},
  consumeStepWithAttack(){const m=consume();return {movement:m&~ATTACK,attack:!!(m&ATTACK)};},
 });
}
