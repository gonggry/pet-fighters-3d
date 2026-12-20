import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstat,readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
import {wireChapterSelection} from './wire-selection.mjs';

const previous='../adventure-chapter-return-local-20261220/',overviewDir='../adventure-chapter-overview-local-20261220/',
 six='../adventure-six-journey-local-20261220/';
export const HOST='127.0.0.1:41774',PICKER='/adventure/chapters/?chapterOverview=1',
 VIEW='/adventure/chapters/chapter-view.mjs?chapterOverview=1';
const pins=Object.freeze({
 [previous+'launch.mjs']:'801501ce2c6ed99c411ce45d3a0a583f3e9ab01905a78e674582b1021199c13c',
 [previous+'candidate-pins.json']:'7f1bdcb377b6e47c7ac134a5683308fffc79e70efcc0e6484f4e75a7d4de0c26',
 [overviewDir+'launch.mjs']:'f2fd017f6543dbc3a03fb9543ddc74c99cf76e514d514fe40a867c5ddfc53b81',
 [overviewDir+'candidate-pins.json']:'578dc3c84a8e7227046c4638549da88d4e4486b784f38fb96732a28fac1d85d0',
 [six+'candidate-pins.json']:'99a787cb7b1b170d9246cdc85a38b7213847c908a689a12694ce78ef4e5f8d6f'
});
const h=b=>createHash('sha256').update(b).digest('hex'),sig=b=>({bytes:b.length,sha256:h(b)});
const url=s=>new URL(s,import.meta.url);
const methods=['GET','HEAD'];
async function regular(p,expected=pins[p]){
 const u=url(p),st=await lstat(u);assert(st.isFile()&&!st.isSymbolicLink(),p);
 const b=await readFile(u);if(expected)assert.equal(h(b),expected,p);return b;
}
async function original({chapterReturn,overview}){
 await Promise.all([regular(previous+'launch.mjs'),regular(previous+'candidate-pins.json'),regular(overviewDir+'launch.mjs'),regular(overviewDir+'candidate-pins.json')]);
 const a=await import(url(previous+'launch.mjs'));
 assert.equal(a.HOST,HOST);assert.equal(a.PICKER,PICKER);
 return a.createChapterReturnRouter({chapterReturn,overview});
}
export async function probe(app,path,{method='GET',host=HOST}={}){
 const r={};
 await app({url:path,method,headers:{host}},{writeHead(code,headers){r.code=code;r.headers=headers;return this;},end(body){r.body=body;}});
 assert(Number.isSafeInteger(r.code),path);return r;
}
async function compose(old){
 const [p,b,wire]=await Promise.all([regular(overviewDir+'candidate-pins.json').then(JSON.parse),probe(old,VIEW),regular('wire-selection.mjs')]);
 assert.equal(b.code,200);assert.deepEqual(sig(b.body),p.newResponses[VIEW]);
 const body=Buffer.from(wireChapterSelection(b.body.toString()));
 const response={body,headers:{...b.headers,'Content-Length':body.length}};
 return {response,manifest:{version:1,scope:'explicit optional loopback chapter selection guard; no new route',
  inputs:pins,sourceTransform:sig(wire),overrides:{[VIEW]:{before:sig(b.body),after:sig(body)}}}};
}
export async function computeChapterSelectionManifest(){return (await compose(await original({chapterReturn:true,overview:true}))).manifest;}
export async function createChapterSelectionRouter({selectionFence=false,chapterReturn=false,overview=false}={}){
 assert([selectionFence,chapterReturn,overview].every(x=>typeof x==='boolean'));
 const old=await original({chapterReturn,overview:overview||selectionFence});
 if(!selectionFence)return old;
 const c=await compose(old),p=JSON.parse(await regular('candidate-pins.json'));
 assert.deepEqual(c.manifest,p,'Unapproved chapter selection change');
 return (req,res)=>{
  if(req.headers?.host!==HOST||req.url!==VIEW||!methods.includes(req.method))return old(req,res);
  return res.writeHead(200,c.response.headers).end(req.method==='HEAD'?undefined:Buffer.from(c.response.body));
 };
}
export async function checkChapterSelection(){
 const [originalOverview,originalReturn,currentOverview,currentReturn,defaultOff,ov,rt,history]=await Promise.all([
  original({chapterReturn:false,overview:true}),original({chapterReturn:true,overview:true}),
  createChapterSelectionRouter({selectionFence:true}),createChapterSelectionRouter({selectionFence:true,chapterReturn:true}),
  createChapterSelectionRouter(),regular(overviewDir+'candidate-pins.json').then(JSON.parse),
  regular(previous+'candidate-pins.json').then(JSON.parse),regular(six+'candidate-pins.json').then(JSON.parse)
 ]);
 const protectedRoutes=new Set(['/','/classic/','/api/room','/ws','/ai21-render/player.mjs','/adventure/level/','/adventure/level/workbench.mjs',
  '/adventure/progression/index.mjs','/adventure/ridge/','/adventure/ridge/adventure-xp.mjs','/adventure/workshop/',
  '/adventure/workshop/workshop-game.mjs','/adventure/dual-seal-yard/?fourJourney=1','/adventure/copper-rain-corridor/?fiveJourney=1',
  ...Object.keys(ov.newResponses),...Object.keys(ov.originalReaderResponses),...Object.keys(rt.responses),...Object.keys(history.responses)]);
 protectedRoutes.delete(VIEW);
 for(const p of protectedRoutes)for(const method of methods){
  const [initial,tail,standalone,combined]=await Promise.all([probe(originalOverview,p,{method}),probe(originalReturn,p,{method}),
   probe(currentOverview,p,{method}),probe(currentReturn,p,{method})]);
  assert.deepEqual(initial,standalone,p);assert.deepEqual(tail,combined,p);
 }
 for(const app of [currentOverview,currentReturn]){
  const [g,head,old]=await Promise.all([probe(app,VIEW),probe(app,VIEW,{method:'HEAD'}),probe(originalOverview,VIEW)]);
  assert.equal(g.code,200);assert.equal(head.code,200);assert.equal(head.body,undefined);
  assert.deepEqual(g.headers,head.headers);assert.equal(g.headers['Content-Length'],g.body.length);assert.notDeepEqual(g.body,old.body);
  for(const method of methods){
   assert.equal((await probe(defaultOff,VIEW,{method})).code,404);
   assert.equal((await probe(app,VIEW,{method,host:'localhost:41774'})).code,404);
   assert.equal((await probe(app,VIEW.split('?')[0],{method})).code,404);
   assert.equal((await probe(app,VIEW+'&chapterOverview=1',{method})).code,404);
   assert.equal((await probe(app,VIEW.replace('?chapterOverview=1','?sixJourney=1'),{method})).code,404);
  }
  assert.equal((await probe(app,VIEW,{method:'POST'})).code,405);
 }
 return {status:'SEALED_CHAPTER_SELECTION_FENCE',protectedGetHead:protectedRoutes.size*methods.length*2,newResponses:0,changedResponses:1,
  sealSHA:h(await regular('candidate-pins.json')),browserOpened:false,listenerOpened:false,published:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [flag='--check',...extra]=process.argv.slice(2);
  if(flag==='--manifest-draft'){assert(!extra.length);console.log(JSON.stringify(await computeChapterSelectionManifest(),null,2));}
  else if(flag==='--check'){assert(!extra.length);console.log(JSON.stringify(await checkChapterSelection(),null,2));}
  else{
   assert.equal(flag,'--chapter-selection');assert(extra.length===0||(extra.length===1&&extra[0]==='--chapter-return'));
   const app=await createChapterSelectionRouter({selectionFence:true,chapterReturn:extra.length===1});
   const server=createServer((req,res)=>Promise.resolve().then(()=>app(req,res)).catch(()=>{
    if(!res.headersSent)res.writeHead(500,{'Cache-Control':'no-store'});res.end();
   }));
   await new Promise((yes,no)=>{server.once('error',no);server.listen(41774,'127.0.0.1',yes);});
   console.log('仅本机章节选择防误触候选 http://'+HOST+PICKER);
  }
 }catch(e){console.error(e.code==='EADDRINUSE'?'HOLD: 已有本机端口监听，不替换。':'HOLD: '+e.message);process.exitCode=2;}
}
