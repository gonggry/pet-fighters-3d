import assert from "node:assert/strict";
import {readFile,lstat} from "node:fs/promises";
import {createHash} from "node:crypto";
import {createServer} from "node:http";
import {pathToFileURL} from "node:url";

const parent="../adventure-pet-loadout-shared-20261220/";
const digests={
  [parent+"launch.mjs"]:"5f14ce7d4441d88918c6ddc232a6ef30212edec59dc418a933887e4b9a40621b",
  [parent+"candidate-pins.json"]:"a8ea74fc746a25ef15b57e9559f117979408fbdbddceb6221d54c0f2aa5a6c6b"
};
const here=p=>new URL(p,import.meta.url);
const sha=b=>createHash("sha256").update(b).digest("hex");
const fp=b=>({bytes:b.length,sha256:sha(b)});
export const HOST="127.0.0.1:41774",ENTRY="/adventure/level/",QUERY=ENTRY+"?petStyles=1";
export const SAFER="/ai21-render/player-pet-resilient.mjs",ART="/adventure/starter-gear/rig-art-resilient.mjs";
const oldBench="workbench-pet-loadout-shared.mjs",newBench="workbench-pet-loadout-resilient.mjs";
const newRoutes=[ENTRY+newBench,SAFER,ART],offered=new Set(newRoutes);
const headers={"Cache-Control":"no-store"};
const pure=x=>x.split("?",1)[0];
function opted(x){
  if(pure(x)!==ENTRY||!x.includes("?"))return false;
  const entries=new URLSearchParams(x.slice(x.indexOf("?")+1)).getAll("petStyles");
  return entries.length===1&&entries[0]==="1";
}
async function lock(p,want){
  const u=here(p),s=await lstat(u);
  assert(s.isFile()&&!s.isSymbolicLink(),p);
  const b=await readFile(u);if(want)assert.equal(sha(b),want,p);return b;
}
async function upstream(){
  await Promise.all(Object.entries(digests).map(([p,h])=>lock(p,h)));
  return import(here(parent+"launch.mjs"));
}
async function build(api,base,pins){
  if(pins){assert.equal(pins.version,1);assert.match(pins.wire?.sha256??"",/^[0-9a-f]{64}$/);}
  const wrap=await lock("wire-optional-safety.mjs",pins?.wire?.sha256);
  const kit=await import(here("wire-optional-safety.mjs"));
  assert.equal(SAFER,kit.resilientRenderer);assert.equal(ART,kit.resilientRig);
  const source=async p=>{
    const r=await api.probe(base,p);
    assert.equal(r.code,200,p);assert(Buffer.isBuffer(r.body),p);return r;
  };
  const [e,b,r,a]=await Promise.all([source(QUERY),source(ENTRY+oldBench),source("/ai21-render/player-pet-shared.mjs"),source("/adventure/starter-gear/rig-art.mjs")]);
  const rows=new Map([
    [QUERY,{parent:e,body:Buffer.from(kit.once(e.body.toString(),'src="./'+oldBench+'"','src="./'+newBench+'"'))}],
    [ENTRY+newBench,{parent:b,body:Buffer.from(kit.wireOptionalWorkbench(b.body.toString()))}],
    [SAFER,{parent:r,body:Buffer.from(kit.wireOptionalRenderer(r.body.toString()))}],
    [ART,{parent:a,body:Buffer.from(kit.wireOptionalRig(a.body.toString()))}]
  ]);
  const seal={version:1,wire:fp(wrap),responses:Object.fromEntries([...rows].map(([p,x])=>[p,fp(x.body)]))};
  if(pins)assert.deepEqual(seal,pins,"Optional failure-isolation response changed");
  return {rows,seal};
}
export async function computeResilientManifest(){
  const api=await upstream(),base=await api.createSharedRouter({petLoadout:true});
  return (await build(api,base)).seal;
}
export async function createResilientRouter({petLoadout=false}={}){
  assert.equal(typeof petLoadout,"boolean");
  const api=await upstream(),base=await api.createSharedRouter({petLoadout});
  const rows=petLoadout?(await build(api,base,JSON.parse(await lock("candidate-pins.json")))).rows:new Map();
  return async(req,res)=>{
    if(req.headers?.host!==HOST){res.writeHead(421,headers).end();return;}
    const raw=req.url??"",p=pure(raw),r=rows.get(opted(raw)?QUERY:p);
    if(r){
      if(req.method!=="GET"&&req.method!=="HEAD"){res.writeHead(405,{...headers,Allow:"GET, HEAD"}).end();return;}
      res.writeHead(200,{...r.parent.headers,"Content-Length":r.body.length});
      res.end(req.method==="HEAD"?undefined:r.body);return;
    }
    if(offered.has(p)){res.writeHead(404,headers).end();return;}
    return base(req,res);
  };
}
export async function checkResilient(){
  const api=await upstream();
  const [previous,oldOff,on,off]=await Promise.all([api.createSharedRouter({petLoadout:true}),api.createSharedRouter(),createResilientRouter({petLoadout:true}),createResilientRouter()]);
  const unchanged=[
    "/",ENTRY,ENTRY+"?petStyles=0",ENTRY+"?petStyles=1&petStyles=1",ENTRY+"workbench.mjs",
    ENTRY+"simulation-pet-loadout.mjs",ENTRY+"pet-combat-pose.mjs","/classic/","/adventure/ridge/","/adventure/workshop/",
    "/ai21-render/player.mjs","/ai21-render/role-3.json","/ai21-render/role-4.json","/adventure/starter-gear/starter-gear.mjs"
  ];
  for(const p of unchanged)for(const method of ["GET","HEAD"]){
    assert.deepEqual(await api.probe(on,p,method),await api.probe(previous,p,method),p);
    assert.deepEqual(await api.probe(off,p,method),await api.probe(oldOff,p,method),p);
  }
  assert.deepEqual(await api.probe(off,QUERY),await api.probe(oldOff,QUERY));
  for(const p of [QUERY,...newRoutes]){
    const r=await api.probe(on,p),h=await api.probe(on,p,"HEAD"),bad=await api.probe(on,p,"POST");
    assert.equal(r.code,200,p);assert.equal(h.code,200,p);assert.equal(h.body,undefined,p);
    assert.equal(h.headers["Content-Length"],r.body.length,p);
    assert.equal(bad.code,405,p);
    if(p!==QUERY)assert.equal((await api.probe(off,p)).code,404,p);
  }
  assert((await api.probe(on,QUERY)).body.toString().includes(newBench));
  return {unchangedGetHeadComparisons:unchanged.length*4,independentTrialRoutes:4,portOpened:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    const a=process.argv.slice(2);
    assert(a.length<=1&&a.every(s=>["--manifest-draft","--check","--pet-loadout"].includes(s)));
    if(a[0]==="--manifest-draft")console.log(JSON.stringify(await computeResilientManifest(),null,2));
    else if(a[0]==="--check")console.log(JSON.stringify(await checkResilient(),null,2));
    else{
      const enabled=a[0]==="--pet-loadout",handle=await createResilientRouter({petLoadout:enabled});
      const s=createServer((q,r)=>handle(q,r).catch(e=>{if(!r.headersSent)r.writeHead(500,headers);r.end();console.error(e.message);}));
      await new Promise((yes,no)=>{s.once("error",no);s.listen(41774,"127.0.0.1",yes);});
      console.log("本机附件容错候选 http://"+HOST+(enabled?QUERY:ENTRY));
    }
  }catch(e){console.error(e.code==="EADDRINUSE"?"HOLD: 固定端口 41774 已占用。":"HOLD: "+e.message);process.exitCode=2;}
}
