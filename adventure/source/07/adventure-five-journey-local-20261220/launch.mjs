// Separate localhost-only five-stage journey. Never modifies the frozen four-stage or fifth practice programs.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {pathToFileURL} from "node:url";
import {RAIN_ENTRY,RAIN_QUERY} from "./rain-entry.mjs";
export {RAIN_ENTRY,RAIN_QUERY};
export const HOST="127.0.0.1:41774", RAIN=RAIN_ENTRY+RAIN_QUERY;
const YARD="/adventure/dual-seal-yard/", YQUERY="?fourJourney=1";
export const HANDOFF=YARD+"rain-link-internal.mjs"+YQUERY;
const yardJS=YARD+"practice.mjs"+YQUERY, yardCSS=YARD+"practice.css"+YQUERY;
const qOld="?stage5Practice=1";
const four="../adventure-four-journey-local-20261220/", rain="../copper-rain-practice-local-20261220/";
const parents=Object.freeze({
 [four+"launch.mjs"]:"f2bfd1953616865ac25198ef9fa17b6af943b5733626003db5e50c54c4ad915f",
 [four+"candidate-pins.json"]:"c051d8997dbf0c53c657847094b4518d55ab2e66d451506cdbe4e033a05c5ac4",
 [rain+"launch.mjs"]:"91e0d34656f1f4c3b28fee8ad6d2b7a6ca4eb3afd18725bec881b69e26c3209d",
 [rain+"candidate-pins.json"]:"14b9d85980d8377fdbbf231d03446b1ecd78d92492875ead6e14f83cdf5a7c5d"
});
const queryCounts=Object.freeze({"":2,"practice.css":0,"practice.mjs":8,"authority.mjs":3,"core.mjs":1,
 "folded-rib-armor.mjs":0,"stage4-receipt.mjs":1,"stage4-weapon.mjs":0,"input.mjs":0,"focus.mjs":0,
 "impact.mjs":1,"rain-scene.mjs":0,"view.mjs":0});
