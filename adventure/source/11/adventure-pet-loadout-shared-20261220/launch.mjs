import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {pathToFileURL} from "node:url";

export const ENTRY="/adventure/level/",HOST="127.0.0.1:41774";
const OPT_IN=ENTRY+"?petStyles=1";
const v2="../adventure-pet-loadout-runtime-20261220/";
const locks={
  [v2+"launch.mjs"]:"59b7125e35b7b81e9dfa3ccee1271e3962e5016fa5b12643f96fcd5a47864ba9",
  [v2+"art-layer.mjs"]:"8ff0e2889d28b88955ec1c1afdbee495f17ba3402472ccc932adb4295d2f4127",
  [v2+"art-pins.json"]:"c2978f5f3a78ec690d5a2ee04d518a999aee53a015bb43f3398e81359e33a19e"
};
const oldBench=ENTRY+"workbench-pet-loadout-runtime.mjs";
const newBench=ENTRY+"workbench-pet-loadout-shared.mjs";
const shared="/ai21-render/player-pet-shared.mjs",original="/ai21-render/player.mjs";
const rig="/adventure/starter-gear/rig-art.mjs";
const v2Renderer="/ai21-render/player-pet-loadout.mjs";
const routes=[OPT_IN,newBench,shared,rig];
const noStore={"Cache-Control":"no-store"},onlyMethods={...noStore,Allow:"GET, HEAD"};
const sha=b=>createHash("sha256").update(b).digest("hex");
const stamp=b=>({sha256:sha(b),bytes:b.length});
const url=p=>new URL(p,import.meta.url);
async function data(path,digest){
  const u=url(path),s=await lstat(u);
  assert(s.isFile()&&!s.isSymbolicLink(),"Not a regular shared-candidate source: "+path);
  const b=await readFile(u);
  if(digest)assert.equal(sha(b),digest,"Shared-candidate input changed: "+path);
  return b;
}
function sole(s,a,b){
  const n=s.indexOf(a);assert(n>=0&&n===s.lastIndexOf(a),"Expected one exact document anchor: "+a);
  return s.slice(0,n)+b+s.slice(n+a.length);
}
function pathOf(raw=""){return raw.split("?",1)[0];}
function optedIn(raw=""){
  if(pathOf(raw)!==ENTRY||!raw.includes("?"))return false;
  const e=new URLSearchParams(raw.slice(raw.indexOf("?")+1)).getAll("petStyles");
  return e.length===1&&e[0]==="1";
}
function asset(req,res,row){
  res.writeHead(200,{...row.headers,"Content-Length":row.body.length});
  res.end(req.method==="HEAD"?undefined:row.body);
}
export async function probe(handler,raw,method="GET",host=HOST){
  const out={};
  await handler({url:raw,method,headers:{host}},{
    writeHead(code,headers){out.code=code;out.headers=headers;return this;},
    end(body){out.body=body;return this;}
  });
  assert(Number.isInteger(out.code),raw);
  return out;
}
async function fetched(handler,path){
  const res=await probe(handler,path);assert.equal(res.code,200,path);assert(Buffer.isBuffer(res.body));return res;
}
async function v2Runtime(){
  await data(v2+"launch.mjs",locks[v2+"launch.mjs"]);
  return import(url(v2+"launch.mjs"));
}
async function compose(base,pins){
  const [wire,artLoader,artSeal]=await Promise.all([
    data("wire-shared.mjs",pins?.wire?.sha256),
    data(v2+"art-layer.mjs",locks[v2+"art-layer.mjs"]),
    data(v2+"art-pins.json",locks[v2+"art-pins.json"])
  ]);
  assert(artLoader.length>0);
  const seal=JSON.parse(artSeal);
  const [{wireSharedWorkbench,wireSharedPlayer,sharedRenderer,rigModule},{buildArtLayer},page,bench,actor]=await Promise.all([
    import(url("wire-shared.mjs")),import(url(v2+"art-layer.mjs")),
    fetched(base,OPT_IN),fetched(base,oldBench),fetched(base,original)
  ]);
  assert.equal(sharedRenderer,shared);assert.equal(rigModule,rig);
  const art=await buildArtLayer(actor.body.toString("utf8"),bench.body.toString("utf8"));
  for(const [p,body] of [[rig,art.rig],[v2Renderer,art.renderer],[oldBench,art.workbench]]){
    const f=stamp(Buffer.from(body));const s=seal.responses[p];
    assert.equal(f.bytes,s.bytes,p);assert.equal(f.sha256,s.sha256,p);
  }
  const rows=new Map();
  const add=(path,body,res)=>rows.set(path,{body:Buffer.from(body),headers:res.headers});
  add(OPT_IN,sole(page.body.toString("utf8"),'src="./workbench-pet-loadout-runtime.mjs"','src="./workbench-pet-loadout-shared.mjs"'),page);
  add(newBench,wireSharedWorkbench(bench.body.toString("utf8")),bench);
  add(shared,wireSharedPlayer(art.renderer),actor);
  add(rig,art.rig,bench);
  const manifest={version:1,wire:stamp(wire),sealedV2Art:stamp(artSeal),
    responses:Object.fromEntries([...rows].map(([p,v])=>[p,stamp(v.body)]))};
  if(pins)assert.deepEqual(manifest,pins,"The shared candidate bytes changed; stop and review");
  return {rows,manifest};
}

