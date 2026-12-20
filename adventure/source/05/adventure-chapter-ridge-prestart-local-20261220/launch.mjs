// Explicit loopback wrapper: original Chapter / first-battle links, only the canonical Ridge document is substituted.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstat,readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';

export const HOST='127.0.0.1:41774';
export const PAGE='/adventure/ridge/',PICKER='/adventure/chapters/?chapterOverview=1';
const q='?ridgeGearPrepare=1';
const privatePage=PAGE+q;
export const BOOT=PAGE+'ridge-bootstrap-prepare-gear.mjs'+q,LAB=PAGE+'lab-prepare-gear.mjs'+q;
export const MOUNT=PAGE+'mounted-gear.mjs'+q,VIEW=PAGE+'prep-brace-view.mjs'+q,
 AUTHORITY=PAGE+'prep-brace-authority.mjs'+q,SEAM=PAGE+'first-start.mjs'+q;
const available=[PAGE,BOOT,LAB,MOUNT,VIEW,AUTHORITY,SEAM],GET=['GET','HEAD'];
const oldBoot=PAGE+'ridge-bootstrap.mjs',oldLab=PAGE+'lab.mjs';
const base='../adventure-chapter-safe-return-local-20261220/',feature='../adventure-ridge-prestart-gear-local-20261220/';
const pins=Object.freeze({
 [base+'launch.mjs']:'e25f3021e83374fc658859409fc06ffccd385475a4962d5907cf9db02199c57b',
 [base+'candidate-pins.json']:'384f0108f5664cf23cdb985d790546b34b9299c50943b14d3ff601016ae494a0',
 [feature+'launch.mjs']:'b6c524c16e1f093d2bd390e4124587ec09bcf4f386cf97fab1739064d85fdbe9',
 [feature+'candidate-pins.json']:'f478705471b1aa81d3cbef2e88d31022a8b47655779a0777d0558a21b78afcb5'
});
const origin='http://'+HOST,at=p=>new URL(p,import.meta.url);
const sha=b=>createHash('sha256').update(b).digest('hex'),sig=b=>({bytes:b.length,sha256:sha(b)});
const headers=Object.freeze({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
const aliasStems=new Set(available.slice(1).map(p=>p.split('?')[0]));
const priorPagePin='ae4fc16401619678d813c6c62a7143a10eed2b75fbd4d17f2ff6615b432570c5';
const bootBefore='  return import("./lab-prepare-gear.mjs?ridgeGearPrepare=1");';
const bootAfter='  const role=storyRoleFromHash(location.hash);\n'+
 '  const normal=location.origin==="http://127.0.0.1:41774"&&location.pathname==="/adventure/ridge/"&&\n'+
 '    location.search===""&&location.hash==="#role="+role;\n'+
 '  return normal?import("./lab-prepare-gear.mjs?ridgeGearPrepare=1"):import("./lab.mjs");';
const authorityBefore="export const RIDGE_PREP_QUERY='?ridgeGearPrepare=1';";
const authorityAfter="export const RIDGE_PREP_QUERY='';";
function only(b,needle,replacement){
 const s=b.toString();assert.equal(s.split(needle).length,2,needle);
 return Buffer.from(s.replace(needle,()=>replacement));
}
async function lock(p){
 const u=at(p),st=await lstat(u);assert(st.isFile()&&!st.isSymbolicLink(),p);
 const data=await readFile(u);if(pins[p])assert.equal(sha(data),pins[p],p);return data;
}
async function past(dir){
 const [_,s]=await Promise.all([lock(dir+'launch.mjs'),lock(dir+'candidate-pins.json')]);
 const api=await import(at(dir+'launch.mjs'));assert.equal(api.HOST,HOST);
 return {api,manifest:JSON.parse(s)};
}
export async function probe(app,path,{method='GET',host=HOST}={}){
 const r={};
 await app({url:path,method,headers:{host}},{writeHead(code,hs){r.code=code;r.headers=hs;return this;},end(body){r.body=body;}});
 assert(Number.isSafeInteger(r.code),path);return r;
}
const pair=async(app,path)=>{
 const [g,h]=await Promise.all([probe(app,path),probe(app,path,{method:'HEAD'})]);
 assert.equal(g.code,200,path);assert.equal(h.code,200,path);assert.equal(h.body,undefined,path);
 assert.deepEqual(g.headers,h.headers,path);assert.equal(g.headers['Content-Length'],g.body.length,path);return g;
};
async function compose(){
 const [v,w]=await Promise.all([past(base),past(feature)]);
 assert.equal(v.api.PICKER,PICKER);assert.equal(w.api.PAGE,privatePage);
 for(const p of available.slice(1))assert(Object.values(w.api).includes(p),p);
 const [b,f]=await Promise.all([v.api.createChapterSafeReturnRouter({safeReturn:true}),w.api.createRidgePrepGearRouter({prepareGear:true})]);
 const canonical=await pair(b,PAGE);assert.equal(sha(canonical.body),priorPagePin);
 const rows=new Map(),original=new Map();
 for(const p of available){
  const from=p===PAGE?privatePage:p;
  const old=await pair(f,from);assert.deepEqual(sig(old.body),w.manifest.newResponses[from],from);
  original.set(p,sig(old.body));
  const body=p===BOOT?only(old.body,bootBefore,bootAfter):p===AUTHORITY?only(old.body,authorityBefore,authorityAfter):old.body;
  rows.set(p,{body,headers:{...old.headers,'Content-Length':body.length}});
 }
 const profile=rows.get(PAGE).body.toString();
 const upstream=canonical.body.toString();
 assert.equal(profile.replace('src="./ridge-bootstrap-prepare-gear.mjs?ridgeGearPrepare=1"','src="./ridge-bootstrap.mjs"'),upstream);
 const routes=Object.fromEntries([...rows].map(([p,r])=>[p,sig(r.body)]));
 return {b,f,rows,m:{version:1,scope:'single explicit loopback chapter/Ridge wrapper, existing canonical links, no practice document',
  inputs:pins,chapter:PICKER,ordinaryRidge:PAGE,ordinaryRidgePrior:sig(canonical.body),
  standaloneEntryNotMounted:privatePage,fromTrial:Object.fromEntries(original),newResponses:routes,
  byteForByteFromTrial:[PAGE,LAB,MOUNT,VIEW,SEAM],
  exactSourceChanges:{[BOOT]:'native canonical host/path/no-query/real-role dispatch, legacy bare or malformed fragment still loads old Lab',
   [AUTHORITY]:'page search must be empty; module URL and the remaining authority bytes are unchanged'}}};
}
export async function computeManifest(){return (await compose()).m;}
export async function createChapterRidgePrestartRouter({ridgePrestart=false}={}){
 assert.equal(typeof ridgePrestart,'boolean');
 if(!ridgePrestart)return (await past(base)).api.createChapterSafeReturnRouter();
 const [{b,rows,m},file]=await Promise.all([compose(),lock('candidate-pins.json')]);
 assert.deepEqual(m,JSON.parse(file),'Unapproved chapter-Ridge source');
 return (req,res)=>{
  const raw=req.url??'',r=rows.get(raw);
  if(!r){
   if(aliasStems.has(raw.split(/[?#]/,1)[0]))return res.writeHead(404,headers).end();
   return b(req,res);
  }
  if(req.headers?.host!==HOST)return b(req,res);
  if(!GET.includes(req.method))return raw===PAGE?b(req,res):res.writeHead(405,{...headers,Allow:'GET, HEAD'}).end();
  return res.writeHead(200,r.headers).end(req.method==='HEAD'?undefined:Buffer.from(r.body));
 };
}
export async function checkChapterRidgePrestart(){
 const p=(await past(base)).api,qsrc=(await past(feature)).api;
 const [on,off,old,raw,f]=await Promise.all([createChapterRidgePrestartRouter({ridgePrestart:true}),createChapterRidgePrestartRouter(),
  p.createChapterSafeReturnRouter({safeReturn:true}),p.createChapterSafeReturnRouter(),qsrc.createRidgePrepGearRouter({prepareGear:true})]);
 const m=JSON.parse(await lock('candidate-pins.json'));
 const targets=['/','/classic/','/api/room','/ws',PICKER,p.VIEW,p.HELPER,p.ACTIVATION,p.CONTROLLER,
  '/adventure/chapters/chapter-host.mjs?chapterOverview=1','/adventure/chapters/chapter-overview.mjs?chapterOverview=1',
  '/adventure/level/','/adventure/level/workbench.mjs','/adventure/progression/index.mjs','/adventure/progression/windbell-host.mjs',
  oldBoot,oldLab,PAGE+'ridge-entry.mjs',PAGE+'story-role.mjs',PAGE+'ridge-gate.mjs',PAGE+'ridge-equipment.mjs',
  PAGE+'ridge-settlement.mjs',PAGE+'ridge-lab-steps.mjs',PAGE+'windbox-lantern-boss.mjs',PAGE+'lab.css',PAGE+'adventure-xp.mjs',
  '/adventure/workshop/','/adventure/dual-seal-yard/?fourJourney=1','/adventure/copper-rain-corridor/?fiveJourney=1',
  '/adventure/suspended-lamp-lift/?sixJourney=1','/ai21-render/player.mjs',privatePage,
  PAGE+'?ridgeGearPrepare=0',PAGE+'?ridgeGearPrepare=1&role=4',PAGE+'?chapterOverview=1',PAGE+'?unrelated=1'];
 let same=0,scopeDenied=0;
 for(const k of targets)for(const method of GET){
  assert.deepEqual(await probe(on,k,{method}),await probe(old,k,{method}),k);same++;
  assert.deepEqual(await probe(off,k,{method}),await probe(raw,k,{method}),k);same++;
 }
 for(const k of available){
  const now=await pair(on,k),prior=await pair(f,k===PAGE?privatePage:k);
  assert.deepEqual(sig(now.body),m.newResponses[k],k);
  if(m.byteForByteFromTrial.includes(k))assert.deepEqual(now,prior,k);
  if(k===BOOT)assert.deepEqual(only(now.body,bootAfter,bootBefore),prior.body);
  if(k===AUTHORITY)assert.deepEqual(only(now.body,authorityAfter,authorityBefore),prior.body);
  for(const method of GET){
   const bad={method,host:'localhost:41774'};
   assert.deepEqual(await probe(on,k,bad),await probe(old,k,bad),k);scopeDenied++;
   const bad2={method,host:'127.0.0.1:41775'};
   assert.deepEqual(await probe(on,k,bad2),await probe(old,k,bad2),k);scopeDenied++;
   assert.deepEqual(await probe(off,k,{method}),await probe(raw,k,{method}),k);scopeDenied++;
   if(k!==PAGE){
    for(const wrong of [k.split('?')[0],k+'&extra=1',k.replace(q,'?ridgeGearPrepare=0')]){
     assert.equal((await probe(on,wrong,{method})).code,404,wrong);scopeDenied++;
    }
   }
  }
 }
 assert.equal((await probe(on,privatePage)).code,404);
 assert.deepEqual(await probe(on,PAGE,{method:'POST'}),await probe(old,PAGE,{method:'POST'}));scopeDenied++;
 const graph=new Set(),active=new Set();
 async function tree(k){
  if(active.has(k))throw Error('Static cycle: '+k);if(graph.has(k))return;
  active.add(k);
  const r=await probe(on,k);assert.equal(r.code,200,k);
  for(const match of r.body.toString().matchAll(/^(?:import|export)\s+(?:(?:[^;]+?\bfrom\s+)?['"]([^'"]+)['"])/gm)){
   const u=new URL(match[1],origin+k);assert.equal(u.origin,origin);
   await tree(u.pathname+u.search);
  }
  active.delete(k);graph.add(k);
 }
 for(const pth of [BOOT,LAB,oldLab,'/adventure/chapters/chapter-host.mjs?chapterOverview=1','/adventure/level/workbench.mjs'])await tree(pth);
 for(const k of available.slice(1))assert(graph.has(k),k);
 return {status:'SEALED_CHAPTER_RIDGE_PRESTART_LOCAL',entry:origin+PICKER,canonicalRidge:origin+PAGE+'#role=4',
  newAliasModules:6,defaultUnchanged:true,oldSame:same,blockedScopeChecks:scopeDenied,staticModules:graph.size,
  sealSHA:sha(await lock('candidate-pins.json')),openedBrowser:false,openedListener:false,published:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [flag='--check',...extra]=process.argv.slice(2);assert.equal(extra.length,0);
  if(flag==='--check')console.log(JSON.stringify(await checkChapterRidgePrestart(),null,2));
  else if(flag==='--manifest-draft')console.log(JSON.stringify(await computeManifest(),null,2));
  else{
   assert.equal(flag,'--chapter-ridge-prestart','Use --check, --manifest-draft, or --chapter-ridge-prestart');
   const app=await createChapterRidgePrestartRouter({ridgePrestart:true});
   const server=createServer((req,res)=>Promise.resolve().then(()=>app(req,res)).catch(()=>{
    if(!res.headersSent)res.writeHead(500,headers);res.end();
   }));
   await new Promise((yes,no)=>{server.once('error',no);server.listen(41774,'127.0.0.1',yes);});
   console.log('仅本机章节及二关备战 '+origin+PICKER);
  }
 }catch(e){console.error('HOLD: '+e.message);process.exitCode=2;}
}
