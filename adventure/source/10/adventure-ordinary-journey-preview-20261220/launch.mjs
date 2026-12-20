// Ordinary adventure integration preview only. Import/check does not listen or start a browser.
// It deliberately does not load save-retry, two-stage UI, equipment expansion or HTTPS work.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstat,readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';

const xp='../adventure-pet-loadout-combined-workshop-xp-20261220/';
const ordinary='../windbell-ordinary-input-20261220/';
const combo='../adventure-pet-input-combined-20261220/';
const pins=Object.freeze({
 [xp+'launch.mjs']:'6fd232e360562ac944c453c5fed5b278295d5518fe6c6f8e1ce0808f8950040c',
 [xp+'candidate-pins.json']:'82b29439f802051a76ba5911bf2f59dcec2f28d078c4442157937d3423d7138c',
 [ordinary+'candidate.mjs']:'c84709536f0662851f325022e6160e7aebd081735febc4b96f0d31627925c508',
 [ordinary+'candidate-pins.json']:'51b5932b4a7a87763708d0765edd1d71d691aa5bc85da801a2b45ffde41c7fcd',
 [ordinary+'ordinary-pulse-owners.mjs']:'16195ded6f93721a761399f13a9762abd5253c02d1b1358fd6e926ad43a74103',
 [combo+'candidate.mjs']:'b3db681bdbcff1a98a7fe3efc526c56d5b94657572f4fd75614d297439bf4e39',
 [combo+'candidate-pins.json']:'81730c801552846d4bdd27f2cf476f64fa21d51696d67dab1f00e302d9056c4d'
});
const xpPath=xp+'launch.mjs';
const {HOST,ENTRY}=Object.freeze({HOST:'127.0.0.1:41774',ENTRY:'/adventure/level/'});
export {HOST,ENTRY};
export const ORDINARY_SCRIPT=ENTRY+'workbench.mjs',PULSE_SCRIPT=ENTRY+'ordinary-pulse-owners.mjs';
export const EQUIPMENT_ONLY=ENTRY+'?petStyles=1', IMPACT_ONLY=EQUIPMENT_ONLY+'&niangaoImpact=1';
export const EXACT_COMBO=IMPACT_ONLY+'&recoveryJump=1&touchCancel=1';
export const oldOptionalPaths=Object.freeze([
 EXACT_COMBO,ENTRY+'workbench-pet-input-combined.mjs',
 IMPACT_ONLY+'&recoveryJump=1',ENTRY+'workbench-pet-recovery-jump.mjs',
 IMPACT_ONLY+'&touchCancel=1',ENTRY+'workbench-pet-touch-cancel.mjs',
 ENTRY+'simulation-pet-recovery-jump.mjs',ENTRY+'pet-recovery-jump.mjs'
]);
const cacheOnly={'Cache-Control':'no-store'};
const methodNotAllowed={...cacheOnly,Allow:'GET, HEAD'};
const at=p=>new URL(p,import.meta.url);
const sha=b=>createHash('sha256').update(b).digest('hex');
const stamp=b=>({bytes:b.length,sha256:sha(b)});

async function read(p){
 const u=at(p),st=await lstat(u);
 assert(st.isFile()&&!st.isSymbolicLink(),'Unexpected input file: '+p);
 const b=await readFile(u);
 if(pins[p])assert.equal(sha(b),pins[p],'Pinned launch input changed: '+p);
 return b;
}
export async function probe(handler,path,method='GET',host=HOST){
 const out={};
 await handler({url:path,method,headers:{host}},{
  writeHead(code,headers){out.code=code;out.headers=headers;return this;},
  end(body){out.body=body;return this;}
 });
 assert(Number.isInteger(out.code),path);
 return out;
}
const snapshot=async(handler,p)=>{
 const [r,h]=await Promise.all([probe(handler,p),probe(handler,p,'HEAD')]);
 assert.equal(r.code,200,p);assert(Buffer.isBuffer(r.body),p);
 assert.equal(h.code,200,p);assert.deepEqual(r.headers,h.headers,p);assert.equal(h.body,undefined,p);
 assert.equal(+r.headers['Content-Length'],r.body.length,p);return r;
};
const samePin=(bytes,wanted,context)=>assert.deepEqual(stamp(bytes),wanted,context);
const send=(res,req,row)=>{
 res.writeHead(200,row.headers).end(req.method==='HEAD'?undefined:row.body);
};
async function xpApi(){
 await Promise.all([read(xpPath),read(xp+'candidate-pins.json')]);
 const api=await import(at(xpPath));
 assert.equal(api.HOST,HOST);assert.equal(api.ENTRY,ENTRY);
 return api;
}

