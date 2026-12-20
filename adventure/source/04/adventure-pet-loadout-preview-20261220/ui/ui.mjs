import {getAdventureStartingGear} from './starter-gear.mjs';
const slots=[['weapon','武器'],['armor','护甲']];
export function mountAdventureStarterGear(before,{enabled=false,source}={}){
 if(enabled!==true||!before?.parentNode)return null;
 const scope=Object.freeze({mode:source?.mode,transport:source?.transport,ranked:source?.ranked,seat:source?.seat});
 if(!getAdventureStartingGear(0,scope))return null;
 const doc=before.ownerDocument,el=(tag,cls,text)=>{
  const n=doc.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;
 };
 const card=el('details','adventure-starter-gear');card.id='adventure-starter-gear';card.hidden=true;
 const list=el('ul','adventure-starter-gear__slots');list.setAttribute('role','list');
 const rows=slots.map(([kind,label])=>{
  const item=el('li','adventure-starter-gear__item'),icon=el('img','adventure-starter-gear__icon');
  icon.alt='';icon.width=icon.height=28;icon.decoding='async';icon.setAttribute('aria-hidden','true');
  icon.addEventListener('error',()=>{icon.hidden=true;});
  const body=el('div'),name=el('strong');
  body.append(el('span','adventure-starter-gear__kind',label),name);item.append(icon,body);list.append(item);
  return {kind,icon,name};
 });
 card.append(el('summary','','查看自带装备'),list,el('p','adventure-starter-gear__note','随角色自带，不额外增加战斗属性。'));
 before.before(card);
 let current=null,shown=null;
 function draw(){
  if(!card.open||!current||shown===current.roleId)return;
  shown=current.roleId;
  for(const {kind,icon,name} of rows){
   name.textContent=current[kind].label;icon.hidden=false;
   icon.src='/adventure/starter-gear/icons/role-'+shown+'-'+kind+'.svg';
  }
 }
 card.addEventListener('toggle',draw);
 return {update(roleId,screen){
  current=screen==='initial'?getAdventureStartingGear(roleId,scope):null;
  card.hidden=!current;if(!current)card.open=false;draw();
 },dispose(){card.removeEventListener('toggle',draw);card.remove();}};
}
