import {createHash} from "node:crypto";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";

export const ENTRY="/adventure/level/";
export const CLASSIC="/classic/";
export const CLASSIC_RAW="abf8f22ba1223a10351f3f5500739acf9355756261adb3433193b70fbfd34757";
const LEGACY=new URL("../../../../base-54d32dca/dist/index.html",import.meta.url);
const LEVEL_INDEX=new URL("../level/index.html",import.meta.url);
const html="text/html", css="text/css", js="text/javascript";
export const INSERTIONS=Object.freeze([
 ["</head>",'<link rel="stylesheet" href="../ui/presentation.css"><script type="module" src="../ui/cues.mjs"></script></head>'],
 ["<body><main>",'<body class="windbell-preview"><main>'],
 ["</div></header>",'<a id="classic-back" class="classic-back" href="/classic/">回原版</a></div></header>'],
]);
export function decorateEntry(source){
 return INSERTIONS.reduce((doc,[anchor,withDecoration])=>{
  const first=doc.indexOf(anchor);
  if(first===-1||doc.indexOf(anchor,first+anchor.length)!==-1)
   throw new Error("Windbell level entry changed; re-audit presentation anchors: "+anchor);
  return doc.slice(0,first)+withDecoration+doc.slice(first+anchor.length);
 },source);
}
const type=(s,contentType)=>({s,contentType});
const LOCAL=new Map([
 [ENTRY,type("preview",html)], [CLASSIC,type("classic",html)],
 [ENTRY+"workbench.css",type("../level/workbench.css",css)],
 [ENTRY+"workbench.mjs",type("../level/workbench.mjs",js)],
 [ENTRY+"simulation.mjs",type("../level/simulation.mjs",js)],
 [ENTRY+"layout.mjs",type("../level/layout.mjs",js)],
 ["/adventure/ui/presentation.css",type("presentation.css",css)],
 ["/adventure/ui/cues.mjs",type("cues.mjs",js)],
]);
const protection="base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'; connect-src 'none'";
const defaultPolicy="default-src 'self'; img-src 'self' data: blob:; "+protection;
const digest=(b,encoding)=>createHash("sha256").update(b).digest(encoding);
let classroom;
export function resolvePreviewRoute(url){
 const raw=String(url??"").split("?")[0];
 if(raw==="/")return {redirect:ENTRY};
 return LOCAL.get(raw)??null;
}
async function lockedOriginal(){
 if(!classroom)classroom=(async()=>{
  const bytes=await readFile(LEGACY);
  if(digest(bytes,"hex")!==CLASSIC_RAW)throw new Error("Original ai21 app hash no longer matches");
  const scripts=Array.from(bytes.toString().matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g),m=>"'sha256-"+digest(m[1],"base64")+"'");
  if(!scripts.length)throw new Error("Original ai21 inline script missing");
  return {bytes,policy:"default-src 'self'; script-src "+scripts.join(" ")+"; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; "+protection};
 })();
 return classroom;
}
export async function readPreviewRoute(item){
 if(!item||item.redirect)return null;
 let body, policy=defaultPolicy;
 if(item.s==="preview")body=Buffer.from(decorateEntry(await readFile(LEVEL_INDEX,"utf8")));
 else if(item.s==="classic"){const pinned=await lockedOriginal();body=pinned.bytes;policy=pinned.policy;}
 else body=await readFile(new URL(item.s,import.meta.url));
 return {body,policy,contentType:item.contentType};
}
export function loopbackPreview(){
 return createServer(async (req,res)=>{
  if(req.method!=="GET"&&req.method!=="HEAD"){res.writeHead(405,{Allow:"GET, HEAD"}).end();return;}
  const item=resolvePreviewRoute(req.url);
  if(!item){res.writeHead(404).end();return;}
  if(item.redirect){res.writeHead(302,{Location:item.redirect,"Cache-Control":"no-store"}).end();return;}
  try{
   const {body,policy,contentType}=await readPreviewRoute(item);
   res.writeHead(200,{"Content-Type":contentType+"; charset=utf-8","Content-Length":body.length,
    "Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":policy,"Referrer-Policy":"no-referrer"});
   res.end(req.method==="HEAD"?undefined:body);
  }catch(e){res.writeHead(500,{"Content-Type":"text/plain; charset=utf-8"}).end("本机试件材料缺失或版本未通过核对。");console.error(e.message);}
 });
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const port=Number(process.argv[2]??0);
 if(!Number.isInteger(port)||port<0||port>65535)throw new Error("Invalid local port");
 const s=loopbackPreview();
 s.listen(port,"127.0.0.1",()=>console.log("风铃渡口本机试件 http://127.0.0.1:"+s.address().port+ENTRY));
}

