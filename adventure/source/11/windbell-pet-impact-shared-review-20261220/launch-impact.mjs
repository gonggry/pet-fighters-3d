// Separate, explicitly opted-in loopback candidate. Does not edit v3/v2 or access a deployed site.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstat,readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
const prior='../adventure-pet-loadout-shared-20261220/launch.mjs';
const draft='./draft.mjs';
const draftSHA='e0df6ffa1cb809a632393650491d6de86838080a625264135a0c4d74af7fac0e';
const priorSHA='5f14ce7d4441d88918c6ddc232a6ef30212edec59dc418a933887e4b9a40621b';
export const HOST='127.0.0.1:41774';
export const ENTRY='/adventure/level/';
export const V3_OPT=ENTRY+'?petStyles=1';
export const IMPACT_OPT=V3_OPT+'&niangaoImpact=1';
const noStore={'Cache-Control':'no-store'};
const src=p=>new URL(p,import.meta.url),sha=s=>createHash('sha256').update(s).digest('hex');
const read=async(p,want)=>{
 const st=await lstat(src(p));assert(st.isFile()&&!st.isSymbolicLink(),'Not a regular impact candidate source: '+p);
 const b=await readFile(src(p));if(want)assert.equal(sha(b),want,'Changed impact candidate input: '+p);return b;
};
const sealPath='./impact-pins.json';

export async function computeImpactManifest(){
 await read(draft,draftSHA);const {prepareImpactDraft}=await import(src(draft));const assembly=await prepareImpactDraft();
 return {manifest:{...assembly.manifest,status:'review-candidate',draftSource:{sha256:draftSHA,bytes:5058}},assembly};
}
export async function createImpactCandidateRouter({petLoadout=false,niangaoImpact=false}={}){
 assert.equal(typeof petLoadout,'boolean');assert.equal(typeof niangaoImpact,'boolean');
 assert(!niangaoImpact||petLoadout,'Use --pet-loadout with --niangao-impact.');
 if(!niangaoImpact){
  await read(prior,priorSHA);const {createSharedRouter}=await import(src(prior));return createSharedRouter({petLoadout});
 }
 const [actual,expected]=await Promise.all([computeImpactManifest(),read(sealPath)]);
 assert.deepEqual(actual.manifest,JSON.parse(expected),'Impact response bytes changed; stop and review.');
 return actual.assembly.offline;
}
export async function checkImpactLaunch(){
 const [plain,v3,impact]=await Promise.all([createImpactCandidateRouter(),createImpactCandidateRouter({petLoadout:true}),createImpactCandidateRouter({petLoadout:true,niangaoImpact:true})]);
 const {probe,ENTRY:baseEntry}=await import(src(prior));
 assert.equal(ENTRY,baseEntry);
 const pins=JSON.parse(await read(sealPath)),delta=Object.keys(pins.delta);
 assert.equal(pins.status,'review-candidate');assert.equal(pins.optIn,IMPACT_OPT);assert.equal(delta.length,4);
 await assert.rejects(createImpactCandidateRouter({niangaoImpact:true}),/--pet-loadout/);
 const unaffected=[...pins.retainedPaths,ENTRY+'?niangaoImpact=1',V3_OPT+'&niangaoImpact=0',IMPACT_OPT+'&niangaoImpact=1',ENTRY+'?niangaoImpact=1&petStyles=1'];
 for(const p of unaffected)for(const m of ['GET','HEAD'])assert.deepEqual(await probe(impact,p,m),await probe(v3,p,m),p);
 assert.deepEqual(await probe(plain,IMPACT_OPT),await probe(plain,ENTRY));
 assert.deepEqual(await probe(v3,IMPACT_OPT),await probe(v3,V3_OPT));
 assert.equal((await probe(impact,IMPACT_OPT,'GET','localhost:41774')).code,421);
 for(const p of delta){
  const get=await probe(impact,p),head=await probe(impact,p,'HEAD'),post=await probe(impact,p,'POST');
  assert.equal(get.code,200,p);assert.equal(head.code,200,p);assert.equal(head.headers['Content-Length'],get.body.length,p);
  assert.equal(head.body,undefined,p);assert.equal(post.code,405,p);assert.equal(sha(get.body),pins.delta[p].after.sha256,p);
  if(p!==IMPACT_OPT)for(const route of [plain,v3])assert.equal((await probe(route,p)).code,404,p);
 }
 return {mode:'v3+niangao-impact supported only as a separate opt-in',delta:delta.length,unaffectedGetHead:unaffected.length*2,
  addedUncompressedScriptBytes:pins.addedScriptBodyBytes,loopbackOnly:true,portOpened:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const args=process.argv.slice(2),allowed=['--check','--manifest-draft','--pet-loadout','--niangao-impact'];
  assert(args.every(x=>allowed.includes(x))&&new Set(args).size===args.length,'Unknown or repeated option.');
  const select=args.includes('--check')||args.includes('--manifest-draft');
  if(select){
   assert.equal(args.length,1,'Use --check / --manifest-draft by itself.');
   const out=args[0]==='--check'?await checkImpactLaunch():(await computeImpactManifest()).manifest;
   console.log(JSON.stringify(out,null,2));
  }else{
   const petLoadout=args.includes('--pet-loadout'),niangaoImpact=args.includes('--niangao-impact');
   const route=await createImpactCandidateRouter({petLoadout,niangaoImpact});
   const server=createServer((req,res)=>route(req,res).catch(err=>{
    if(!res.headersSent)res.writeHead(500,noStore);res.end();console.error(err.message);
   }));
   await new Promise((ok,fail)=>{server.once('error',fail);server.listen(41774,'127.0.0.1',ok);});
   console.log('本机独立候选 http://'+HOST+(niangaoImpact?IMPACT_OPT:petLoadout?V3_OPT:ENTRY));
  }
 }catch(error){
  console.error(error.code==='EADDRINUSE'?'HOLD: 41774 目前有人在测，原服务未改变。':'HOLD: '+error.message);
  process.exitCode=2;
 }
}
