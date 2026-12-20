// Ordinary local 4fef8e4d + Windbell readback. Exact HTTPS exists as in-process preparation only.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {pathToFileURL} from "node:url";

const ordinary="../adventure-ordinary-journey-preview-20261220/";
const hostSource="../adventure-isolated-host-20261220/adapter.mjs";
const durableSource="../adventure-windbell-durable-readback-20261220/durability-overlay.mjs";
const inputSeal=Object.freeze({
 [ordinary+"launch.mjs"]:"84fc78577d4499ec9a82ef6baa670f6943b0694f2453d2f533b391a4aecf2591",
 [ordinary+"candidate-pins.json"]:"4fef8e4db05d83f58306e2eda34596566dc1ac23874f7e610484f9a3eb68bd2b",
 [hostSource]:"b611b06dd9a465ac8814441aece7a921c40808f186ec9dccb0cc7fd5935f2967",
 [durableSource]:"21c8287b5527797886d880cc559596ddb7729dc7f9e7cbae878a49929120148d"
});
export const LOOPBACK_ORIGIN="http://127.0.0.1:41774",TEST_ORIGIN="https://pet-fighters-test.app.workbuddy.host";
export const HOST=new URL(LOOPBACK_ORIGIN).host,START="/adventure/",FIRST=START+"level/",RIDGE=START+"ridge/",WORKSHOP=START+"workshop/";
export const STORE=START+"progression/index.mjs",GROWTH=START+"progression/windbell-host.mjs";
export const OWNER=FIRST+"ordinary-pulse-owners.mjs",BENCH=FIRST+"workbench.mjs";
export const WORKSHOP_XP=WORKSHOP+"workshop-game.mjs",RIDGE_XP=RIDGE+"adventure-xp.mjs";
export const DURABLE=Object.freeze([STORE,GROWTH]);
export const localLobby=Object.freeze(["/","/index.html","/classic/","/api/room","/ws","/play"]);
const tracked=Object.freeze([FIRST,BENCH,OWNER,FIRST+"simulation.mjs",FIRST+"readable-cue.mjs",STORE,GROWTH,START+"progression/level-session.mjs",
 RIDGE,RIDGE+"lab.mjs",RIDGE_XP,RIDGE+"ridge-gate.mjs",WORKSHOP,WORKSHOP_XP,WORKSHOP+"workshop-gate.mjs"]);
const expectedFirst=Object.freeze({
 [FIRST]:"8667c484747a4ef7cb1e42c3dcfe9fd405e750cd73bb4db1134cd2b4ddd65544",
 [BENCH]:"30a954d952f1aeffb3cc6df5fdf1629cd9398fd6e2e2ccde9aaa1d826ef8da42",
 [OWNER]:"16195ded6f93721a761399f13a9762abd5253c02d1b1358fd6e926ad43a74103",
 [RIDGE_XP]:"c8d2b533a9ddf758426d5803ba35069fe0717339dab25144c8b7fd8739947f3d",
 [WORKSHOP]:"c7066f71ea5bfc026c1b0c23f4dafc778ffd519f967ecd2fe8a6c872715894b2",
 [WORKSHOP_XP]:"0fadfa039181246b9848ef522b5c72fe11bc387b4736cb00f3696617efc1eae2"
});
const expectedDurable=Object.freeze({index:"81d2abe2c0c690c4d665d511acfcbb702d96f47d364bcffd8f07c65301462694",
 localHost:"76052c0a535105eeba843d3082561cc4927d382a658eb79a5f20a0abb179302c",
 httpsSelectedBefore:"70844946967e55697fbb042b1c01aa61c1c5bb3d5c2340edaf075ccd46225507",
 httpsHost:"8e19f6a600e3a67b794603083736dfec49cbb7d554d4b31ebacea404ee630ede"});
