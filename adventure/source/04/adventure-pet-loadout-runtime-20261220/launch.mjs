import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {pathToFileURL} from "node:url";

const pathAt=p=>new URL(p,import.meta.url);
const old="./../adventure-pet-loadout-preview-20261220/";
const combat="./../windbell-pet-styles-combat-20261220/";
const proof={
  [old+"launch.mjs"]:"55aec2097c8b4b20a21387b502a920da16aa3aa42eebcc480c70314f9ee93f9f",
  [old+"candidate-pins.json"]:"556a9380c664fe0c7dc4a2bd845c2d262a437c32e1f87d6db0c609a951058f13",
  [combat+"wire-windbell-pet-pose.mjs"]:"9c6b48d7003d207216b864db366c4464c6e87b680d75c7953247a36075e91dff",
  [combat+"pet-combat-pose.mjs"]:"d6ad6d5e5fd37b32971c9dd69b0d814864b640a8ba808d88023b06a095c5a583"
};
const sha=b=>createHash("sha256").update(b).digest("hex");
const fp=b=>({bytes:b.length,sha256:sha(b)});
const HOST="127.0.0.1:41774",ENTRY="/adventure/level/",ART="/adventure/starter-gear/";
const opted=ENTRY+"?petStyles=1",oldModule=ENTRY+"workbench-pet-loadout.mjs";
const workbench=ENTRY+"workbench-pet-loadout-runtime.mjs",pose=ENTRY+"pet-combat-pose.mjs";
const rigArt=ART+"rig-art.mjs",render="/ai21-render/player-pet-loadout.mjs",originalRender="/ai21-render/player.mjs";
const additional=new Set([workbench,pose,rigArt,render]);
const noStore={"Cache-Control":"no-store"};
const artFile="art-layer.mjs";
async function read(path,expected){
  const u=pathAt(path),info=await lstat(u);
  assert(info.isFile()&&!info.isSymbolicLink(),"Not a regular input: "+path);
  const bytes=await readFile(u);
  if(expected)assert.equal(sha(bytes),expected,"Input changed: "+path);
  return bytes;
}
const prior=async()=>{
  await Promise.all([old+"launch.mjs",old+"candidate-pins.json"].map(p=>read(p,proof[p])));
  return import(pathAt(old+"launch.mjs"));
};
const beforeQuestion=(url="")=>url.split("?",1)[0];
function wantsTrial(url){
  if(beforeQuestion(url)!==ENTRY||!url?.includes("?"))return false;
  const vs=new URLSearchParams(url.slice(url.indexOf("?")+1)).getAll("petStyles");
  return vs.length===1&&vs[0]==="1";
}
function swap(s,from,to){
  const p=s.indexOf(from);
  assert(p!==-1&&s.indexOf(from,p+from.length)===-1,"Expected one exact runtime anchor: "+from);
  return s.slice(0,p)+to+s.slice(p+from.length);
}
function put(res,method,value){
  res.writeHead(200,{...value.headers,"Content-Length":value.body.length});
  res.end(method==="HEAD"?undefined:value.body);
}
function snapshot(r){assert.equal(r.code,200);assert(Buffer.isBuffer(r.body));return r;}
const declared=petArt=>petArt?"art-pins.json":"pose-pins.json";

async function overlay(previous,base,petArt,pins){
  const {probe}=previous;
  const [wired,poseJS,page,source]=await Promise.all([
    read(combat+"wire-windbell-pet-pose.mjs",proof[combat+"wire-windbell-pet-pose.mjs"]),
    read(combat+"pet-combat-pose.mjs",proof[combat+"pet-combat-pose.mjs"]),
    probe(base,opted).then(snapshot),probe(base,oldModule).then(snapshot)
  ]);
  const {wirePetPoseWorkbench}=await import(pathAt(combat+"wire-windbell-pet-pose.mjs"));
  let module=wirePetPoseWorkbench(source.body.toString("utf8"));
  const html=swap(page.body.toString("utf8"),'src="./workbench-pet-loadout.mjs"','src="./workbench-pet-loadout-runtime.mjs"');
  const rows=new Map();
  const add=(path,body,headers)=>rows.set(path,{body:Buffer.from(body),headers});
  let art=null;
  if(petArt){
    if(pins)assert.match(pins?.art?.loader?.sha256??"",/^[a-f0-9]{64}$/,"Pinned art loader required");
    const reviewed=await read(artFile,pins?.art?.loader?.sha256);
    const {buildArtLayer}=await import(pathAt(artFile));
    const body=await probe(base,originalRender).then(snapshot);
    const layer=await buildArtLayer(body.body.toString("utf8"),module);
    assert.equal(typeof layer.renderer,"string");assert.equal(typeof layer.rig,"string");
    assert.equal(typeof layer.workbench,"string");assert(layer.inputs&&Object.keys(layer.inputs).length>0);
    art={loader:fp(reviewed),inputs:layer.inputs};
    assert(layer.renderer.includes(rigArt),"Outfitted renderer doesn't declare the pinned art module");
    assert(layer.workbench.includes(render),"Outfitted workbench doesn't declare the pinned renderer");
    module=layer.workbench;
    add(render,layer.renderer,body.headers);
    add(rigArt,layer.rig,source.headers);
  }
  add(opted,html,page.headers);
  add(workbench,module,source.headers);
  add(pose,poseJS,source.headers);
  const manifest={version:1,overlay:petArt?"pose-and-equipment":"pose",
    poseWire:fp(wired),pose:fp(poseJS),...(art?{art}:{}),
    responses:Object.fromEntries([...rows].map(([path,r])=>[path,fp(r.body)]))};
  if(pins)assert.deepEqual(manifest,pins,"Runtime bytes or input seal changed");
  return {rows,manifest};
}

