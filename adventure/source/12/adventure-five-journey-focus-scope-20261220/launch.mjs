// Independent CC9630 derivative: only the exact local stage-four worktop response can differ; no HTTP listener.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstat,readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const five='../adventure-five-journey-local-20261220/',four='../adventure-four-journey-local-20261220/',
 focus='../adventure-stage4-focus-boundary-qa-20261220/',browser='../adventure-five-journey-native-browser-20261220/responses.mjs';
export const HOST='127.0.0.1:41774',ENTRY='/adventure/dual-seal-yard/?fourJourney=1',
 TARGET='/adventure/dual-seal-yard/practice.mjs?fourJourney=1',INPUT='/adventure/dual-seal-yard/input.mjs?fourJourney=1';
const pins=Object.freeze({
 [five+'launch.mjs']:'31b73b34562c71ccb9ab495f920f2984b38d7013badc3617ca069d1d2a32943a',
 [five+'candidate-pins.json']:'cc96304d8bb9032d6dae6954a52a106a84ba015d69caedd7f1d7d3523d4d9f70',
 [four+'candidate-pins.json']:'c051d8997dbf0c53c657847094b4518d55ab2e66d451506cdbe4e033a05c5ac4',
 [focus+'focus-boundary.mjs']:'4a745382ed127f15913fc5b194bc1691b707e58bef6cf5c15db89b3dddeab72d',
 [focus+'derive-input.mjs']:'f400e636e8212c630b09331fc4436f2d1eca0c4964f8f1d77e97a1884500780f',
 [browser]:'d1312dfd17fb391e45eb53d498d29d341b78e1f175c7b5e44e2706ded9833abb'
});
const at=p=>new URL(p,import.meta.url),sha=b=>createHash('sha256').update(b).digest('hex'),sig=b=>({bytes:b.length,sha256:sha(b)});
async function read(p){
 const f=at(p),s=await lstat(f);assert(s.isFile()&&!s.isSymbolicLink(),p);
 const b=await readFile(f);if(pins[p])assert.equal(sha(b),pins[p],'Reviewed input changed: '+p);return b;
}
const one=(s,a,b)=>{const i=s.indexOf(a);assert(i>=0&&i===s.lastIndexOf(a),'Exact focus edit anchor drift: '+a);return s.slice(0,i)+b+s.slice(i+a.length);};
export async function probe(router,p,{method='GET',host=HOST}={}){
 const r={};await router({url:p,method,headers:{host}},{writeHead(code,headers){r.code=code;r.headers=headers;return this;},end(body){r.body=body;return this;}});
 assert(Number.isInteger(r.code),p);return r;
}
async function base(journey){await Promise.all([read(five+'launch.mjs'),read(five+'candidate-pins.json')]);
 const m=await import(at(five+'launch.mjs'));assert.equal(m.HOST,HOST);return m.createFiveJourneyRouter({journey});}
