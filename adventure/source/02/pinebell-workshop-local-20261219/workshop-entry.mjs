export function mountWorkshopEntry(container, {readUnlock, navigate}) {
  const doc=container?.ownerDocument;
  if(!doc||typeof readUnlock!=="function"||typeof navigate!=="function")
    throw new TypeError("Missing workshop entry dependencies");
  const button=doc.createElement("button");
  button.id="enter-workshop";button.type="button";button.textContent="进入《松钟工坊》";
  function refresh(){
    let ok=false;
    try{ok=readUnlock()===true;}catch{}
    container.hidden=button.disabled=!ok;
    return ok;
  }
  function enter(){if(!button.disabled&&refresh())navigate();}
  container.append(button);
  button.addEventListener("click",enter);
  refresh();
  return {refresh,dispose(){button.removeEventListener("click",enter);button.remove();container.hidden=true;}};
}
