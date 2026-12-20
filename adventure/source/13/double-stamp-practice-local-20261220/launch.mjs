// Independent loopback practice wrapper. No public/HTTPS mode and no listening when imported/checked.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {pathToFileURL} from "node:url";
export const HOST="127.0.0.1:41774",ENTRY="/adventure/dual-seal-yard/",QUERY="?stage4Practice=1",PRACTICE=ENTRY+QUERY;
const base="../adventure-ordinary-host-durable-20261220/";
const external=Object.freeze({
 [base+"launch.mjs"]:"421f3695ed4b29aa9002d3c8fbc53a43b28010c852531c515b6714cd27ee993d",
 [base+"candidate-pins.json"]:"7a9f6a98e5e716498d2718aeb796f485a192faa093309e7b61a1e088db129fee",
 "../adventure-stage4-dual-seal-core-20261220/dual-seal-yard.mjs":"f841f9bdd0e0f2508976f54a1ea147a96ef85545458b8b3a3253431406f9f285",
 "../adventure-stage4-weapon-kit-20261220/stage4-weapon.mjs":"e38669ad5644b3310d2c9191a06fcf83005e5bfe7b2b044200a032e3a088a16e",
 "../adventure-stage4-input-20261220/stage4-input.mjs":"7af68e47a39231e061d26e9ae6ac466544228e0ac5cbc692b4c924d35f8fa37c",
 "../stage4-dual-seal-view-20261220/stamp-view.mjs":"df794f8448d898ebae7eac407b56ed22ca985acfcd97ad18e16e94c393a04075",
 "../double-stamp-stage4-view-20261220/stage4-view.mjs":"ae79ce47b119b8278a3aec377d1dd1ad5762a58ebd9ecbf9cf16332834b1099b",
 "../double-stamp-stage4-view-20261220/stage4-view.css":"3d99a894ff12dcb853d966033007b30c74d6c3cb70b0644bbc6a2d5eac8d7291"
});
const authority="../adventure-stage4-weapon-authority-20261220/authority.mjs";
const types=Object.freeze({html:"text/html",css:"text/css",mjs:"text/javascript"});
const security=Object.freeze({"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer",
 "Cross-Origin-Resource-Policy":"same-origin",
 "Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'none'"});
const hands=Object.freeze({"Cache-Control":"no-store"});
const at=p=>new URL(p,import.meta.url),sha=b=>createHash("sha256").update(b).digest("hex");
const put=(res,code,headers=hands,body)=>{res.writeHead(code,headers).end(body);return true;};
const helperCSS=`
body.ds4-practice-body{margin:0;background:#0d2029;color:#eaf4ec;font:16px/1.4 system-ui,sans-serif;padding:max(.35rem,env(safe-area-inset-top)) max(.35rem,env(safe-area-inset-right)) max(.45rem,env(safe-area-inset-bottom)) max(.35rem,env(safe-area-inset-left))}#stage4-practice{max-width:58rem;margin:auto}#stage4-practice-label,#stage4-practice-status{font-size:.85rem;margin:.32rem .2rem;color:#c1d4d7}#stage4-practice-status[hidden],#stage4-practice-view[hidden]{display:none!important}`;
async function read(p,expected=external[p]){
 const u=at(p),st=await lstat(u);assert(st.isFile()&&!st.isSymbolicLink(),"Expected regular input: "+p);
 const b=await readFile(u);if(expected)assert.equal(sha(b),expected,"Pins changed for "+p);return b;
}
const replace=(s,a,b)=>{const i=s.indexOf(a);assert(i>=0&&i===s.lastIndexOf(a),"Drift in private module import: "+a);return s.slice(0,i)+b+s.slice(i+a.length);};
async function localBase(){await Promise.all([base+"launch.mjs",base+"candidate-pins.json"].map(p=>read(p)));
 const api=await import(at(base+"launch.mjs"));assert.equal(api.HOST,HOST);return api.createIntegratedAdventure();}
