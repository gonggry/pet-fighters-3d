// An explicit new local chapter endpoint. All older responses delegate untouched to the sealed six-journey base.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstat,readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';

export const HOST='127.0.0.1:41774',ENTRY='/adventure/chapters/',QUERY='?chapterOverview=1';
export const paths=Object.freeze(['','chapter-host.mjs','chapter-overview.mjs','chapter-view.mjs','chapter.css','chapter-xp.mjs'].map(x=>ENTRY+x+QUERY));
export const directReaderPaths=Object.freeze([
 '/adventure/ridge/ridge-gate.mjs','/adventure/workshop/workshop-gate.mjs',
 '/adventure/ridge/ridge-settlement.mjs','/adventure/workshop/workshop-settlement.mjs','/adventure/workshop/workshop-game.mjs',
 '/adventure/dual-seal-yard/authority.mjs?fourJourney=1','/adventure/copper-rain-corridor/authority.mjs?fiveJourney=1',
 '/adventure/suspended-lamp-lift/authority.mjs?sixJourney=1'
]);
const base='../adventure-six-journey-local-20261220/',draft='../adventure-chapter-overview-draft-20261220/';
const pins=Object.freeze({
 [base+'launch.mjs']:'034c59ca3c74103d59dd5c707c8beef5749f6c83c5a956513daf887659282d30',
 [base+'candidate-pins.json']:'99a787cb7b1b170d9246cdc85a38b7213847c908a689a12694ce78ef4e5f8d6f',
 [draft+'candidate-pins.json']:'7364e62f30e6c27e047bead242b4557848df1599a9b9f063258d6ad380166467'
});
const basic=Object.freeze({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
const h=body=>createHash('sha256').update(body).digest('hex');
const sig=body=>({bytes:body.length,sha256:h(body)});
const url=s=>new URL(s,import.meta.url);
const methods=['GET','HEAD'];
const send=(res,status,headers=basic,body)=>res.writeHead(status,headers).end(body);
const ownHeader=Object.freeze({...basic,'Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"});
const types=['text/html; charset=utf-8','text/javascript; charset=utf-8','text/javascript; charset=utf-8','text/javascript; charset=utf-8','text/css; charset=utf-8','text/javascript; charset=utf-8'];
async function opening(p,expected=pins[p]){
 const file=url(p),s=await lstat(file);
 assert(s.isFile()&&!s.isSymbolicLink(),p);
 const b=await readFile(file);
 if(expected)assert.equal(h(b),expected,p+' is not pinned');
 return b;
}
async function selectedBase(overview){
 await Promise.all([opening(base+'launch.mjs'),opening(base+'candidate-pins.json')]);
 const B=await import(url(base+'launch.mjs'));assert.equal(B.HOST,HOST);
 return B.createSixJourneyRouter({journey:overview});
}
export async function probe(app,request,{method='GET',host=HOST}={}){
 const r={};
 await app({url:request,method,headers:{host}},{writeHead(code,headers){r.code=code;r.headers=headers;return this;},end(body){r.body=body;}});
 assert(Number.isSafeInteger(r.code),request);return r;
}
const threeXpPin='c6e0e5b74fb19c1995f8633925378261f5f41d162148a042b36ad510079ab5cc';
function threeChapterProjection(workshop){
 const s=workshop.toString();
 const start='const {projectAdventureExperience,firstClearDelta,mountWorkshopExperience}=(()=>{\n';
 const end="\n// The Workshop's display, not its reward authority. No storage, timers or DOM listeners.";
 const a=s.indexOf(start),b=s.indexOf(end);
 assert(a>=0&&a===s.lastIndexOf(start)&&b>a&&b===s.lastIndexOf(end),'Exact Workshop XP projection anchor moved');
 const pure=s.slice(a+start.length,b)
  .replace(/^const STAGE_XP=/m,'export const STAGE_XP=')
  .replace(/^function projectAdventureExperience\(/m,'export function projectAdventureExperience(')
  .replace(/^function firstClearDelta\(/m,'export function firstClearDelta(');
 const buf=Buffer.from(pure);
 assert.equal(h(buf),threeXpPin,'The private projection must equal the already reviewed three-chapter source');
 return buf;
}
async function compose(old){
 const manifest=JSON.parse(await opening(draft+'candidate-pins.json'));
 const [markup,controller,theme,model,view,css,...readers]=await Promise.all([
  opening('overview.html'),opening('chapter-host.mjs'),opening('portal.css'),
  opening(draft+'chapter-overview.mjs',manifest.sources['chapter-overview.mjs'].sha256),
  opening(draft+'chapter-view.mjs',manifest.sources['chapter-view.mjs'].sha256),
  opening(draft+'chapter.css',manifest.sources['chapter.css'].sha256),
  ...directReaderPaths.map(p=>probe(old,p))
 ]);
 const link="'./chapter-overview.mjs'";const t=view.toString();
 assert.equal(t.split(link).length,2,'One draft-view import anchor must exist');
 const adjustedView=Buffer.from(t.replace(link,"'./chapter-overview.mjs?chapterOverview=1'"));
 const workshopReader=readers[directReaderPaths.indexOf('/adventure/workshop/workshop-game.mjs')];
 assert.equal(workshopReader.code,200);
 const xp=threeChapterProjection(workshopReader.body);
 const bodies=[markup,controller,model,adjustedView,Buffer.concat([css,Buffer.from('\n'),theme]),xp];
 const rows=Object.fromEntries(paths.map((p,i)=>[p,{body:bodies[i],headers:{...ownHeader,'Content-Type':types[i],'Content-Length':bodies[i].length}}]));
 const readersPinned=Object.fromEntries(directReaderPaths.map((p,i)=>{
  const x=readers[i];assert.equal(x.code,200,p);assert(x.body?.length>0,p);
  return [p,sig(x.body)];
 }));
 return {rows,manifest:{version:1,scope:'exact separately enabled loopback chapter overview, read-only, no old overrides',
  inputs:pins,localInputs:{'overview.html':sig(markup),'chapter-host.mjs':sig(controller),'portal.css':sig(theme)},
  draftSources:manifest.sources,originalReaderResponses:readersPinned,
  newResponses:Object.fromEntries(paths.map(p=>[p,sig(rows[p].body)]))}};
}
export async function computeChapterOverviewManifest(){return (await compose(await selectedBase(true))).manifest;}
export async function createChapterOverviewRouter({overview=false}={}){
 assert.equal(typeof overview,'boolean');
 const old=await selectedBase(overview);
 let made=null;
 if(overview){
  made=await compose(old);
  const expected=JSON.parse(await opening('candidate-pins.json'));
  assert.deepEqual(made.manifest,expected,'Unapproved chapter source or route');
 }
 return (req,res)=>{
  const raw=req.url??'',path=raw.split(/[?#]/,1)[0];
  if(path!==ENTRY.slice(0,-1)&&!path.startsWith(ENTRY))return old(req,res);
  const artifact=made?.rows[raw];
  if(!artifact||req.headers?.host!==HOST)return send(res,404);
  if(!methods.includes(req.method))return send(res,405,{...basic,Allow:'GET, HEAD'});
  return send(res,200,artifact.headers,req.method==='HEAD'?undefined:Buffer.from(artifact.body));
 };
}
export async function checkChapterOverview(){
 const [baseOn,baseOff,newOn,newOff]=await Promise.all([
  selectedBase(true),selectedBase(false),createChapterOverviewRouter({overview:true}),createChapterOverviewRouter()
 ]);
 const prior=JSON.parse(await opening(base+'candidate-pins.json'));
 const f=JSON.parse(await opening('../adventure-five-journey-local-20261220/candidate-pins.json',
  'cc96304d8bb9032d6dae6954a52a106a84ba015d69caedd7f1d7d3523d4d9f70'));
 const protectedRoutes=new Set(['/','/classic/','/api/room','/ws','/ai21-render/player.mjs',
  '/adventure/level/','/adventure/level/workbench.mjs','/adventure/level/ordinary-pulse-owners.mjs',
  '/adventure/progression/index.mjs','/adventure/progression/windbell-host.mjs',
  '/adventure/ridge/','/adventure/ridge/adventure-xp.mjs','/adventure/workshop/','/adventure/workshop/workshop-game.mjs',
  '/adventure/workshop/workshop.css',...directReaderPaths,...Object.keys(f.responses),...Object.keys(prior.responses)]);
 for(const p of protectedRoutes)for(const method of methods){
  const [on,off,a,b]=await Promise.all([probe(baseOn,p,{method}),probe(baseOff,p,{method}),probe(newOn,p,{method}),probe(newOff,p,{method})]);
  assert.deepEqual(a,on,p);assert.deepEqual(b,off,p);
  assert(!on.body?.includes(ENTRY),p);
 }
 for(const p of paths){
  const on=await probe(newOn,p),head=await probe(newOn,p,{method:'HEAD'});
  assert.equal(on.code,200,p);assert.equal(head.code,200,p);assert.equal(head.body,undefined,p);
  assert.deepEqual(head.headers,on.headers,p);assert.equal(on.headers['Content-Length'],on.body.length);
  for(const method of methods){
   const denied=[
    probe(newOff,p,{method}),probe(newOn,p,{method,host:'localhost:41774'}),
    probe(newOn,p,{method,host:'127.0.0.1:41775'}),probe(newOn,p,{method,host:'pet-fighters-test.app.workbuddy.host'}),
    probe(newOn,p.split('?',1)[0],{method}),probe(newOn,p+'%20',{method}),probe(newOn,p+'&chapterOverview=1',{method}),
    probe(newOn,p.replace(QUERY,'?chapterOverview=0'),{method}),probe(newOn,p.replace(QUERY,'?sixJourney=1'),{method})];
   for(const d of await Promise.all(denied))assert.equal(d.code,404,p);
  }
  assert.equal((await probe(newOn,p,{method:'POST'})).code,405,p);
 }
 assert.equal((await probe(newOn,ENTRY.slice(0,-1)+QUERY)).code,404);
 assert.equal((await probe(newOn,ENTRY+'retired.mjs'+QUERY)).code,404);
 return {status:'SEALED_LOCAL_READ_ONLY_CHAPTER_OVERVIEW',unchangedOldGetHead:protectedRoutes.size*methods.length*2,
  newPrivateResources:paths.length,authorityRepliesChecked:directReaderPaths.length,oldRouteOverrides:0,
  sealSHA:h(await opening('candidate-pins.json')),browserOpened:false,listenerOpened:false,published:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [flag='--check',...extra]=process.argv.slice(2);assert(!extra.length);
  if(flag==='--manifest-draft')console.log(JSON.stringify(await computeChapterOverviewManifest(),null,2));
  else if(flag==='--check')console.log(JSON.stringify(await checkChapterOverview(),null,2));
  else{
   assert.equal(flag,'--chapter-overview','Use --check, --manifest-draft or the explicit local --chapter-overview');
   const app=await createChapterOverviewRouter({overview:true});
   const server=createServer((req,res)=>Promise.resolve().then(()=>app(req,res)).catch(()=>{
    if(!res.headersSent)res.writeHead(500,basic);res.end();
   }));
   await new Promise((yes,no)=>{server.once('error',no);server.listen(41774,'127.0.0.1',yes);});
   console.log('仅本机章节总览 http://'+HOST+ENTRY+QUERY);
  }
 }catch(e){console.error(e.code==='EADDRINUSE'?'HOLD: 本机端口已占用，不替换。':'HOLD: '+e.message);process.exitCode=2;}
}
