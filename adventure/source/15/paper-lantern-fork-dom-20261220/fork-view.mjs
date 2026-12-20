// Pure presentation of the private Paper Lantern Fork exercise. No routes, clocks, saved state, or combat mutation.
export const TITLE='纸灯岔桥',STAGE_ID='paper-lantern-fork';
export const CONTROLS=Object.freeze({left:1,right:2,attack:16});
const roster=Object.freeze(['噜噜','绒月','团团','绯绯','年糕','冰宝','小满','凛风']);
const phases=new Set(['fork','shortcut','detour','boss','exit','cleared','failed']);
const targets=new Set(['latch','tether','core']);
const warningShapes=Object.freeze({bar:'横条警示区',corner:'角框警示区',wing:'翼形警示区'});
const goal=Object.freeze({latch:'机关',tether:'纸绳',core:'灯芯'});
const label=Object.freeze({left:'左移',right:'右移',attack:'攻'});
const cue=(kind,text,tone='normal')=>Object.freeze({kind,text,tone});
const finite=Number.isFinite;
const roleOK=id=>Number.isInteger(id)&&id>=0&&id<roster.length;
const routeOK=r=>r===null||r==='shortcut'||r==='detour';
const stageOK=f=>f?.stageId===STAGE_ID||f?.levelId===STAGE_ID;
function frameOK(f){return stageOK(f)&&roleOK(f.roleId)&&phases.has(f.phase)&&routeOK(f.route)&&
 [f.x,f.y].every(finite)&&typeof f.grounded==='boolean'&&typeof f.paused==='boolean'&&(f.facing===-1||f.facing===1);}
function targetOK(t){return t&&targets.has(t.kind)&&Array.isArray(t.stand)&&t.stand.length===2&&
 t.stand.every(finite)&&t.stand[0]<=t.stand[1]&&(t.facing===-1||t.facing===1);}
function warningOK(w){return w&&Object.hasOwn(warningShapes,w.shape)&&finite(w.min)&&finite(w.max)&&w.min<=w.max&&
 (w.phase==='warning'||w.phase==='active');}
function exitOK(f){return f.exitOpen===true&&f.grounded===true&&f.y===0&&finite(f.exitX);}
const strikeCopy=Object.freeze({latch:'站稳了。点「攻」或按 J 打机关。',
 tether:'站稳了。点「攻」或按 J 断纸绳。',core:'核心已露。点「攻」或按 J。'});

export function projectPaperLanternCue(f,layout=null){
 if(!frameOK(f))return cue('ready','正在准备角色和桥面。');
 if(f.paused)return cue('pause','已暂停。点「继续」再行动。');
 if(f.phase==='fork')return cue('fork','向右走近路，向左走绕台。');
 if(f.phase==='exit')return exitOK(f)?cue('exit','从右端出口走出去。'):cue('wait-exit','等桥面稳下来，再去出口。');
 if(f.phase==='cleared')return cue('clear','已到出口，正在核对结果。');
 if(f.phase==='failed')return cue('defeat','本次挑战未完成。');
 const target=targetOK(f.target)?f.target:null;
 const w=warningOK(f.warning)?f.warning:null;
 const inDanger=w&&f.x>=w.min&&f.x<=w.max;
 if(inDanger){
  return w.phase==='warning'?cue('warn-zone','离开'+warningShapes[w.shape]+'。','warn'):
   cue('active-zone','离开斜纹区，等危险过去。','warn');
 }
 if(f.needsRelease===true)return cue('release','先松开方向，再重新站稳。');
 if(target&&f.canAttack===true&&f.grounded===true){
  if(f.act==='run')return cue('attack-release','松开方向，再点「攻」或按 J。','strike');
  return cue('attack',strikeCopy[target.kind],'strike');
 }
 const activeAt=layout?.stageId===STAGE_ID&&finite(layout.attackActiveAt)?layout.attackActiveAt:0;
 if(f.act==='hit'&&finite(f.attackAge)&&f.attackAge<activeAt)return cue('follow-through','动作还没结束，先站在原位。');
 if(target){
  const [left,right]=target.stand;
  const from=f.x<left?'右':f.x>right?'左':null;
  const crosses=w&&from&&(from==='右'?f.x<w.min&&left>=w.min:f.x>w.max&&right<=w.max);
  const move=layout?.stageId===STAGE_ID&&finite(layout.moveSpeed)&&layout.moveSpeed>0?layout.moveSpeed:null;
  if(crosses){
   if(w.phase==='active')return cue('active-cross','等斜纹消失，再往前走。','warn');
   const span=from==='右'?w.max-f.x:f.x-w.min;
   const spare=move&&finite(w.due)&&finite(f.tick)?w.due-f.tick-1-Math.ceil((span+1)/move):0;
   return spare>=18?cue('warn-can-cross','趁警示未生效走过，也可先等。','warn'):
    cue('warn-cross','警示快生效了，先在框外等。','warn');
  }
  if(from){
   const away=finite(target.x)&&(from==='右'?target.x<=f.x:target.x>=f.x);
   return cue('approach',away?'向'+from+'绕到'+goal[target.kind]+'的另一侧。':'向'+from+'靠近'+goal[target.kind]+'，再松手。');
  }
  if(f.facing!==target.facing){
   const room=target.facing===-1?f.x-left:right-f.x;
   if(room<(move??(right-left)/2)){
    return cue('turn-room',target.facing===-1?'先向右挪一步，再向左转身。':'先向左挪一步，再向右转身。');
   }
   return cue('turn','点'+(target.facing===1?'右':'左')+'移转身，再松手。');
  }
  return cue('settle','留在原处，松手等可攻提示。');
 }
 if(w)return w.phase==='warning'?cue('warn-ahead','先避开'+warningShapes[w.shape]+'。','warn'):
  cue('active-ahead','等斜纹消失，再继续走。','warn');
 return cue('seek',f.route==='detour'?'向左走到绕台尽头。':'向右走到短桥尽头。');
}

