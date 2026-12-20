// Local-only independent wrapper around the sealed combined game route.
// Existing paths and flags remain unchanged unless --workshop-xp was requested.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {pathToFileURL} from "node:url";

const parent=new URL("../adventure-pet-loadout-combined-20261220/",import.meta.url);
const xpParent=new URL("../adventure-pet-loadout-v3-workshop-xp-20261220/",import.meta.url);
const localPins=new URL("candidate-pins.json",import.meta.url);
export const HOST="127.0.0.1:41774", ENTRY="/adventure/level/", FALLBACK=ENTRY+"?petStyles=1", COMBINED=FALLBACK+"&niangaoImpact=1";
export const WORKSHOP_PATHS=Object.freeze(["/adventure/workshop/","/adventure/workshop/workshop-game.mjs"]);
const methods=["GET","HEAD"],privateCache={"Cache-Control":"no-store"};
const sha=b=>createHash("sha256").update(b).digest("hex");
const fingerprint=body=>({bytes:body.length,sha256:sha(body)});
const exactInputs=Object.freeze({
 launch:"106f41450095992bece77715cda82ff119533cefd6e32f9697ccfaab5535a8f3",
 manifest:"beda6977344521386997aeee86b745fbb38cef7d53930b4b8d886e63d33cf58e",
 proposal:"e9aa8cece2016369d78eda290fb8728326143da4703c29b815cbd6c88afda5ec"
});
async function read(url,expected){
 const u=await lstat(url);assert(u.isFile()&&!u.isSymbolicLink(),"Expected approved regular input");
 const b=await readFile(url);
 if(expected)assert.equal(sha(b),expected,"Combined XP input seal moved: "+url.pathname);
 return b;
}
async function original(){
 // Always verify the parent manifest before using its router to make the chain reproducible.
 await Promise.all([read(new URL("launch.mjs",parent),exactInputs.launch),read(new URL("candidate-pins.json",parent),exactInputs.manifest)]);
 return import(new URL("launch.mjs",parent));
}
async function getHead(probe,handler,path){
 const [g,p]=await Promise.all([probe(handler,path,"GET"),probe(handler,path,"HEAD")]);
 assert.equal(g.code,200,path);assert(Buffer.isBuffer(g.body),"Expected bytes: "+path);
 assert.equal(p.code,200,path);assert.equal(p.body,undefined,path);
 assert.equal(Number(g.headers["Content-Length"]),g.body.length,path);
 assert.deepEqual(p.headers,g.headers,path+" HEAD must describe GET");
 return g;
}
async function assemble(api,base){
 await read(new URL("proposal.mjs",xpParent),exactInputs.proposal);
 const {createV3WorkshopXpRouter}=await import(new URL("proposal.mjs",xpParent));
 const prepared=await createV3WorkshopXpRouter();
 const rows=new Map();
 for(const path of WORKSHOP_PATHS){
  const [before,after]=await Promise.all([getHead(api.probe,base,path),getHead(api.probe,prepared.handler,path)]);
  const pins={before:fingerprint(before.body),after:fingerprint(after.body)};
  assert.deepEqual({before:{sha256:pins.before.sha256,bytes:pins.before.bytes},after:{sha256:pins.after.sha256,bytes:pins.after.bytes}},
    prepared.manifest[path],"Parent GET/HEAD does not match the verified standalone Workshop proposal");
  const headers={...before.headers,"Content-Length":after.body.length};
  assert.deepEqual(headers,after.headers,"New wrapper must preserve content/security headers, except correct length");
  assert.equal(after.body.includes("冒险经验暂不可读"),true,"Missing Workshop XP experience text");
  rows.set(path,Object.freeze({body:after.body,headers:Object.freeze(headers),pins}));
 }
 return {rows,manifest:{version:1,scope:"Two existing Workshop GET/HEAD responses; all other traffic delegated",
  inputSHA256:exactInputs,responses:Object.fromEntries([...rows].map(([path,x])=>[path,x.pins]))}};
}
// No server at import. With XP off the exact inherited handler is returned.
export async function createCombinedWorkshopXpRouter({petLoadout=false,niangaoImpact=false,workshopXp=false}={}){
 assert.equal(typeof workshopXp,"boolean");
 const api=await original();
 const base=await api.createCombinedRouter({petLoadout,niangaoImpact});
 if(!workshopXp)return base;
 const [{rows,manifest},declared]=await Promise.all([assemble(api,base),read(localPins)]);
 assert.deepEqual(manifest,JSON.parse(declared),"Workshop XP output slice changed; do not serve it");
 return async(req,res)=>{
  const row=req.headers?.host===HOST&&methods.includes(req.method)?rows.get(req.url):null;
  if(!row)return base(req,res);
  res.writeHead(200,row.headers);
  res.end(req.method==="HEAD"?undefined:row.body);
 };
}
export async function computeWorkshopXpManifest(){
 const api=await original(),base=await api.createCombinedRouter({petLoadout:true,niangaoImpact:true});
 return (await assemble(api,base)).manifest;
}
export function parseCli(args){
 const allowed=["--check","--manifest-draft","--pet-loadout","--niangao-impact","--workshop-xp"];
 assert(args.every(x=>allowed.includes(x))&&new Set(args).size===args.length,"Unknown or repeated option");
 const workshopXp=args.includes("--workshop-xp"), originalArgs=args.filter(x=>x!=="--workshop-xp");
 if(originalArgs.includes("--check")||originalArgs.includes("--manifest-draft")){
  assert.equal(originalArgs.length,1,"Use a check by itself (optionally with --workshop-xp)");
  return Object.freeze({command:originalArgs[0],workshopXp});
 }
 const petLoadout=originalArgs.includes("--pet-loadout"),niangaoImpact=originalArgs.includes("--niangao-impact");
 assert(!niangaoImpact||petLoadout,"Use --pet-loadout with --niangao-impact");
 return Object.freeze({command:"serve",petLoadout,niangaoImpact,workshopXp});
}
export async function checkWorkshopXp(){
 const {compareAllModes}=await import("./compare-routes.mjs");
 return compareAllModes({make:createCombinedWorkshopXpRouter,workshopPaths:WORKSHOP_PATHS});
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const opts=parseCli(process.argv.slice(2)),api=await original();
  if(opts.command==="--check")console.log(JSON.stringify(opts.workshopXp?await checkWorkshopXp():await api.checkCombined(),null,2));
  else if(opts.command==="--manifest-draft")console.log(JSON.stringify(opts.workshopXp?await computeWorkshopXpManifest():await api.computeCombinedManifest(),null,2));
  else{
   const route=await createCombinedWorkshopXpRouter(opts);
   const server=createServer((req,res)=>route(req,res).catch(e=>{
    if(!res.headersSent)res.writeHead(500,privateCache);res.end();console.error(e.message);
   }));
   await new Promise((ok,fail)=>{server.once("error",fail);server.listen(41774,"127.0.0.1",ok);});
   const entry=opts.niangaoImpact?COMBINED:opts.petLoadout?FALLBACK:ENTRY;
   console.log("本机独立合流候选 http://"+HOST+entry+(opts.workshopXp?"；工坊经验试验已开启":""));
  }
 }catch(e){console.error(e.code==="EADDRINUSE"?"HOLD: 已有 41774 监听，原服务不变。":"HOLD: "+e.message);process.exitCode=2;}
}
