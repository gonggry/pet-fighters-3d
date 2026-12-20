// The independently reviewable fourth-layer draft. Nothing in this module opens a port,
// imports a running service, writes a file, or changes the sealed v3 checkout.
import assert from 'node:assert/strict';
import {readFile,lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const shared='../adventure-pet-loadout-shared-20261220/';
const previousImpact='../windbell-pet-impact-20261220/';
const lock=Object.freeze({
 [shared+'launch.mjs']:'5f14ce7d4441d88918c6ddc232a6ef30212edec59dc418a933887e4b9a40621b',
 [shared+'candidate-pins.json']:'a8ea74fc746a25ef15b57e9559f117979408fbdbddceb6221d54c0f2aa5a6c6b',
 [previousImpact+'wire-niangao-impact.mjs']:'680471aed93b98ae874c6df67d4e62653be23fc7907fa639db3cbca31aa716f6',
 [previousImpact+'pet-impact-state.mjs']:'4df02e3d8f9234df13a053a68740f219ee52ed3821e8e252ee5799d443a88350',
 '../pet-art-loadout-20261220/niangao-impact-joined.mjs':'1a75e660782f2aecb4e4fae081ccc2f6b534dce5337efb9db32b5039175775fd'
});
const assets=Object.freeze({bench:'workbench-pet-niangao-impact.mjs',st:'pet-impact-state.mjs',art:'pet-impact-art.mjs'});
const stamp=b=>({bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')});
const uri=p=>new URL(p,import.meta.url);
export const entry='/adventure/level/';
export const stockQuery='?petStyles=1';
export const impactQuery='?petStyles=1&niangaoImpact=1';
export const v3Bench=entry+'workbench-pet-loadout-shared.mjs';
export const impactBench=entry+assets.bench;

async function readLocked(p){
 const u=uri(p),st=await lstat(u);assert(st.isFile()&&!st.isSymbolicLink(),'Not a regular draft input: '+p);
 const b=await readFile(u);assert.equal(stamp(b).sha256,lock[p],'Draft input changed: '+p);return b;
}
const exactly=(s,a,b)=>{assert.equal(s.split(a).length,2,'v3 entry changed: '+a);return s.replace(a,()=>b);};
export async function prepareImpactDraft(){
 const bytes=Object.fromEntries(await Promise.all(Object.keys(lock).map(async p=>[p,await readLocked(p)])));
 const pins=JSON.parse(bytes[shared+'candidate-pins.json']);
 const [{probe,createSharedRouter},{wireNiangaoImpactWorkbench}]=await Promise.all([
  import(uri(shared+'launch.mjs')),import(uri(previousImpact+'wire-niangao-impact.mjs'))
 ]);
 const primary=await createSharedRouter({petLoadout:true});
 const old=async p=>{const r=await probe(primary,p);assert.equal(r.code,200,p);assert.deepEqual(stamp(r.body),{...pins.responses[p]});return r;};
 const [page,bench]=await Promise.all([old(entry+stockQuery),old(v3Bench)]);
 assert(bench.body.includes('player-pet-shared.mjs')&&bench.body.includes('poseForPetDraw'), 'Require shared renderer and contact poses');
 const newHtml=Buffer.from(exactly(page.body.toString('utf8'), 'src="./workbench-pet-loadout-shared.mjs"','src="./'+assets.bench+'"'));
 const newBench=Buffer.from(wireNiangaoImpactWorkbench(bench.body.toString('utf8')));
 const rows=new Map();
 const add=(path,body,prior,headers)=>rows.set(path,{body,headers,prior});
 add(entry+impactQuery,newHtml,entry+stockQuery,page.headers);
 add(impactBench,newBench,v3Bench,bench.headers);
 add(entry+assets.st,bytes[previousImpact+'pet-impact-state.mjs'],null,bench.headers);
 add(entry+assets.art,bytes['../pet-art-loadout-20261220/niangao-impact-joined.mjs'],null,bench.headers);
 for(const p of rows.keys())if(!p.includes('?'))assert.equal((await probe(primary,p)).code,404,'New draft must not shadow an existing asset');
 const manifest={
  version:1,status:'offline-draft',
  optIn:entry+impactQuery,
  base:{launcher:stamp(bytes[shared+'launch.mjs']),manifest:stamp(bytes[shared+'candidate-pins.json'])},
  inputs:Object.fromEntries(Object.keys(lock).slice(2).map(p=>[p,stamp(bytes[p])])),
  delta:Object.fromEntries([...rows].map(([p,r])=>[p,{derivedFrom:r.prior,before:r.prior?pins.responses[r.prior]:null,after:stamp(r.body)}])),
  retainedPaths:['/classic/',entry,entry+stockQuery,v3Bench,entry+'simulation-pet-loadout.mjs',entry+'readable-cue-pet-loadout.mjs','/ai21-render/player-pet-shared.mjs','/adventure/ridge/','/adventure/workshop/'],
  addedScriptBodyBytes:newBench.length-bench.body.length+bytes[previousImpact+'pet-impact-state.mjs'].length+bytes['../pet-art-loadout-20261220/niangao-impact-joined.mjs'].length
 };
 // This is an in-process request callback for offline QA, not a launch or publish API.
 const offline=async(req,res)=>{
  if(req.headers?.host!=='127.0.0.1:41774')return primary(req,res);
  const path=req.url?.split('?',1)[0],pick=path===entry?req.url:path;
  const row=rows.get(pick);
  if(!row)return primary(req,res);
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{'Cache-Control':'no-store',Allow:'GET, HEAD'}).end();return;}
  res.writeHead(200,{...row.headers,'Content-Length':row.body.length});
  res.end(req.method==='HEAD'?undefined:row.body);
 };
 return {manifest,primary,offline,probe};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const {manifest}=await prepareImpactDraft();
 console.log(JSON.stringify(manifest,null,2));
}
