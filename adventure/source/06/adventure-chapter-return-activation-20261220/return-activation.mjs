// A single, local activation claim for the confirmed-result return link.
const unmodified=e=>!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey;
const primaryLeft=e=>e.isTrusted===true&&e.button===0&&unmodified(e);
const pointer=e=>Number.isSafeInteger(e.pointerId)&&e.pointerId>=0;
const point=e=>Number.isFinite(e.clientX)&&Number.isFinite(e.clientY);
const near=(p,e)=>point(e)&&Math.hypot(p.x-e.clientX,p.y-e.clientY)<=8;

export function mountChapterReturnActivation(a){
 const d=a?.ownerDocument,w=d?.defaultView;
 if(a?.localName!=='a'||!w)throw new TypeError('Expected a mounted chapter return anchor');
 let claim=null,disposed=false;
 const reset=()=>{claim=null;};
 const live=()=>!disposed&&a.isConnected&&!a.hidden&&!a.inert&&!d.hidden;
 const targets=e=>e.target===a||e.composedPath?.().includes(a)===true;
 function down(e){
  if(e.isTrusted!==true)return;
  reset();
  if(live()&&targets(e)&&primaryLeft(e)&&e.isPrimary===true&&pointer(e)&&point(e)){
   claim={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,released:false};
  }
 }
 function move(e){
  if(e.isTrusted===true&&claim&&claim.id===e.pointerId&&
     (!near(claim,e)||e.getCoalescedEvents?.().some(sample=>!near(claim,sample))))reset();
 }
 function up(e){
  if(e.isTrusted!==true||!claim)return;
  if(claim.id!==e.pointerId){if(claim.released)reset();return;}
  // Touch's implicit capture may still target the anchor after the finger left it.
  if(claim.released||!live()||!primaryLeft(e)||!near(claim,e)||
     !a.contains(d.elementFromPoint(e.clientX,e.clientY)))reset();
  else claim.released=true;
 }
 function cancel(e){
  if(e.isTrusted===true&&claim&&(claim.id===e.pointerId||claim.released))reset();
 }
 function lost(e){
  // Browsers normally release implicit touch capture between a good up and its click.
  if(e.isTrusted===true&&claim&&claim.id===e.pointerId&&!claim.released)reset();
 }
 function acceptClick(e){
  if(e?.type!=='click'||e.isTrusted!==true)return false;
  const next=claim;reset();
  if(!live()||!targets(e)||!primaryLeft(e)||e.defaultPrevented)return false;
  if(e.detail===0){
   return (e.pointerId===undefined||e.pointerId===-1)&&!e.pointerType&&
    e.sourceCapabilities?.firesTouchEvents!==true&&d.activeElement===a&&d.hasFocus()===true;
  }
  if(!next?.released||!Number.isInteger(e.detail)||e.detail<1)return false;
  // Some Pointer Events browsers still dispatch click as a legacy MouseEvent without an id.
  return (e.pointerId===undefined||e.pointerId===next.id)&&(!e.pointerType||e.pointerType===next.type)&&
   (e.sourceCapabilities?.firesTouchEvents!==true||next.type==='touch');
 }
 function visibility(){if(d.hidden)reset();}
 const listeners=[[d,'pointerdown',down,true],[d,'pointermove',move,true],[d,'pointerup',up,true],
  [d,'pointercancel',cancel,true],[d,'lostpointercapture',lost,true],[d,'visibilitychange',visibility,false],
  [a,'blur',reset,false],[w,'blur',reset,false],[w,'pagehide',reset,false]];
 for(const [on,type,fn,capture] of listeners)on.addEventListener(type,fn,capture);
 return Object.freeze({acceptClick,reset,dispose(){
  if(disposed)return;disposed=true;reset();
  for(const [on,type,fn,capture] of listeners)on.removeEventListener(type,fn,capture);
 }});
}

