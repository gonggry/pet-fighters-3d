import assert from 'node:assert/strict';
import {readFile,lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const RECOVERY_TRIAL='pet-recovery-held-jump-v1';
const baseline='../adventure-pet-loadout-combined-20261220/';
const beforeBench='workbench-pet-resilient-impact.mjs',beforeSim='simulation-pet-loadout.mjs';
export const entry='/adventure/level/',baseQuery='?petStyles=1&niangaoImpact=1',optInQuery=baseQuery+'&recoveryJump=1';
export const benchName='workbench-pet-recovery-jump.mjs',simName='simulation-pet-recovery-jump.mjs',moduleName='pet-recovery-jump.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const pin=Object.freeze({
 [baseline+'launch.mjs']:'106f41450095992bece77715cda82ff119533cefd6e32f9697ccfaab5535a8f3',
 [baseline+'candidate-pins.json']:'beda6977344521386997aeee86b745fbb38cef7d53930b4b8d886e63d33cf58e',
 [beforeBench]:'b2e3cd57721a7614e9a31db50fab6193c22b4cec29a33cc5a716c14c987616ce',
 [beforeSim]:'41e0fce8e71ff8f4e1cbb26aac3a1915c62065d98e27b2c6dfd2951f35964e5d'
});
const url=n=>new URL(n,import.meta.url),read=async p=>{const u=url(p),st=await lstat(u);assert(st.isFile()&&!st.isSymbolicLink(),p);const b=await readFile(u);if(pin[p])assert.equal(sha(b),pin[p],p);return b;};
const change=(source)=>{let s=source;return {once(a,b){assert.equal(s.split(a).length,2,'Expected exactly one source anchor: '+a);s=s.replace(a,()=>b);},get(){return s;}};};
export function withRecoverySimulation(text){
 const s=change(text);
 s.once('function createLevel({heroId=0,petStyleTrial}={})','function createLevel({heroId=0,petStyleTrial,petRecoveryTrial}={})');
 s.once('version:1, levelId:LEVEL.id,','...(enablesRecoveryJump(petRecoveryTrial,petStyleTrial,heroId)?{petRecoveryTrial}:{}),\n    version:1, levelId:LEVEL.id,');
 s.once('if (act !== "hit" && actor.petMove) delete actor.petMove;','if (act !== "hit"){if(actor.petMove)delete actor.petMove;discardRecoveryJump(actor);}');
 s.once('function heroTick(s,mask,edge,out) {','function heroTick(s,mask,edge,out,heldJump) {');
 s.once('if(p.len && p.age>=p.len){','const earlyJump=readHeldRecoveryJump(s,p,heldJump&&!!(mask&K.jump),!!(edge&K.jump),!!(edge&(K.dash|K.hit|K.guard)));\n  if(p.len && p.age>=p.len){');
 s.once('const jump=!locked&&p.grounded&&(edge&K.jump);','const jump=!locked&&p.grounded&&((edge&K.jump)||earlyJump);');
 s.once('export function stepLevel(s,input=0) {','export function stepLevel(s,input=0,heldJump=false) {');
 s.once('heroTick(s,mask,edge,out);','heroTick(s,mask,edge,out,heldJump===true);');
 return 'import {enablesRecoveryJump,discardRecoveryJump,readHeldRecoveryJump} from "./'+moduleName+'";\n'+s.get();
}
export function withRecoveryWorkbench(text){
 const s=change(text);
 s.once('from "./'+beforeSim+'"','from "./'+simName+'"');
 s.once('const createPetTrialLevel=({heroId})=>createLevel({heroId,petStyleTrial:petTrial});',
  'const petRecoveryTrial=location.search==='+JSON.stringify(optInQuery)+'?'+JSON.stringify(RECOVERY_TRIAL)+':undefined;\n'+
  'const createPetTrialLevel=({heroId})=>createLevel({heroId,petStyleTrial:petTrial,petRecoveryTrial});');
 s.once('const origin=globalThis.location?.origin;',
  'let recoveryJumpHeld=false;\nconst recoveryStep=(s,mask)=>stepLevel(s,mask,recoveryJumpHeld);\nconst origin=globalThis.location?.origin;');
 s.once('  stepLevel,applyLocalAdventureHeal,','  stepLevel:recoveryStep,applyLocalAdventureHeal,');
 s.once('function advanceLevel(mask){\n  if(!growth)return stepLevel(state,mask);',[
  'function advanceLevel(mask,heldJump=false){','  recoveryJumpHeld=heldJump===true;',
  '  try{return advanceLevelBound(mask);}finally{recoveryJumpHeld=false;}','}',
  'function advanceLevelBound(mask){','  if(!growth)return recoveryStep(state,mask);'
 ].join('\n'));
 s.once('const petInputOn=()=>!!petTrial&&state.petStyleTrial===petTrial&&!state.gateOpen;',
  'const petInputOn=()=>!!petTrial&&state.petStyleTrial===petTrial&&(!state.gateOpen||keepsRecoveryPadTaps(state));');
 s.once('  pointers.delete(id);const bit=pendingPetTouches.get(id);',
  '  const released=pointers.get(id);pointers.delete(id);if(released===K.jump&&!(held()&K.jump))cancelRecoveryJump(state);const bit=pendingPetTouches.get(id);');
 s.once('function clearInput(){keyboard.clear();pointers.clear();tap=0;',
  'function clearInput(){cancelRecoveryJump(state);keyboard.clear();pointers.clear();tap=0;');
 s.once('document.addEventListener("keyup",e=>keyboard.delete(e.code));',
  'document.addEventListener("keyup",e=>{const released=keyboard.get(e.code);keyboard.delete(e.code);if(released===K.jump&&!(held()&K.jump))cancelRecoveryJump(state);});\n'+
  'ui.screen.addEventListener("blur",()=>cancelRecoveryJump(state));');
 s.once('const input=held()|tap;tap=0;resetPetTaps();acc-=ms;\n    readEvents(advanceLevel(input));',
  'const physical=held(),input=physical|tap;tap=0;resetPetTaps();acc-=ms;\n    readEvents(advanceLevel(input,document.activeElement===ui.screen&&!!(physical&K.jump)));');
 return 'import {cancelRecoveryJump,keepsRecoveryPadTaps} from "./'+moduleName+'";\n'+s.get();
}
export async function prepareRecoveryDraft(){
 await Promise.all([read(baseline+'launch.mjs'),read(baseline+'candidate-pins.json')]);
 const {createCombinedRouter,probe}=await import(url(baseline+'launch.mjs')),base=await createCombinedRouter({petLoadout:true,niangaoImpact:true});
 const get=async path=>{const r=await probe(base,path);assert.equal(r.code,200,path);return r;};
 const [page,bench,sim,buffer]=await Promise.all([get(entry+baseQuery),get(entry+beforeBench),get(entry+beforeSim),read(moduleName)]);
 assert(buffer.includes("RECOVERY_TRIAL='"+RECOVERY_TRIAL+"'"),'Trial activation must match runtime');
 for(const [n,r] of [[beforeBench,bench],[beforeSim,sim]])assert.equal(sha(r.body),pin[n],n);
 const markup=change(page.body.toString());markup.once('src="./'+beforeBench+'"','src="./'+benchName+'"');
 const routes=new Map();
 const add=(path,body,r)=>routes.set(path,{body:Buffer.from(body),headers:r.headers});
 add(entry+optInQuery,markup.get(),page);add(entry+benchName,withRecoveryWorkbench(bench.body.toString()),bench);
 add(entry+simName,withRecoverySimulation(sim.body.toString()),sim);add(entry+moduleName,buffer,sim);
 for(const p of routes.keys())if(!p.includes('?'))assert.equal((await probe(base,p)).code,404,p);
 const route=async(req,res)=>{
  if(req.headers?.host!=='127.0.0.1:41774')return base(req,res);
  const p=req.url?.split('?',1)[0],hit=routes.get(p===entry?req.url:p);
  if(!hit)return base(req,res);
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{Allow:'GET, HEAD','Cache-Control':'no-store'}).end();return;}
  res.writeHead(200,{...hit.headers,'Content-Length':hit.body.length}).end(req.method==='HEAD'?undefined:hit.body);
 };
 return {base,route,probe,manifest:{parentLaunchSHA:pin[baseline+'launch.mjs'],optIn:entry+optInQuery,responseHashes:Object.fromEntries([...routes].map(([p,r])=>[p,sha(r.body)])),portOpened:false}};
}
