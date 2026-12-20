// Standalone, explicit loopback practice. Existing routes are always delegated to their pinned ancestor.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstat,readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';

export const HOST='127.0.0.1:41774',ENTRY='/adventure/paper-lantern-fork/',QUERY='?paperForkPractice=1';
export const PAGE=ENTRY+QUERY,CSS=ENTRY+'practice.css'+QUERY,CONTROLLER=ENTRY+'practice.mjs'+QUERY,
 CORE=ENTRY+'paper-lantern-fork.mjs'+QUERY,VIEW=ENTRY+'fork-view.mjs'+QUERY,
 SCENE=ENTRY+'fork-scene.mjs'+QUERY,INPUT=ENTRY+'one-finger-input.mjs'+QUERY;
const prior='../adventure-chapter-ridge-prestart-local-20261220/';
const style='../paper-lantern-fork-dom-20261220/fork-view.css';
const dom='../paper-lantern-fork-dom-20261220/fork-view.mjs';
const core='../adventure-paper-lantern-fork-core-20261220/paper-lantern-fork.mjs';
const scene='../paper-lantern-fork-canvas-20261220/fork-scene.mjs';
const input='../adventure-stage4-input-20261220/stage4-input.mjs';
const pins=Object.freeze({
 [prior+'launch.mjs']:'a0e060bd749bf8af9e88bca69ac1f2db9b23b0f339da7382406bfb218209bd09',
 [prior+'candidate-pins.json']:'f1723fd74521f215c86b7fe0a7e076fdeb2c532aa71ad2a18ae3d555311a9bc5',
 [style]:'f3796badc20f9eb022992169344c09ea78174d5ebdc5a0b9fd5669a19dbf8beb',
 [dom]:'704f3d9b8d2ed4cea50c050f0cec6e17bdaec99e0306b73ed2dcc6d2c602115a',
 [core]:'207f4fa6ab95c59809eac1501339659043cd6e4f92a8e1db160d8f98ea380502',
 [scene]:'09effe35a0da845e45c0b60023248ca2871aed05b758f378b5c340bac8a786ac',
 [input]:'7af68e47a39231e061d26e9ae6ac466544228e0ac5cbc692b4c924d35f8fa37c'
});
const origin='http://'+HOST,at=p=>new URL(p,import.meta.url);
const sha=b=>createHash('sha256').update(b).digest('hex'),sig=b=>({bytes:b.length,sha256:sha(b)});
const types=Object.freeze({page:'text/html; charset=utf-8',style:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8'});
const ordinaryHeaders=Object.freeze({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
const pageHeaders=Object.freeze({...ordinaryHeaders,'Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"});
const known=Object.freeze([PAGE,CSS,CONTROLLER,CORE,VIEW,SCENE,INPUT]),methods=Object.freeze(['GET','HEAD']);
const send=(res,code,headers=ordinaryHeaders,body)=>res.writeHead(code,headers).end(body);
async function lock(p){
 const u=at(p),s=await lstat(u);assert(s.isFile()&&!s.isSymbolicLink(),p);
 const a=await readFile(u);if(pins[p])assert.equal(sha(a),pins[p],p);return a;
}
async function parent(){
 await Promise.all([lock(prior+'launch.mjs'),lock(prior+'candidate-pins.json')]);
 const m=await import(at(prior+'launch.mjs'));assert.equal(m.HOST,HOST);return m;
}
export async function probe(app,path,{method='GET',host=HOST}={}){
 const r={};
 await app({url:path,method,headers:{host}},{writeHead(code,headers){r.code=code;r.headers=headers;return this;},end(body){r.body=body;}});
 assert(Number.isSafeInteger(r.code),path);return r;
}
const relative=(p,s)=>{const u=new URL(s,origin+p);assert.equal(u.origin,origin);return u.pathname+u.search;};
async function build(old){
 const [page,css,controller,rules,view,art,key]=await Promise.all(['practice.html',style,'practice.mjs',core,dom,scene,input].map(lock));
 const enc={ [PAGE]:page,[CSS]:css,[CONTROLLER]:controller,[CORE]:rules,[VIEW]:view,[SCENE]:art,[INPUT]:key };
 const html=page.toString(),ctrl=controller.toString();
 assert.equal(html.split('src="./practice.mjs?paperForkPractice=1"').length,2);
 assert.equal(html.split('href="./practice.css?paperForkPractice=1"').length,2);
 assert(!/\b(?:localStorage|sessionStorage|indexedDB|document\.cookie)\b/.test(ctrl));
 assert(!/<a(?:\s|>)/i.test(html));
 const imports=[...ctrl.matchAll(/^import\b.*?['"]([^'"]+)['"]/gm)].map(m=>relative(CONTROLLER,m[1]));
 assert.deepEqual(imports,[CORE,VIEW,SCENE,INPUT]);
 const dynamic=[...ctrl.matchAll(/\bimport\(['"]([^'"]+)['"]\)/g)].map(m=>relative(CONTROLLER,m[1]));
 assert.deepEqual(dynamic,['/ai21-render/player.mjs']);
 const oldActor=await probe(old,dynamic[0]);assert.equal(oldActor.code,200);assert(oldActor.body?.length>0);
 const rows=new Map(known.map(k=>[k,{body:enc[k],headers:{...(k===PAGE?pageHeaders:ordinaryHeaders),
  'Content-Type':k===PAGE?types.page:k===CSS?types.style:types.js,'Content-Length':enc[k].length}}]));
 return {rows,manifest:{version:1,scope:'exact enabled loopback paper-lantern exercise only; no saves, rewards, or chapter links',
  entry:PAGE,controller:CONTROLLER,inputs:pins,own:{'practice.html':sig(page),'practice.mjs':sig(controller)},
  responses:Object.fromEntries(known.map(k=>[k,sig(enc[k])])),
  closure:{[PAGE]:[CSS,CONTROLLER],[CONTROLLER]:imports,existingDynamic:dynamic,originalActor:sig(oldActor.body)}}};
}
export async function computeManifest(){
 return (await build(await (await parent()).createChapterRidgePrestartRouter({ridgePrestart:true}))).manifest;
}
export async function createPaperForkPracticeRouter({practice=false}={}){
 assert.equal(typeof practice,'boolean');
 const p=await parent(),old=await p.createChapterRidgePrestartRouter({ridgePrestart:practice});
 let rows=null;
 if(practice){
  const [compiled,file]=await Promise.all([build(old),lock('candidate-pins.json')]);
  assert.deepEqual(compiled.manifest,JSON.parse(file),'Unapproved paper-lantern response graph');rows=compiled.rows;
 }
 return (req,res)=>{
  const raw=req.url??'',path=raw.split(/[?#]/,1)[0];
  if(path!==ENTRY.slice(0,-1)&&!path.startsWith(ENTRY))return old(req,res);
  const row=rows?.get(raw);
  if(!row||req.headers?.host!==HOST)return send(res,404);
  if(!methods.includes(req.method))return send(res,405,{...ordinaryHeaders,Allow:'GET, HEAD'});
  return send(res,200,row.headers,req.method==='HEAD'?undefined:Buffer.from(row.body));
 };
}
export async function checkPaperForkPractice(){
 const p=await parent();
 const [on,off,priorOn,priorOff]=await Promise.all([createPaperForkPracticeRouter({practice:true}),
  createPaperForkPracticeRouter(),p.createChapterRidgePrestartRouter({ridgePrestart:true}),p.createChapterRidgePrestartRouter()]);
 const m=JSON.parse(await lock('candidate-pins.json'));
 const protectedRoutes=['/','/classic/','/ws','/api/room','/ai21-render/player.mjs','/adventure/level/','/adventure/level/workbench.mjs',
  '/adventure/ridge/',p.BOOT,p.LAB,p.AUTHORITY,'/adventure/ridge/ridge-entry.mjs','/adventure/workshop/',
  '/adventure/workshop/workshop-game.mjs','/adventure/dual-seal-yard/?fourJourney=1','/adventure/copper-rain-corridor/?fiveJourney=1',
  '/adventure/suspended-lamp-lift/?sixJourney=1','/adventure/suspended-lamp-lift/practice.mjs?sixJourney=1',
  '/adventure/suspended-lamp-lift/chapter-return.mjs?sixJourney=1',p.PICKER,'/adventure/chapters/chapter-overview.mjs?chapterOverview=1',
  '/adventure/chapters/chapter-view.mjs?chapterOverview=1','/adventure/progression/index.mjs','/adventure/progression/windbell-host.mjs'];
 let unchanged=0,denied=0;
 for(const k of protectedRoutes)for(const method of methods){
  const opts={method},actual=await probe(on,k,opts),base=await probe(priorOn,k,opts);
  assert.deepEqual(actual,base,k);assert(!base.body?.includes(ENTRY),k);unchanged++;
  assert.deepEqual(await probe(off,k,opts),await probe(priorOff,k,opts),k);unchanged++;
 }
 for(const k of known){
  const [g,h]=await Promise.all([probe(on,k),probe(on,k,{method:'HEAD'})]);assert.equal(g.code,200,k);assert.equal(h.code,200,k);
  assert.deepEqual(h.headers,g.headers,k);assert.equal(h.body,undefined,k);assert.equal(g.headers['Content-Length'],g.body.length,k);
  assert.deepEqual(sig(g.body),m.responses[k],k);
  for(const method of methods)for(const item of [probe(off,k,{method}),probe(on,k,{method,host:'localhost:41774'}),
   probe(on,k,{method,host:'127.0.0.1:41775'}),probe(on,k.split('?')[0],{method}),
   probe(on,k+'&paperForkPractice=1',{method}),probe(on,k.replace(QUERY,'?paperForkPractice=0'),{method}),
   probe(on,k.replace(QUERY,'?chapterOverview=1'),{method})]){
    assert.equal((await item).code,404,k);denied++;
   }
  assert.equal((await probe(on,k,{method:'POST'})).code,405,k);denied++;
 }
 assert.equal((await probe(on,ENTRY.slice(0,-1)+QUERY)).code,404);
 assert.equal((await probe(on,ENTRY+'next.mjs'+QUERY)).code,404);
 return {status:'SEALED_PAPER_LANTERN_FORK_LOCAL_ONLY',entry:origin+PAGE+'#role=0',resources:known.length,
  unchanged,denied,sealSHA:sha(await lock('candidate-pins.json')),
  browserOpened:false,listenerOpened:false,published:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [flag='--check',...extra]=process.argv.slice(2);assert.equal(extra.length,0);
  if(flag==='--check')console.log(JSON.stringify(await checkPaperForkPractice(),null,2));
  else if(flag==='--manifest-draft')console.log(JSON.stringify(await computeManifest(),null,2));
  else{
   assert.equal(flag,'--paper-fork-practice','Use --check, --manifest-draft, or --paper-fork-practice');
   const app=await createPaperForkPracticeRouter({practice:true});
   const server=createServer((req,res)=>Promise.resolve().then(()=>app(req,res)).catch(()=>{
    if(!res.headersSent)res.writeHead(500,ordinaryHeaders);res.end();
   }));
   await new Promise((yes,no)=>{server.once('error',no);server.listen(41774,'127.0.0.1',yes);});
   console.log('仅本机纸灯岔桥 '+origin+PAGE+'#role=0');
  }
 }catch(e){console.error('HOLD: '+e.message);process.exitCode=2;}
}
