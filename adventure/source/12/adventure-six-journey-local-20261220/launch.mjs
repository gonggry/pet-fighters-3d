// Separate six-stage loopback continuation. Earlier pinned programs are inputs, not overwritten.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {pathToFileURL} from "node:url";
import {LIFT_ENTRY,LIFT_QUERY} from "./lift-entry.mjs";
export {LIFT_ENTRY,LIFT_QUERY};
export const HOST="127.0.0.1:41774",LIFT=LIFT_ENTRY+LIFT_QUERY;
const rain="/adventure/copper-rain-corridor/",rainQuery="?fiveJourney=1",oldTuning="?stage6Tuning=1";
const rJS=rain+"practice.mjs"+rainQuery,rCSS=rain+"practice.css"+rainQuery;
export const HANDOFF=rain+"lift-link-internal.mjs"+rainQuery;
const f="../adventure-five-journey-focus-scope-20261220/",v="../suspended-lamp-tuning-practice-local-20261220/",c="../adventure-five-journey-local-20261220/";
const pins=Object.freeze({
 [f+"launch.mjs"]:"e4641755dfeef6e4ba5a4360b677ea3ce3ff927eed8f1cd47f64fe7db91c4f12",
 [f+"candidate-pins.json"]:"76ae36edfd820326efb0d0cc95a3ea4162eb59f272c51e89f27cc5829a6901bc",
 [c+"candidate-pins.json"]:"cc96304d8bb9032d6dae6954a52a106a84ba015d69caedd7f1d7d3523d4d9f70",
 [v+"launch.mjs"]:"add9723b6d7d07f2692985be64c3bb455e584748a07ddff11acadd2436137403",
 [v+"candidate-pins.json"]:"df68041d684ab89549ce83b93f2dddab85ec2351896ee077044db2cc08211473"
});
const nameCounts=Object.freeze({"":2,"practice.css":0,"practice.mjs":11,"core.mjs":0,"lift-scene.mjs":0,"view.mjs":0,
 "r5-receipt.mjs":0,"input.mjs":0,"focus.mjs":0,"r4-receipt.mjs":1,"r4-weapon.mjs":0,"tuning-kit.mjs":1,
 "authority.mjs":4,"runtime-port.mjs":2,"facade.mjs":0,"tuning-view.mjs":0});
export const liftPaths=Object.freeze(Object.keys(nameCounts).map(n=>LIFT_ENTRY+n+LIFT_QUERY));
const at=p=>new URL(p,import.meta.url),sha=x=>createHash("sha256").update(x).digest("hex"),
 sig=x=>({bytes:x.body.length,sha256:sha(x.body)}),methods=["GET","HEAD"];