export async function computeRuntimeManifest({petArt=false}={}){
  const previous=await prior(),v1=await previous.createCandidateRouter({petLoadout:true});
  return (await overlay(previous,v1,petArt)).manifest;
}
export async function createRuntimeRouter({petLoadout=false,petArt=false}={}){
  assert.equal(typeof petLoadout,"boolean");assert.equal(typeof petArt,"boolean");
  if(petArt)assert(petLoadout,"Runtime equipment requires the pet trial");
  const previous=await prior(),v1=await previous.createCandidateRouter({petLoadout});
  const rows=petLoadout?(await overlay(previous,v1,petArt,JSON.parse(await read(declared(petArt))))).rows:new Map();
  return async(req,res)=>{
    if(req.headers?.host!==HOST){res.writeHead(421,noStore).end();return;}
    const path=beforeQuestion(req.url),item=rows.get(wantsTrial(req.url)?opted:path);
    if(item){
      if(req.method!=="GET"&&req.method!=="HEAD"){res.writeHead(405,{...noStore,Allow:"GET, HEAD"}).end();return;}
      put(res,req.method,item);return;
    }
    if(additional.has(path)){res.writeHead(404,noStore).end();return;}
    return v1(req,res);
  };
}
export async function checkRuntime({petArt=false}={}){
  const {probe,createCandidateRouter}=await prior();
  const [oldOff,oldOn,newOff,newOn]=await Promise.all([
    createCandidateRouter(),createCandidateRouter({petLoadout:true}),createRuntimeRouter(),createRuntimeRouter({petLoadout:true,petArt})
  ]);
  const unaffected=["/",ENTRY,ENTRY+"?petStyles=0",ENTRY+"?petStyles=true",ENTRY+"?petStyles=1&petStyles=1",
    ENTRY+"workbench.mjs",ENTRY+"simulation.mjs",ENTRY+"readable-cue.mjs",
    "/classic/","/adventure/ridge/","/adventure/workshop/","/adventure/ridge/story-role.mjs",
    "/adventure/progression/windbell-host.mjs",originalRender,"/ai21-render/role-0.json","/ai21-render/role-7.json"];
  for(const p of [...unaffected,opted])assert.deepEqual(await probe(newOff,p),await probe(oldOff,p),p);
  for(const p of [...unaffected,oldModule,ENTRY+"simulation-pet-loadout.mjs",ENTRY+"readable-cue-pet-loadout.mjs",
    ENTRY+"pet-combat-kit.mjs",ART+"ui.mjs",ART+"starter-gear.mjs",ART+"ui.css",ART+"icons/role-4-armor.svg"]){
    for(const m of ["GET","HEAD"])assert.deepEqual(await probe(newOn,p,m),await probe(oldOn,p,m),p);
  }
  const variant=await probe(newOn,opted).then(snapshot),wb=await probe(newOn,workbench).then(snapshot);
  assert(variant.body.includes('src="./workbench-pet-loadout-runtime.mjs"'));
  assert(wb.body.includes('import {poseForPetDraw} from "./pet-combat-pose.mjs"'));
  assert.equal((wb.body.toString().match(/playerLayer\?\.consume\(state,events\);/g)||[]).length,1);
  if(petArt){
    assert(wb.body.includes(render));assert(wb.body.includes("id===0||id===3||id===4"));
    assert((await probe(newOn,render).then(snapshot)).body.includes(rigArt));
  }
  for(const p of additional){
    assert.equal((await probe(newOff,p)).code,404,p);
    const available=(p===workbench||p===pose||petArt);
    const get=await probe(newOn,p),head=await probe(newOn,p,"HEAD"),denied=await probe(newOn,p,"POST");
    assert.equal(get.code,available?200:404,p);assert.equal(head.code,get.code,p);
    assert.equal(denied.code,available?405:404,p);assert.equal(head.body,undefined,p);
    if(available)assert.equal(head.headers["Content-Length"],get.body.length,p);
  }
  return {trial:"petStyles=1",setVersion:petArt?"pose-and-equipment":"pose",
    unmodifiedDefaultRoutes:unaffected.length+1,unmodifiedOptInSubroutes:unaffected.length+8,extraAssets:petArt?4:2,
    eventConsumerCallPreserved:true,loopbackOnly:true,portOpened:false};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    const a=process.argv.slice(2);
    assert.equal(a.length,new Set(a).size,"No repeated flags");
    assert(a.every(s=>["--check","--manifest-draft","--pet-loadout","--pet-art"].includes(s)),"Unknown v2 command flag");
    const petLoadout=a.includes("--pet-loadout"),petArt=a.includes("--pet-art");
    if(a.includes("--manifest-draft")){
      assert(!a.includes("--check")&&!petLoadout,"Use --manifest-draft standalone with optional --pet-art");
      console.log(JSON.stringify(await computeRuntimeManifest({petArt}),null,2));
    }else if(a.includes("--check")){
      console.log(JSON.stringify(await checkRuntime({petArt}),null,2));
    }else{
      const handler=await createRuntimeRouter({petLoadout,petArt});
      const server=createServer((req,res)=>handler(req,res).catch(error=>{
        if(!res.headersSent)res.writeHead(500,noStore);
        res.end();console.error(error.message);
      }));
      await new Promise((ok,fail)=>{server.once("error",fail);server.listen(41774,"127.0.0.1",ok);});
      console.log("本机角色候选 http://"+HOST+(petLoadout?opted:ENTRY));
    }
  }catch(error){
    console.error(error.code==="EADDRINUSE"?"HOLD: 已有 41774 监听，未替换任何服务。":"HOLD: "+error.message);
    process.exitCode=2;
  }
}
