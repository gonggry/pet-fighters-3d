// Presentation only. Adopts the original four gear nodes; this module never creates a node,
// listens to input, reads storage, decides eligibility, or mutates Start / Pause.
const neutral=Object.freeze({visible:false,blocksStart:false,buttonDisabled:true,action:null,
 sprout:'',brace:'',buttonLabel:'',note:''});
const effect='首领战首次被阵风击中时少退，仍扣 1 格。';
const known=p=>p===true||p===false;
const stale=new Set(['unsaved','unavailable']);

export function projectRidgeBraceView(v,{charmCarried=false,previouslyDisplayedEquipped=null}={}){
 const when=v?.phase;
 if((when!=='prepare'&&when!=='settled')||v.owned!==true)return neutral;
 const busy=v.busy===true, p=v.confirmedEquipped, uncertain=stale.has(v.availability);
 const canToggle=v.canToggle===true&&known(p), canRecheck=v.canRecheck===true;
 const action=busy?null:canToggle?'toggle':canRecheck?'recheck':null;
 const target=when==='prepare'?'开局':'下次';
 // Dock transient busy text to the prior UI value if the live source temporarily redacts it.
 // This value is presentation only: it never permits actions or blesses a fresh equipment change.
 const shown=busy&&!known(p)?previouslyDisplayedEquipped:p;
 const state=known(shown)?(!busy&&uncertain?'上次确认'+(shown?'携带':'不带'):target+(shown?'携带':'不带')):'状态待确认';
 const buttonLabel=((busy&&known(shown))||action==='toggle')?(shown?'卸下护风扣':'装备护风扣'):
  action==='recheck'?'重查装备':'装备不可用';
 const retry=action==='recheck'?'请点「重查装备」。':'';
 const note=busy?'正在确认装备…':
  v.availability==='unsaved'?'装备变更未确认。'+retry:
  v.availability==='unavailable'?'暂不能核对装备。'+retry:
  v.availability==='invalid-preference'?'装备记录异常，未覆盖。':
  v.availability==='missing-lock'?'当前无法确认装备变更，仍可开始。':
  v.availability==='unfocused'?'回到游戏窗口后可重查装备。':'';
 return Object.freeze({visible:true,blocksStart:when==='prepare'&&busy,buttonDisabled:!action,action,
  sprout:'青芽护符（'+(charmCarried===true?'本次携带':'本次未携带')+'）：回春恢复 1 格，每次尝试一次。',
  brace:'护风扣（'+state+'）：'+effect,buttonLabel,note});
}

const text=(n,s)=>{if(n.textContent!==s)n.textContent=s;};
export function paintRidgeBraceView({root,sprout,brace,button,note},v,options){
 const p=projectRidgeBraceView(v,options);
 root.hidden=!p.visible;button.disabled=p.buttonDisabled;
 text(sprout,p.sprout);text(brace,p.brace);text(button,p.buttonLabel);text(note,p.note);
 return p;
}