async function prepare(){
 const bytes=Object.fromEntries(await Promise.all(Object.keys(pins).map(async p=>[p,await read(p)])));
 const [xpApi,ordinaryApi,comboApi]=await Promise.all([import(at(xpPath)),import(at(ordinary+'candidate.mjs')),import(at(combo+'candidate.mjs'))]);
 const xpManifest=JSON.parse(bytes[xp+'candidate-pins.json']);
 const ordinaryManifest=JSON.parse(bytes[ordinary+'candidate-pins.json']);
 const comboManifest=JSON.parse(bytes[combo+'candidate-pins.json']);
 assert.equal(xpApi.HOST,HOST);assert.equal(xpApi.ENTRY,ENTRY);
 assert.equal(comboApi.comboEntry,EXACT_COMBO);assert.equal(comboManifest.entry,EXACT_COMBO);
 const [baseline,sample,optional]=await Promise.all([
  xpApi.createCombinedWorkshopXpRouter({petLoadout:true,niangaoImpact:true,workshopXp:true}),
  ordinaryApi.prepareOrdinaryPulseSample({enabled:true}),
  comboApi.prepareInputComboDraft()
 ]);
 assert.deepEqual(sample.manifest,ordinaryManifest);
 assert.equal(optional.entry,EXACT_COMBO);
 assert.equal(optional.manifest.sealSHA256,pins[combo+'candidate-pins.json']);
 const [page,oldScript]=await Promise.all([snapshot(baseline,ENTRY),snapshot(baseline,ORDINARY_SCRIPT)]);
 assert.deepEqual(oldScript.body,Buffer.from(sample.base),'Only the ordinary workbench may be replaced');
 assert(page.body.includes('src="./workbench.mjs"')&&!page.body.includes('data-starter-gear="on"'),'Ordinary entry must not auto-equip or auto-opt-in');
 assert(sample.workbench.includes('from "./simulation.mjs"')&&!sample.workbench.includes('petStyleTrial'));
 assert.equal((await probe(baseline,PULSE_SCRIPT)).code,404,'New helper must not shadow existing modules');
 const main=new Map();
 function own(p,s,h){const b=Buffer.from(s);main.set(p,{body:b,headers:{...h,'Content-Length':b.length}});}
 own(ORDINARY_SCRIPT,sample.workbench,oldScript.headers);
 own(PULSE_SCRIPT,sample.owner,oldScript.headers);
 samePin(main.get(ORDINARY_SCRIPT).body,ordinaryManifest.candidate,ORDINARY_SCRIPT);
 samePin(main.get(PULSE_SCRIPT).body,ordinaryManifest.owner,PULSE_SCRIPT);
 const listed={...comboManifest.inherited,...comboManifest.responses};
 const opt=new Map(await Promise.all(oldOptionalPaths.map(async p=>{
  const r=await snapshot(optional.route,p);
  samePin(r.body,listed[p],p);
  return [p,{body:r.body,headers:r.headers}];
 })));
 const late=Object.fromEntries(await Promise.all(Object.entries(xpManifest.responses).map(async ([p,r])=>{
  const old=await snapshot(baseline,p);
  samePin(old.body,r.after,p);return [p,stamp(old.body)];
 })));
 const manifest={
  version:1,scope:'local ordinary adventure; stage one input overlay plus exact previous optional responses only',
  baselineXP:{launcher:pins[xpPath],seal:pins[xp+'candidate-pins.json']},
  ordinaryInput:{source:pins[ordinary+'candidate.mjs'],seal:pins[ordinary+'candidate-pins.json']},
  previousOptionalInput:{source:pins[combo+'candidate.mjs'],seal:pins[combo+'candidate-pins.json']},
  unchangedOrdinaryEntry:{path:ENTRY,...stamp(page.body)},
  ordinaryDelta:{
   [ORDINARY_SCRIPT]:{before:stamp(oldScript.body),after:stamp(main.get(ORDINARY_SCRIPT).body)},
   [PULSE_SCRIPT]:{before:null,after:stamp(main.get(PULSE_SCRIPT).body)}
  },
  retainedOptionalResponses:Object.fromEntries([...opt].map(([p,row])=>[p,stamp(row.body)])),
  retainedWorkshopXpResponses:late
 };
 return {manifest,baseline,main,opt};
}
export async function computeJourneyManifest(){return (await prepare()).manifest;}
export async function createOrdinaryJourneyRouter({preview=false}={}){
 assert.equal(typeof preview,'boolean');
 if(!preview)return (await xpApi()).createCombinedWorkshopXpRouter({workshopXp:true});
 const [prepared,expected]=await Promise.all([prepare(),read('candidate-pins.json')]);
 assert.deepEqual(prepared.manifest,JSON.parse(expected),'Preview bytes changed; stop before serving');
 const {baseline,main,opt}=prepared;
 return async(req,res)=>{
  if(req.headers?.host!==HOST)return baseline(req,res);
  const raw=req.url??'',path=raw.split('?',1)[0];
  const body=main.get(path)??opt.get(path===ENTRY?raw:path);
  if(!body)return baseline(req,res);
  if(req.method!=='GET'&&req.method!=='HEAD'){
   // The ordinary workbench retains exactly the XP baseline's original method semantics.
   if(path===ORDINARY_SCRIPT)return baseline(req,res);
   res.writeHead(405,methodNotAllowed).end();return;
  }
  send(res,req,body);
 };
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const args=process.argv.slice(2);
  assert(args.length<=1&&args.every(s=>['--check','--journey-preview','--manifest-draft'].includes(s)),'Use --check, --manifest-draft, or --journey-preview');
  if(args[0]==='--manifest-draft'){console.log(JSON.stringify(await computeJourneyManifest(),null,2));}
  else if(args[0]==='--journey-preview'){
   const route=await createOrdinaryJourneyRouter({preview:true});
   const server=createServer((req,res)=>route(req,res).catch(error=>{
    if(!res.headersSent)res.writeHead(500,cacheOnly);res.end();console.error(error.message);
   }));
   await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(41774,'127.0.0.1',resolve);});
   console.log('仅本机普通冒险联调 http://'+HOST+ENTRY);
  }else{
   const {verifyRoutes}=await import('./verify-routes.mjs');
   console.log(JSON.stringify(await verifyRoutes({createOrdinaryJourneyRouter,probe,HOST,ORDINARY_SCRIPT,PULSE_SCRIPT,EXACT_COMBO,IMPACT_ONLY,EQUIPMENT_ONLY,oldOptionalPaths}),null,2));
  }
 }catch(error){console.error(error.code==='EADDRINUSE'?'HOLD: 41774 占用，不替换任何既有服务。':'HOLD: '+error.message);process.exitCode=2;}
}