export async function computeSharedManifest(){
  const v=await v2Runtime();
  return (await compose(await v.createRuntimeRouter({petLoadout:true}))).manifest;
}
export async function createSharedRouter({petLoadout=false}={}){
  assert.equal(typeof petLoadout,"boolean");
  const api=await v2Runtime(),base=await api.createRuntimeRouter({petLoadout});
  let rows=new Map();
  if(petLoadout){
    const pins=JSON.parse(await data("candidate-pins.json"));
    assert.equal(pins.version,1);assert.match(pins.wire?.sha256??"",/^[0-9a-f]{64}$/);
    rows=(await compose(base,pins)).rows;
  }
  return async(req,res)=>{
    if(req.headers?.host!==HOST){res.writeHead(421,noStore).end();return;}
    const path=pathOf(req.url),row=rows.get(optedIn(req.url)?OPT_IN:path);
    if(row){
      if(req.method!=="GET"&&req.method!=="HEAD"){res.writeHead(405,onlyMethods).end();return;}
      asset(req,res,row);return;
    }
    if(path===newBench||path===shared||path===rig||path===v2Renderer){res.writeHead(404,noStore).end();return;}
    return base(req,res);
  };
}

export async function checkSharedCandidate(){
  const v=await v2Runtime();
  const [old,newOff,oldArt,on]=await Promise.all([
    v.createRuntimeRouter(),createSharedRouter(),v.createRuntimeRouter({petLoadout:true,petArt:true}),createSharedRouter({petLoadout:true})
  ]);
  const control=["/",ENTRY,ENTRY+"?petStyles=0",ENTRY+"?petStyles=true",ENTRY+"?petStyles=1&petStyles=1",
    ENTRY+"workbench.mjs",ENTRY+"simulation.mjs",ENTRY+"readable-cue.mjs","/classic/","/adventure/ridge/","/adventure/workshop/",
    "/adventure/progression/windbell-host.mjs","/adventure/ridge/story-role.mjs",original,
    ...[0,1,2,3,4,5,6,7].map(i=>"/ai21-render/role-"+i+".json"),"/ai21-render/roster-a.webp","/ai21-render/roster-b.webp"];
  for(const p of control)for(const m of ["GET","HEAD"]){
    const a=await probe(old,p,m);
    assert.equal(a.code,p==="/"?302:200,p);
    assert.deepEqual(await probe(newOff,p,m),a,p);
    assert.deepEqual(await probe(on,p,m),a,p);
  }
  assert.deepEqual(await probe(newOff,OPT_IN),await probe(old,ENTRY));
  assert.equal((await probe(on,OPT_IN,"GET","localhost:41774")).code,421);
  for(const p of routes){
    const g=await fetched(on,p),h=await probe(on,p,"HEAD"),post=await probe(on,p,"POST");
    assert.equal(h.code,200,p);assert.equal(h.body,undefined,p);assert.equal(h.headers["Content-Length"],g.body.length,p);
    assert.equal(post.code,405,p);
    if(p!==OPT_IN)assert.equal((await probe(newOff,p)).code,404,p);
  }
  assert.equal((await probe(on,v2Renderer)).code,404,"V3 must not expose the duplicate v2 art renderer");
  const html=await fetched(on,OPT_IN);
  assert(html.body.includes("./workbench-pet-loadout-shared.mjs"));
  const v3Bench=await fetched(on,newBench),v2Bench=await fetched(oldArt,oldBench);
  const v3Player=await fetched(on,shared),v2Player=await fetched(oldArt,v2Renderer),frozen=await fetched(oldArt,original);
  const rigV3=await fetched(on,rig);assert.deepEqual(rigV3,await fetched(oldArt,rig));
  const trialPageDifference=html.body.length-(await fetched(oldArt,OPT_IN)).body.length+v3Bench.body.length-v2Bench.body.length;
  return {defaultRoutes:control.length,defaultGetHeadComparisons:control.length*2*2,trialRoutes:routes.length,portOpened:false,
    optInDistinctRendererURLS:{v2:[original,v2Renderer],v3:[shared]},
    rendererBodyBytes:{v2Mixed:frozen.body.length+v2Player.body.length,v3Mixed:v3Player.body.length},
    mixedUniqueRendererBodySavings:frozen.body.length+v2Player.body.length-v3Player.body.length,
    mixedOverallRawSavingsIncludingEntryAndBench:frozen.body.length+v2Player.body.length-v3Player.body.length-trialPageDifference,
    supportedOnlyRawDeltaIncludingEntryAndBench:v3Player.body.length-v2Player.body.length+trialPageDifference,
    unsupportedOnlyRawDeltaIncludingEntryAndBench:v3Player.body.length-frozen.body.length+trialPageDifference,
    rigDeferredBodyBytes:rigV3.body.length,browserMeasurement:false};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    const args=process.argv.slice(2);
    assert(args.length<=1&&args.every(x=>["--pet-loadout","--check","--manifest-draft"].includes(x)),"Use one of --pet-loadout, --check, --manifest-draft");
    if(args[0]==="--manifest-draft")console.log(JSON.stringify(await computeSharedManifest(),null,2));
    else if(args[0]==="--check")console.log(JSON.stringify(await checkSharedCandidate(),null,2));
    else{
      const petLoadout=args[0]==="--pet-loadout",h=await createSharedRouter({petLoadout});
      const s=createServer((req,res)=>h(req,res).catch(err=>{
        if(!res.headersSent)res.writeHead(500,noStore);res.end();console.error(err.message);
      }));
      await new Promise((yes,no)=>{s.once("error",no);s.listen(41774,"127.0.0.1",yes);});
      console.log("本机共享角色渲染候选 http://"+HOST+(petLoadout?OPT_IN:ENTRY));
    }
  }catch(e){console.error(e.code==="EADDRINUSE"?"HOLD: 固定 41774 端口已占用，原服务不动。":"HOLD: "+e.message);process.exitCode=2;}
}
