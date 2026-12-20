// Independently opted-in sixth-stage tuning practice. Baseline 603d89 and all earlier routes stay intact.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {pathToFileURL} from "node:url";
export const HOST="127.0.0.1:41774", ENTRY="/adventure/suspended-lamp-lift/", QUERY="?stage6Tuning=1";
export const PRACTICE=ENTRY+QUERY;
const previousQuery="?stage6Practice=1", base="../suspended-lamp-practice-local-20261220/";
const locator=Object.freeze(["","practice.css","practice.mjs","core.mjs","lift-scene.mjs","view.mjs","r5-receipt.mjs","input.mjs",
 "focus.mjs","r4-receipt.mjs","r4-weapon.mjs","tuning-kit.mjs","authority.mjs","runtime-port.mjs","facade.mjs","tuning-view.mjs"]);
export const paths=Object.freeze(locator.map(p=>ENTRY+p+QUERY));
const pins=Object.freeze({
 parent:[base+"launch.mjs","771be257b67d36d6f2d64b23137d226e857873e969f9d487fdcd6f80ad85f355"],
 parentSeal:[base+"candidate-pins.json","603d89a067146ef0db22518270e4b1838f75473caa51ee13448bc09bb11fb47e"],
 old4:["../adventure-stage4-weapon-authority-20261220/authority.mjs","b7f104210358cb5435ac62100d96fd726b09cde095ea9e8384dae2cf47e6fec5"],
 old5:["../adventure-stage5-armor-authority-20261220/authority.mjs","f421baf4415461d8c4468a71882a633cdba10907b63bcd881fd09b81958c99d9"],
 kit4:["../adventure-stage4-weapon-kit-20261220/stage4-weapon.mjs","e38669ad5644b3310d2c9191a06fcf83005e5bfe7b2b044200a032e3a088a16e"],
 core:["../adventure-stage6-lift-tuning-core-20261220/candidate.mjs","4c40fc5256b1e8c73ea30ecc5e965f0fe9b8f52cbadd08ce4c312dd29279cf81"],
 coreSeal:["../adventure-stage6-lift-tuning-core-20261220/candidate-pins.json","6a259ef36d3e15ef46cdd16d4a689c451cfa40cf45685bccc55508e927a56608"],
 tuning:["../adventure-stage6-return-joint-tuning-20261220/tuning.mjs","7419965e70d42a2852d6b5b8e61faab235037231b227e9024198939a6296c695"],
 authority:["../adventure-stage6-tuning-authority-20261220/authority.mjs","6fd4af80753af69827306e335498d4433916858ff50ebd4685118c6627127d65"],
 facade:["../adventure-stage6-tuning-ui-facade-20261220/facade.mjs","ae2ebc5e4bbf665d64352e66dc23ca3f7537f2a38fb1131e87f6d57becdbaa47"],
 tuningView:["../suspended-lamp-tuning-ui-draft-20261220/tuning-view.mjs","e6cbff6d4057d4046e8cb7388a9802a2301ece36a4fa54103abbf44243870334"],
 tuningCSS:["../suspended-lamp-tuning-ui-draft-20261220/tuning-view.css","7cf364712c7621024309852b2a8f91f296887826d2a8057336b980649dd96d0f"],
 art:["../suspended-lamp-lift-ready-mark-20261220/lift-scene.mjs","5a211f3197822d89e2e55a69f486407b8763636839f62d677e758771f1af1070"]
});
const expectedCore="ae94a0c601da2b07e30dc8d99ed9f8490065a01e931ea3761709e13db4ef590a";
const neutral=Object.freeze({"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
const at=p=>new URL(p,import.meta.url),sha=b=>createHash("sha256").update(b).digest("hex"),methods=["GET","HEAD"];
const sig=b=>({bytes:b.length,sha256:sha(b)});
const reply=(res,n,header=neutral,b)=>res.writeHead(n,header).end(b);
const url=p=>JSON.stringify("./"+p+QUERY);
function one(s,x){const i=s.indexOf(x);assert(i>=0&&i===s.lastIndexOf(x),"Drift in exact anchor: "+x);return i;}
function swap(s,a,b){const i=one(s,a);return s.slice(0,i)+b+s.slice(i+a.length);}
function line(s,key){const i=one(s,key),j=s.indexOf("\n",i);assert(j>i);return s.slice(i,j);}
async function read(p,want){
 const r=await lstat(at(p));assert(r.isFile()&&!r.isSymbolicLink(),p);
 const b=await readFile(at(p));if(want)assert.equal(sha(b),want,p+" drifted");return b;
}
export async function probe(app,u,{method="GET",host=HOST}={}){
 const r={};await app({url:u,method,headers:{host}},{writeHead(code,h){r.code=code;r.headers=h;return this;},end(body){r.body=body;return this;}});
 assert(Number.isInteger(r.code),u);return r;
}
async function parent(opt){
 await Promise.all([pins.parent,pins.parentSeal].map(v=>read(...v)));
 const m=await import(at(pins.parent[0]));
 assert.equal(m.HOST,HOST);assert.equal(m.ENTRY,ENTRY);assert.equal(m.QUERY,previousQuery);
 return m.createSuspendedLampPracticeRouter({practice:opt});
}
function readR4(s){
 const actual=s.slice(one(s,"function inspect(storage){"),one(s,"// Host injection only."));
 assert(!/setItem|removeItem/.test(actual));
 return "import {isStageFourWeaponRecord} from "+url("r4-weapon.mjs")+";\n"+
  ["WEAPON_ORIGIN","WEAPON_KEY","WEAPON_LOCK","LEGACY_RIDGE_KEY","LEGACY_WORKSHOP_KEY"].map(a=>line(s,"export const "+a+"=")).join("\n")+"\n"+
  ["const ownedHashFields=","const reply=","const owned=","const canonical="].map(a=>line(s,a)).join("\n")+"\n"+actual;
}
async function compose(){
 const inputs=Object.fromEntries(await Promise.all(Object.entries(pins).map(async ([k,args])=>[k,await read(...args)])));
 const [source,old,cc]=await Promise.all([read("practice.mjs"),parent(true),import(at(pins.core[0]))]);
 const manifest=JSON.parse(inputs.parentSeal);
 const {source:combat,manifest:built}=await cc.buildSuspendedLampTuningDraft();
 assert.deepEqual(built,JSON.parse(inputs.coreSeal));assert.equal(sha(combat),expectedCore);
 const carried={};
 for(const key of ["","practice.css","view.mjs","r5-receipt.mjs","input.mjs","focus.mjs"]){
  const p=ENTRY+key+previousQuery,r=await probe(old,p);assert.equal(r.code,200,p);
  assert.deepEqual(sig(r.body),manifest.responses[p],p);carried[key]=r;
 }
 const page=swap(carried[""].body.toString().replaceAll(previousQuery,QUERY),"本机单人练习 · 未发布","本机调校试验 · 未发布");
 const css=carried["practice.css"].body.toString()+"\n"+inputs.tuningCSS.toString()+"\n.sl6-tune-mount:has(.st6-tuning:not([hidden])){margin-block:.25rem}\n";
 let view=carried["view.mjs"].body.toString();
 view=swap(view,'replay:finish?option("replay",phase==="clear"?"再打一局":"重试本关"):null,',
  'replay:finish&&s.canReplay===true?option("replay",phase==="clear"?"再打一局":"重试本关"):null,');
 view=swap(view,'prepare:finish?option("prepare","返回关前"):null,','prepare:finish&&s.canPrepare===true?option("prepare","返回关前"):null,');
 let authority=inputs.authority.toString();
 authority=swap(authority,"'../adventure-stage5-armor-authority-20261220/authority.mjs'",url("r5-receipt.mjs"));
 authority=swap(authority,"'../adventure-stage4-weapon-authority-20261220/authority.mjs'",url("r4-receipt.mjs"));
 authority=swap(authority,"'../adventure-stage6-return-joint-tuning-20261220/tuning.mjs'",url("tuning-kit.mjs"));
 authority=swap(authority,"'./runtime-port.mjs'",url("runtime-port.mjs"));
 const tuning=swap(inputs.tuning.toString(),'"../adventure-stage4-weapon-kit-20261220/stage4-weapon.mjs"',url("r4-weapon.mjs"));
 const runtime="import {SUSPENDED_LAMP_LIFT,createSuspendedLampLiftFactory,isSuspendedLampLiftRun} from "+url("core.mjs")+";\n"+
  "import {resolveStageSixTuning} from "+url("tuning-kit.mjs")+";\n"+
  "export const B=SUSPENDED_LAMP_LIFT,isRun=isSuspendedLampLiftRun,createRun=createSuspendedLampLiftFactory({resolveTuning:resolveStageSixTuning});\n";
 const r5=carried["r5-receipt.mjs"].body.toString()+"\n"+line(inputs.old5.toString(),"export const ARMOR_LOCK=")+"\n";
 const content=[page,css,source,combat,inputs.art,view,r5,carried["input.mjs"].body,carried["focus.mjs"].body,
  readR4(inputs.old4.toString()),inputs.kit4,tuning,authority,runtime,inputs.facade,inputs.tuningView];
 const map=new Map(paths.map((p,i)=>{
  const body=Buffer.from(content[i]),k=locator[i];assert(body.length>0,p);
  if(k.endsWith(".mjs"))assert(!/^import .*['"](?:node:|\.\.\/|data:)/m.test(body.toString()),p);
  const canonical=carried[""].headers;
  const type=k.endsWith(".mjs")?"text/javascript":k.endsWith(".css")?"text/css":"text/html";
  return [p,{body,headers:{...canonical,"Content-Type":type+"; charset=utf-8","Content-Length":body.length}}];
 }));
 return {map,manifest:{version:1,scope:"fixed loopback isolated sixth-stage tuning; not linked or published",entry:PRACTICE,
  priorPractice:pins.parentSeal[1],corePortable:expectedCore,
  inputs:{...Object.fromEntries(Object.entries(pins).map(([k,[name]])=>[name,sha(inputs[k])])),"practice.mjs":sha(source)},
  priorResponses:Object.fromEntries(Object.entries(carried).map(([k,r])=>[ENTRY+k+previousQuery,sig(r.body)])),
  responses:Object.fromEntries([...map].map(([name,row])=>[name,sig(row.body)]))}};
}
export async function computeTuningPracticeManifest(){return (await compose()).manifest;}
export async function createSuspendedLampTuningPracticeRouter({practice=false}={}){
 assert.equal(typeof practice,"boolean");
 const old=await parent(false);let staged=null;
 if(practice){
  const expected=JSON.parse(await read("candidate-pins.json"));
  staged=await compose();assert.deepEqual(staged.manifest,expected,"Unexpected isolated tuning assets");
 }
 return async(req,res)=>{
  const raw=req.url??"",p=raw.split(/[?#]/,1)[0];
  if(p!==ENTRY.slice(0,-1)&&!p.startsWith(ENTRY))return old(req,res);
  if(req.headers?.host!==HOST||!staged?.map.has(raw))return reply(res,404);
  if(!methods.includes(req.method))return reply(res,405,{...neutral,Allow:"GET, HEAD"});
  const r=staged.map.get(raw);return reply(res,200,r.headers,req.method==="HEAD"?undefined:Buffer.from(r.body));
 };
}
export async function checkTuningPractice(){
 const [base,off,on,oldOn]=await Promise.all([parent(false),createSuspendedLampTuningPracticeRouter(),
  createSuspendedLampTuningPracticeRouter({practice:true}),parent(true)]);
 const protectedRoutes=["/","/classic/","/api/room","/ws","/adventure/level/","/adventure/level/workbench.mjs",
  "/adventure/progression/index.mjs","/adventure/progression/windbell-host.mjs","/adventure/ridge/","/adventure/ridge/adventure-xp.mjs",
  "/adventure/workshop/","/adventure/workshop/workshop-game.mjs","/adventure/workshop/workshop.css",
  "/adventure/dual-seal-yard/?fourJourney=1","/adventure/copper-rain-corridor/?fiveJourney=1",
  "/adventure/copper-rain-corridor/?stage5Practice=1","/ai21-render/player.mjs"];
 for(const u of protectedRoutes)for(const method of methods){
  const old=await probe(base,u,{method});assert.deepEqual(await probe(off,u,{method}),old,u);
  assert.deepEqual(await probe(on,u,{method}),old,u);assert(!old.body?.includes(QUERY),u);
 }
 const pinnedParent=JSON.parse(await read(...pins.parentSeal));
 for(const [u,w] of Object.entries(pinnedParent.responses)){
  const r=await probe(oldOn,u);assert.equal(r.code,200,u);assert.deepEqual(sig(r.body),w,u);
  for(const method of methods)assert.equal((await probe(on,u,{method})).code,404,u);
 }
 for(const p of paths){
  const a=await probe(on,p),b=await probe(on,p,{method:"HEAD"});assert.equal(a.code,200,p);assert.equal(b.code,200,p);
  assert.deepEqual(a.headers,b.headers,p);assert.equal(a.headers["Content-Length"],a.body.length,p);assert.equal(b.body,undefined,p);
  for(const u of [p.split("?",1)[0],p+"&stage6Tuning=1",p.replace("=1","=%31"),p+"&sharecode=bad"])
   assert.equal((await probe(on,u)).code,404,u);
  for(const method of methods){
   assert.equal((await probe(off,p,{method})).code,404,p);
   assert.equal((await probe(on,p,{method,host:"localhost:41774"})).code,404,p);
   assert.equal((await probe(on,p,{method,host:"pet-fighters-test.app.workbuddy.host"})).code,404,p);
  }
  assert.equal((await probe(on,p,{method:"POST"})).code,405,p);
 }
 return {status:"SEALED_SUSPENDED_LAMP_TUNING_PREFLIGHT",oldGetHead:protectedRoutes.length*4,originalSixQualified:9,
  privatePaths:paths.length,sealSHA:sha(await read("candidate-pins.json")),browserOpened:false,listenerOpened:false,published:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [flag="--check",...extra]=process.argv.slice(2);assert(!extra.length);
  if(flag==="--manifest-draft")console.log(JSON.stringify(await computeTuningPracticeManifest(),null,2));
  else if(flag==="--check")console.log(JSON.stringify(await checkTuningPractice(),null,2));
  else{
   assert.equal(flag,"--stage6-tuning","Only --check or explicit localhost --stage6-tuning");
   const app=await createSuspendedLampTuningPracticeRouter({practice:true});
   const server=createServer((req,res)=>app(req,res).catch(e=>{if(!res.headersSent)res.writeHead(500,neutral);res.end();console.error(e.message);}));
   await new Promise((ok,no)=>{server.once("error",no);server.listen(41774,"127.0.0.1",ok);});
   console.log("仅本机调校内测 http://"+HOST+PRACTICE+"#role=0");
  }
 }catch(e){console.error(e.code==="EADDRINUSE"?"HOLD: 本机端口已占用，不替换。":"HOLD: "+e.message);process.exitCode=2;}
}