async function compose(prior){
 const [orig,input,s5,s4]=await Promise.all([probe(prior,TARGET),probe(prior,INPUT),read(five+'candidate-pins.json').then(JSON.parse),
  read(four+'candidate-pins.json').then(JSON.parse),read(focus+'focus-boundary.mjs'),read(focus+'derive-input.mjs')]);
 assert(orig.code===200&&input.code===200&&Buffer.isBuffer(orig.body)&&Buffer.isBuffer(input.body));
 assert.deepEqual(sig(orig.body),s5.responses[TARGET]);assert.deepEqual(sig(input.body),s4.responses[INPUT]);
 const [{createStage4FocusBoundary},transform]=await Promise.all([import(at(focus+'focus-boundary.mjs')),import(at(focus+'derive-input.mjs'))]);
 let inline=transform.deriveKeyboardScopedInput(input.body.toString());
 inline=one(inline,'export const STAGE4_CONTROL = Object.freeze({left:1,right:2,attack:16});\n','');
 inline=one(inline,'export function createStage4Input(){','function createStage4Input(){');
 const inputAnchor='import {createStage4Input} from "./input.mjs?fourJourney=1";';
 const setup='import {STAGE4_CONTROL} from "./input.mjs?fourJourney=1";\n'+createStage4FocusBoundary.toString()+
   '\nconst createStage4Input=(()=>{\n'+inline+'\nreturn createStage4Input;\n})();';
 const src=one(transform.deriveFocusWorktopForNode(orig.body.toString()),inputAnchor,setup);
 assert(src.includes('acc-=STEP;focusBoundary.beforeStep();const edges=[...newAttackOwners];newAttackOwners.clear();\n    const prior=frame,r=session.step(input.consumeStep());'));
 assert(src.includes('const proof=witnessRainHandoff({before:prior,result:r,attemptKey:session.getView().attemptKey});if(proof)rainWitness=proof;'));
 assert(src.includes('on(win,"blur",pause);on(doc,"visibilitychange",()=>{if(doc.hidden)pause();});'));
 const b=Buffer.from(src),check=spawnSync(process.execPath,['--check','--input-type=module'],{input:b,encoding:'utf8'});
 assert.equal(check.status,0,check.stderr);
 const headers={...orig.headers,'Content-Length':b.length};
 return {body:b,headers,manifest:{version:1,scope:'CC9630 localhost five-stage chain; one keyboard focus response; no new route',
  origin:'http://'+HOST,page:ENTRY,priorSeal:pins[five+'candidate-pins.json'],inputs:pins,
  replaced:TARGET,prior:sig(orig.body),scoped:sig(b),unchangedPublicInput:{[INPUT]:sig(input.body)}}};
}
export async function getManifestDraft(){return (await compose(await base(true))).manifest;}
export async function createFiveJourneyScopedFocusRouter({journey=false,focusFix=false}={}){
 assert.equal(typeof journey,'boolean');assert.equal(typeof focusFix,'boolean');
 const prior=await base(journey);
 if(!journey||!focusFix)return prior;
 const [patch,seal]=await Promise.all([compose(prior),read('candidate-pins.json').then(JSON.parse)]);
 assert.deepEqual(patch.manifest,seal,'Focus overlay differs from explicit seal');
 return async (req,res)=>{
  if(req.headers?.host!==HOST||req.url!==TARGET||!['GET','HEAD'].includes(req.method))return prior(req,res);
  res.writeHead(200,patch.headers).end(req.method==='HEAD'?undefined:Buffer.from(patch.body));
 };
}
const less=h=>Object.fromEntries(Object.entries(h).filter(([k])=>k.toLowerCase()!=='content-length'));
export async function checkRoutes(){
 await read(browser);
 const m=await import(at(browser)),basis=await m.preflight();
 const [old,changed,withNoFlag,off,offOnly]=await Promise.all([base(true),createFiveJourneyScopedFocusRouter({journey:true,focusFix:true}),
  createFiveJourneyScopedFocusRouter({journey:true}),base(false),createFiveJourneyScopedFocusRouter({focusFix:true})]);
 const seal=JSON.parse(await read('candidate-pins.json'));
 const rows=new Set([...basis.table.keys(),'/','/classic/','/api/room','/ws','/adventure/suspended-lamp-lift/?stage6Practice=1',
  '/adventure/dual-seal-yard/','/adventure/dual-seal-yard/?stage4Practice=1','/adventure/copper-rain-corridor/?stage5Practice=1',
  TARGET.split('?')[0],TARGET+'&fourJourney=1',TARGET.replace('=1','=0')]);
 let same=0,onePathNum=0;
 for(const p of rows)for(const method of ['GET','HEAD']){
  const [o,n,offX,offY,noFix]=await Promise.all([probe(old,p,{method}),probe(changed,p,{method}),probe(off,p,{method}),
   probe(offOnly,p,{method}),probe(withNoFlag,p,{method})]);
  assert.deepEqual(offX,offY,p);assert.deepEqual(o,noFix,p);
  if(p!==TARGET){assert.deepEqual(n,o,p);same++;continue;}
  assert.equal(o.code,200);assert.equal(n.code,200);assert.deepEqual(less(o.headers),less(n.headers));
  assert.equal(n.headers['Content-Length'],seal.scoped.bytes);assert.equal(o.headers['Content-Length'],seal.prior.bytes);
  if(method==='GET'){assert.deepEqual(sig(o.body),seal.prior);assert.deepEqual(sig(n.body),seal.scoped);}
  else {assert.equal(n.body,undefined);assert.equal(o.body,undefined);}
  onePathNum++;
 }
 for(const host of ['localhost:41774','pet-fighters-test.app.workbuddy.host'])for(const method of ['GET','HEAD','POST'])
  assert.deepEqual(await probe(changed,TARGET,{method,host}),await probe(old,TARGET,{method,host}));
 assert.deepEqual(await probe(changed,TARGET,{method:'POST'}),await probe(old,TARGET,{method:'POST'}));
 assert.equal(onePathNum,2);assert(onePathNum+same===rows.size*2);
 return {status:'SEALED_CC9630_FOUR_FOCUS_ONE_RESPONSE_NODE',baseSeal:seal.priorSeal,variantSeal:sha(await read('candidate-pins.json')),
  changedPath:TARGET,prior:seal.prior,scoped:seal.scoped,unchangedGetHead:same,otherRoutesUnchanged:true,listenerOpened:false,browserOpened:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [mode='--check',...extra]=process.argv.slice(2);assert(!extra.length&&['--check','--manifest-draft'].includes(mode));
  console.log(JSON.stringify(mode==='--check'?await checkRoutes():await getManifestDraft(),null,2));
 }catch(e){console.error('HOLD: '+e.message);process.exitCode=2;}
}

