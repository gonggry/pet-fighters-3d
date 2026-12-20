// Local Stage 5 practice only; preceding routes always delegate to the sealed ordinary frontend.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {pathToFileURL} from "node:url";
import {composePractice} from "./wire-browser.mjs";
export const HOST="127.0.0.1:41774", ENTRY="/adventure/copper-rain-corridor/", QUERY="?stage5Practice=1";
export const PRACTICE=ENTRY+QUERY;
export const paths=Object.freeze(["","practice.css","practice.mjs","authority.mjs","core.mjs","folded-rib-armor.mjs",
 "stage4-receipt.mjs","stage4-weapon.mjs","input.mjs","focus.mjs","impact.mjs","rain-scene.mjs","view.mjs"].map(p=>ENTRY+p+QUERY));
const base="../adventure-four-journey-local-20261220/";
const priorPins=Object.freeze({
 [base+"launch.mjs"]:"f2bfd1953616865ac25198ef9fa17b6af943b5733626003db5e50c54c4ad915f",
 [base+"candidate-pins.json"]:"c051d8997dbf0c53c657847094b4518d55ab2e66d451506cdbe4e033a05c5ac4"
});
const neutral=Object.freeze({"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
const safety=Object.freeze({...neutral,"Referrer-Policy":"no-referrer","Cross-Origin-Resource-Policy":"same-origin",
 "Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'none'"});
const methods=["GET","HEAD"];
const at=p=>new URL(p,import.meta.url),sha=b=>createHash("sha256").update(b).digest("hex");
const reply=(res,status,headers=neutral,body)=>res.writeHead(status,headers).end(body);
export async function probe(handler,url,{method="GET",host=HOST}={}){
 const r={};await handler({url,method,headers:{host}},{writeHead(code,headers){r.code=code;r.headers=headers;return this;},end(body){r.body=body;return this;}});
 assert(Number.isInteger(r.code),url);return r;
}
async function read(p){
 const st=await lstat(at(p));assert(st.isFile()&&!st.isSymbolicLink(),"Expected regular file "+p);
 const b=await readFile(at(p));if(priorPins[p])assert.equal(sha(b),priorPins[p],"Prior candidate changed: "+p);return b;
}
async function prior(){
 await Promise.all(Object.keys(priorPins).map(read));
 const m=await import(at(base+"launch.mjs"));assert.equal(m.HOST,HOST);
 return m.createFourJourneyRouter(); // ordinary flag-off routes only; no fifth or fourth link.
}
async function compose(){
 const raw=await composePractice({query:QUERY});
 assert.equal(raw.assets.size,paths.length);
 const map=new Map(),responses={};
 for(const location of paths){
  const file=location.slice(ENTRY.length,-QUERY.length),body=raw.assets.get(file);
  assert(Buffer.isBuffer(body)&&body.length>0,location);
  const type=file.endsWith(".mjs")?"text/javascript":file.endsWith(".css")?"text/css":"text/html";
  map.set(location,{body,headers:{...safety,"Content-Type":type+"; charset=utf-8","Content-Length":body.length}});
  responses[location]={bytes:body.length,sha256:sha(body)};
 }
 return {map,manifest:{version:1,scope:"stage five dedicated loopback opt-in; no fourth/fifth link from preceding game; not published",
  exactHost:HOST,entry:PRACTICE,priorPins,inputs:raw.inputs,portableCoreSHA:raw.portableCoreSHA,responses}};
}
export async function computeRainPracticeManifest(){return (await compose()).manifest;}
export async function createCopperRainPracticeRouter({practice=false}={}){
 assert.equal(typeof practice,"boolean");
 const old=await prior();
 let assets=null;
 if(practice){
  let manifest=null;
  try{manifest=JSON.parse(await read("candidate-pins.json"));}catch(e){if(e.code!=="ENOENT")throw e;}
  if(manifest){
   const exact=await compose();assert.deepEqual(exact.manifest,manifest,"Unapproved fifth-stage response graph");
   assets=exact.map;
  }
 }
 return async (req,res)=>{
  const raw=req.url??"",path=raw.split(/[?#]/,1)[0];
  if(path!==ENTRY.slice(0,-1)&&!path.startsWith(ENTRY))return old(req,res);
  if(req.headers?.host!==HOST||!assets?.has(raw))return reply(res,404);
  if(!methods.includes(req.method))return reply(res,405,{...neutral,Allow:"GET, HEAD"});
  const row=assets.get(raw);return reply(res,200,row.headers,req.method==="HEAD"?undefined:Buffer.from(row.body));
 };
}
export async function checkRainPractice(){
 const [old,off,opt]=await Promise.all([prior(),createCopperRainPracticeRouter(),createCopperRainPracticeRouter({practice:true})]);
 const unchanged=["/","/classic/","/api/room","/ws","/adventure/level/","/adventure/level/workbench.mjs",
  "/adventure/level/ordinary-pulse-owners.mjs","/adventure/progression/index.mjs","/adventure/progression/windbell-host.mjs",
  "/adventure/ridge/","/adventure/ridge/adventure-xp.mjs","/adventure/workshop/","/adventure/workshop/workshop-game.mjs",
  "/adventure/workshop/workshop.css","/adventure/dual-seal-yard/?fourJourney=1","/adventure/dual-seal-yard/?stage4Practice=1"];
 for(const path of unchanged)for(const method of methods){
  const target=await probe(old,path,{method});assert.deepEqual(await probe(off,path,{method}),target,path);
  assert.deepEqual(await probe(opt,path,{method}),target,path);
  assert(!target.body?.includes(ENTRY),"Earlier public response cannot refer to fifth practice.");
 }
 const enabled=(await probe(opt,PRACTICE)).code===200;
 for(const path of paths){
  for(const method of methods){
   assert.equal((await probe(off,path,{method})).code,404,path);
   assert.equal((await probe(opt,path.split("?")[0],{method})).code,404,path);
   const row=await probe(opt,path,{method});
   assert.equal(row.code,enabled?200:404,path);
   if(enabled){
    if(method==="GET")assert.equal(row.body.length,row.headers["Content-Length"],path);
    else assert.equal(row.body,undefined,path);
   }
  }
  for(const unallowed of [path+"&stage5Practice=1",path+"&other=1",path.replace("=1","=%31"),path.replace("=1","=0"),path+"#role=0"])
   assert.equal((await probe(opt,unallowed)).code,404,unallowed);
  assert.equal((await probe(opt,path,{host:"localhost:41774"})).code,404);
  assert.equal((await probe(opt,path,{host:"127.0.0.1:41775"})).code,404);
  assert.equal((await probe(opt,path,{method:"POST"})).code,enabled?405:404);
 }
 for(const p of [ENTRY.slice(0,-1),ENTRY+"not-approved.mjs"+QUERY])assert.equal((await probe(opt,p)).code,404);
 return {status:enabled?"SEALED_RAIN_PRACTICE_PREFLIGHT":"HOLD_RAIN_PRACTICE_UNSEALED_CORE",
  preservedOldGetHead:unchanged.length*4,privatePaths:paths.length,enabled,
  browserOpened:false,listenerOpened:false,published:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [action="--check",...args]=process.argv.slice(2);assert.equal(args.length,0);
  if(action==="--check")console.log(JSON.stringify(await checkRainPractice(),null,2));
  else if(action==="--manifest-draft")console.log(JSON.stringify(await computeRainPracticeManifest(),null,2));
  else{
   assert.equal(action,"--stage5-practice","Only --check or explicit sealed localhost --stage5-practice");
   const app=await createCopperRainPracticeRouter({practice:true});
   assert.equal((await probe(app,PRACTICE)).code,200,"HOLD: no sealed fifth-stage candidate; no listener opened");
   const server=createServer((req,res)=>app(req,res).catch(e=>{
    if(!res.headersSent)res.writeHead(500,neutral);res.end();console.error(e.message);
   }));
   await new Promise((ok,no)=>{server.once("error",no);server.listen(41774,"127.0.0.1",ok);});
   console.log("本机第五关独立内测 http://"+HOST+PRACTICE+"#role=0");
  }
 }catch(e){console.error(e.code==="EADDRINUSE"?"HOLD: 本机端口已占用，不替换。":"HOLD: "+e.message);process.exitCode=2;}
}
