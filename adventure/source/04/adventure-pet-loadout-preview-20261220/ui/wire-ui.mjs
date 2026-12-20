export function wireStarterGearWorkbench(source){
 const add=(from,to)=>{
  if(source.split(from).length!==2)throw Error('Starter gear UI anchor changed: '+from);
  source=source.replace(from,to);
 };
 add('function panel(next,tag,title,note,button){','let starterGear=null;\nconst syncStarterGear=()=>starterGear?.update(Number(ui.hero.value),mode);\nfunction panel(next,tag,title,note,button){');
 add('mode=next;clearInput();prior=0;','mode=next;clearInput();prior=0;syncStarterGear();');
 add('ui.hero.addEventListener("change",()=>{','ui.hero.addEventListener("change",()=>{\n  syncStarterGear();');
 return source+`
if(ui.hero.dataset.starterGear==="on"){
 const board=document.querySelector("main > .board");
 if(board)import("/adventure/starter-gear/ui.mjs").then(({mountAdventureStarterGear})=>{
  starterGear=mountAdventureStarterGear(board,{enabled:true,source:{mode:"story",transport:"local",ranked:false,seat:0}});
  syncStarterGear();
 }).catch(()=>{});
}
`;
}
