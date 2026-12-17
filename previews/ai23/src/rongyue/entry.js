// Only the explicit offline observer button reaches this code path.
const assetInfo=Object.freeze({
  rabbitRuntime:{file:"runtime",ext:"js",cap:1024*1024},
  rabbitModel:{file:"mesh",ext:"glb.gz",cap:4*1024*1024}
});
const pins=element=>({length:Number(element?.dataset.bytes),sha:element?.dataset.sha,src:element?.dataset.src});
async function verified(id,signal){
  const el=document.getElementById(id),p=pins(el),asset=assetInfo[id];
  if(!crypto?.subtle||!asset||!el||!Number.isSafeInteger(p.length)||p.length<1||p.length>asset.cap||
     !/^[a-f0-9]{64}$/.test(p.sha??""))throw Error("校验不可用");
  let bytes;
  if(p.src){
    if(p.src!=="./assets/rongyue-"+asset.file+"-"+p.sha+"."+asset.ext)throw Error("资源路径无效");
    // Build-relative address preserves an explicitly authorized query for a
    // gated test site, with no external fetch, redirect or permissive CORS.
    const url=new URL(p.src,location.href);
    if(location.protocol!=="https:"&&!["localhost","127.0.0.1","[::1]"].includes(location.hostname))throw Error("资源需要安全连接");
    if(url.origin!==location.origin)throw Error("资源路径无效");
    url.search=location.search;
    const res=await fetch(url,{mode:"same-origin",credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",signal});
    if(res.status!==200||!res.body||res.redirected||res.url!==url.href)throw Error("资源暂不可用");
    const mime=(res.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
    const announced=res.headers.get("content-length")||"";
    if(mime!=="application/octet-stream"||!/^[1-9][0-9]{0,7}$/.test(announced)||Number(announced)!==p.length){
      await res.body.cancel().catch(()=>{});throw Error("资源响应校验未通过");
    }
    const reader=res.body.getReader(),out=new Uint8Array(p.length);
    let cursor=0;
    try{while(true){
      const item=await reader.read();if(item.done)break;
      if(cursor+item.value.length>out.length)throw Error("资源大小不符");
      out.set(item.value,cursor);cursor+=item.value.length;
    }}finally{await reader.cancel().catch(()=>{});}
    if(cursor!==out.length)throw Error("资源不完整");bytes=out;
  }else{
    const raw=el.textContent;
    if(raw.length>Math.ceil(p.length/3)*4||!raw)throw Error("模型未随文件提供");
    bytes=typeof Uint8Array.fromBase64==="function"?Uint8Array.fromBase64(raw):Uint8Array.from(atob(raw),c=>c.charCodeAt(0));
  }
  if(signal.aborted)throw Error("已取消");
  if(bytes.length!==p.length)throw Error("资源大小不符");
  const sha=[...new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))].map(n=>n.toString(16).padStart(2,"0")).join("");
  if(signal.aborted||sha!==p.sha)throw Error("资源校验未通过");
  return bytes;
}
const statusLabels={off:"绒月三维动作观察…",loading:"取消加载绒月模型",armed:"结束绒月动作观察",active:"结束绒月动作观察",suspended:"重新开启绒月动作观察…",failed:"重试绒月动作观察…"};
const phrases={loading:"正在准备三维观察，仍可继续练习",armed:"绒月三维观察 · 等待站稳",
  active:"绒月三维观察 · 局部动作",suspended:"此动作尚未覆盖，已恢复原角色",failed:"三维观察暂不可用，仍可练习"};
const badges={loading:"三维加载中",armed:"三维待站稳",active:"三维观察中",suspended:"已恢复原角色",failed:"三维未启用"};
export function rongyueEntry(){
  let game=null, seat=-1, shell=null, module=null,gzip=null,job=null,epoch=0,mode="off";
  function mark(next,label){
    mode=next;const el=document.getElementById("rabbitCue"),btn=document.getElementById("rabbitPreview"),chip=document.getElementById("rabbitChip"),detail=document.getElementById("rabbitDetail");
    if(el){el.hidden=mode==="off";el.dataset.state=mode;el.textContent=mode==="active"&&label?"绒月观察 · "+label:phrases[mode]||"";}
    if(chip){chip.hidden=mode==="off";chip.dataset.state=mode;const short=badges[mode]||"";
      if(chip.textContent!==short)chip.textContent=short;}
    if(detail){detail.hidden=mode==="off";const text=el?.textContent||"";if(detail.textContent!==text)detail.textContent=text;}
    if(btn){btn.textContent=statusLabels[mode];btn.setAttribute("aria-pressed",String(mode==="active"||mode==="armed"));btn.setAttribute("aria-busy",String(mode==="loading"));}
  }
  function stop(next="off"){
    epoch++;job?.abort();job=null;shell?.close();mark(next);
  }
  function bind(g,i){
    if(g!==game||i!==seat){stop();game=g;seat=i;}
  }
  function syncStatus(next,label){
    if(next==="active"||next==="armed"){mark(next,label);return;}
    if(next==="suspended"&&(mode==="active"||mode==="armed")){stop("suspended");return;}
    if(next==="failed")stop("failed");
  }
  async function load(){
    if(!game)return;
    if(["armed","active","loading"].includes(mode)){stop();return;}
    const current=++epoch;
    job=new AbortController();const signal=job.signal;mark("loading");
    try{
      if(!module||!gzip){
        const [bytes,model]=await Promise.all([verified("rabbitRuntime",signal),verified("rabbitModel",signal)]);
        if(current!==epoch)return;
        const url=URL.createObjectURL(new Blob([bytes],{type:"text/javascript"}));
        try{const m=await import(url);if(current!==epoch)return;module=m;gzip=model;}
        finally{URL.revokeObjectURL(url);}
      }
      if(!shell)shell=module.observer(syncStatus);
      await shell.start(game,seat,gzip);
      if(current!==epoch)return;
      job=null;
    }catch{if(current===epoch)stop("failed");}
  }
  function install(panel){
    if(!game)return;
    const b=document.createElement("button"),row=document.createElement("div");
    const help=document.createElement("p"),detail=document.createElement("p");detail.id="rabbitDetail";
    row.className="practiceBrief rabbit-brief"; b.id="rabbitPreview";b.type="button";
    b.setAttribute("aria-describedby","rabbitScope");help.id="rabbitScope";
    help.textContent="可观察站姿、移动防御和部分受击接续。遇未覆盖动作就结束观察，继续使用原角色。不改变招式和判定。";
    row.append(help,detail,b);panel.append(row);b.onclick=load;mark(mode);
  }
  const enabled=()=>mode==="active"||mode==="armed";
  return {bind,install,get engaged(){return mode!=="off";},
    stop:()=>stop(),observe:(...args)=>{if(enabled())shell?.observe(...args);},
    beginDraw:()=>{if(enabled())shell?.beginDraw();},apply:(...args)=>{if(enabled())shell?.apply(...args);},
    afterDraw:()=>{if(enabled())shell?.afterDraw();}};
}