const safe=Object.freeze({"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
const send=(res,code,h=safe,b)=>res.writeHead(code,h).end(b);
const css='\n#rain-lift-next{display:flex;justify-content:flex-end}#rain-lift-next[hidden],#enter-suspended-lamp-lift[hidden]{display:none!important}#enter-suspended-lamp-lift{display:inline-flex;min-height:44px;align-items:center;padding:.32rem .72rem;border:1px solid #ffda9c;border-radius:.53rem;background:#ffda9c;color:#302318;font-weight:680;text-decoration:none}#enter-suspended-lamp-lift:focus-visible{outline:2px solid #fff0ca;outline-offset:2px}\n';
function swap(s,a,b){const i=s.indexOf(a);assert(i>=0&&i===s.lastIndexOf(a),"Pin anchor changed: "+a);return s.slice(0,i)+b+s.slice(i+a.length);}
const patched=(r,b)=>{const body=Buffer.from(b);return {body,headers:{...r.headers,"Content-Length":body.length}};};
async function read(p){
 const stat=await lstat(at(p));assert(stat.isFile()&&!stat.isSymbolicLink(),p);
 const raw=await readFile(at(p));if(pins[p])assert.equal(sha(raw),pins[p],p+" parent differs");return raw;
}
export async function probe(app,path,{method="GET",host=HOST}={}){
 const r={};await app({url:path,method,headers:{host}},{writeHead(code,headers){r.code=code;r.headers=headers;return this;},end(body){r.body=body;return this;}});
 assert(Number.isInteger(r.code),path);return r;
}
async function five(on=false){
 await Promise.all([f+"launch.mjs",f+"candidate-pins.json"].map(read));
 const m=await import(at(f+"launch.mjs"));assert.equal(m.HOST,HOST);
 return m.createFiveJourneyScopedFocusRouter({journey:on,focusFix:on});
}
function rainController(r){
 let s='import {mountLiftContinuation,readLiftContinuation,witnessLiftHandoff} from "./lift-link-internal.mjs?fiveJourney=1";\n'+r.body.toString();
 s=swap(s,"createStageFiveLockAdapter,openStageFiveArmorSession}","createStageFiveLockAdapter,openStageFiveArmorSession,readStageFiveArmor}");
 s=swap(s,' let packet=null,owner=null,lastEvent="",latestPresentation=null;',
  ' let packet=null,owner=null,lastEvent="",latestPresentation=null,liftWitness=null;\n'+
  ' const liftPlace=doc.createElement("div");liftPlace.id="rain-lift-next";view.element.querySelector(".cr5-result").append(liftPlace);\n'+
  ' const liftNext=mountLiftContinuation(liftPlace,{read:()=>readLiftContinuation({source,roleId,frame:packet?.frame,witness:liftWitness,\n'+
  '  here:win.location.origin===ARMOR_ORIGIN&&win.location.pathname===ENTRY&&win.location.search===QUERY&&sameRole(),\n'+
  '  projection:session.getView(),readStageFiveArmor}),notice:message});');
 s=swap(s,'  return model;\n }\n function paint',
  '  if(phase!=="clear")liftWitness=null;\n  liftNext.refresh();\n  return model;\n }\n function paint');
 s=swap(s,'    const next=session.step(input.consumeStep());',
  '    const before=packet?.frame,next=session.step(input.consumeStep());\n'+
  '    const landed=witnessLiftHandoff({before,output:next,attemptKey:session.getView().attemptKey});if(landed)liftWitness=landed;');
 s=swap(s,' on(win,"hashchange",()=>{if(!sameRole()&&session.getView().phase!=="clear")invalidateRole();});',
  ' on(win,"hashchange",()=>{if(!sameRole()&&session.getView().phase!=="clear")invalidateRole();liftNext.refresh();});');
 s=swap(s,' on(win,"storage",e=>{\n  if(session.getView().phase==="prepare"',
  ' on(win,"storage",e=>{\n  if(e.key===ARMOR_KEY||e.key===null)liftNext.refresh();\n  if(session.getView().phase==="prepare"');
 s=swap(s,'session.dispose();layer?.close();view.destroy();','session.dispose();liftNext.dispose();layer?.close();view.destroy();');
 s=swap(s,' on(win,"pageshow",e=>{if(e.persisted&&session.getView().phase==="prepare"){session.refresh();repaint();}});',
  ' on(win,"pageshow",e=>{if(!e.persisted)return;if(session.getView().phase==="prepare"){session.refresh();repaint();}else liftNext.refresh();});');
 return patched(r,s);
}
async function compose(){
 const [,,previous,original,tuning,extra]=await Promise.all([read(f+"launch.mjs"),read(v+"launch.mjs"),
  read(f+"candidate-pins.json").then(JSON.parse),read(c+"candidate-pins.json").then(JSON.parse),
  read(v+"candidate-pins.json").then(JSON.parse),read("lift-entry.mjs")]);
 const [before,mod]=await Promise.all([five(true),import(at(v+"launch.mjs"))]);
 assert.equal(mod.HOST,HOST);assert.equal(mod.QUERY,oldTuning);assert.equal(mod.ENTRY,LIFT_ENTRY);
 const sixth=await mod.createSuspendedLampTuningPracticeRouter({practice:true});
 const [j,style,oldFocus]=await Promise.all([probe(before,rJS),probe(before,rCSS),probe(before,previous.replaced)]);
 assert.equal(j.code,200);assert.equal(style.code,200);assert.equal(oldFocus.code,200);
 assert.deepEqual(sig(j),original.responses[rJS]);assert.deepEqual(sig(style),original.responses[rCSS]);assert.deepEqual(sig(oldFocus),previous.scoped);
 const map=new Map([[rJS,rainController(j)],[rCSS,patched(style,style.body.toString()+css)],[HANDOFF,patched(j,extra)]]);
 const sources={[rJS]:sig(j),[rCSS]:sig(style)};
 for(const [n,count] of Object.entries(nameCounts)){
  const p=LIFT_ENTRY+n+oldTuning,a=await probe(sixth,p);assert.equal(a.code,200,p);assert.deepEqual(sig(a),tuning.responses[p],p);
  const text=a.body.toString();assert.equal(text.split(oldTuning).length-1,count,p);sources[p]=sig(a);
  let next=text.replaceAll(oldTuning,LIFT_QUERY);
  if(!n)next=swap(next,"本机调校试验 · 未发布","本机六关联调 · 未发布");
  if(n==="practice.mjs"){
   next=swap(next,"pet-fighters.adventure.stage6.tuning:private-preview-v2","pet-fighters.adventure.stage6.tuning:private-journey-v1");
   next=swap(next,"pet-fighters.adventure.stage6.tuning:private-preview-write-v2","pet-fighters.adventure.stage6.tuning:private-journey-write-v1");
  }
  if(!count)assert.equal(next,text,p);
  map.set(LIFT_ENTRY+n+LIFT_QUERY,patched(a,next));
 }
 return {prior:before,map,manifest:{version:1,scope:"explicit loopback sixth continuation with separate tuning slot; not published",
  inputs:pins,inheritedFourthFocusResponse:previous.scoped,deltaSource:sha(extra),priorResponses:sources,
  responses:Object.fromEntries([...map].map(([u,val])=>[u,sig(val)]))}};
}
export async function computeSixJourneyManifest(){return (await compose()).manifest;}
export async function createSixJourneyRouter({journey=false}={}){
 assert.equal(typeof journey,"boolean");
 const base=await five();let v=null;
 if(journey){
  const approved=JSON.parse(await read("candidate-pins.json"));v=await compose();
  assert.deepEqual(v.manifest,approved,"Unapproved 5-to-6 graph");
 }
 return async(req,res)=>{
  const raw=req.url??"",p=raw.split(/[?#]/,1)[0],row=v?.map.get(raw);
  if(row&&req.headers?.host===HOST){
   if(!methods.includes(req.method))return send(res,405,{...safe,Allow:"GET, HEAD"});
   return send(res,200,row.headers,req.method==="HEAD"?undefined:Buffer.from(row.body));
  }
  if(p===LIFT_ENTRY.slice(0,-1)||p.startsWith(LIFT_ENTRY)||p===HANDOFF.split("?",1)[0])return send(res,404);
  return (v?.prior??base)(req,res);
 };
}
export async function checkSixJourney(){
 const [plain,off,on,old]=await Promise.all([five(),createSixJourneyRouter(),createSixJourneyRouter({journey:true}),five(true)]);
 const p=JSON.parse(await read(c+"candidate-pins.json"));
 const protectedPaths=["/","/classic/","/api/room","/ws","/adventure/level/","/adventure/level/workbench.mjs","/adventure/level/ordinary-pulse-owners.mjs",
  "/adventure/progression/index.mjs","/adventure/progression/windbell-host.mjs","/adventure/ridge/","/adventure/ridge/adventure-xp.mjs",
  "/adventure/workshop/","/adventure/workshop/workshop-game.mjs","/adventure/workshop/workshop.css","/ai21-render/player.mjs",
  ...["","practice.css","practice.mjs","authority.mjs","view.mjs","dual-seal-yard.mjs","input.mjs","scene.mjs","weapon.mjs"].map(n=>"/adventure/dual-seal-yard/"+n+"?fourJourney=1"),
  "/adventure/workshop/yard-link-internal.mjs?fourJourney=1",
  ...Object.keys(p.responses).filter(x=>x!==rJS&&x!==rCSS&&!x.startsWith("/adventure/dual-seal-yard/")&&x!=="/adventure/workshop/yard-link-internal.mjs?fourJourney=1")];
 assert.equal(protectedPaths.length,new Set(protectedPaths).size);
 for(const u of protectedPaths)for(const method of methods){
  const [oldOff,oldOn]=await Promise.all([probe(plain,u,{method}),probe(old,u,{method})]);
  assert.deepEqual(await probe(off,u,{method}),oldOff,u);assert.deepEqual(await probe(on,u,{method}),oldOn,u);
  assert(!oldOn.body?.includes(LIFT_ENTRY),u);
 }
 for(const path of [...liftPaths,HANDOFF]){
  const [a,b]=await Promise.all([probe(on,path),probe(on,path,{method:"HEAD"})]);
  assert.equal(a.code,200,path);assert.equal(b.code,200,path);assert.equal(b.body,undefined,path);assert.deepEqual(a.headers,b.headers,path);
  for(const method of methods){
   assert.equal((await probe(off,path,{method})).code,404,path);
   assert.equal((await probe(on,path,{method,host:"localhost:41774"})).code,404,path);
   assert.equal((await probe(on,path.split("?",1)[0],{method})).code,404,path);
   assert.equal((await probe(on,path+"&sixJourney=1",{method})).code,404,path);
   assert.equal((await probe(on,path.replace(/\?.+$/,oldTuning),{method})).code,404,path);
  }
  assert.equal((await probe(on,path,{method:"POST"})).code,405,path);
 }
 for(const u of [rJS,rCSS]){assert.equal((await probe(off,u)).code,404);assert.equal((await probe(on,u)).code,200);}
 return {status:"SEALED_SIX_JOURNEY_LOCAL_PREFLIGHT",unchangedOldGetHead:protectedPaths.length*4,
  overrides:[rJS,rCSS],privateRoutes:liftPaths.length+1,sealSHA:sha(await read("candidate-pins.json")),
  browserOpened:false,listenerOpened:false,published:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [flag="--check",...extra]=process.argv.slice(2);assert(!extra.length);
  if(flag==="--manifest-draft")console.log(JSON.stringify(await computeSixJourneyManifest(),null,2));
  else if(flag==="--check")console.log(JSON.stringify(await checkSixJourney(),null,2));
  else{
   assert.equal(flag,"--six-journey","Only --check or explicit localhost --six-journey");
   const r=await createSixJourneyRouter({journey:true});
   const server=createServer((req,res)=>r(req,res).catch(e=>{if(!res.headersSent)res.writeHead(500,safe);res.end();console.error(e.message);}));
   await new Promise((ok,no)=>{server.once("error",no);server.listen(41774,"127.0.0.1",ok);});
   console.log("仅本机六关联调 http://"+HOST+"/adventure/level/");
  }
 }catch(e){console.error(e.code==="EADDRINUSE"?"HOLD: 本机端口已占用，不替换。":"HOLD: "+e.message);process.exitCode=2;}
}
