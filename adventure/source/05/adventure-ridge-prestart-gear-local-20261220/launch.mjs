import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstat,readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

export const HOST='127.0.0.1:41774',ENTRY='/adventure/ridge/',QUERY='?ridgeGearPrepare=1';
export const PAGE=ENTRY+QUERY,BOOT=ENTRY+'ridge-bootstrap-prepare-gear.mjs'+QUERY,LAB=ENTRY+'lab-prepare-gear.mjs'+QUERY;
export const MOUNT=ENTRY+'mounted-gear.mjs'+QUERY,VIEW=ENTRY+'prep-brace-view.mjs'+QUERY,
 AUTHORITY=ENTRY+'prep-brace-authority.mjs'+QUERY,SEAM=ENTRY+'first-start.mjs'+QUERY;
const base='../adventure-chapter-safe-return-local-20261220/';
const pinned=Object.freeze({
 [base+'launch.mjs']:'e25f3021e83374fc658859409fc06ffccd385475a4962d5907cf9db02199c57b',
 [base+'candidate-pins.json']:'384f0108f5664cf23cdb985d790546b34b9299c50943b14d3ff601016ae494a0',
 '../adventure-ridge-prestart-equipment-authority-20261220/prep-brace-authority.mjs':'0cc76c12bac81ef8bb45a2245403205db8443bffaed88b227bd5b4d85d2f6bb6',
 '../adventure-ridge-first-start-seam-20261220/first-start.mjs':'898d360848115346b1c18754a1f5ba810f65e25c3c7d035164a5bc4e5c08da58',
 '../adventure-ridge-prestart-gear-view-20261220/view.mjs':'a246f0273ca185230c321d0426b3e2772ab24449d93930d254283d391c32efa4'
});
const original=Object.freeze({
 [ENTRY]:'ae4fc16401619678d813c6c62a7143a10eed2b75fbd4d17f2ff6615b432570c5',
 [ENTRY+'ridge-bootstrap.mjs']:'0d05f5442b8244de9dca35e0d5b3bdb8806fa4c10d8d048667b318618e3832d2',
 [ENTRY+'lab.mjs']:'8e315a526b4ba3144012d894c07f5ec0413555d561dd4941112872de926b4bd7',
 [ENTRY+'lab.css']:'145787d43d812596d1d39ad36f19b7e5eb2dea168d64d6b68c056dddde354e6f',
 [ENTRY+'ridge-equipment-ui.mjs']:'70d18a6ec01e39df564f167ff250277e11d6bcd8525d84afe1e010dda2f46546',
 [ENTRY+'ridge-equipment.mjs']:'f706059a403630a903591f5117d7d7325a93361693d05b5d79199e346882a8bf',
 [ENTRY+'ridge-settlement.mjs']:'9f16d2a1ef989f7259dd52dda5dcd562fae32deaa966d7fec227cd82de5e6e4c',
 [ENTRY+'ridge-lab-steps.mjs']:'4a6da5d1fec51e014b9460f12e9d02fcbc92a96f40b322f34679b86fb9ab485d',
 [ENTRY+'windbox-lantern-boss.mjs']:'394ab96db646b4437d1be42a7bfd6e7768ba056b59a44c9a2dbdb58232a0b5e0',
 [ENTRY+'ridge-gate.mjs']:'fbce30de4a44db71bcfacb762e6f967cb669fd04f31c57d24111df4234c86893',
 [ENTRY+'role-ready-gate.mjs']:'833308dd37e6f6c066974a29c77c68774d4a65811dea35cc3b02975ab1195e38'
});
const safe=Object.freeze({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
const sha=b=>createHash('sha256').update(b).digest('hex'),sig=b=>({bytes:b.length,sha256:sha(b)});
const at=p=>new URL(p,import.meta.url),url='http://'+HOST,methods=['GET','HEAD'];
const pathOnly=p=>p.split(/[?#]/,1)[0];
const send=(res,code,h=safe,b)=>res.writeHead(code,h).end(b);
async function lock(p){
 const u=at(p),s=await lstat(u);assert(s.isFile()&&!s.isSymbolicLink(),p);
 const b=await readFile(u);if(pinned[p])assert.equal(sha(b),pinned[p],p);return b;
}
async function inherited(){
 await Promise.all([lock(base+'launch.mjs'),lock(base+'candidate-pins.json')]);
 const m=await import(at(base+'launch.mjs'));assert.equal(m.HOST,HOST);return m;
}
export async function probe(app,p,{host=HOST,method='GET'}={}){
 const out={};
 await app({url:p,method,headers:{host}},{writeHead(code,headers){out.code=code;out.headers=headers;return this;},end(body){out.body=body;}});
 assert(Number.isSafeInteger(out.code),p);return out;
}
function one(s,needle,replacement){
 assert.equal(s.split(needle).length,2,needle);
 return s.replace(needle,()=>replacement);
}
const rel=p=>'./'+p.slice(ENTRY.length);
function wireBoot(source){
 let s=source.toString();
 s=one(s,'function guardClick(e){','function guardClick(e){\n  if(stage.dataset.ridgeBraceBusy==="yes"){e.preventDefault();e.stopImmediatePropagation();return;}');
 s=one(s,'  return import("./lab.mjs");','  return import("'+rel(LAB)+'");');
 s=one(s,'    else start.disabled=false;','    else start.disabled=stage.dataset.ridgeBraceBusy==="yes";');
 s=one(s,'attributeFilter:["data-mode"]','attributeFilter:["data-mode","data-ridge-brace-busy"]');
 return Buffer.from(s);
}
function wireLab(source){
 let s=source.toString();
 const importOld='import {mountRidgeEquipment} from "./ridge-equipment-ui.mjs";';
 const replacements='import {mountRidgePrepGear} from "'+rel(MOUNT)+'";\n'+
  'import {createRidgePrepBraceAuthority} from "'+rel(AUTHORITY)+'";\n'+
  'import {createRidgeFirstStartSeam} from "'+rel(SEAM)+'";';
 s=one(s,importOld,replacements);
 const before='const stageRun=createLanternRidgeBossStage({alreadyOffered:readRidgeReward(getStorage).owned,equippedCharm:admission.equipped,equippedBrace:captureRidgeGear(getStorage).braceEquipped});\n'+
  'const binder=bindRidgeSettlement(stageRun,getStorage);\nconst steps=createRidgeLabSteps(stageRun,binder.step);';
 const after='let startWitness=null;\n const {stageRun,binder,steps,lockFirstStart}=createRidgeFirstStartSeam({\n'+
  '  createStage:createLanternRidgeBossStage,bindSettlement:bindRidgeSettlement,createSteps:createRidgeLabSteps,getStorage,\n'+
  '  captureGear:source=>startWitness?Object.freeze({braceEquipped:startWitness.confirmedEquipped===true}):captureRidgeGear(source),\n'+
  '  alreadyOffered:readRidgeReward(getStorage).owned,equippedCharm:admission.equipped});';
 s=one(s,before,after);
 const oldGear='const gearUI=mountRidgeEquipment({root:by("ridge-gear"),getStorage,\n'+
  ' canShow:()=>mode==="ended"&&steps.snapshot().phase==="cleared"&&!rewardUI.isPending(),\n'+
  ' charmCarried:()=>steps.snapshot().charmEquipped===true,announce:t=>put(status,t)});';
 const newGear='const gearUI=mountRidgePrepGear({root:by("ridge-gear"),\n'+
  '  createAuthority:button=>createRidgePrepBraceAuthority({win:window,button,readContext:()=>({\n'+
  '   mode,roleId,owner:stageRun,frame:steps.snapshot(),rewardPending:rewardUI.isPending(),\n'+
  '   originalReady:layer!==null&&stage.dataset.original==="yes"&&stage.dataset.roleId===String(roleId)})}),\n'+
  '  publishBusy:busy=>{const next=busy?"yes":"no";if(stage.dataset.ridgeBraceBusy!==next)stage.dataset.ridgeBraceBusy=next;},\n'+
  '  charmCarried:()=>steps.snapshot().charmEquipped===true,announce:t=>put(status,t)});\n'+
  ' const freshGear=()=>{if(mode==="ready"||mode==="ended")gearUI.refresh();};\n'+
  ' addEventListener("focus",freshGear);addEventListener("hashchange",freshGear);\n'+
  ' document.addEventListener("visibilitychange",()=>{if(!document.hidden)freshGear();});\n'+
  ' addEventListener("storage",e=>{if(e.key===null||e.key==="pet-fighters.adventure.ridge:v1"||\n'+
  '  e.key==="pet-fighters.adventure.ridge.equipment:v1"||e.key==="pet-fighters.adventure.progression:windbell-local-v1")freshGear();});\n'+
  ' addEventListener("pagehide",e=>{if(!e.persisted)gearUI.dispose();});';
 s=one(s,oldGear,newGear);
 const guard='  if(mode!=="ready"||!layer||document.hidden||!document.hasFocus())return false;\n';
 const fixed='  if(mode!=="ready"||!layer||document.hidden||!document.hasFocus()||gearUI.isBusy())return false;\n'+
  '  const pick=gearUI.inspectForStart();\n'+
  '  if(pick.phase!=="prepare"||pick.busy||pick.availability==="entry-locked"||pick.availability==="out-of-scope")return false;\n'+
  '  let armed;startWitness=pick;\n'+
  '  try{armed=lockFirstStart();}finally{startWitness=null;}\n'+
  '  if(armed.status!=="locked"){show("未能开始本次挑战。请重试。",true);return false;}\n'+
  '  if(armed.rebuilt){\n'+
  '   run=steps.ridgeView();shape=projectRidgeLayout(run.layout);model=rendererFrame(run);\n'+
  '   feedback=createRidgeFeedback(run);publicCue=null;\n'+
  '  }\n';
 s=one(s,guard,fixed);
 s=one(s,' if(mode!=="paused"&&mode!=="ended")return;\n if(rewardUI.handleRetry()', 
  '  if(mode!=="paused"&&mode!=="ended")return;\n  if(gearUI.isBusy())return;\n  if(rewardUI.handleRetry()');
 return Buffer.from(s);
}
const all=[PAGE,BOOT,LAB,MOUNT,VIEW,AUTHORITY,SEAM];
const aliases=new Set(all.slice(1).map(pathOnly));
const edge=(parent,spec)=>{
 const p=new URL(spec,url+parent);assert.equal(p.origin,url,spec);return p.pathname+p.search;
};
const direct=(path,body)=>[...body.toString().matchAll(/^import[^\n]*?['"]([^'"]+)['"]/gm)].map(m=>edge(path,m[1]));
async function build(old){
 const prior=Object.fromEntries(await Promise.all(Object.keys(original).map(async p=>{
  const r=await probe(old,p);assert.equal(r.code,200,p);assert.equal(sha(r.body),original[p],p);return [p,r];
 })));
 const [mount,view,authority,seam]=await Promise.all(['mounted-gear.mjs','../adventure-ridge-prestart-gear-view-20261220/view.mjs',
  '../adventure-ridge-prestart-equipment-authority-20261220/prep-brace-authority.mjs',
  '../adventure-ridge-first-start-seam-20261220/first-start.mjs'].map(lock));
 const bodies={
  [PAGE]:Buffer.from(one(prior[ENTRY].body.toString(),'src="./ridge-bootstrap.mjs"','src="'+rel(BOOT)+'"')),
  [BOOT]:wireBoot(prior[ENTRY+'ridge-bootstrap.mjs'].body),[LAB]:wireLab(prior[ENTRY+'lab.mjs'].body),
  [MOUNT]:mount,[VIEW]:view,[AUTHORITY]:authority,[SEAM]:seam
 };
 const closure=Object.fromEntries(all.map(p=>[p,direct(p,bodies[p]).filter(q=>all.includes(q))]));
 closure[PAGE]=[BOOT];closure[BOOT]=[LAB]; // exact script path and original one lazy import, checked by one()
 assert.deepEqual(closure,{[PAGE]:[BOOT],[BOOT]:[LAB],[LAB]:[MOUNT,AUTHORITY,SEAM],
  [MOUNT]:[VIEW],[VIEW]:[],[AUTHORITY]:[],[SEAM]:[]});
 const rows=Object.fromEntries(Object.entries(bodies).map(([p,body])=>[p,{body,headers:{
  ...prior[p===PAGE?ENTRY:ENTRY+'lab.mjs'].headers,'Content-Length':body.length}}]));
 return {rows,seal:{version:1,scope:'exact explicit loopback Ridge preparation; one existing equipment panel and first native attempt only',
  inputs:pinned,original,closure,own:{'mounted-gear.mjs':sig(mount)},
  newResponses:Object.fromEntries(Object.entries(bodies).map(([p,body])=>[p,sig(body)]))}};
}
export async function computeManifest(){
 return (await build(await (await inherited()).createChapterSafeReturnRouter({safeReturn:true}))).seal;
}
export async function createRidgePrepGearRouter({prepareGear=false}={}){
 assert.equal(typeof prepareGear,'boolean');
 const parent=await inherited(),old=await parent.createChapterSafeReturnRouter({safeReturn:prepareGear});
 if(!prepareGear)return old;
 const {rows,seal}=await build(old);assert.deepEqual(seal,JSON.parse(await lock('candidate-pins.json')));
 return (req,res)=>{
  const raw=req.url??'',stem=pathOnly(raw),row=Object.hasOwn(rows,raw)?rows[raw]:null;
  if(!row){
   if(aliases.has(stem)||(stem===ENTRY&&new URLSearchParams(raw.split('?')[1]||'').has('ridgeGearPrepare')))return send(res,404);
   return old(req,res);
  }
  if(req.headers?.host!==HOST)return send(res,404);
  if(!methods.includes(req.method))return send(res,405,{...safe,Allow:'GET, HEAD'});
  return send(res,200,row.headers,req.method==='HEAD'?undefined:Buffer.from(row.body));
 };
}
export async function checkRidgePrepGear(){
 const parent=await inherited();
 const [on,off,old,plain]=await Promise.all([createRidgePrepGearRouter({prepareGear:true}),createRidgePrepGearRouter(),
  parent.createChapterSafeReturnRouter({safeReturn:true}),parent.createChapterSafeReturnRouter()]);
 const m=JSON.parse(await lock('candidate-pins.json'));
 const protectedPaths=['/','/classic/','/ws','/api/room','/ai21-render/player.mjs','/adventure/level/',
  '/adventure/level/workbench.mjs','/adventure/progression/index.mjs','/adventure/progression/windbell-host.mjs',
  ...Object.keys(original),ENTRY+'adventure-xp.mjs','/adventure/workshop/','/adventure/workshop/workshop-game.mjs',
  '/adventure/dual-seal-yard/?fourJourney=1','/adventure/copper-rain-corridor/?fiveJourney=1',
  '/adventure/suspended-lamp-lift/?sixJourney=1',parent.PICKER,parent.VIEW,parent.CONTROLLER,parent.HELPER,parent.ACTIVATION];
 let unchanged=0,denied=0;
 for(const k of new Set(protectedPaths))for(const method of methods){
  const arg={method};
  assert.deepEqual(await probe(on,k,arg),await probe(old,k,arg),k);unchanged++;
  assert.deepEqual(await probe(off,k,arg),await probe(plain,k,arg),k);unchanged++;
 }
 const replies=new Map();
 for(const k of all){
  const [g,h]=await Promise.all([probe(on,k),probe(on,k,{method:'HEAD'})]);assert.equal(g.code,200,k);
  assert.deepEqual(sig(g.body),m.newResponses[k],k);assert.equal(h.code,200,k);assert.equal(h.body,undefined,k);
  assert.deepEqual(h.headers,g.headers,k);assert.equal(g.headers['Content-Length'],g.body.length,k);
  replies.set(k,g.body);
  assert.equal((await probe(on,k,{method:'POST'})).code,405,k);denied++;
  for(const method of methods)for(const check of [probe(on,k,{method,host:'localhost:41774'}),probe(on,k,{method,host:'127.0.0.1:41775'}),
   probe(on,k+'&extra=1',{method}),probe(on,k.replace(QUERY,'?ridgeGearPrepare=0'),{method})]){
    assert.equal((await check).code,404,k);denied++;
  }
  const oldOff=await probe(off,k);
  assert(oldOff.code!==200||!oldOff.body.equals(g.body),k+' must not serve the candidate by default');
 }
 // Fetch the real static graph and the exact lazy Lab once, without listener or network.
 const visited=new Set(),active=new Set();
 async function graph(k){
  if(active.has(k))throw Error('Static cycle: '+k);
  if(visited.has(k))return;
  active.add(k);
  const a=replies.get(k)??(await probe(on,k)).body;assert(Buffer.isBuffer(a),k);
  const deps=[...a.toString().matchAll(/^(?:import|export)\s+(?:(?:[^;]+?\bfrom\s+)?['"]([^'"]+)['"])/gm)].map(q=>edge(k,q[1]));
  for(const dep of deps)await graph(dep);
  active.delete(k);visited.add(k);
 }
 await graph(BOOT);await graph(LAB);
 for(const p of all.slice(1))assert(visited.has(p),p);
 const lab=replies.get(LAB).toString(),boot=replies.get(BOOT).toString(),mount=replies.get(MOUNT).toString();
 assert(!lab.includes('mountRidgeEquipment'));
 assert(!/start\.disabled\s*=/.test(lab));assert.match(boot,/else start\.disabled=stage\.dataset\.ridgeBraceBusy==="yes"/);
 assert.match(lab,/const pick=gearUI\.inspectForStart\(\)/);assert.equal(lab.split('armed=lockFirstStart()').length,2);
 assert.match(lab,/retrySave:binder\.retrySave/);assert.equal(lab.split('steps.restart(').length,2);
 assert.equal(mount.split('button.id="ridge-brace-toggle"').length,2);
 assert.equal(mount.split('button.addEventListener("click"').length,2);
 assert(!/\b(?:localStorage|sessionStorage|setItem)\b/.test(mount));
 return {status:'SEALED_RIDGE_PRESTART_GEAR_NODE_ONLY',entry:url+PAGE+'#role=0',unchanged,denied,
  staticModules:visited.size,newResponses:all.length,onlyExistingPreference:true,oneStartDisabledOwner:true,
  sealSHA:sha(await lock('candidate-pins.json')),browserOpened:false,listenerOpened:false,published:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [flag='--check',...more]=process.argv.slice(2);assert.equal(more.length,0);
  if(flag==='--manifest-draft')console.log(JSON.stringify(await computeManifest(),null,2));
  else if(flag==='--check')console.log(JSON.stringify(await checkRidgePrepGear(),null,2));
  else throw Error('Use --check or --manifest-draft; no listener in this candidate.');
 }catch(e){console.error('HOLD: '+e.message);process.exitCode=2;}
}
