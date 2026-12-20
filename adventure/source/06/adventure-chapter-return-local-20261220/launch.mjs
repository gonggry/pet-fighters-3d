// Explicit local-only follow-on. Reuses every chapter and picker response except one sixth controller.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstat,readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';

const chapter='../adventure-chapter-overview-local-20261220/',six='../adventure-six-journey-local-20261220/';
export const HOST='127.0.0.1:41774',PICKER='/adventure/chapters/?chapterOverview=1';
const level='/adventure/suspended-lamp-lift/',q='?sixJourney=1';
export const CONTROLLER=level+'practice.mjs'+q,HELPER=level+'chapter-return.mjs'+q;
const pins=Object.freeze({
 [chapter+'launch.mjs']:'f2fd017f6543dbc3a03fb9543ddc74c99cf76e514d514fe40a867c5ddfc53b81',
 [chapter+'candidate-pins.json']:'578dc3c84a8e7227046c4638549da88d4e4486b784f38fb96732a28fac1d85d0',
 [six+'candidate-pins.json']:'99a787cb7b1b170d9246cdc85a38b7213847c908a689a12694ce78ef4e5f8d6f'
});
const methods=['GET','HEAD'],safe=Object.freeze({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
const h=b=>createHash('sha256').update(b).digest('hex'),sig=b=>({bytes:b.length,sha256:h(b)});
const url=s=>new URL(s,import.meta.url);
const send=(res,status,headers=safe,body)=>res.writeHead(status,headers).end(body);

async function opening(path,expected=pins[path]){
 const u=url(path),s=await lstat(u);assert(s.isFile()&&!s.isSymbolicLink(),path);
 const file=await readFile(u);if(expected)assert.equal(h(file),expected,path);return file;
}
async function original(overview){
 await Promise.all([opening(chapter+'launch.mjs'),opening(chapter+'candidate-pins.json')]);
 const x=await import(url(chapter+'launch.mjs'));
 assert.equal(x.HOST,HOST);assert.equal(x.ENTRY+x.QUERY,PICKER);
 return x.createChapterOverviewRouter({overview});
}
function once(text,from,to){
 const i=text.indexOf(from);assert(i>=0&&i===text.lastIndexOf(from),'Exact sixth controller anchor: '+from);
 return text.slice(0,i)+to+text.slice(i+from.length);
}
function linkController(r){
 let source=r.body.toString();
 source=once(source,'import {createSuspendedLampLift,SUSPENDED_LAMP_LIFT as B}',
  'import {mountChapterReturn,readChapterReturn,witnessChapterReturn} from "./chapter-return.mjs?sixJourney=1";\nimport {createSuspendedLampLift,SUSPENDED_LAMP_LIFT as B}');
 source=once(source,'LOCAL_TUNING_SCOPE,readStageSixAdmission,createStageSixLockAdapter',
  'LOCAL_TUNING_SCOPE,readStageSixAdmission,readStageSixTuning,createStageSixLockAdapter');
 source=once(source,' let lastEvent="",lastDenied="",hitTick=null,bossDownTick=null,groundDockedTick=null;',
  ' let lastEvent="",lastDenied="",hitTick=null,bossDownTick=null,groundDockedTick=null,chapterExit=null;');
 source=once(source,' function stopTime(){',
  ' const chapterReturn=mountChapterReturn(endActions,{notice:text,read:()=>{\n'+
  '  if(!chapterExit)return null;\n'+
  '  return readChapterReturn({source,inScope:!disposed&&!roleError&&inScope(),roleId,frame,witness:chapterExit,\n'+
  '   host:session.getView(),confirmed:projection().confirmed,readStageSixAdmission,readStageSixTuning});\n'+
  ' }});\n function stopTime(){');
 source=once(source,' function resetNotes(){lastEvent="";', ' function resetNotes(){chapterExit=null;lastEvent="";');
 source=once(source,'tune.render(s);','tune.render(s);\n  chapterReturn.refresh();');
 source=once(source,'const out=session.step(input.consumeStep());',
  'const before=frame,out=session.step(input.consumeStep());\n'+
  '    if(out?.reward)chapterExit=witnessChapterReturn({before,output:out,attemptKey:session.getView().attemptKey});');
 source=once(source,' on(win,"beforeunload",e=>{',
  ' on(win,"storage",e=>{if((e.key===slotKey||e.key===ARMOR_KEY||e.key===null)&&chapterExit)chapterReturn.refresh();});\n'+
  ' on(win,"pageshow",e=>{if(e.persisted&&chapterExit)chapterReturn.refresh();});\n'+
  ' on(win,"beforeunload",e=>{');
 source=once(source,'layer?.close();tune.destroy();view.destroy();','layer?.close();chapterReturn.dispose();tune.destroy();view.destroy();');
 const body=Buffer.from(source);
 return {body,headers:{...r.headers,'Content-Length':body.length}};
}
export async function probe(app,request,{method='GET',host=HOST}={}){
 const o={};
 await app({url:request,method,headers:{host}},{writeHead(code,headers){o.code=code;o.headers=headers;return this;},end(body){o.body=body;}});
 assert(Number.isSafeInteger(o.code),request);return o;
}
async function compose(old){
 const [base,ancestor,helper,pickerPins,page]=await Promise.all([
  probe(old,CONTROLLER),opening(six+'candidate-pins.json').then(JSON.parse),opening('chapter-return.mjs'),
  opening(chapter+'candidate-pins.json').then(JSON.parse),probe(old,PICKER)
 ]);
 assert.equal(base.code,200);assert.deepEqual(sig(base.body),ancestor.responses[CONTROLLER]);
 assert.equal(page.code,200);assert.deepEqual(sig(page.body),pickerPins.newResponses[PICKER]);
 const js=linkController(base),link={body:helper,headers:{...base.headers,'Content-Length':helper.length}};
 const m={version:1,scope:'explicit separate loopback chapter return after same sixth saved completion only',
  inputs:pins,originalController:sig(base.body),originalPicker:sig(page.body),
  modifiedResponse:CONTROLLER,additionalResponse:HELPER,responses:{[CONTROLLER]:sig(js.body),[HELPER]:sig(link.body)}};
 return {js,link,manifest:m};
}
export async function computeChapterReturnManifest(){return (await compose(await original(true))).manifest;}
export async function createChapterReturnRouter({chapterReturn=false,overview=false}={}){
 assert.equal(typeof chapterReturn,'boolean');assert.equal(typeof overview,'boolean');
 const old=await original(overview||chapterReturn);
 if(!chapterReturn)return old;
 const made=await compose(old),declared=JSON.parse(await opening('candidate-pins.json'));
 assert.deepEqual(made.manifest,declared,'Unapproved chapter-return overlay');
 return (req,res)=>{
  const raw=req.url??'',path=raw.split(/[?#]/,1)[0];
  if(path===HELPER.split('?',1)[0]&&(req.headers?.host!==HOST||raw!==HELPER))return send(res,404);
  const row=req.headers?.host===HOST?(raw===CONTROLLER?made.js:raw===HELPER?made.link:null):null;
  if(!row)return old(req,res);
  if(!methods.includes(req.method))return send(res,405,{...safe,Allow:'GET, HEAD'});
  return send(res,200,row.headers,req.method==='HEAD'?undefined:Buffer.from(row.body));
 };
}
export async function checkChapterReturn(){
 const [active,same,plain]=await Promise.all([createChapterReturnRouter({chapterReturn:true}),original(true),createChapterReturnRouter()]);
 const [oldPicker,oldSix]=await Promise.all([opening(chapter+'candidate-pins.json').then(JSON.parse),opening(six+'candidate-pins.json').then(JSON.parse)]);
 const untouched=new Set(['/','/classic/','/api/room','/ws','/ai21-render/player.mjs','/adventure/level/','/adventure/level/workbench.mjs',
  '/adventure/progression/index.mjs','/adventure/progression/windbell-host.mjs','/adventure/ridge/','/adventure/ridge/adventure-xp.mjs',
  '/adventure/workshop/','/adventure/workshop/workshop-game.mjs','/adventure/workshop/workshop.css',
  '/adventure/dual-seal-yard/?fourJourney=1','/adventure/dual-seal-yard/practice.mjs?fourJourney=1',
  '/adventure/copper-rain-corridor/?fiveJourney=1',...Object.keys(oldPicker.newResponses),
  ...Object.keys(oldPicker.originalReaderResponses),...Object.keys(oldSix.responses)]);
 untouched.delete(CONTROLLER);
 for(const p of untouched)for(const method of methods)
  assert.deepEqual(await probe(active,p,{method}),await probe(same,p,{method}),p);
 for(const p of [CONTROLLER,HELPER]){
  const [get,head]=await Promise.all([probe(active,p),probe(active,p,{method:'HEAD'})]);
  assert.equal(get.code,200,p);assert.equal(head.code,200,p);assert.deepEqual(get.headers,head.headers,p);
  assert.equal(get.headers['Content-Length'],get.body.length,p);assert.equal(head.body,undefined,p);
  for(const method of methods){
   assert.equal((await probe(plain,p,{method})).code,404,p);
   assert.equal((await probe(active,p,{method,host:'localhost:41774'})).code,404,p);
   assert.equal((await probe(active,p.split('?')[0],{method})).code,404,p);
   assert.equal((await probe(active,p+'&sixJourney=1',{method})).code,404,p);
   assert.equal((await probe(active,p.replace(q,'?stage6Tuning=1'),{method})).code,404,p);
  }
  assert.equal((await probe(active,p,{method:'POST'})).code,405,p);
 }
 assert.equal((await probe(same,HELPER)).code,404);
 const untouchedOld=(await probe(same,CONTROLLER)).body;
 assert.equal(untouchedOld.includes(CHAPTER_LINK),false);
 assert.notDeepEqual((await probe(active,CONTROLLER)).body,untouchedOld);
 return {status:'SEALED_LOCAL_CHAPTER_RETURN',protectedGetHead:untouched.size*methods.length,
  changedOldResponses:1,addedPrivateResponses:1,sealSHA:h(await opening('candidate-pins.json')),
  browserOpened:false,listenerOpened:false,published:false};
}
const CHAPTER_LINK='mountChapterReturn';
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [flag='--check',...extra]=process.argv.slice(2);assert(!extra.length);
  if(flag==='--manifest-draft')console.log(JSON.stringify(await computeChapterReturnManifest(),null,2));
  else if(flag==='--check')console.log(JSON.stringify(await checkChapterReturn(),null,2));
  else{
   assert.equal(flag,'--chapter-return','Use --check, --manifest-draft, or explicitly --chapter-return');
   const app=await createChapterReturnRouter({chapterReturn:true});
   const server=createServer((req,res)=>Promise.resolve().then(()=>app(req,res)).catch(()=>{
    if(!res.headersSent)res.writeHead(500,safe);res.end();
   }));
   await new Promise((yes,no)=>{server.once('error',no);server.listen(41774,'127.0.0.1',yes);});
   console.log('仅本机返章候选 http://'+HOST+PICKER);
  }
 }catch(e){console.error(e.code==='EADDRINUSE'?'HOLD: 本机端口已占用，不替换。':'HOLD: '+e.message);process.exitCode=2;}
}
