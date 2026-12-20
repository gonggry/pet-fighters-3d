import { createServer } from "node:http";
import { access,readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { ENTRY,CLASSIC,decorateEntry,readPreviewRoute,resolvePreviewRoute } from "../ui/preview-local.mjs";

const files=new Map([
  ["/index.html",["index.html","text/html"]],
  ["/workbench.css",["workbench.css","text/css"]], ["/workbench.mjs",["workbench.mjs","text/javascript"]],
  ["/simulation.mjs",["simulation.mjs","text/javascript"]], ["/layout.mjs",["layout.mjs","text/javascript"]],
  ["/readable-cue.mjs",["readable-cue.mjs","text/javascript"]],
  ["/role-ready-gate.mjs",["role-ready-gate.mjs","text/javascript"]],
  ["/local-effect.mjs",["local-effect.mjs","text/javascript"]],
]);
const charmModules=new Map([
  ["/adventure/ui/role-gate-view.mjs",["../ui/role-gate-view.mjs","text/javascript"]],
  ["/adventure/ui/charm-button.mjs",["../ui/charm-button.mjs","text/javascript"]],
  ["/adventure/ui/charm-button.css",["../ui/charm-button.css","text/css"]],
  ["/adventure/progression/windbell-host.mjs",["../progression/windbell-host.mjs","text/javascript"]],
  ["/adventure/progression/index.mjs",["../progression/index.mjs","text/javascript"]],
  ["/adventure/progression/level-session.mjs",["../progression/level-session.mjs","text/javascript"]],
]);
const policy="default-src 'self'; connect-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'";
const send=(req,res,data,type,csp=policy)=>{
  res.writeHead(200,{
    "Content-Type":type+(type.startsWith("image/")?"":"; charset=utf-8"),"Content-Length":data.length,
    "Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":csp,"Referrer-Policy":"no-referrer",
  });
  res.end(req.method==="HEAD"?undefined:data);
};
export function localWorkbench(){
  return createServer(async (req,res)=>{
    if(req.method!=="GET"&&req.method!=="HEAD"){res.writeHead(405,{Allow:"GET, HEAD"}).end();return;}
    const path=req.url?.split("?")[0];
    if(path==="/"||path==="/index.html"||path===ENTRY.slice(0,-1)||path===ENTRY+"index.html"){
      res.writeHead(302,{Location:ENTRY,"Cache-Control":"no-store"}).end();return;
    }
    try{
      if(path===ENTRY){
        let source=await readFile(new URL("index.html",import.meta.url),"utf8");
        // Reuse the UI lane's responsive skin and exact original exit. The level's
        // state-driven #signal already owns cue coloring, so avoid two observers.
        source=decorateEntry(source).replace('<script type="module" src="../ui/cues.mjs"></script>',"");
        const ready=await Promise.all([".rig-cache/sha-receipt.json",".rig-cache/player.mjs"].map(f=>access(new URL(f,import.meta.url))))
          .then(()=>true,()=>false);
        if(ready)source=source.replace('data-module=""','data-module="/ai21-render/player.mjs"');
        send(req,res,Buffer.from(source),"text/html");return;
      }
      if(path===CLASSIC||path==="/adventure/ui/presentation.css"){
        const r=await readPreviewRoute(resolvePreviewRoute(path));
        send(req,res,r.body,r.contentType,r.policy);return;
      }
      const sub=path?.startsWith(ENTRY)?"/"+path.slice(ENTRY.length):path;
      let item=charmModules.get(path)??files.get(sub);
      const asset=path?.match(/^\/ai21-render\/(player\.mjs|role-[0-7]\.json|roster-[ab]\.webp)$/)?.[1];
      if(asset)item=[".rig-cache/"+asset,asset.endsWith(".mjs")?"text/javascript":asset.endsWith(".webp")?"image/webp":"application/json"];
      if(!item){res.writeHead(404).end();return;}
      send(req,res,await readFile(new URL(item[0],import.meta.url)),item[1]);
    }catch(error){res.writeHead(error.code==="ENOENT"?404:500).end();}
  });
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  if(process.argv.length>3 || (process.argv[2]!==undefined&&process.argv[2]!=="41774")){
    console.error("本后继试玩只使用 127.0.0.1:41774；未启动，也不会自动换端口。");
    process.exitCode=1;
  }else{
    const port=41774, s=localWorkbench();
    s.once("error",error=>{
      console.error(error.code==="EADDRINUSE"?
        "127.0.0.1:41774 已被占用，未启动试玩。此版本不会自动换端口。":
        "无法启动 127.0.0.1:41774 本机试玩："+error.message);
      process.exitCode=1;
    });
    s.listen(port,"127.0.0.1",()=>console.log("风铃渡口本机试件 http://127.0.0.1:"+port+ENTRY));
  }
}