export async function probe(app,url,{method="GET",host=HOST}={}){
 const result={};
 await app({url,method,headers:{host}}, {writeHead(code,headers){result.code=code;result.headers=headers;return this;},end(body){result.body=body;return this;}});
 assert(Number.isInteger(result.code),url);return result;
}
const signature=(r)=>({sha256:sha(r.body),bytes:r.body.length});
export const files=Object.freeze(["","practice.css","practice.mjs","authority.mjs","dual-seal-yard.mjs","weapon.mjs","input.mjs","scene.mjs","view.mjs"].map(n=>ENTRY+n+QUERY));
async function compose(approvedAuthoritySHA){
 assert(/^[a-f0-9]{64}$/.test(approvedAuthoritySHA??""),"A sealed persistence SHA is necessary");
 const inputs=["practice.html","practice.mjs",...Object.keys(external).slice(2),authority];
 const b=Object.fromEntries(await Promise.all(inputs.map(async p=>[p,await read(p,p===authority?approvedAuthoritySHA:external[p])])));
 const gear=inputs[3],core=inputs[2];
 const coreText=replace(b[core].toString(),"../adventure-stage4-weapon-kit-20261220/stage4-weapon.mjs","./weapon.mjs"+QUERY);
 let authorityText=replace(b[authority].toString(),"../adventure-stage4-dual-seal-core-20261220/dual-seal-yard.mjs","./dual-seal-yard.mjs"+QUERY);
 authorityText=replace(authorityText,"../adventure-stage4-weapon-kit-20261220/stage4-weapon.mjs","./weapon.mjs"+QUERY);
 let view=b[inputs[6]].toString();
 // Presentation-only local overrides. Retain the isolated DOM seal and every published candidate unchanged.
 view=replace(view,'机关兽收招，准备换边。','机关兽收招，准备下一次落印。');
 view=replace(view,':{step:"steady",text:move};',':frame.weakOpen===true&&frame.settledTicks>=3&&frame.act==="hit"\n   ?{step:"steady",text:frame.weakRemaining>0?"已站稳，等收招再点「攻」。":"这轮已来不及反击，等下一次落印。"}\n   :{step:"steady",text:move};');
 view=replace(view,'makeAction("start",ready?"开始挑战":"正在准备…",ready)','makeAction("start",savingGear?"正在确认装备…":ready?"开始挑战":"正在准备…",ready&&!savingGear)');
 view=replace(view,'[makeAction("resume","继续")]:[]','[makeAction("resume","继续",state.canResume!==false)]:[]');
 view=replace(view,'gear.append(binding,boost,gearActions);','aria(binding,"role","status");aria(binding,"aria-live","polite");gear.append(binding,boost,gearActions);');
 const data=[b[inputs[0]],Buffer.from(b[inputs[7]].toString()+helperCSS),b[inputs[1]],Buffer.from(authorityText),Buffer.from(coreText),b[gear],b[inputs[4]],b[inputs[5]],Buffer.from(view)];
 const map=new Map();
 files.forEach((path,i)=>{
  const ext=i===0?"html":i===1?"css":"mjs",body=data[i];assert(Buffer.isBuffer(body),path);
  map.set(path,{body,headers:{...security,"Content-Type":types[ext]+"; charset=utf-8","Content-Length":body.length}});
 });
 const meta={version:1,scope:"fixed loopback single-player practice, no production or HTTPS",authoritySHA:approvedAuthoritySHA,
  oldInputSHA:external[base+"candidate-pins.json"],scriptInputs:Object.fromEntries(Object.entries(b).map(([p,bytes])=>[p,sha(bytes)])),
  responses:Object.fromEntries([...map].map(([p,r])=>[p,signature(r)]))};
 return {map,meta};
}
export async function computeManifest(authoritySHA){return (await compose(authoritySHA)).meta;}
export async function createStage4PracticeRouter({practice=false}={}){
 assert.equal(typeof practice,"boolean");const prior=await localBase();
 let assets=null;
 if(practice){
  let approved=null;
  try{approved=JSON.parse(await read("candidate-pins.json"));}catch(error){if(error.code!=="ENOENT")throw error;}
  if(approved){const result=await compose(approved.authoritySHA);assert.deepEqual(result.meta,approved,"Private practice manifest changed");assets=result.map;}
 }
 return async(req,res)=>{
  const raw=req.url??"",p=raw.split(/[?#]/,1)[0];
  if(p!==ENTRY.slice(0,-1)&&!p.startsWith(ENTRY))return prior.handle(req,res);
  // Hidden by default, including source/assets. No query-only switch and no related paths accepted.
  if(req.headers?.host!==HOST||!assets?.has(raw))return put(res,404);
  if(req.method!=="GET"&&req.method!=="HEAD")return put(res,405,{...hands,Allow:"GET, HEAD"});
  const r=assets.get(raw);return put(res,200,r.headers,req.method==="HEAD"?undefined:Buffer.from(r.body));
 };
}
export async function checkRoutes(){
 const [prior,off,on]=await Promise.all([localBase(),createStage4PracticeRouter(),createStage4PracticeRouter({practice:true})]);
 const paths=["/","/classic/","/adventure/level/","/adventure/level/workbench.mjs","/adventure/progression/index.mjs",
  "/adventure/progression/windbell-host.mjs","/adventure/ridge/","/adventure/ridge/adventure-xp.mjs","/adventure/workshop/","/adventure/workshop/workshop-game.mjs","/api/room","/ws"];
 for(const path of paths)for(const method of ["GET","HEAD"]){
  const expected=await probe(prior.handle,path,{method});
  assert.deepEqual(await probe(off,path,{method}),expected,path);assert.deepEqual(await probe(on,path,{method}),expected,path);
  if(path.endsWith("/")&&Buffer.isBuffer(expected.body))assert(!expected.body.includes(ENTRY+QUERY),"Ordinary route must not link to practice");
 }
 const enabled=(await probe(on,PRACTICE)).code===200;
 for(const path of files){
  const [g,h]=await Promise.all([probe(on,path),probe(on,path,{method:"HEAD"})]);
  assert.equal(g.code,enabled?200:404,path);assert.equal(h.code,g.code,path);assert.equal(h.body,undefined,path);
  if(enabled){assert.equal(g.body.length,g.headers["Content-Length"]);assert.deepEqual(h.headers,g.headers);}
  for(const variation of [path.split("?")[0],path+"&stage4Practice=1",path.replace("=1","=0")])assert.equal((await probe(on,variation)).code,404);
  for(const method of ["GET","HEAD"])assert.equal((await probe(off,path,{method})).code,404);
  assert.equal((await probe(on,path,{host:"localhost:41774"})).code,404);
  assert.equal((await probe(on,path,{method:"POST"})).code,enabled?405:404);
 }
 return {status:enabled?"SEALED_PRIVATE_PRACTICE_PREFLIGHT":"HOLD_WAITING_FOR_AUTHORITY_SEAL",preservedOldGetHead:paths.length*4,newPaths:files.length,
  explicitLocalOnly:true,browserOpened:false,listenerOpened:false,published:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [flag="--check",...rest]=process.argv.slice(2);
  if(flag==="--manifest-draft"){assert.equal(rest.length,1);console.log(JSON.stringify(await computeManifest(rest[0]),null,2));}
  else if(flag==="--check"){assert.equal(rest.length,0);console.log(JSON.stringify(await checkRoutes(),null,2));}
  else{
   assert(flag==="--stage4-practice"&&rest.length===0,"Only --check or private --stage4-practice");
   const handler=await createStage4PracticeRouter({practice:true});
   assert.equal((await probe(handler,PRACTICE)).code,200,"HOLD: no sealed practice; no server started");
   const server=createServer((req,res)=>handler(req,res).catch(error=>{if(!res.headersSent)res.writeHead(500,hands);res.end();console.error(error.message);}));
   await new Promise((ok,fail)=>{server.once("error",fail);server.listen(41774,"127.0.0.1",ok);});
   console.log("本机专用练习 http://"+HOST+PRACTICE);
  }
 }catch(e){console.error(e.code==="EADDRINUSE"?"HOLD: 本机端口在用，未替换。":"HOLD: "+e.message);process.exitCode=2;}
}