function uiAction(id,text,enabled=true){return Object.freeze({id,text,enabled});}
const noActions=Object.freeze([]);
export function projectPaperLanternView(source={},layout=null){
 const roleId=roleOK(source.roleId)?source.roleId:null;
 const f=frameOK(source.frame)&&source.frame.roleId===roleId?source.frame:null;
 const prepare=source.entered!==true;
 let phase=prepare?'prepare':!f?'awaiting':f.paused?'paused':'playing';
 if(!prepare&&f&&!f.paused&&f.phase==='cleared')phase=exitOK(f)&&f.x>=f.exitX&&source.exitConfirmed===true?'clear':'awaiting';
 if(!prepare&&f&&!f.paused&&f.phase==='failed')phase=f.hp===0?'defeat':'awaiting';
 const finish=phase==='clear'||phase==='defeat';
 const showArena=!prepare;
 const canPlay=phase==='playing'&&f!==null;
 const route=f?.route==='shortcut'?'近路':f?.route==='detour'?'绕台':'未选';
 const hp=f&&Number.isSafeInteger(f.hp)&&Number.isSafeInteger(f.maxHp)&&f.hp>=0&&f.hp<=f.maxHp?f.hp+'／'+f.maxHp:'—';
 const boss=f&&f.scene==='boss'&&f.boss?.id==='fold-lamp-kite'&&f.boss.name==='折灯鹞'&&
  Number.isSafeInteger(f.bossHp)&&f.bossHp>=0?f.boss.name+' '+f.bossHp:null;
 const start=prepare?uiAction('start',source.ready===true&&roleId!==null?'开始挑战':'正在准备…',source.ready===true&&roleId!==null):null;
 const arenaAction=phase==='paused'?uiAction('resume','继续',source.canResume!==false):
  canPlay?uiAction('pause','暂停'):null;
 const actions=finish?Object.freeze([uiAction('replay',phase==='clear'?'再打一局':'重试本关'),uiAction('prepare','返回关前')]):noActions;
 return Object.freeze({phase,role:roleId===null?'待确认':roster[roleId],route,hp,boss,prepare,showArena,canPlay,
  cue:phase==='clear'?cue('complete','已走出纸灯岔桥。'):projectPaperLanternCue(f,layout),start,arenaAction,actions,finish,
  title:phase==='clear'?'本次挑战完成':phase==='defeat'?'本次挑战未完成':'',
  summary:phase==='clear'?'已从纸灯岔桥的出口离开。':phase==='defeat'?'重试时也可以从岔口选另一条路。':''});
}

