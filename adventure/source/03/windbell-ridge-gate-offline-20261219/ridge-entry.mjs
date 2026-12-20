export function mountRidgeEntry(container, readUnlock) {
  const doc=container?.ownerDocument, win=doc?.defaultView;
  if(!win||typeof readUnlock!=='function')throw new TypeError('Missing Ridge entry dependencies');
  const button=doc.createElement('button');
  button.id='enter-ridge';button.type='button';button.textContent='进入《灯笼山脊》';
  button.hidden=button.disabled=true;
  function refresh(){
    let ok=false;
    try{ok=readUnlock()===true;}catch{}
    button.hidden=button.disabled=!ok;
    return ok;
  }
  const enter=()=>{if(!button.disabled&&refresh())win.location.assign('/adventure/ridge/');};
  button.addEventListener('click',enter);
  container.append(button);refresh();
  return {refresh,dispose(){button.removeEventListener('click',enter);button.remove();}};
}
