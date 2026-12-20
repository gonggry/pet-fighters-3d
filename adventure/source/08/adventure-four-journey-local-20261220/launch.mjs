// Independent loopback campaign handoff; default remains the ordinary sealed three-stage application.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {pathToFileURL} from "node:url";
import {LOCAL_ORIGIN,YARD_ENTRY,YARD_QUERY} from "./yard-entry.mjs";
export {YARD_ENTRY,YARD_QUERY};
export const HOST=new URL(LOCAL_ORIGIN).host,WORKSHOP="/adventure/workshop/",WORKSHOP_GAME=WORKSHOP+"workshop-game.mjs";
export const HANDOFF=WORKSHOP+"yard-link-internal.mjs"+YARD_QUERY;
export const PRIVATE_YARD=YARD_ENTRY+YARD_QUERY;
const b="../adventure-ordinary-host-durable-20261220/",s="../double-stamp-practice-steady-cue-20261220/",original="../double-stamp-practice-local-20261220/";
const locks=Object.freeze({
 [b+"launch.mjs"]:"421f3695ed4b29aa9002d3c8fbc53a43b28010c852531c515b6714cd27ee993d",
 [b+"candidate-pins.json"]:"7a9f6a98e5e716498d2718aeb796f485a192faa093309e7b61a1e088db129fee",
 [s+"launch.mjs"]:"396e0527e70dee3e6f314c124e930bc1e7c7862cf3230b8a99105bd83753ee8a",
 [s+"candidate-pins.json"]:"34694b26b4d0eb35495d9360dc38b3bdf1ab35652b631ced6abab4979121c1d1",
 [original+"candidate-pins.json"]:"72ca8f4ea7fe2a969378c0e994b67997d5200fb97da6db762999da0e558a208f"
});
export const yardPaths=Object.freeze(["","practice.css","practice.mjs","authority.mjs","dual-seal-yard.mjs","weapon.mjs","input.mjs","scene.mjs","view.mjs"].map(n=>YARD_ENTRY+n+YARD_QUERY));
const noStore={"Cache-Control":"no-store"};
const at=p=>new URL(p,import.meta.url),sha=b=>createHash("sha256").update(b).digest("hex");
const bytes=row=>({bytes:row.body.length,sha256:sha(row.body)});
const exactWorkshop={bytes:11950,sha256:"0fadfa039181246b9848ef522b5c72fe11bc387b4736cb00f3696617efc1eae2"};
const methods=["GET","HEAD"];
const respond=(res,code,headers=noStore,body)=>{res.writeHead(code,headers).end(body);};
const originalQuery="?stage4Practice=1";
async function read(p){const u=at(p),st=await lstat(u);assert(st.isFile()&&!st.isSymbolicLink(),p);
 const raw=await readFile(u);if(locks[p])assert.equal(sha(raw),locks[p],"Input seal moved: "+p);return raw;}
function swap(source,a,z){const i=source.indexOf(a);assert(i>=0&&i===source.lastIndexOf(a),"Handoff anchor moved: "+a);return source.slice(0,i)+z+source.slice(i+a.length);}
function patch(row,text){const body=Buffer.from(text);return {body,headers:{...row.headers,"Content-Length":body.length}};}
export async function probe(app,path,{method="GET",host=HOST}={}){
 const row={};await app({url:path,method,headers:{host}},{writeHead(code,headers){row.code=code;row.headers=headers;return this;},end(body){row.body=body;return this;}});
 assert(Number.isInteger(row.code),path);return row;
}
async function base(){await Promise.all([b+"launch.mjs",b+"candidate-pins.json"].map(read));return (await import(at(b+"launch.mjs"))).createIntegratedAdventure();}

