import {readRidgeEquipment,setRidgeEquipment} from "./ridge-equipment.mjs";

export function mountRidgeEquipment({root,getStorage,canShow,charmCarried,announce=()=>{}}){
  const doc=root.ownerDocument;
  const sprout=doc.createElement("p"),brace=doc.createElement("p");
  const button=doc.createElement("button"),note=doc.createElement("small");
  button.id="ridge-brace-toggle";button.type="button";
  note.id="ridge-gear-note";button.setAttribute("aria-describedby",note.id);
  root.hidden=true;button.disabled=true;root.append(sprout,brace,button,note);
  let shown=null;
  const put=(el,s)=>{if(el.textContent!==s)el.textContent=s;};
  const safe=fn=>{try{return fn();}catch{return null;}};
  const ready=v=>v?.status==="ready"&&v.owned===true&&typeof v.equipped==="boolean";
  const canRecheck=v=>v?.owned===true&&(v.status==="unavailable"||v.status==="unsaved");
  const warn=v=>v?.status==="invalid-preference"?"装备记录异常，未覆盖。":
    v?.status==="unsaved"?"装备未确认保存，请重查。":
    v?.status==="unavailable"?"装备暂不可读，请重查。":"";
  function paint(v,line=warn(v)){
    shown=v;root.hidden=v?.owned!==true;
    button.disabled=root.hidden||(!ready(v)&&!canRecheck(v));
    if(root.hidden)return;
    put(sprout,"青芽护符（"+(charmCarried()?"本次携带":"本次未携带")+"）：回春恢复 1 格，每次尝试一次。");
    const slot=ready(v)?v.equipped?"下次携带":"下次不携带":"状态待确认";
    put(brace,"护风扣（"+slot+"）：首领战首次被阵风击中时减轻击退，仍扣 1 格。可与青芽同时携带。");
    put(button,ready(v)?v.equipped?"卸下护风扣":"装备护风扣":canRecheck(v)?"重查装备":"装备不可用");
    put(note,line);
  }
  function refresh(){
    const v=canShow()===true?safe(()=>readRidgeEquipment(getStorage)):null;
    paint(v);return v;
  }
  button.addEventListener("click",()=>{
    if(button.disabled||canShow()!==true){refresh();return;}
    const intended=ready(shown)?!shown.equipped:null;
    const current=refresh();
    if(intended===null||!ready(current))return;
    const next=current.equipped===intended?current:
      safe(()=>setRidgeEquipment(getStorage,intended))??{status:"unsaved",owned:true,equipped:null};
    const line=ready(next)&&next.equipped===intended?
      (intended?"护风扣已装备。":"护风扣已卸下。")+"下次挑战灯笼山脊时生效。":
      warn(next)||"装备未确认保存。";
    paint(next,line);announce(line);
  });
  return {refresh};
}
