// Gesture-specific successor to 801, independent of the chapter selection fence.
// The current gameplay controller and its read-only return conditions are inherited byte-for-byte.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstat,readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';

export const HOST='127.0.0.1:41774',PICKER='/adventure/chapters/?chapterOverview=1';
const level='/adventure/suspended-lamp-lift/',q='?sixJourney=1';
export const CONTROLLER=level+'practice.mjs'+q,HELPER=level+'chapter-return.mjs'+q,ACTIVATION=level+'return-activation.mjs'+q;
const prev='../adventure-chapter-return-local-20261220/',overviewDir='../adventure-chapter-overview-local-20261220/',
 six='../adventure-six-journey-local-20261220/',g='../adventure-chapter-return-activation-20261220/';
const pins=Object.freeze({
 [prev+'launch.mjs']:'801501ce2c6ed99c411ce45d3a0a583f3e9ab01905a78e674582b1021199c13c',
 [prev+'candidate-pins.json']:'7f1bdcb377b6e47c7ac134a5683308fffc79e70efcc0e6484f4e75a7d4de0c26',
 [overviewDir+'candidate-pins.json']:'578dc3c84a8e7227046c4638549da88d4e4486b784f38fb96732a28fac1d85d0',
 [six+'candidate-pins.json']:'99a787cb7b1b170d9246cdc85a38b7213847c908a689a12694ce78ef4e5f8d6f',
 [g+'return-activation.mjs']:'3805f370241abf3c64c90044bc5d519df74ff90dd897ba43b62b87e68d06ab50'
});
const methods=['GET','HEAD'];
const safe=Object.freeze({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
const url=p=>new URL(p,import.meta.url),h=b=>createHash('sha256').update(b).digest('hex');
const sig=b=>({bytes:b.length,sha256:h(b)});
const send=(res,status,heads=safe,body)=>res.writeHead(status,heads).end(body);

async function regular(p,expected=pins[p]){
 const u=url(p),s=await lstat(u);assert(s.isFile()&&!s.isSymbolicLink(),p);
 const b=await readFile(u);if(expected)assert.equal(h(b),expected,p);return b;
}
async function original({chapterReturn,overview}){
 await Promise.all([regular(prev+'launch.mjs'),regular(prev+'candidate-pins.json')]);
 const base=await import(url(prev+'launch.mjs'));
 assert.equal(base.HOST,HOST);assert.equal(base.PICKER,PICKER);
 assert.equal(base.CONTROLLER,CONTROLLER);assert.equal(base.HELPER,HELPER);
 return base.createChapterReturnRouter({chapterReturn,overview});
}
export async function probe(app,path,{method='GET',host=HOST}={}){
 const r={};
 await app({url:path,method,headers:{host}},{writeHead(code,headers){r.code=code;r.headers=headers;return this;},end(body){r.body=body;}});
 assert(Number.isSafeInteger(r.code),path);return r;
}
function once(text,from,to){
 const ix=text.indexOf(from);
 assert(ix>=0&&ix===text.lastIndexOf(from),'Pinned return helper anchor moved: '+from);
 return text.slice(0,ix)+to+text.slice(ix+from.length);
}
function wire(source){
 let t=source.toString();
 t=once(t,' let ended=false;',' const activation=mountChapterReturnActivation(a);\n let ended=false;');
 t=once(t,'  a.hidden=!ok;a.inert=!ok;return ok;','  a.hidden=!ok;a.inert=!ok;if(!ok)activation.reset();return ok;');
 t=once(t,'if(e.isTrusted!==true||e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||a.hidden||a.inert){',
  'if(!activation.acceptClick(e)){');
 t=once(t,"a.removeEventListener('auxclick',block);a.removeEventListener('contextmenu',block);a.remove();",
  "a.removeEventListener('auxclick',block);a.removeEventListener('contextmenu',block);activation.dispose();a.remove();");
 return Buffer.from('import {mountChapterReturnActivation} from "./return-activation.mjs?sixJourney=1";\n'+t);
}
async function build(old){
 const [p,c,b,k,x]=await Promise.all([regular(prev+'candidate-pins.json').then(JSON.parse),probe(old,CONTROLLER),probe(old,HELPER),
  probe(old,PICKER),regular(g+'return-activation.mjs')]);
 assert.equal(c.code,200);assert.deepEqual(sig(c.body),p.responses[CONTROLLER]);
 assert.equal(b.code,200);assert.deepEqual(sig(b.body),p.responses[HELPER]);
 assert.equal(k.code,200);assert.deepEqual(sig(k.body),p.originalPicker);
 const cleanImport=/^import\s+\{mountChapterReturnActivation\}\s+from\s+"([^"]+)";/m;
 const body=wire(b.body),withGuard=body.toString(),activationPath=withGuard.match(cleanImport)?.[1];
 const module=new URL(activationPath,'http://'+HOST+HELPER);
 assert.equal(module.origin,'http://'+HOST);assert.equal(module.pathname+module.search,ACTIVATION);
 assert.equal((withGuard.match(/^import /gm)??[]).length,1);
 assert(!/^import\b/m.test(x.toString()),'Input guard must be its own leaf module');
 const linkPath=spec=>{
  const u=new URL(spec,'http://'+HOST+CONTROLLER);assert.equal(u.origin,'http://'+HOST);return u.pathname+u.search;
 };
 const oldScript=c.body.toString();
 const controllerImports=[...oldScript.matchAll(/^import[^;]+?\bfrom\s+"([^"]+)";/gm)].map(x=>linkPath(x[1]));
 const controllerDynamic=[...oldScript.matchAll(/\bimport\("([^"]+)"\)/gm)].map(x=>linkPath(x[1]));
 assert.equal(controllerImports.filter(p=>p===HELPER).length,1);
 assert.deepEqual(controllerDynamic,['/ai21-render/player.mjs']);
 const wrap=content=>({body:content,headers:{...b.headers,'Content-Length':content.length}});
 return {rows:{[HELPER]:wrap(body),[ACTIVATION]:wrap(x)},manifest:{
  version:1,scope:'explicit local-only chapter-return gesture guard; 801 only, no chapter-selection fence',
  inputs:pins,unchangedController:sig(c.body),unchangedPicker:sig(k.body),
  overrides:{[HELPER]:{before:sig(b.body),after:sig(body)}},newResponses:{[ACTIVATION]:sig(x)},
  controllerImports,controllerDynamic,deltaStaticClosure:{[HELPER]:[ACTIVATION],[ACTIVATION]:[]}
 }};
}
export async function computeChapterReturnGestureManifest(){return (await build(await original({chapterReturn:true,overview:true}))).manifest;}
export async function createChapterReturnGestureRouter({gestureGuard=false,chapterReturn=false,overview=false}={}){
 assert([gestureGuard,chapterReturn,overview].every(v=>typeof v==='boolean'));
 const old=await original({chapterReturn:gestureGuard||chapterReturn,overview});
 if(!gestureGuard)return old;
 const built=await build(old),expected=JSON.parse(await regular('candidate-pins.json'));
 assert.deepEqual(built.manifest,expected,'Unapproved chapter-return gesture responses');
 return (req,res)=>{
  const raw=req.url??'',path=raw.split(/[?#]/,1)[0];
  if(path===ACTIVATION.split('?',1)[0]&&(req.headers?.host!==HOST||raw!==ACTIVATION))return send(res,404);
  const row=req.headers?.host===HOST&&(raw===HELPER||raw===ACTIVATION)?built.rows[raw]:null;
  if(!row)return old(req,res);
  if(!methods.includes(req.method))return send(res,405,{...safe,Allow:'GET, HEAD'});
  return send(res,200,row.headers,req.method==='HEAD'?undefined:Buffer.from(row.body));
 };
}
export async function checkChapterReturnGesture(){
 const [on,oldOn,off,cp,sp]=await Promise.all([
  createChapterReturnGestureRouter({gestureGuard:true}),original({chapterReturn:true,overview:true}),createChapterReturnGestureRouter(),
  regular(overviewDir+'candidate-pins.json').then(JSON.parse),regular(six+'candidate-pins.json').then(JSON.parse)
 ]);
 const protectedRoutes=new Set(['/','/classic/','/api/room','/ws','/ai21-render/player.mjs','/adventure/level/','/adventure/level/workbench.mjs',
  '/adventure/progression/index.mjs','/adventure/progression/windbell-host.mjs','/adventure/ridge/','/adventure/ridge/adventure-xp.mjs',
  '/adventure/workshop/','/adventure/workshop/workshop-game.mjs','/adventure/workshop/workshop.css',
  '/adventure/dual-seal-yard/?fourJourney=1','/adventure/dual-seal-yard/practice.mjs?fourJourney=1',
  '/adventure/copper-rain-corridor/?fiveJourney=1','/adventure/copper-rain-corridor/practice.mjs?fiveJourney=1',
  CONTROLLER,...Object.keys(cp.newResponses),...Object.keys(cp.originalReaderResponses),...Object.keys(sp.responses)]);
 for(const p of protectedRoutes)for(const method of methods){
  const [a,b]=await Promise.all([probe(on,p,{method}),probe(oldOn,p,{method})]);assert.deepEqual(a,b,p);
 }
 for(const p of [HELPER,ACTIVATION]){
  const [get,head]=await Promise.all([probe(on,p),probe(on,p,{method:'HEAD'})]);
  assert.equal(get.code,200,p);assert.equal(head.code,200,p);assert.deepEqual(get.headers,head.headers,p);
  assert.equal(get.headers['Content-Length'],get.body.length,p);assert.equal(head.body,undefined,p);
  for(const method of methods){
   assert.equal((await probe(off,p,{method})).code,404,p);
   assert.equal((await probe(on,p,{method,host:'localhost:41774'})).code,404,p);
   assert.equal((await probe(on,p,{method,host:'127.0.0.1:41775'})).code,404,p);
   assert.equal((await probe(on,p.split('?')[0],{method})).code,404,p);
   assert.equal((await probe(on,p+'&sixJourney=1',{method})).code,404,p);
   assert.equal((await probe(on,p.replace(q,'?stage6Tuning=1'),{method})).code,404,p);
  }
  assert.equal((await probe(on,p,{method:'POST'})).code,405,p);
 }
 assert.equal((await probe(oldOn,ACTIVATION)).code,404);
 assert.notDeepEqual((await probe(oldOn,HELPER)).body,(await probe(on,HELPER)).body);
 return {status:'SEALED_LOCAL_CHAPTER_RETURN_GESTURE_GUARD',protectedGetHead:protectedRoutes.size*methods.length,
  changedOldResponses:1,addedPrivateResponses:1,oldStageControllerUnchanged:true,chapterSelectionFence:false,
  sealSHA:h(await regular('candidate-pins.json')),browserOpened:false,listenerOpened:false,published:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [flag='--check',...extra]=process.argv.slice(2);assert(!extra.length);
  if(flag==='--manifest-draft')console.log(JSON.stringify(await computeChapterReturnGestureManifest(),null,2));
  else if(flag==='--check')console.log(JSON.stringify(await checkChapterReturnGesture(),null,2));
  else{
   assert.equal(flag,'--return-gesture-guard','Use --check, --manifest-draft, or explicitly --return-gesture-guard');
   const app=await createChapterReturnGestureRouter({gestureGuard:true});
   const server=createServer((req,res)=>Promise.resolve().then(()=>app(req,res)).catch(()=>{
    if(!res.headersSent)res.writeHead(500,safe);res.end();
   }));
   await new Promise((ok,no)=>{server.once('error',no);server.listen(41774,'127.0.0.1',ok);});
   console.log('仅本机返章触控防误触候选 http://'+HOST+PICKER);
  }
 }catch(e){console.error(e.code==='EADDRINUSE'?'HOLD: 已有本机端口监听，不替换。':'HOLD: '+e.message);process.exitCode=2;}
}
