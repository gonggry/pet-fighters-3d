// One pure view transform. No authority, route target, storage, styling, or role handling changes.
import assert from 'node:assert/strict';
const Q=(...lines)=>lines.join('\n');
function once(text,a,b){
 const n=text.indexOf(a);assert(n>=0&&n===text.lastIndexOf(a),'Exact chapter-view anchor moved: '+a);
 return text.slice(0,n)+b+text.slice(n+a.length);
}

export function wireChapterSelection(source){
 let t=once(source," let picked=null,selected=null,view=null,lastOptions='';",Q(
  " let picked=null,selected=null,view=null,lastOptions='';",
  ' let explicitlySelected=false,mustReselect=false,deniedChoice=null;',
  " const choices=()=>view.cards.filter(x=>x.entry==='open'&&x.id!==deniedChoice);",
  ' function invalidateChoice(id=null){',
  '  selected=null;explicitlySelected=false;mustReselect=true;deniedChoice=id;',
  ' }'
 ));
 t=once(t,"  const chosen=view?.cards.find(x=>x.id===selected&&x.entry==='open');",
  '  const chosen=mustReselect?null:choices().find(x=>x.id===selected);');
 t=once(t,"   view.cards.some(x=>x.entry==='open')?'请选择一个可进入的关卡。':'目前没有可确认的入口。';",
  "   choices().length?'请选择一个可进入的关卡。':'目前没有可确认的入口。';");
 t=once(t,Q(
  ' function refresh({retain=true}={}){',
  '  view=reader.read(picked);',
  "  const ready=view.status==='ready',pending=view.pendingStage!==null;",
  "  const open=view.cards.filter(x=>x.entry==='open');",
  '  if(!retain||!open.some(x=>x.id===selected))selected=view.suggested;'
 ),Q(
  ' function renderChapterPicker(){',
  "  const ready=view.status==='ready',pending=view.pendingStage!==null,open=choices();"
 ));
 t=once(t,Q(
  "  const confirm=view.cards.find(x=>x.id===selected&&x.entry==='open');",
  "  chapter.value=confirm?String(confirm.id):'';",
  "  roleName.textContent=view.roleName?'当前角色：'+view.roleName:'';"
 ),Q(
  '  const confirm=mustReselect?null:open.find(x=>x.id===selected);',
  "  chapter.value=confirm?String(confirm.id):'';",
  '  hidden(chapterLabel,!ready||pending||open.length===0);chapter.disabled=pending||open.length===0;',
  ' }',
  ' function refresh({retain=true}={}){',
  '  view=reader.read(picked);deniedChoice=null;',
  "  const ready=view.status==='ready',pending=view.pendingStage!==null;",
  '  if(!mustReselect){',
  '   const stillAvailable=choices().some(x=>x.id===selected);',
  '   if(explicitlySelected&&!stillAvailable){',
  '    invalidateChoice();',
  "    announce('原先选中的关卡暂不能进入，请重新选择。');",
  '   }else if(!retain||!stillAvailable){',
  '    selected=view.suggested;explicitlySelected=false;',
  '   }',
  '  }',
  '  renderChapterPicker();',
  "  roleName.textContent=view.roleName?'当前角色：'+view.roleName:'';"
 ));
 // Remove the *old* picker hidden/disabled line only within refresh; the renderer above owns it now.
 t=once(t,Q(
  '  hidden(roleLabel,!ready||view.roleFixed||pending);role.disabled=pending;',
  '  hidden(chapterLabel,!ready||pending||open.length===0);chapter.disabled=pending||open.length===0;',
  '  hidden(go,!ready||pending);hidden(reread,!ready||pending);'
 ),Q(
  '  hidden(roleLabel,!ready||view.roleFixed||pending);role.disabled=pending;',
  '  hidden(go,!ready||pending);hidden(reread,!ready||pending);'
 ));
 t=once(t,Q(
  "  const n=Number(chapter.value);if(!view.cards.some(x=>x.id===n&&x.entry==='open'))return;",
  '  selected=n;updateChoice();'
 ),Q(
  '  const n=Number(chapter.value);if(!choices().some(x=>x.id===n))return;',
  "  const wasWaiting=mustReselect;selected=n;explicitlySelected=true;mustReselect=false;if(wasWaiting)announce('');",
  '  updateChoice();'
 ));
 t=once(t,Q(
  '  const t=reader.prepare(view,selected),result=t?reader.recheck(t,picked):null;',
  "  if(result?.status==='allowed'){navigate(result.href);return;}",
  '  const before=doc.activeElement===go;',
  "  refresh();announce('未进入原先选中的关卡。请重新确认当前角色或前置存档。');",
  '  if(before&&go.disabled&&!reread.hidden)reread.focus();'
 ),Q(
  '  const id=selected,before=doc.activeElement===go;',
  '  const t=reader.prepare(view,id),result=t?reader.recheck(t,picked):null;',
  "  if(result?.status==='allowed'){explicitlySelected=true;navigate(result.href);return;}",
  '  invalidateChoice(id);renderChapterPicker();updateChoice();',
  "  announce('未进入原先选中的关卡。请重新选关，或先重新核对存档。');",
  '  if(before){',
  '   if(!chapterLabel.hidden&&!chapter.disabled)chapter.focus();',
  '   else if(!reread.hidden)reread.focus();',
  '  }'
 ));
 return t;
}
