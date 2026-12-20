// CSS-only addendum to a sealed private loopback candidate. No default listener.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {pathToFileURL} from "node:url";
const prior="../double-stamp-practice-local-20261220/";
const locks=Object.freeze({
 [prior+"launch.mjs"]:"3ddff3217703fbf94814db466148264e49424b630f4242c6b2599f6446ef2168",
 [prior+"candidate-pins.json"]:"72ca8f4ea7fe2a969378c0e994b67997d5200fb97da6db762999da0e558a208f"
});
export const HOST="127.0.0.1:41774",ENTRY="/adventure/dual-seal-yard/",QUERY="?stage4Practice=1",PRACTICE=ENTRY+QUERY;
export const CSS=ENTRY+"practice.css"+QUERY;
const originalCSS={bytes:4939,sha256:"e195dd246a9c4638026b32c3135d11bc1bd53204f2aad386d8405ee7d3d4f39c"};
const noStore={"Cache-Control":"no-store"};
const sha=b=>createHash("sha256").update(b).digest("hex"),stamp=b=>({bytes:b.length,sha256:sha(b)});
const at=p=>new URL(p,import.meta.url);
async function read(p){const u=at(p),s=await lstat(u);assert(s.isFile()&&!s.isSymbolicLink(),p);
 const b=await readFile(u);if(locks[p])assert.equal(sha(b),locks[p],p);return b;}
async function baseApi(){await Promise.all(Object.keys(locks).map(read));const b=await import(at(prior+"launch.mjs"));assert.equal(b.PRACTICE,PRACTICE);return b;}
export async function probe(router,path,{method="GET",host=HOST}={}){
 const out={};await router({url:path,method,headers:{host}}, {writeHead(code,headers){out.code=code;out.headers=headers;return this;},end(body){out.body=body;return this;}});
 assert(Number.isInteger(out.code),path);return out;
}
async function compose(base){
 const [a,h,delta]=await Promise.all([probe(base,CSS),probe(base,CSS,{method:"HEAD"}),read("steady-cue.css")]);
 assert.equal(a.code,200);assert.equal(h.code,200);assert.equal(h.body,undefined);assert.deepEqual(h.headers,a.headers);
 assert.deepEqual(stamp(a.body),originalCSS);
 const body=Buffer.concat([a.body,Buffer.from("\n"),delta]);
 assert.equal(body.subarray(0,a.body.length).compare(a.body),0,"Old CSS must be exact prefix");
 const headers={...a.headers,"Content-Length":body.length};
 return {body,headers,manifest:{version:1,scope:"private practice fixed two-line cue and reserved status in narrow view; CSS only",
  inputPins:locks,cssPath:CSS,unchangedPrefix:originalCSS,delta:stamp(delta),after:stamp(body)}};
}
export async function computeManifest(){const api=await baseApi();return (await compose(await api.createStage4PracticeRouter({practice:true}))).manifest;}
export async function createStage4SteadyCueRouter({practice=false}={}){
 assert.equal(typeof practice,"boolean");const api=await baseApi(),base=await api.createStage4PracticeRouter({practice});
 if(!practice)return base;
 const [next,sealed]=await Promise.all([compose(base),read("candidate-pins.json")]);assert.deepEqual(next.manifest,JSON.parse(sealed));
 return async(req,res)=>{
  if(req.headers?.host!==HOST||req.url!==CSS||!["GET","HEAD"].includes(req.method))return base(req,res);
  res.writeHead(200,next.headers).end(req.method==="HEAD"?undefined:Buffer.from(next.body));
 };
}
export async function checkSteady(){
 const api=await baseApi();const [b,off,on,priorOff]=await Promise.all([
  api.createStage4PracticeRouter({practice:true}),createStage4SteadyCueRouter(),createStage4SteadyCueRouter({practice:true}),api.createStage4PracticeRouter()]);
 const paths=new Set([...api.files,"/","/classic/","/adventure/level/","/adventure/ridge/","/adventure/workshop/",
  "/adventure/level/workbench.mjs","/adventure/progression/index.mjs","/adventure/progression/windbell-host.mjs", "/api/room","/ws"]);
 let untouched=0;
 for(const path of paths)for(const method of ["GET","HEAD"]){
  const [before,after,without,expectedOff]=await Promise.all([probe(b,path,{method}),probe(on,path,{method}),probe(off,path,{method}),probe(priorOff,path,{method})]);
  assert.deepEqual(without,expectedOff,path);
  if(path!==CSS){assert.deepEqual(after,before,path);untouched++;}
  else{
   assert.equal(after.code,200);const {['Content-Length']:length,...afterHeaders}=after.headers;
   const {['Content-Length']:_old,...beforeHeaders}=before.headers;assert.deepEqual(afterHeaders,beforeHeaders);
   if(method==="GET"){
    assert.equal(after.body.length,length);
    assert.equal(after.body.subarray(0,before.body.length).compare(before.body),0);
   }else assert.equal(after.body,undefined);
  }
 }
 for(const test of [[CSS.split("?")[0],{}],[CSS+"&stage4Practice=1",{}],[CSS,{host:"localhost:41774"}],[CSS,{method:"POST"}]]){
  assert.deepEqual(await probe(on,test[0],test[1]),await probe(b,test[0],test[1]));
 }
 return {status:"SEALED_CSS_ONLY_PREFLIGHT",untouchedGetHead:untouched,changedRoutes:1,sealSHA:sha(await read("candidate-pins.json")),browserOpened:false,listenerOpened:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [mode="--check",...rest]=process.argv.slice(2);assert(!rest.length);
  if(mode==="--manifest-draft")console.log(JSON.stringify(await computeManifest(),null,2));
  else if(mode==="--check")console.log(JSON.stringify(await checkSteady(),null,2));
  else{
   assert.equal(mode,"--stage4-practice-steady","Only --check or --stage4-practice-steady");
   const handler=await createStage4SteadyCueRouter({practice:true});
   const server=createServer((req,res)=>handler(req,res).catch(e=>{if(!res.headersSent)res.writeHead(500,noStore);res.end();console.error(e.message);}));
   await new Promise((ok,fail)=>{server.once("error",fail);server.listen(41774,"127.0.0.1",ok);});
   console.log("仅本机专用练习（提示定高） http://"+HOST+PRACTICE);
  }
 }catch(e){console.error(e.code==="EADDRINUSE"?"HOLD: 端口在用，未替换。":"HOLD: "+e.message);process.exitCode=2;}
}
