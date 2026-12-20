// Offline-only exact source transform. Does not publish, write input files or register routes.
import assert from 'node:assert/strict';
function once(s,old,next){
 const i=s.indexOf(old);assert(i>=0&&i===s.lastIndexOf(old),'Focus QA source anchor changed: '+old);
 return s.slice(0,i)+next+s.slice(i+old.length);
}
export function deriveKeyboardScopedInput(src){
 let s=once(src,'let enabled=false,pending=false,completed=false;',
  'let enabled=false,pending=false,keyboardCompleted=false,pointerCompleted=false;');
 s=once(s,'if(!canceled)completed=true;\n   else if(!completed&&!(held()&attack))pending=false;',
  'if(!canceled){if(owners===keys)keyboardCompleted=true;else pointerCompleted=true;}\n   else if(!keyboardCompleted&&!pointerCompleted&&!(held()&attack))pending=false;');
 s=once(s,'keys.clear();pointers.clear();\n  pending=false;completed=false;','keys.clear();pointers.clear();\n  pending=false;keyboardCompleted=false;pointerCompleted=false;');
 s=once(s,' function setEnabled(next){',[
  ' function clearKeyboard(){',
  '  keys.clear();keyboardCompleted=false;',
  '  if(pending&&!pointerCompleted&&!(held()&attack))pending=false;',
  ' }',
  ' function setEnabled(next){'
 ].join('\n'));
 s=once(s,'  pending=false;completed=false;\n  return out;', '  pending=false;keyboardCompleted=false;pointerCompleted=false;\n  return out;');
 return once(s,'Object.freeze({accept,setEnabled,clear,consumeStep})','Object.freeze({accept,setEnabled,clear,clearKeyboard,consumeStep})');
}
export function deriveFocusWorktopForNode(src){
 let s=once(src,'const pointers=new Map(),newAttackOwners=new Set(),cleanup=[];',
  'const pointers=new Map(),newAttackOwners=new Set(),cleanup=[];\n let focusEpoch=0,focusBoundary=null;');
 s=once(s,'function resetInputs(){input.setEnabled(false);input.clear();pointers.clear();newAttackOwners.clear();counterPointer=null;}',
  'function resetInputs(){focusEpoch++;focusBoundary?.clear();input.setEnabled(false);input.clear();pointers.clear();newAttackOwners.clear();counterPointer=null;}');
 s=once(s,'    acc-=STEP;const edges=[...newAttackOwners];newAttackOwners.clear();',
  '    acc-=STEP;focusBoundary.beforeStep();const edges=[...newAttackOwners];newAttackOwners.clear();');
 return once(s,` on(doc,"focusout",e=>{
  if(playable()&&keyboardTarget(e.target)&&e.relatedTarget&&!keyboardTarget(e.relatedTarget)){
   resetInputs();input.setEnabled(true);
  }
 });`,` focusBoundary=createStage4FocusBoundary({
  isGameplay:keyboardTarget,readActiveElement:()=>doc.activeElement,hasFocus:()=>doc.hasFocus(),playing:playable,
  roundToken:()=>focusEpoch,clearKeyboard(){input.clearKeyboard();newAttackOwners.delete("keyboard");},
  clearKnownExternal(){resetInputs();input.setEnabled(true);}
 });
 on(doc,"focusout",e=>{focusBoundary.observe(e);});`);
}