let serial=0;
export function mountPaperLanternForkView(root,{layout,onAction}={}){
 const doc=root?.ownerDocument;if(!doc)throw new TypeError('Expected the isolated exercise view container');
 const el=(tag,cl,text)=>{const node=doc.createElement(tag);if(cl)node.className=cl;if(text!==undefined)node.textContent=text;return node;};
 const set=(n,text)=>{if(n.textContent!==text)n.textContent=text;};
 const attr=(n,k,v)=>n.setAttribute(k,v);
 const suppress=(n,hide)=>{n.hidden=hide;n.inert=hide;};
 const button=(id,text)=>{const b=el('button','',text);b.type='button';b.dataset.action=id;return b;};
 const shell=el('section','plf'),header=el('header','plf-header');
 const role=el('p','plf-role'),title=el('h1','',TITLE);
 header.append(el('p','plf-eyebrow','冒险练习'),title,role);
 const prep=el('section','plf-prep'),prepActions=el('div','plf-actions');
 const start=button('start','开始挑战');prepActions.append(start);
 prep.append(el('p','plf-intro','向右是近路，向左是绕台。先看警示，站稳后再点攻。'),prepActions);
 const arena=el('section','plf-arena'),hud=el('div','plf-hud');
 const hp=el('p'),boss=el('p'),route=el('p');hud.append(hp,boss,route);
 const instruction=el('p','plf-cue');
 attr(instruction,'role','status');attr(instruction,'aria-live','polite');attr(instruction,'aria-atomic','true');
 const scene=el('div','plf-scene'),canvas=el('canvas','plf-field'),actorCanvas=el('canvas','plf-actor');
 canvas.width=actorCanvas.width=940;canvas.height=actorCanvas.height=414;
 canvas.tabIndex=0;actorCanvas.tabIndex=-1;
 attr(canvas,'aria-label',TITLE+'战斗画面');attr(actorCanvas,'aria-hidden','true');scene.append(canvas,actorCanvas);
 const touch=el('div','plf-controls');attr(touch,'role','group');attr(touch,'aria-label','触屏方向与攻击');
 const controls={};
 for(const id of Object.keys(CONTROLS)){
  const b=button(id,label[id]);b.dataset.control=id;b.dataset.bit=String(CONTROLS[id]);
  if(id==='attack')attr(b,'aria-label','普通攻击');
  b.tabIndex=-1;controls[id]=b;touch.append(b);
 }
 const gameActions=el('div','plf-actions'),pauseResume=button('pause','暂停');gameActions.append(pauseResume);
 const help=el('p','plf-help','方向键或 A／D 移动。松手后按 J 或点「攻」。');
 help.id='plf-help-'+(++serial);attr(canvas,'aria-describedby',help.id);
 arena.append(hud,instruction,scene,touch,gameActions,help);
 const finish=el('section','plf-finish'),resultTitle=el('h2'),result=el('p'),resultActions=el('div','plf-actions');
 const replay=button('replay','再打一局'),returnToPrep=button('prepare','返回关前');
 resultActions.append(replay,returnToPrep);finish.append(resultTitle,result,resultActions);
 shell.append(header,prep,arena,finish);root.append(shell);
 let current=null,disposed=false;
 const bindings=[];
 function attach(b,show,resolve){
  const callback=e=>{
   const a=current&&resolve(current);
   if(disposed||e.isTrusted!==true||!a?.enabled||b.disabled||b.hidden||show.hidden||show.inert)return;
   if(e.button!==undefined&&e.button!==0||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
   onAction?.(a.id,{event:e,source:b,keyboard:e.detail===0,focused:doc.activeElement===b});
  };
  b.addEventListener('click',callback);bindings.push([b,callback]);
 }
 attach(start,prep,p=>p.start);attach(pauseResume,arena,p=>p.arenaAction);
 attach(replay,finish,p=>p.actions[0]);attach(returnToPrep,finish,p=>p.actions[1]);
 function paintButton(b,a){
  suppress(b,!a);b.disabled=!a?.enabled;
  if(a){b.dataset.action=a.id;set(b,a.text);}
 }
 function render(state){
  if(disposed)return null;
  const p=current=projectPaperLanternView(state,layout);shell.dataset.phase=p.phase;
  set(role,'当前角色：'+p.role);
  set(route,'路线：'+p.route);set(hp,'生命 '+p.hp);boss.hidden=!p.boss;set(boss,p.boss??'');
  suppress(prep,!p.prepare);suppress(arena,!p.showArena);suppress(finish,!p.finish);
  paintButton(start,p.start);paintButton(pauseResume,p.arenaAction);
  for(const b of Object.values(controls))b.disabled=!p.canPlay;
  instruction.dataset.tone=p.cue.tone;instruction.dataset.cue=p.cue.kind;set(instruction,p.cue.text);
  set(resultTitle,p.title);set(result,p.summary);
  paintButton(replay,p.actions[0]);paintButton(returnToPrep,p.actions[1]);
  return p;
 }
 render({});
 function dispose(){
  if(disposed)return;disposed=true;
  for(const [b,listen] of bindings)b.removeEventListener('click',listen);
  shell.remove();
 }
 return Object.freeze({element:shell,canvas,actorCanvas,controls:Object.freeze(controls),start,pauseResume,render,dispose});
}