const at=p=>new URL(p,import.meta.url),sha=b=>createHash("sha256").update(b).digest("hex");
const stamp=({code,body,headers})=>({code,bytes:body?.length??0,sha256:body?sha(body):null,...headers?.Location?{location:headers.Location}:{}});
const methods=new Set(["GET","HEAD"]),noStore={"Cache-Control":"no-store"};
const send=(res,code,headers=noStore,body)=>{res.writeHead(code,headers).end(body);return true;};
const select=(source,a,b)=>{
 const ix=source.indexOf(a);assert(ix>=0&&ix===source.lastIndexOf(a),"Need one exact origin anchor");
 return source.slice(0,ix)+b+source.slice(ix+a.length);
};
async function read(p){
 const u=at(p),st=await lstat(u);assert(st.isFile()&&!st.isSymbolicLink(),"Expected pinned regular input "+p);
 const b=await readFile(u);if(inputSeal[p])assert.equal(sha(b),inputSeal[p],"Input seal moved: "+p);return b;
}
async function capture(fn){
 const out={};
 const handled=await fn({writeHead(code,headers){out.code=code;out.headers=headers;return this;},end(body){out.body=body;return this;}});
 return handled===false?{handled:false}:{handled:true,...out};
}
const wrap=(mode,origin,handle)=>Object.freeze({mode,origin,authority:new URL(origin).host,handle});
export function probe(app,url,{method="GET",host=app.authority,verifiedOrigin=app.origin,extraHeaders={}}={}){
 // Anonymous offline fixture. A future trusted transport must derive verifiedOrigin itself.
 return capture(res=>app.handle({url,method,headers:{...extraHeaders,host}},res,{verifiedOrigin}));
}
const normalize=(app,url,method,res)=>app({url,method,headers:{host:HOST}},res);
const patch=(row,text)=>{
 assert.equal(row.code,200);assert(Buffer.isBuffer(row.body));
 const body=Buffer.from(text);return Object.freeze({code:200,headers:{...row.headers,"Content-Length":body.length},body});
};
const serveRow=(req,res,r)=>send(res,r.code,{...r.headers},req.method==="HEAD"?undefined:Buffer.from(r.body));

