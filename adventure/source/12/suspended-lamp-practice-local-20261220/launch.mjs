// Standalone sixth-stage practice only. No public routes, new lobby link, or dependency on test fixtures.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {pathToFileURL} from "node:url";
export const HOST="127.0.0.1:41774", ENTRY="/adventure/suspended-lamp-lift/", QUERY="?stage6Practice=1", PRACTICE=ENTRY+QUERY;
const names=Object.freeze(["","practice.css","practice.mjs","core.mjs","lift-scene.mjs","view.mjs","r5-receipt.mjs","input.mjs","focus.mjs"]);
export const paths=Object.freeze(names.map(n=>ENTRY+n+QUERY));
const five="../adventure-five-journey-local-20261220/";
const pins=Object.freeze({
 launch:[five+"launch.mjs","31b73b34562c71ccb9ab495f920f2984b38d7013badc3617ca069d1d2a32943a"],
 prior:[five+"candidate-pins.json","cc96304d8bb9032d6dae6954a52a106a84ba015d69caedd7f1d7d3523d4d9f70"],
 core:["../adventure-stage6-suspended-lamp-core-20261220/suspended-lamp-lift.mjs","beb4b8f2f4ec58dccd3a159a73e9578bb988e2265ba2e0081ea08fcc146702c8"],
 scene:["../suspended-lamp-lift-canvas-20261220/lift-view.mjs","912ec622ebdf81165bb18ae2906c586046a9498ffcd29db9412017068eeb43ed"],
 view:["../suspended-lamp-lift-dom-20261220/lift-view.mjs","e3b223b8f6f2a612ecbaa85a7e9b677c65d23522e275a290d42e4b6494003bbd"],
 css:["../suspended-lamp-lift-dom-20261220/lift-view.css","bf0c9adc71014189a2149c228a8a09be75b54e4ff54ca02f55cc8dddc1f17dac"],
 authority:["../adventure-stage5-armor-authority-20261220/authority.mjs","f421baf4415461d8c4468a71882a633cdba10907b63bcd881fd09b81958c99d9"],
 kit:["../adventure-stage5-folded-armor-20261220/stage5-armor.mjs","c1e3cf54a9daeb9434953dcdabeb58f2cd9559ee90a9cb553cedb28df013b7e8"],
 origin:["../adventure-stage4-weapon-authority-20261220/authority.mjs","b7f104210358cb5435ac62100d96fd726b09cde095ea9e8384dae2cf47e6fec5"],
 input:["../adventure-stage4-input-20261220/stage4-input.mjs","7af68e47a39231e061d26e9ae6ac466544228e0ac5cbc692b4c924d35f8fa37c"],
 focus:["../adventure-stage4-focus-boundary-qa-20261220/focus-boundary.mjs","4a745382ed127f15913fc5b194bc1691b707e58bef6cf5c15db89b3dddeab72d"],
 derive:["../adventure-stage4-focus-boundary-qa-20261220/derive-input.mjs","f400e636e8212c630b09331fc4436f2d1eca0c4964f8f1d77e97a1884500780f"]
});
const neutral=Object.freeze({"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
const headers=Object.freeze({...neutral,"Referrer-Policy":"no-referrer","Cross-Origin-Resource-Policy":"same-origin",
 "Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'none'"});
const shellCSS='\nbody.sl6-practice-body{margin:0;background:#1c182c;color:#f7eee1;padding:max(.35rem,env(safe-area-inset-top,0px)) max(.35rem,env(safe-area-inset-right,0px)) max(.45rem,env(safe-area-inset-bottom,0px)) max(.35rem,env(safe-area-inset-left,0px));font:1rem/1.4 system-ui,sans-serif}#lift-practice{max-width:58rem;margin:auto}#lift-practice-label,#lift-practice-status{margin:.25rem .2rem;font-size:.85em}#lift-practice-label{color:#e0d3e9}#lift-practice-status[hidden],#lift-practice-view[hidden]{display:none!important}\n';
const at=p=>new URL(p,import.meta.url),hash=b=>createHash("sha256").update(b).digest("hex"),methods=["GET","HEAD"];
const send=(res,code,h=neutral,body)=>res.writeHead(code,h).end(body);
async function read(p,wanted){
 const s=await lstat(at(p));assert(s.isFile()&&!s.isSymbolicLink(),p);
 const raw=await readFile(at(p));if(wanted)assert.equal(hash(raw),wanted,p+" changed");return raw;
}
export async function probe(router,url,{method="GET",host=HOST}={}){
 const r={};await router({url,method,headers:{host}},{writeHead(code,headers){r.code=code;r.headers=headers;return this;},end(body){r.body=body;return this;}});
 assert(Number.isInteger(r.code),url);return r;
}
const one=(s,a)=>{const i=s.indexOf(a);assert(i>=0&&i===s.lastIndexOf(a),"Missing exact source anchor: "+a);return i;};
function swap(s,a,b){const i=one(s,a);return s.slice(0,i)+b+s.slice(i+a.length);}
function line(s,prefix){const i=one(s,prefix),j=s.indexOf("\n",i);assert(j>i);return s.slice(i,j);}
export function wireStageFiveReadOnly(a,k,o){
 assert.equal(hash(a),pins.authority[1]);assert.equal(hash(k),pins.kit[1]);assert.equal(hash(o),pins.origin[1]);
 const kit=k.slice(one(k,"export const STAGE5_ARMOR="),one(k,"const option="))
  .replace("export const STAGE5_ARMOR=","const STAGE5_ARMOR=")
  .replace("export function isStageFiveArmorRecord(","function isStageFiveArmorRecord(");
 const canonical=a.slice(one(a,"function inspect(storage){"),one(a,"export function readStageFiveAdmission("));
 assert(kit.includes(line(a,"const pos=").slice(6).replace(/;$/,"")),"R5 validator must share positive-revision check");
 const source=line(o,"export const WEAPON_ORIGIN=").replace("export const","const")+"\n"+kit+
  ["export const ARMOR_ORIGIN=","export const ARMOR_KEY=","const keys=","const res=","const serialize="].map(i=>line(a,i)).join("\n")+"\n"+canonical;
 assert(!source.includes("WEAPON_KEY")&&!source.includes("setItem")&&!source.includes("createStageFiveArmorSnapshot"));
 return source;
}
async function old(){
 await Promise.all([pins.launch,pins.prior].map(a=>read(...a)));
 const m=await import(at(pins.launch[0]));assert.equal(m.HOST,HOST);
 return m.createFiveJourneyRouter(); // ordinary mode; do not publish or chain the earlier exercise.
}
async function compose(){
 const b=Object.fromEntries(await Promise.all(Object.entries(pins).map(async ([k,a])=>[k,await read(...a)])));
 const [page,boot]=await Promise.all(["practice.html","practice.mjs"].map(p=>read(p)));
 const transformation=await import(at(pins.derive[0]));
 const view=swap(b.view.toString(),"onAction?.(a.id);","onAction?.(a.id,{keyboard:e.detail===0,wasFocused:doc.activeElement===button,originControl:button});");
 const text=[
  page,b.css.toString()+shellCSS,boot,b.core,b.scene,view,
  wireStageFiveReadOnly(b.authority.toString(),b.kit.toString(),b.origin.toString()),
  transformation.deriveKeyboardScopedInput(b.input.toString()),b.focus
 ];
 const map=new Map(paths.map((p,i)=>{
  const file=names[i],body=Buffer.from(text[i]);
  if(file.endsWith(".mjs"))assert(!/^import .*['"](?:node:|\.\.\/|data:)/m.test(body.toString()),file);
  return [p,{body,headers:{...headers,"Content-Type":(!file?"text/html":file.endsWith(".css")?"text/css":"text/javascript")+"; charset=utf-8","Content-Length":body.length}}];
 }));
 return {map,manifest:{version:1,scope:"explicit same-origin localhost basic sixth stage; no tuning, progression or reward slot",
  previousSeal:pins.prior[1],entry:PRACTICE,origin:"http://"+HOST,
  inputs:{...Object.fromEntries(Object.entries(pins).map(([k,[p]])=>[p,hash(b[k])])),"practice.html":hash(page),"practice.mjs":hash(boot)},
  responses:Object.fromEntries([...map].map(([p,r])=>[p,{bytes:r.body.length,sha256:hash(r.body)}]))}};
}
export async function computeLiftPracticeManifest(){return (await compose()).manifest;}
export async function createSuspendedLampPracticeRouter({practice=false}={}){
 assert.equal(typeof practice,"boolean");
 const base=await old();
 let map=null;
 if(practice){
  const approved=JSON.parse(await read("candidate-pins.json"));
  const actual=await compose();assert.deepEqual(actual.manifest,approved,"Stage 6 response graph differs from the sealed candidate");map=actual.map;
 }
 return async(req,res)=>{
  const raw=req.url??"",path=raw.split(/[?#]/,1)[0];
  if(path!==ENTRY.slice(0,-1)&&!path.startsWith(ENTRY))return base(req,res);
  if(req.headers?.host!==HOST||!map?.has(raw))return send(res,404);
  if(!methods.includes(req.method))return send(res,405,{...neutral,Allow:"GET, HEAD"});
  const r=map.get(raw);return send(res,200,r.headers,req.method==="HEAD"?undefined:Buffer.from(r.body));
 };
}
export async function checkLiftPractice(){
 const [earlier,off,opt]=await Promise.all([old(),createSuspendedLampPracticeRouter(),createSuspendedLampPracticeRouter({practice:true})]);
 const oldPaths=["/","/classic/","/api/room","/ws","/adventure/level/","/adventure/level/workbench.mjs",
  "/adventure/level/ordinary-pulse-owners.mjs","/adventure/progression/index.mjs","/adventure/progression/windbell-host.mjs",
  "/adventure/ridge/","/adventure/ridge/adventure-xp.mjs","/adventure/workshop/","/adventure/workshop/workshop-game.mjs",
  "/adventure/workshop/workshop.css","/adventure/dual-seal-yard/?fourJourney=1","/adventure/copper-rain-corridor/?fiveJourney=1",
  "/adventure/copper-rain-corridor/?stage5Practice=1","/ai21-render/player.mjs"];
 for(const p of oldPaths)for(const method of methods){
  const baseline=await probe(earlier,p,{method});
  assert.deepEqual(await probe(off,p,{method}),baseline,p);assert.deepEqual(await probe(opt,p,{method}),baseline,p);
  assert(!baseline.body?.includes(ENTRY),p);
 }
 for(const p of paths){
  const a=await probe(opt,p),b=await probe(opt,p,{method:"HEAD"});
  assert.equal(a.code,200,p);assert.equal(b.code,200,p);assert.equal(b.body,undefined,p);
  assert.deepEqual(a.headers,b.headers,p);assert.equal(a.body.length,a.headers["Content-Length"],p);
  for(const m of methods){
   assert.equal((await probe(off,p,{method:m})).code,404,p);
   assert.equal((await probe(opt,p,{method:m,host:"localhost:41774"})).code,404,p);
   assert.equal((await probe(opt,p,{method:m,host:"pet-fighters-test.app.workbuddy.host"})).code,404,p);
   assert.equal((await probe(opt,p.split("?",1)[0],{method:m})).code,404,p);
  }
  for(const variant of [p+"&stage6Practice=1",p.replace("=1","=%31"),p.replace("=1","=0"),p+"&sharecode=not-a-route"])
   assert.equal((await probe(opt,variant)).code,404,variant);
  assert.equal((await probe(opt,p,{method:"POST"})).code,405,p);
 }
 return {status:"SEALED_SUSPENDED_LAMP_PRACTICE_PREFLIGHT",preservedOldGetHead:oldPaths.length*4,privatePaths:paths.length,
  sealSHA:hash(await read("candidate-pins.json")),browserOpened:false,listenerOpened:false,published:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [flag="--check",...rest]=process.argv.slice(2);assert(!rest.length);
  if(flag==="--manifest-draft")console.log(JSON.stringify(await computeLiftPracticeManifest(),null,2));
  else if(flag==="--check")console.log(JSON.stringify(await checkLiftPractice(),null,2));
  else{
   assert.equal(flag,"--stage6-practice","Only --check or explicit localhost --stage6-practice");
   const handler=await createSuspendedLampPracticeRouter({practice:true});
   const server=createServer((req,res)=>handler(req,res).catch(e=>{if(!res.headersSent)res.writeHead(500,neutral);res.end();console.error(e.message);}));
   await new Promise((ok,no)=>{server.once("error",no);server.listen(41774,"127.0.0.1",ok);});
   console.log("仅本机第六关练习 http://"+HOST+PRACTICE+"#role=0");
  }
 }catch(e){console.error(e.code==="EADDRINUSE"?"HOLD: 本机端口已占用，不替换。":"HOLD: "+e.message);process.exitCode=2;}
}