const rainNames=Object.freeze(Object.keys(queryCounts));
export const rainPaths=Object.freeze(rainNames.map(n=>RAIN_ENTRY+n+RAIN_QUERY));
const sha=b=>createHash("sha256").update(b).digest("hex");
const sig=r=>({bytes:r.body.length,sha256:sha(r.body)});
const at=p=>new URL(p,import.meta.url), methods=["GET","HEAD"], noCache=Object.freeze({"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
const reply=(res,status,headers=noCache,body)=>res.writeHead(status,headers).end(body);
const routePatch=(v,data)=>{const body=Buffer.from(data);return {body,headers:{...v.headers,"Content-Length":body.length}};};
const extraCSS='\n#yard-rain-next{display:flex;justify-content:flex-end}#yard-rain-next[hidden],#enter-copper-rain-corridor[hidden]{display:none!important}#enter-copper-rain-corridor{display:inline-flex;min-height:44px;align-items:center;padding:.32rem .76rem;border:1px solid #f9cc83;border-radius:.55rem;background:#f9cc83;color:#2a261d;font-weight:680;text-decoration:none}#enter-copper-rain-corridor:focus-visible{outline:2px solid #fff0ca;outline-offset:2px}\n';

async function read(p){
 const st=await lstat(at(p));assert(st.isFile()&&!st.isSymbolicLink(),p);
 const raw=await readFile(at(p));if(parents[p])assert.equal(sha(raw),parents[p],"Unapproved parent "+p);return raw;
}
function swap(s,a,b){
 const i=s.indexOf(a);assert(i>=0&&i===s.lastIndexOf(a),"Drift in fourth-stage continuation anchor: "+a);
 return s.slice(0,i)+b+s.slice(i+a.length);
}
export async function probe(app,url,{method="GET",host=HOST}={}){
 const r={};await app({url,method,headers:{host}},{writeHead(code,headers){r.code=code;r.headers=headers;return this;},end(body){r.body=body;return this;}});
 assert(Number.isInteger(r.code),url);return r;
}
async function ordinary(){
 await Promise.all([four+"launch.mjs",four+"candidate-pins.json"].map(read));
 const entry=await import(at(four+"launch.mjs"));assert.equal(entry.HOST,HOST);
 return entry.createFourJourneyRouter();
}
function patchYard(r){
 let s=r.body.toString();
 s='import {FOURTH_KEY,mountRainContinuation,readRainContinuation,witnessRainHandoff} from "./rain-link-internal.mjs?fourJourney=1";\n'+s;
 s=swap(s,"createStageFourLockAdapter,openStageFourWeaponSession}","createStageFourLockAdapter,openStageFourWeaponSession,readStageFourWeapon}");
 s=swap(s,'const view=mountStage4View(container,{onAction:act});',
  'const view=mountStage4View(container,{onAction:act});\n'+
  ' const rainMount=doc.createElement("div");rainMount.id="yard-rain-next";const yardResult=view.element.querySelector(".ds4-result");\n'+
  ' let rainWitness=null;yardResult.append(rainMount);\n'+
  ' const rainNext=mountRainContinuation(rainMount,{read:()=>readRainContinuation({source,roleId,frame,witness:rainWitness,\n'+
  '  here:win.location.origin===WEAPON_ORIGIN&&win.location.pathname===ENTRY&&win.location.search==="?fourJourney=1"&&readRole(win.location.hash)===roleId,\n'+
  '  projection:session.getView(),readStageFourWeapon}),notice:explain});');
 // Define frame before mountRainContinuation's initial read to avoid TDZ (still no eligibility at boot).
 s=swap(s,"let rainWitness=null;yardResult.append(rainMount);","let rainWitness=null,frame=null;yardResult.append(rainMount);");
 s=swap(s,"let layer=null,loaded=false,frame=null,previous=null","let layer=null,loaded=false,previous=null");
 s=swap(s,'   canResume:!presentationError,canRetrySave:source.canRetrySave===true,canBind:loaded&&source.canBind===true,canUnbind:loaded&&source.canUnbind===true});',
  '   canResume:!presentationError,canRetrySave:source.canRetrySave===true,canBind:loaded&&source.canBind===true,canUnbind:loaded&&source.canUnbind===true});\n'+
  '  if(mode!=="clear")rainWitness=null;\n  rainNext.refresh();');
 s=swap(s,'    const r=session.step(input.consumeStep());','    const prior=frame,r=session.step(input.consumeStep());\n'+
  '    const proof=witnessRainHandoff({before:prior,result:r,attemptKey:session.getView().attemptKey});if(proof)rainWitness=proof;');
 s=swap(s,'session.dispose();layer?.close();view.destroy();','session.dispose();rainNext.dispose();layer?.close();view.destroy();');
 s=swap(s,' on(win,"pageshow",e=>{if(e.persisted&&session.getView().phase==="prepare"){session.refresh();repaint();}});',
  ' on(win,"pageshow",e=>{if(!e.persisted)return;if(session.getView().phase==="prepare"){session.refresh();repaint();}else rainNext.refresh();});\n'+
  ' on(win,"storage",e=>{if(e.key===FOURTH_KEY||e.key===null)rainNext.refresh();});\n'+
  ' on(win,"hashchange",()=>rainNext.refresh());');
 return routePatch(r,s);
}
async function compose(){
 const [,,yManifest,rManifest,helper]=await Promise.all([
  read(four+"launch.mjs"),read(rain+"launch.mjs"),read(four+"candidate-pins.json").then(JSON.parse),
  read(rain+"candidate-pins.json").then(JSON.parse),read("rain-entry.mjs")
 ]);
 const [yMod,rMod]=await Promise.all([import(at(four+"launch.mjs")),import(at(rain+"launch.mjs"))]);
 assert.equal(yMod.HOST,HOST);assert.equal(rMod.HOST,HOST);assert.equal(rMod.ENTRY,RAIN_ENTRY);assert.equal(rMod.QUERY,qOld);
 const [yApp,rApp]=await Promise.all([yMod.createFourJourneyRouter({journey:true}),rMod.createCopperRainPracticeRouter({practice:true})]);
 const [js,css]=await Promise.all([probe(yApp,yardJS),probe(yApp,yardCSS)]);
 assert.equal(js.code,200);assert.equal(css.code,200);
 assert.deepEqual(sig(js),yManifest.responses[yardJS]);assert.deepEqual(sig(css),yManifest.responses[yardCSS]);
 const map=new Map([[yardJS,patchYard(js)],[yardCSS,routePatch(css,css.body.toString()+extraCSS)],[HANDOFF,routePatch(js,helper)]]);
 const inputResponses={[yardJS]:sig(js),[yardCSS]:sig(css)};
 for(const name of rainNames){
  const old=RAIN_ENTRY+name+qOld,prior=await probe(rApp,old);assert.equal(prior.code,200);
  assert.deepEqual(sig(prior),rManifest.responses[old],old);inputResponses[old]=sig(prior);
  const input=prior.body.toString();assert.equal(input.split(qOld).length-1,queryCounts[name],old);
  let adjusted=input.replaceAll(qOld,RAIN_QUERY);
  if(name==="")adjusted=swap(adjusted,"本机单人内测 · 未发布","本机五关联调 · 未发布");
  if(!queryCounts[name]&&name!=="")assert.equal(adjusted,input,old);
  map.set(RAIN_ENTRY+name+RAIN_QUERY,routePatch(prior,adjusted));
 }
 return {yApp,map,manifest:{version:1,scope:"explicit loopback same-tab five-stage journey; no published route",
  parents,deltaSource:sha(helper),inputResponses,responses:Object.fromEntries([...map].map(([p,row])=>[p,sig(row)]))}};
}
export async function computeFiveJourneyManifest(){return (await compose()).manifest;}
export async function createFiveJourneyRouter({journey=false}={}){
 assert.equal(typeof journey,"boolean");
 const base=await ordinary();
 let candidate=null;
 if(journey){
  const approved=JSON.parse(await read("candidate-pins.json"));
  candidate=await compose();
  assert.deepEqual(candidate.manifest,approved,"Unapproved 4-to-5 response graph");
 }
 return async(req,res)=>{
  const raw=req.url??"",path=raw.split(/[?#]/,1)[0],match=candidate?.map.get(raw);
  if(match&&req.headers?.host===HOST){
   if(!methods.includes(req.method))return reply(res,405,{...noCache,Allow:"GET, HEAD"});
   return reply(res,200,match.headers,req.method==="HEAD"?undefined:Buffer.from(match.body));
  }
  if(path===RAIN_ENTRY.slice(0,-1)||path.startsWith(RAIN_ENTRY)||path===HANDOFF.split("?",1)[0])return reply(res,404);
  return (candidate?.yApp??base)(req,res);
 };
}
export async function checkFiveJourney(){
 const [base,off,on,y]=await Promise.all([ordinary(),createFiveJourneyRouter(),createFiveJourneyRouter({journey:true}),import(at(four+"launch.mjs")).then(m=>m.createFourJourneyRouter({journey:true}))]);
 const old=["/","/classic/","/api/room","/ws","/adventure/level/","/adventure/level/workbench.mjs",
  "/adventure/level/ordinary-pulse-owners.mjs","/adventure/progression/index.mjs","/adventure/progression/windbell-host.mjs",
  "/adventure/ridge/","/adventure/ridge/adventure-xp.mjs","/adventure/workshop/","/adventure/workshop/workshop-game.mjs",
  "/adventure/workshop/workshop.css","/adventure/workshop/yard-link-internal.mjs?fourJourney=1",
  ...["","authority.mjs","view.mjs","dual-seal-yard.mjs","input.mjs","scene.mjs","weapon.mjs"].map(p=>YARD+p+YQUERY)];
 for(const p of old)for(const method of methods){
  const d=await probe(base,p,{method}),e=await probe(y,p,{method});
  assert.deepEqual(await probe(off,p,{method}),d,p);assert.deepEqual(await probe(on,p,{method}),e,p);
  assert(!e.body?.includes(RAIN_ENTRY)&&!e.body?.includes(HANDOFF),p);
 }
 for(const p of [...rainPaths,HANDOFF]){
  const g=await probe(on,p),h=await probe(on,p,{method:"HEAD"});
  assert.equal(g.code,200,p);assert.equal(h.code,200,p);assert.equal(h.body,undefined,p);
  assert.deepEqual(h.headers,g.headers,p);assert.equal(g.headers["Content-Length"],g.body.length,p);
  assert.equal((await probe(on,p,{method:"POST"})).code,405,p);
  for(const method of methods){
   assert.equal((await probe(off,p,{method})).code,404,p);
   assert.equal((await probe(on,p,{method,host:"localhost:41774"})).code,404,p);
   assert.equal((await probe(on,p.split("?",1)[0],{method})).code,404,p);
   assert.equal((await probe(on,p+"&fiveJourney=1",{method})).code,404,p);
   assert.equal((await probe(on,p.replace(/\?.+$/,qOld),{method})).code,404,p);
  }
 }
 for(const p of [yardJS,yardCSS]){
  assert.equal((await probe(off,p)).code,404,p);assert.equal((await probe(on,p)).code,200,p);
 }
 return {status:"SEALED_FIVE_JOURNEY_LOCAL_PREFLIGHT",unchangedOldGetHead:old.length*4,
  overrides:[yardJS,yardCSS],privateRoutes:rainPaths.length+1,sealSHA:sha(await read("candidate-pins.json")),
  browserOpened:false,listenerOpened:false,published:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [flag="--check",...rest]=process.argv.slice(2);assert(!rest.length);
  if(flag==="--manifest-draft")console.log(JSON.stringify(await computeFiveJourneyManifest(),null,2));
  else if(flag==="--check")console.log(JSON.stringify(await checkFiveJourney(),null,2));
  else{
   assert.equal(flag,"--five-journey","Only --check or explicit localhost --five-journey");
   const app=await createFiveJourneyRouter({journey:true});
   const server=createServer((req,res)=>app(req,res).catch(e=>{if(!res.headersSent)res.writeHead(500,noCache);res.end();console.error(e.message);}));
   await new Promise((ok,no)=>{server.once("error",no);server.listen(41774,"127.0.0.1",ok);});
   console.log("仅本机五关联调 http://"+HOST+"/adventure/level/");
  }
 }catch(e){console.error(e.code==="EADDRINUSE"?"HOLD: 本机端口已占用，不替换。":"HOLD: "+e.message);process.exitCode=2;}
}
