// Presentation only. No attached router, global storage, location, fetch, or artificial win.
import {CHAPTERS,ROLE_NAMES} from './chapter-overview.mjs';

const HISTORY=Object.freeze({confirmed:'已确认通关','not-confirmed':'尚无确存记录',
 unknown:'暂不可核对','not-checked':'前置未确认，未核对'});
const ENTRY=Object.freeze({open:'可进入',locked:'前置未满足',unknown:'前置暂不可核对'});
function elem(d,kind,className,text){
 const n=d.createElement(kind);if(className)n.className=className;if(text)n.textContent=text;return n;
}
const hidden=(node,state)=>{node.hidden=state;};
const plainActivation=e=>e.isTrusted===true&&e.button===0&&!e.altKey&&!e.ctrlKey&&!e.shiftKey&&!e.metaKey;

export function mountChapterOverview(place,{reader,navigate,returnToResult}={}){
 if(!place?.ownerDocument||typeof reader?.read!=='function'||typeof reader?.prepare!=='function'||
  typeof reader?.recheck!=='function'||typeof navigate!=='function')throw new TypeError('Approved chapter host is required');
 const doc=place.ownerDocument,root=elem(doc,'section','co-board');
 const title=elem(doc,'h1','co-title','冒险章节');
 root.setAttribute('aria-labelledby','co-title');title.id='co-title';
 const intro=elem(doc,'p','co-intro','从已开放关卡重新开始，不恢复上局的战斗。');
 const tabs=elem(doc,'div','co-navigation'),roleName=elem(doc,'p','co-current');
 const roleLabel=elem(doc,'label','co-field'),roleSpan=elem(doc,'span',null,'先选一个角色');
 const role=elem(doc,'select','co-select');role.id='co-role';role.name='chapter-role';
 const option=(label,value)=>{const n=elem(doc,'option',null,label);n.value=value;return n;};
 const choose=option('请选择角色','');choose.disabled=true;
 role.append(choose,...ROLE_NAMES.map((label,id)=>option(label,String(id))));role.value='';
 roleLabel.append(roleSpan,role);
 const chapterLabel=elem(doc,'label','co-field'),chapterSpan=elem(doc,'span',null,'选择要进入的关卡');
 const chapter=elem(doc,'select','co-select');chapter.id='co-chapter';
 chapterLabel.append(chapterSpan,chapter);
 const actions=elem(doc,'div','co-actions'),go=elem(doc,'button','co-primary','进入关卡');
 const reread=elem(doc,'button','co-secondary','重新核对存档'),back=elem(doc,'button','co-primary','返回本局结算');
 go.id='co-enter';reread.id='co-reread';back.id='co-resume-save';
 for(const b of [go,reread,back])b.type='button';
 actions.append(go,back,reread);
 const message=elem(doc,'p','co-message');message.setAttribute('role','status');message.setAttribute('aria-atomic','true');message.id='co-message';
 const warning=elem(doc,'p','co-warning');
 const navigation=elem(doc,'p','co-selection');navigation.id='co-selection';
 go.setAttribute('aria-describedby',navigation.id);
 tabs.append(roleName,roleLabel,chapterLabel,navigation,warning,actions,message);
 const archive=elem(doc,'h2','co-archive-title','章节记录');
 const note=elem(doc,'p','co-intro','这里显示已确认的历史所得和装备状态；入场后才核对本局是否生效。');
 const cards=elem(doc,'ol','co-grid');
 const rows=new Map(CHAPTERS.map(ch=>{
  const row=elem(doc,'li','co-card'),heading=elem(doc,'h3','co-card-title',ch.id+' · '+ch.title),
   history=elem(doc,'p','co-history'),entry=elem(doc,'p','co-entry'),
   item=elem(doc,'div','co-item'),name=elem(doc,'p','co-item-name'),use=elem(doc,'p','co-item-use');
  row.setAttribute('data-chapter',String(ch.id));item.append(name,use);row.append(heading,history,entry,item);cards.append(row);
  return [ch.id,{row,history,entry,item,name,use}];
 }));
 root.append(title,intro,tabs,archive,note,cards);place.append(root);
 const handlers=[];
 const on=(n,k,f)=>{n.addEventListener(k,f);handlers.push([n,k,f]);};
 let picked=null,selected=null,view=null,lastOptions='';
 function announce(x){if(message.textContent!==x)message.textContent=x;}
 function updateChoice(){
  const pending=view?.pendingStage!=null,ready=view?.status==='ready',hasRole=view?.roleId!=null;
  const chosen=view?.cards.find(x=>x.id===selected&&x.entry==='open');
  go.disabled=!ready||pending||!hasRole||!chosen;
  go.textContent=chosen?(chosen.history==='confirmed'?'复玩':chosen.history==='not-confirmed'?'继续':'进入')+'《'+chosen.title+'》':'进入关卡';
  navigation.textContent=!ready?'':pending?'':!hasRole?'选择角色后才能打开关卡。':
   chosen?(chosen.history==='unknown'?'可重新开始本关，但暂不能核对旧通关记录。':'将打开该关的准备页。原有奖励与装备不会改变。'):
   view.cards.some(x=>x.entry==='open')?'请选择一个可进入的关卡。':'目前没有可确认的入口。';
 }
 function refresh({retain=true}={}){
  view=reader.read(picked);
  const ready=view.status==='ready',pending=view.pendingStage!==null;
  const open=view.cards.filter(x=>x.entry==='open');
  if(!retain||!open.some(x=>x.id===selected))selected=view.suggested;
  const opts=open.map(x=>x.id).join(',');
  if(lastOptions!==opts){
   lastOptions=opts;
   const selectChapter=option('请选择关卡','');selectChapter.disabled=true;
   chapter.replaceChildren(selectChapter,...open.map(x=>option(x.id+' · '+x.title,String(x.id))));
  }
  const confirm=view.cards.find(x=>x.id===selected&&x.entry==='open');
  chapter.value=confirm?String(confirm.id):'';
  roleName.textContent=view.roleName?'当前角色：'+view.roleName:'';
  hidden(roleName,!ready||view.roleName===null);
  hidden(roleLabel,!ready||view.roleFixed||pending);role.disabled=pending;
  hidden(chapterLabel,!ready||pending||open.length===0);chapter.disabled=pending||open.length===0;
  hidden(go,!ready||pending);hidden(reread,!ready||pending);
  hidden(back,!ready||!pending||typeof returnToResult!=='function');
  const current=view.cards.find(x=>x.id===view.pendingStage);
  hidden(warning,ready&&!pending);
  warning.textContent=!ready?'此入口未开启冒险章节总览。':
   pending?'《'+(current?.title??'当前关卡')+'》本局保存尚未确认。请返回本局结算处理；离开可能丢失待保存的结果。':'';
  hidden(archive,!ready);hidden(note,!ready);hidden(cards,!ready);
  for(const [id,x] of rows){
   const found=view.cards.find(c=>c.id===id);hidden(x.row,!found);
   if(!found){hidden(x.item,true);x.name.textContent='';x.use.textContent='';continue;}
   x.history.textContent='通关：'+HISTORY[found.history];
   x.entry.textContent='入口：'+(pending&&found.entry==='open'?'前置已核，须先完成本局保存':ENTRY[found.entry])+
    (found.reason?'。'+found.reason:'');
   hidden(x.item,!found.item);
   x.name.textContent=found.item?'已获得：'+found.item.name+' · '+found.item.detail:'';
   x.use.textContent=found.item?.usage??'';
  }
  updateChoice();return view;
 }
 on(role,'change',e=>{
  if(e.isTrusted!==true||role.disabled)return;
  if(!/^[0-7]$/.test(role.value))return;
  picked=Number(role.value);refresh();
 });
 on(chapter,'change',e=>{
  if(e.isTrusted!==true||chapter.disabled)return;
  if(!/^[1-6]$/.test(chapter.value))return;
  const n=Number(chapter.value);if(!view.cards.some(x=>x.id===n&&x.entry==='open'))return;
  selected=n;updateChoice();
 });
 on(go,'click',e=>{
  if(!plainActivation(e)||go.disabled||go.hidden)return;
  const t=reader.prepare(view,selected),result=t?reader.recheck(t,picked):null;
  if(result?.status==='allowed'){navigate(result.href);return;}
  const before=doc.activeElement===go;
  refresh();announce('未进入原先选中的关卡。请重新确认当前角色或前置存档。');
  if(before&&go.disabled&&!reread.hidden)reread.focus();
 });
 on(reread,'click',e=>{
  if(!plainActivation(e)||reread.hidden)return;
  refresh();announce(view.status!=='ready'?'当前来源不能核对存档。':
   view.cards.some(x=>x.entry==='unknown'||x.history==='unknown')?'核对完成，部分记录仍暂不可核对；没有改动存档。':
   '已重新核对存档，没有改动存档。');
 });
 on(back,'click',e=>{
  if(!plainActivation(e)||back.hidden)return;
  const current=reader.read(picked);
  if(current.pendingStage!==null&&current.pendingStage===view.pendingStage)returnToResult();
  else{refresh();announce('当前局已变化，请核对界面上的状态。');}
 });
 refresh();
 return Object.freeze({element:root,refresh,dispose(){for(const [n,k,f] of handlers)n.removeEventListener(k,f);root.remove();}});
}