const WORKSHOP_CSS=WORKSHOP+"workshop.css";
const expectedWorkshopCSS={bytes:889,sha256:"6e4cdc382172d345852a23b2cd722e583cb11fa9a18d53f2c1b43cc4bfd6414f"};
const ownStyle=`\n#workshop-yard-next{display:flex;justify-content:flex-end;margin:.35rem 0}#enter-dual-seal-yard{display:inline-flex;min-height:44px;align-items:center;padding:.3rem .75rem;border-radius:.5rem;border:1px solid #ffe6a0;background:#ffe6a0;color:#35261e;font-weight:700;text-decoration:none}#enter-dual-seal-yard:focus-visible{outline:2px solid #fff4cb;outline-offset:3px}\n`;
function spliceWorkshop(before){
 assert.deepEqual(bytes(before),exactWorkshop);
 let text=`import {mountYardContinuation,readYardContinuation} from "./yard-link-internal.mjs${YARD_QUERY}";\n`+before.body.toString();
 text=swap(text,' const savedGate=()=>readWorkshopGate(source).allowed;',[
  ' const savedGate=()=>readWorkshopGate(source).allowed;',
  ' let yardClearAttempt=null;',
  ' const yardMount=retry.ownerDocument.createElement("div");yardMount.id="workshop-yard-next";retry.parentElement.after(yardMount);',
  ' const yardNext=mountYardContinuation(yardMount,{read:()=>readYardContinuation({source,mode,pending,roleId,',
  '  endedLegitimately:yardClearAttempt===run.attempt,readWorkshopGate,readWorkshopMaterial}),notice:t=>show(t,true)});',
  ' addEventListener("pageshow",e=>{if(e.persisted)yardNext.refresh();});'
 ].join('\n'));
 text=swap(text,'  dirty=true;\n }\n function refresh(){','  if(next!=="ended")yardClearAttempt=null;\n  yardNext.refresh();\n  dirty=true;\n }\n function refresh(){');
 text=swap(text,'   pending=false;put(retry,"重新开始");','   pending=false;yardClearAttempt=run.snapshot().phase==="cleared"?run.attempt:null;put(retry,"重新开始");');
 text=swap(text,'   pending=true;put(retry,"重试保存");','   pending=true;yardClearAttempt=null;put(retry,"重试保存");');
 text=swap(text,'  dirty=true;\n }\n retry.addEventListener','  yardNext.refresh();\n  dirty=true;\n }\n retry.addEventListener');
 text=swap(text,'     else if(f.phase==="cleared")show(readWorkshopMaterial(source.getStorage).owned?"通关，已持有回响齿片。":"已通关。",true);',
  '     else if(f.phase==="cleared"){show(readWorkshopMaterial(source.getStorage).owned?"通关，已持有回响齿片。":"已通关。",true);yardClearAttempt=run.attempt;yardNext.refresh();}');
 return patch(before,text);
}
function spliceYard(path,before){
 let text=before.body.toString();
 const needsRef=[PRIVATE_YARD,...["practice.mjs","authority.mjs","dual-seal-yard.mjs"].map(p=>YARD_ENTRY+p+YARD_QUERY)].includes(path);
 if(needsRef){assert(text.includes(originalQuery),"Expected prior exact-query references: "+path);text=text.replaceAll(originalQuery,YARD_QUERY);}
 else assert(!text.includes(originalQuery),"Unexpected private-query text: "+path);
 if(path===PRIVATE_YARD)text=swap(text,'本机单人练习 · 尚未开放','本机四关联调 · 未发布');
 if(path===YARD_ENTRY+'practice.mjs'+YARD_QUERY){
  text=swap(text,'const readRole=hash=>/^#role=[0-7]$/.test(hash)?Number(hash.slice(-1)):0;',
   'const readRole=hash=>/^#role=[0-7]$/.test(hash)?Number(hash.slice(-1)):null;');
  text=swap(text,' const source=Object.freeze({origin:win.location.origin,getStorage:()=>win.localStorage});',
   ' const roleId=readRole(win.location.hash);\n if(roleId===null){shell.dataset.admission="invalid-role";explain("未确认接续角色，请从松钟工坊的继续链接进入。");return;}\n const source=Object.freeze({origin:win.location.origin,getStorage:()=>win.localStorage});');
  text=swap(text,' const roleId=readRole(win.location.hash);\n // Read-only first-draw sample.', ' // Read-only first-draw sample.');
  text=swap(text,'  if(!loaded||presentationError||doc.hidden||!doc.hasFocus())return;',
   '  if(!loaded||presentationError||doc.hidden||!doc.hasFocus())return;\n  if(readRole(win.location.hash)!==roleId){shell.dataset.admission="invalid-role";explain("接续角色已变化，请从松钟工坊的继续链接重新进入。");return;}');
 }
 return patch(before,text);
}
async function compose(old){
 await Promise.all([s+"launch.mjs",s+"candidate-pins.json",original+"candidate-pins.json"].map(read));
 const a=await import(at(s+"launch.mjs"));assert.equal(a.ENTRY,YARD_ENTRY);
 const [originalPins,steadyPins,oldYard,oldWorkshop,oldCSS,helper]=await Promise.all([
  read(original+"candidate-pins.json").then(JSON.parse),read(s+"candidate-pins.json").then(JSON.parse),a.createStage4SteadyCueRouter({practice:true}),
  probe(old.handle,WORKSHOP_GAME),probe(old.handle,WORKSHOP_CSS),read("yard-entry.mjs")]);
 assert.equal(oldWorkshop.code,200);assert.equal(oldCSS.code,200);assert.deepEqual(bytes(oldCSS),expectedWorkshopCSS);
 const map=new Map([[WORKSHOP_GAME,spliceWorkshop(oldWorkshop)],[WORKSHOP_CSS,patch(oldCSS,oldCSS.body.toString()+ownStyle)],[HANDOFF,patch(oldWorkshop,helper.toString())]]),before={};
 for(const target of yardPaths){
  const source=target.replace(YARD_QUERY,originalQuery),beforeRow=await probe(oldYard,source);
  assert.equal(beforeRow.code,200,source);
  const want=source===a.CSS?steadyPins.after:originalPins.responses[source];
  assert.deepEqual(bytes(beforeRow),want,source);
  before[target]=want;map.set(target,spliceYard(target,beforeRow));
 }
 const manifest={version:1,mode:"explicit loopback four-stage chain, no publish",inputs:locks,
  deltaSource:sha(helper),priorWorkshopXP:exactWorkshop,priorWorkshopCSS:expectedWorkshopCSS,priorYard:before,
  responses:Object.fromEntries([...map].map(([p,v])=>[p,bytes(v)]))};
 return {manifest,map};
}
export async function computeFourJourneyManifest(){return (await compose(await base())).manifest;}
export async function createFourJourneyRouter({journey=false}={}){
 assert.equal(typeof journey,"boolean");const old=await base();
 if(!journey)return old.handle;
 const [next,approved]=await Promise.all([compose(old),read("candidate-pins.json")]);assert.deepEqual(next.manifest,JSON.parse(approved),"Four-stage handoff pins changed");
 return async(req,res)=>{
  const raw=req.url??"",path=raw.split(/[?#]/,1)[0],row=next.map.get(raw);
  if(row&&req.headers?.host===HOST){
   if(!methods.includes(req.method))return respond(res,405,{...noStore,Allow:"GET, HEAD"});
   return respond(res,200,row.headers,req.method==="HEAD"?undefined:Buffer.from(row.body));
  }
  if(path===YARD_ENTRY.slice(0,-1)||path.startsWith(YARD_ENTRY)||path===HANDOFF.split("?",1)[0])return respond(res,404);
  return old.handle(req,res);
 };
}
export async function checkFourJourney(){
 const [plain,off,on]=await Promise.all([base(),createFourJourneyRouter(),createFourJourneyRouter({journey:true})]);
 let unchanged=0;
 const protectedRoutes=["/","/classic/","/api/room","/ws","/adventure/level/","/adventure/level/workbench.mjs","/adventure/level/ordinary-pulse-owners.mjs",
  "/adventure/progression/index.mjs","/adventure/progression/windbell-host.mjs","/adventure/ridge/","/adventure/ridge/adventure-xp.mjs",
  WORKSHOP,WORKSHOP+"workshop-gate.mjs",WORKSHOP+"workshop-settlement.mjs",WORKSHOP+"workshop-bootstrap.mjs"];
 for(const path of protectedRoutes)for(const method of methods){
  const expected=await probe(plain.handle,path,{method});assert.deepEqual(await probe(off,path,{method}),expected,path);
  assert.deepEqual(await probe(on,path,{method}),expected,path);unchanged+=2;
  if(expected.body&&path.endsWith("/"))assert(!expected.body.includes(YARD_QUERY));
 }
 const existing=await probe(off,WORKSHOP_GAME);assert.deepEqual(bytes(existing),exactWorkshop);assert(!existing.body.includes(HANDOFF.split("/").at(-1)));
 assert.deepEqual(bytes(await probe(off,WORKSHOP_CSS)),expectedWorkshopCSS);
 for(const path of [...yardPaths,HANDOFF]){
  assert.equal((await probe(off,path)).code,404,path);
  const [get,head]=await Promise.all([probe(on,path),probe(on,path,{method:"HEAD"})]);
  assert.equal(get.code,200,path);assert.equal(head.code,200,path);assert.equal(head.body,undefined,path);
  assert.deepEqual(head.headers,get.headers,path);assert.equal(get.headers["Content-Length"],get.body.length,path);
  assert.equal((await probe(on,path.replace(YARD_QUERY,originalQuery))).code,404,path);
  assert.equal((await probe(on,path.split("?",1)[0])).code,404,path);
  assert.equal((await probe(on,path+"&fourJourney=1")).code,404,path);
  assert.equal((await probe(on,path,{host:"localhost:41774"})).code,404,path);
  assert.equal((await probe(on,path,{method:"POST"})).code,405,path);
 }
 return {status:"SEALED_FOUR_JOURNEY_LOCAL_PREFLIGHT",unchangedOldGetHead:unchanged,privateRoutes:yardPaths.length+1,
  changedOnlyInsideOptInWorkshop:[WORKSHOP_GAME,WORKSHOP_CSS],sealSHA:sha(await read("candidate-pins.json")),browserOpened:false,listenerOpened:false,published:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [action="--check",...rest]=process.argv.slice(2);assert(!rest.length);
  if(action==="--manifest-draft")console.log(JSON.stringify(await computeFourJourneyManifest(),null,2));
  else if(action==="--check")console.log(JSON.stringify(await checkFourJourney(),null,2));
  else{
   assert.equal(action,"--four-journey","Only --check or --four-journey (loopback private)");
   const r=await createFourJourneyRouter({journey:true});const server=createServer((req,res)=>r(req,res).catch(error=>{
    if(!res.headersSent)res.writeHead(500,noStore);res.end();console.error(error.message);
   }));
   await new Promise((ok,fail)=>{server.once("error",fail);server.listen(41774,"127.0.0.1",ok);});
   console.log("仅本机 1–4 关联调 http://"+HOST+"/adventure/level/");
  }
 }catch(e){console.error(e.code==="EADDRINUSE"?"HOLD: 本机端口占用，不替换。":"HOLD: "+e.message);process.exitCode=2;}
}
