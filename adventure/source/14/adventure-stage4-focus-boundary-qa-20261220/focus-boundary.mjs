// Independent Stage 4 QA suggestion, not loaded by any game/route.
// Defer ambiguous same-document focusout to the next real input-consumption boundary.
export function createStage4FocusBoundary({isGameplay,readActiveElement,hasFocus,playing,roundToken,clearKeyboard,clearKnownExternal}){
 let pending=false,epoch;
 const clear=()=>{pending=false;epoch=undefined;};
 function observe(e){
  if(e?.type!=='focusout'||e.isTrusted!==true||!playing()||!isGameplay(e.target))return 'ignore';
  const next=e.relatedTarget;
  if(next==null){
   pending=true;epoch=roundToken();return 'pending-null';
  }
  clear();
  if(isGameplay(next))return 'gameplay-to-gameplay';
  clearKnownExternal();return 'known-external';
 }
 function beforeStep(){
  if(!pending)return 'none';
  const expected=epoch;clear();
  if(!playing()||expected!==roundToken())return 'stale';
  if(!hasFocus())return 'defer-window-blur'; // existing blur/hidden pause owns lifecycle, not this component
  if(isGameplay(readActiveElement()))return 'gameplay-retained';
  clearKeyboard();return 'cleared-stale-keyboard';
 }
 return Object.freeze({observe,beforeStep,clear});
}