async function prepare(){
 await Promise.all(Object.keys(inputSeal).map(read));
 const [base,source,durable]=await Promise.all([import(at(ordinary+"launch.mjs")),import(at(hostSource)),import(at(durableSource))]);
 assert.equal(source.LOOPBACK_ORIGIN,LOOPBACK_ORIGIN);assert.equal(source.TEST_ORIGIN,TEST_ORIGIN);
 assert.equal(source.GROWTH,GROWTH);assert.equal(base.OWNER??base.PULSE_SCRIPT,OWNER);assert.equal(base.ORDINARY_SCRIPT,BENCH);
 const [off,on]=await Promise.all([base.createOrdinaryJourneyRouter(),base.createOrdinaryJourneyRouter({preview:true})]);
 const baseline=wrap("baseline",LOOPBACK_ORIGIN,off),ordinaryApp=wrap("ordinary-prepatch",LOOPBACK_ORIGIN,on);
 const [storeBefore,hostBefore]=await Promise.all(DURABLE.map(p=>probe(ordinaryApp,p)));
 const storeText=storeBefore.body.toString("utf8"),hostText=hostBefore.body.toString("utf8");
 const isolatedOrigin='export const WINDBELL_GROWTH_ORIGIN='+JSON.stringify(TEST_ORIGIN)+';';
 const localOrigin="export const WINDBELL_GROWTH_ORIGIN='"+LOOPBACK_ORIGIN+"';";
 const httpsSelected=patch(hostBefore,select(hostText,localOrigin,isolatedOrigin));
 assert.equal(sha(httpsSelected.body),expectedDurable.httpsSelectedBefore);
 const storeFixed=patch(storeBefore,durable.wireWindbellDurableStore(storeText));
 const localFixed=patch(hostBefore,durable.wireWindbellDurableHost(hostText));
 const httpsFixed=patch(httpsSelected,durable.wireWindbellDurableHost(httpsSelected.body.toString("utf8")));
 assert.equal(sha(storeFixed.body),expectedDurable.index);assert.equal(sha(localFixed.body),expectedDurable.localHost);
 assert.equal(sha(httpsFixed.body),expectedDurable.httpsHost);
 assert(localFixed.body.includes(localOrigin)&&httpsFixed.body.includes(isolatedOrigin));
 const localRows=new Map([[STORE,storeFixed],[GROWTH,localFixed]]),httpsRows=new Map([[STORE,storeFixed],[GROWTH,httpsFixed]]);
 const allowed=new Set([...source.ADVENTURE_RESOURCES,OWNER]);assert.equal(allowed.size,58);
 const local=wrap("local",LOOPBACK_ORIGIN,(req,res)=>{
  const p=typeof req?.url==="string"?req.url.split("?",1)[0]:"";
  const row=req?.headers?.host===HOST&&methods.has(req.method)&&localRows.get(p);
  if(row)return serveRow(req,res,row);
  return on(req,res);
 });
 const https=wrap("https-offline",TEST_ORIGIN,async(req,res,{verifiedOrigin}={})=>{
  const raw=typeof req?.url==="string"?req.url:"",p=raw.split(/[?#]/,1)[0];
  if(!p.startsWith(START)&&!p.startsWith("/ai21-render/"))return false; // never intercept lobby, API or WS
  if(verifiedOrigin!==TEST_ORIGIN||req.headers?.host!==new URL(TEST_ORIGIN).host)return send(res,421);
  if(!methods.has(req.method))return send(res,405,{...noStore,Allow:"GET, HEAD"});
  if(raw!==p||p!==START&&!allowed.has(p))return send(res,404);
  if(p===START)return send(res,302,{...noStore,Location:FIRST});
  if(httpsRows.has(p))return serveRow(req,res,httpsRows.get(p));
  await normalize(on,p,req.method,res);return true;
 });
 const snapshots={};
 for(const path of tracked){
  const [offRow,localBase,localRow,httpsRow]=await Promise.all([baseline,ordinaryApp,local,https].map(a=>probe(a,path)));
  if(expectedFirst[path])assert.equal(sha(localBase.body),expectedFirst[path],path);
  if(!DURABLE.includes(path)){assert.deepEqual(localRow,localBase,path);assert.deepEqual(httpsRow,localBase,path);}
  snapshots[path]={baseline:stamp(offRow),ordinaryInput:stamp(localBase),local:stamp(localRow),httpsOffline:stamp(httpsRow)};
 }
 const lobby={};
 for(const path of localLobby){
  const [a,b,c]=await Promise.all([probe(baseline,path),probe(local,path),probe(https,path)]);
  assert.deepEqual(b,a,path);assert.deepEqual(c,{handled:false},path);
  lobby[path]={loopback:stamp(b),https:"not handled"};
 }
 const manifest={version:1,scope:"4fef8e4d ordinary+XP; two Windbell readback responses; exact HTTPS prep only",
  defaultMode:"local",inputSeal,allowedHttpsRoutes:allowed.size,
  httpsEntry:stamp(await probe(https,START)),httpsSelectedHostBefore:stamp(httpsSelected),snapshots,lobby};
 return {baseline,ordinaryApp,local,https,allowed,manifest};
}
export async function computeIntegratedManifest(){return (await prepare()).manifest;}
async function sealed(){
 const [all,pins]=await Promise.all([prepare(),read("candidate-pins.json")]);
 assert.deepEqual(all.manifest,JSON.parse(pins),"HOLD: independent integration output seal changed");return all;
}
export async function createIntegratedAdventure({mode="local",configuredOrigin}={}){
 assert(["baseline","local","https-offline"].includes(mode),"Unknown integration mode");
 if(mode==="https-offline")assert.equal(configuredOrigin,TEST_ORIGIN,"Exact approved HTTPS origin required (no path, not a live listener)");
 else assert(configuredOrigin===undefined||configuredOrigin===LOOPBACK_ORIGIN,"Local does not accept a test origin");
 const all=await sealed();return mode==="https-offline"?all.https:all[mode];
}

export async function checkIntegrated(){
 const {baseline,ordinaryApp,local,https,allowed,manifest}=await sealed();
 const legacySource=await import(at(hostSource));
 const oldExact=await legacySource.createIsolatedAdventureAdapter({configuredOrigin:TEST_ORIGIN});
 let unchanged=0,changed=0;
 for(const p of allowed)for(const method of methods){
  const [a,b,c,d]=await Promise.all([probe(ordinaryApp,p,{method}),probe(local,p,{method}),probe(https,p,{method}),legacySource.probe(oldExact,p,{method})]);
  assert(a.code===200&&b.code===200&&c.code===200,p);
  if(DURABLE.includes(p)){
   changed++;const expected=manifest.snapshots[p];
   // Immutable safety headers and the same GET/HEAD lengths: only the two response bodies may vary.
   for(const [out,state] of [[b,"local"],[c,"httpsOffline"]]){
    const {['Content-Length']:len,...headers}=out.headers;
    const {['Content-Length']:_oldLen,...oldHeaders}=a.headers;
    assert.deepEqual(headers,oldHeaders,p);assert.equal(Number(len),expected[state].bytes,p);
    if(method==="HEAD")assert.equal(out.body,undefined,p);
    else assert.deepEqual(stamp(out),expected[state],p);
   }
  }else{
   unchanged++;assert.deepEqual(b,a,p);assert.deepEqual(c,a,p);
   if(![BENCH,OWNER].includes(p))assert.deepEqual(d,a,p);
  }
 }
 for(const p of localLobby)for(const method of methods){
  assert.deepEqual(await probe(local,p,{method}),await probe(baseline,p,{method}),p);
  assert.deepEqual(await probe(https,p,{method}),{handled:false},p);
 }
 const shell=await probe(https,START);assert.equal(shell.code,302);assert.equal(shell.headers.Location,FIRST);
 assert.deepEqual(await probe(https,START,{method:"HEAD"}),shell);
 const exact=FIRST+"?petStyles=1&niangaoImpact=1&recoveryJump=1&touchCancel=1";
 assert.deepEqual(await probe(local,exact),await probe(ordinaryApp,exact));
 assert.deepEqual(await probe(baseline,exact),await probe(baseline,FIRST));
 for(const p of [exact,exact+"&touchCancel=1",FIRST+"?petStyles=1",RIDGE+"?ridgeUi=1",FIRST+"workbench-pet-input-combined.mjs","/ai21-render/player-pet-resilient.mjs"])
  assert.equal((await probe(https,p)).code,404,p);
 for(const p of [FIRST,STORE,GROWTH,OWNER]){
  assert.equal((await probe(https,p,{verifiedOrigin:null,extraHeaders:{Origin:TEST_ORIGIN,"x-forwarded-host":https.authority,"x-forwarded-proto":"https"}})).code,421,p);
  assert.equal((await probe(https,p,{host:HOST})).code,421,p);
  assert.equal((await probe(https,p,{method:"POST"})).code,405,p);
  assert.deepEqual(await probe(local,p,{method:"POST"}),await probe(ordinaryApp,p,{method:"POST"}),p);
 }
 return {status:"SEALED_OFFLINE_COMPOSITION",defaultMode:local.mode,unchangedOrdinaryGetHeadPairs:unchanged,changedProgressionGetHeadPairs:changed,
  preservedLobby:localLobby.length,httpsAllowlistedResponses:allowed.size,httpsOfflineOnly:true,browserOpened:false,externalCalls:false,listenerOpened:false,
  baselineSHA:inputSeal[ordinary+"candidate-pins.json"],sealSHA:sha(await read("candidate-pins.json"))};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [action="--check",...rest]=process.argv.slice(2);
  assert(!rest.length&&["--check","--manifest-draft","--serve-local","--help"].includes(action),"Commands: --check, --serve-local; no HTTPS serve command");
  if(action==="--manifest-draft")console.log(JSON.stringify(await computeIntegratedManifest(),null,2));
  else if(action==="--check")console.log(JSON.stringify(await checkIntegrated(),null,2));
  else if(action==="--help")console.log("--check offline, --serve-local 127.0.0.1 only; HTTPS cannot listen");
  else{
   const app=await createIntegratedAdventure();
   const server=createServer((req,res)=>Promise.resolve(app.handle(req,res)).catch(e=>{
    if(!res.headersSent)res.writeHead(500,noStore);res.end();console.error(e.message);
   }));
   await new Promise((ok,fail)=>{server.once("error",fail);server.listen(41774,"127.0.0.1",ok);});
   console.log("仅本机普通冒险+保存回读 http://"+HOST+FIRST);
  }
 }catch(e){console.error(e.code==="EADDRINUSE"?"HOLD: 41774 已用，不替换现有服务。":"HOLD: "+e.message);process.exitCode=2;}
}
