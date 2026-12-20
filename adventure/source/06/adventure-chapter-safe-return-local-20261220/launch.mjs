// Explicit local mode joining two frozen, non-overlapping response changes. No copied game source.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstat,readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';

export const HOST='127.0.0.1:41774';
export const ENTRY='/adventure/chapters/',QUERY='?chapterOverview=1',PICKER=ENTRY+QUERY;
export const VIEW=ENTRY+'chapter-view.mjs'+QUERY;
const stage='/adventure/suspended-lamp-lift/',q='?sixJourney=1';
export const CONTROLLER=stage+'practice.mjs'+q,HELPER=stage+'chapter-return.mjs'+q,ACTIVATION=stage+'return-activation.mjs'+q;
const O='http://'+HOST,methods=['GET','HEAD'];
const refs=Object.freeze({
 base:Object.freeze(['../adventure-chapter-return-local-20261220/',
  '801501ce2c6ed99c411ce45d3a0a583f3e9ab01905a78e674582b1021199c13c','7f1bdcb377b6e47c7ac134a5683308fffc79e70efcc0e6484f4e75a7d4de0c26']),
 selection:Object.freeze(['../adventure-chapter-selection-fence-local-20261220/',
  '0ab0e8f2b7eaa8e0aa46218cc058d47a3bc6f4850ae83c5e2c4bde3c4e92db82','079327ec4012677f82025e0da3365eda919e4dcd61eaa3ea69642ed8276715a5']),
 gesture:Object.freeze(['../adventure-chapter-return-gesture-local-20261220/',
  '12035c7ee18c6331c9f63bd23faccbc3373542cad86b5790b2874dfa6638e8fc','7c5c622ff8ad4c56f069f50ed06471bbff4006ea7aa0195977ef240a3ceaeb7c'])
});
const at=p=>new URL(p,import.meta.url);
const hash=b=>createHash('sha256').update(b).digest('hex');
const signature=b=>({bytes:b.length,sha256:hash(b)});
async function locked(p,expected){
 const u=at(p),s=await lstat(u);assert(s.isFile()&&!s.isSymbolicLink(),p);
 const b=await readFile(u);if(expected)assert.equal(hash(b),expected,p);return b;
}
async function branch([dir,launch,seal]){
 const [,p]=await Promise.all([locked(dir+'launch.mjs',launch),locked(dir+'candidate-pins.json',seal)]);
 const api=await import(at(dir+'launch.mjs'));
 assert.equal(api.HOST,HOST);assert.equal(api.PICKER,PICKER);return {api,manifest:JSON.parse(p)};
}
export async function probe(app,path,{method='GET',host=HOST}={}){
 const r={};
 await app({url:path,method,headers:{host}},{writeHead(code,headers){r.code=code;r.headers=headers;return this;},end(body){r.body=body;}});
 assert(Number.isSafeInteger(r.code),path);return r;
}
async function pair(app,path){
 const [get,head]=await Promise.all([probe(app,path),probe(app,path,{method:'HEAD'})]);
 assert.equal(get.code,200,path);assert.equal(head.code,200,path);assert.equal(head.body,undefined,path);
 assert.deepEqual(get.headers,head.headers,path);assert.equal(get.headers['Content-Length'],get.body.length,path);
 return signature(get.body);
}
async function build(){
 const [s,g]=await Promise.all([branch(refs.selection),branch(refs.gesture)]);
 for(const m of [s.manifest,g.manifest]){
  assert.equal(m.inputs[refs.base[0]+'launch.mjs'],refs.base[1]);
  assert.equal(m.inputs[refs.base[0]+'candidate-pins.json'],refs.base[2]);
 }
 assert.equal(s.api.VIEW,VIEW);assert.equal(g.api.HELPER,HELPER);assert.equal(g.api.ACTIVATION,ACTIVATION);assert.equal(g.api.CONTROLLER,CONTROLLER);
 assert.deepEqual(Object.keys(s.manifest.overrides),[VIEW]);
 assert.deepEqual(Object.keys(g.manifest.overrides),[HELPER]);
 assert.deepEqual(Object.keys(g.manifest.newResponses),[ACTIVATION]);
 assert.deepEqual(g.manifest.deltaStaticClosure,{[HELPER]:[ACTIVATION],[ACTIVATION]:[]});
 const [left,right]=await Promise.all([s.api.createChapterSelectionRouter({selectionFence:true,chapterReturn:true}),
  g.api.createChapterReturnGestureRouter({gestureGuard:true})]);
 assert.deepEqual(await pair(right,VIEW),s.manifest.overrides[VIEW].before);
 assert.deepEqual(await pair(left,HELPER),g.manifest.overrides[HELPER].before);
 assert.equal((await probe(left,ACTIVATION)).code,404);
 const app=(req,res)=>{
  const exact=req.headers?.host===HOST&&req.url===VIEW&&methods.includes(req.method);
  return (exact?left:right)(req,res);
 };
 const paths=[VIEW,HELPER,ACTIVATION,CONTROLLER,PICKER];
 const [view,helper,activation,controller,picker]=await Promise.all(paths.map(p=>pair(app,p)));
 assert.deepEqual(view,s.manifest.overrides[VIEW].after);
 assert.deepEqual(helper,g.manifest.overrides[HELPER].after);
 assert.deepEqual(activation,g.manifest.newResponses[ACTIVATION]);
 assert.deepEqual(controller,g.manifest.unchangedController);assert.deepEqual(picker,g.manifest.unchangedPicker);
 return {app,manifest:{version:1,scope:'explicit loopback union of two exact, independently verified fixes; default unchanged',
  inputs:Object.fromEntries(Object.values(refs).flatMap(([dir,l,m])=>[[dir+'launch.mjs',l],[dir+'candidate-pins.json',m]])),
  dispatchSelectionOnly:VIEW,unchanged:{[CONTROLLER]:controller,[PICKER]:picker},
  overrides:{[VIEW]:{before:s.manifest.overrides[VIEW].before,after:view},
   [HELPER]:{before:g.manifest.overrides[HELPER].before,after:helper}},
  added:{[ACTIVATION]:activation},deltaStaticClosure:g.manifest.deltaStaticClosure}};
}
export async function computeChapterSafeReturnManifest(){return (await build()).manifest;}
export async function createChapterSafeReturnRouter({safeReturn=false}={}){
 assert.equal(typeof safeReturn,'boolean');
 if(!safeReturn)return (await branch(refs.base)).api.createChapterReturnRouter();
 const [bundle,sealed]=await Promise.all([build(),locked('candidate-pins.json').then(JSON.parse)]);
 assert.deepEqual(bundle.manifest,sealed,'Unapproved safe-return response graph');
 return bundle.app;
}
export async function checkChapterSafeReturn(){
 const b=await branch(refs.base);
 const [on,off,oldOn,oldOff]=await Promise.all([
  createChapterSafeReturnRouter({safeReturn:true}),createChapterSafeReturnRouter(),
  b.api.createChapterReturnRouter({chapterReturn:true}),b.api.createChapterReturnRouter()
 ]);
 const graph=new Map(),active=new Set();
 async function staticTree(path){
  if(active.has(path))throw Error('Static module cycle: '+path);
  if(graph.has(path))return;
  active.add(path);
  const r=await probe(on,path);assert.equal(r.code,200,path);
  for(const [_,spec] of r.body.toString().matchAll(/^(?:import|export)\s+(?:(?:[^;]+?\bfrom\s+)?['"]([^'"]+)['"])/gm)){
   const child=new URL(spec,O+path);assert.equal(child.origin,O);
   await staticTree(child.pathname+child.search);
  }
  active.delete(path);graph.set(path,signature(r.body));
 }
 await staticTree(ENTRY+'chapter-host.mjs'+QUERY);await staticTree(CONTROLLER);
 const protectedRoutes=new Set(['/','/classic/','/api/room','/ws','/ai21-render/player.mjs','/adventure/level/','/adventure/level/workbench.mjs',
  '/adventure/progression/index.mjs','/adventure/progression/windbell-host.mjs','/adventure/ridge/','/adventure/ridge/adventure-xp.mjs',
  '/adventure/workshop/','/adventure/workshop/workshop-game.mjs','/adventure/workshop/workshop.css','/adventure/dual-seal-yard/?fourJourney=1',
  '/adventure/copper-rain-corridor/?fiveJourney=1',stage+q,CONTROLLER,PICKER,...graph.keys()]);
 const history=[
  ['../adventure-chapter-overview-local-20261220/','578dc3c84a8e7227046c4638549da88d4e4486b784f38fb96732a28fac1d85d0'],
  ['../adventure-six-journey-local-20261220/','99a787cb7b1b170d9246cdc85a38b7213847c908a689a12694ce78ef4e5f8d6f'],
  ['../adventure-five-journey-local-20261220/','cc96304d8bb9032d6dae6954a52a106a84ba015d69caedd7f1d7d3523d4d9f70'],
  ['../adventure-four-journey-local-20261220/','c051d8997dbf0c53c657847094b4518d55ab2e66d451506cdbe4e033a05c5ac4'],
  [refs.base[0],refs.base[2]]
 ];
 for(const [dir,pin] of history){
  const m=JSON.parse(await locked(dir+'candidate-pins.json',pin));
  for(const sect of [m.responses,m.newResponses,m.originalReaderResponses])
   for(const p of Object.keys(sect??{}))if(p.startsWith('/'))protectedRoutes.add(p);
 }
 for(const p of [VIEW,HELPER,ACTIVATION])protectedRoutes.delete(p);
 for(const p of protectedRoutes)for(const method of methods){
  const [a,c,k,n]=await Promise.all([probe(on,p,{method}),probe(oldOn,p,{method}),probe(off,p,{method}),probe(oldOff,p,{method})]);
  assert.deepEqual(a,c,p);assert.deepEqual(k,n,p);
 }
 const pins=JSON.parse(await locked('candidate-pins.json'));
 for(const [p,expected] of [[VIEW,pins.overrides[VIEW].after],[HELPER,pins.overrides[HELPER].after],[ACTIVATION,pins.added[ACTIVATION]]]){
  assert.deepEqual(await pair(on,p),expected);
  assert.deepEqual(graph.get(p),expected);
  assert.equal((await probe(on,p,{method:'POST'})).code,405);
  for(const method of methods){
   const closed=[probe(off,p,{method}),probe(on,p,{method,host:'localhost:41774'}),
    probe(on,p,{method,host:'127.0.0.1:41775'}),probe(on,p.split('?')[0],{method}),probe(on,p+'&x=1',{method}),
    probe(on,p.replace(/\?.+$/,'?stage6Tuning=1'),{method})];
   for(const r of await Promise.all(closed))assert.equal(r.code,404,p);
  }
 }
 return {status:'SEALED_CHAPTER_SAFE_RETURN_LOCAL',singleFlag:'--chapter-safe-return',entry:O+PICKER,defaultOff:true,
  oldGetHeadOn:protectedRoutes.size*methods.length,oldGetHeadOff:protectedRoutes.size*methods.length,
  newResponseCount:1,changedResponseCount:2,staticModules:graph.size,staticCycles:0,actualResponseSignatures:{
   [VIEW]:graph.get(VIEW),[HELPER]:graph.get(HELPER),[ACTIVATION]:graph.get(ACTIVATION)},
  sealSHA:hash(await locked('candidate-pins.json')),browserOpened:false,listenerOpened:false,published:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [flag='--check',...extra]=process.argv.slice(2);assert(!extra.length);
  if(flag==='--check')console.log(JSON.stringify(await checkChapterSafeReturn(),null,2));
  else if(flag==='--manifest-draft')console.log(JSON.stringify(await computeChapterSafeReturnManifest(),null,2));
  else{
   assert.equal(flag,'--chapter-safe-return','Use --check, --manifest-draft, or the single explicit --chapter-safe-return');
   const app=await createChapterSafeReturnRouter({safeReturn:true});
   const server=createServer((req,res)=>Promise.resolve().then(()=>app(req,res)).catch(()=>{
    if(!res.headersSent)res.writeHead(500,{'Cache-Control':'no-store'});res.end();
   }));
   await new Promise((ok,no)=>{server.once('error',no);server.listen(41774,'127.0.0.1',ok);});
   console.log('仅本机章览＋返章候选 '+O+PICKER);
  }
 }catch(e){console.error(e.code==='EADDRINUSE'?'HOLD: 已有本机端口监听，不替换。':'HOLD: '+e.message);process.exitCode=2;}
}
