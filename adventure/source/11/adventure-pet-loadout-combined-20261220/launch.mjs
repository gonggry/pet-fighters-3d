import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {pathToFileURL} from "node:url";
import {spawnSync} from "node:child_process";

export const HOST="127.0.0.1:41774",ENTRY="/adventure/level/";
export const FALLBACK=ENTRY+"?petStyles=1",COMBINED=FALLBACK+"&niangaoImpact=1";
export const COMBINED_BENCH=ENTRY+"workbench-pet-resilient-impact.mjs";
const priorBench=ENTRY+"workbench-pet-loadout-resilient.mjs";
const previousImpactBench=ENTRY+"workbench-pet-niangao-impact.mjs";
const impactState=ENTRY+"pet-impact-state.mjs",impactArt=ENTRY+"pet-impact-art.mjs";
const resilientPlayer="/ai21-render/player-pet-resilient.mjs",sharedPlayer="/ai21-render/player-pet-shared.mjs";
const resilientRig="/adventure/starter-gear/rig-art-resilient.mjs";
const fallback="../adventure-pet-loadout-resilient-20261220/",impact="../windbell-pet-impact-20261220/";
const impactSeal="../windbell-pet-impact-shared-review-20261220/impact-pins.json";
const ownerRig="../pet-art-loadout-20261220/niangao-impact-joined.mjs";
const guard=Object.freeze({
  [fallback+"launch.mjs"]:"95971a4cc64f6c8d30c236dc68286dd8172c6d212f1686e40a3b2683d979288b",
  [fallback+"candidate-pins.json"]:"4cbac92d229d5d7fd8c84d919db85feb3d19b29d612ca85040e5dcb78f022a64",
  [impactSeal]:"fceb501f4f74614205b591c173bfc2aeaf6fd52b512e5821878a3fec8c358c09",
  [impact+"wire-niangao-impact.mjs"]:"680471aed93b98ae874c6df67d4e62653be23fc7907fa639db3cbca31aa716f6",
  [impact+"pet-impact-state.mjs"]:"4df02e3d8f9234df13a053a68740f219ee52ed3821e8e252ee5799d443a88350",
  [ownerRig]:"1a75e660782f2aecb4e4fae081ccc2f6b534dce5337efb9db32b5039175775fd"
});
const newPaths=[COMBINED_BENCH,impactState,impactArt];
const noCache={"Cache-Control":"no-store"};
const absolute=p=>new URL(p,import.meta.url);
const sha=b=>createHash("sha256").update(b).digest("hex");
const stamp=b=>({bytes:b.length,sha256:sha(b)});
const scriptPart=p=>p.slice(ENTRY.length);
const pure=(raw="")=>raw.split("?",1)[0];

async function read(p){
  const u=absolute(p),st=await lstat(u);
  assert(st.isFile()&&!st.isSymbolicLink(),"Unapproved input: "+p);
  const b=await readFile(u);
  if(guard[p])assert.equal(sha(b),guard[p],"Pinned input changed: "+p);
  return b;
}
function swap(s,a,b){
  const n=s.indexOf(a);assert(n>=0&&s.lastIndexOf(a)===n,"Expected one exact combined-source anchor: "+a);
  return s.slice(0,n)+b+s.slice(n+a.length);
}
function pinned(body,pin,label){
  assert.deepEqual(stamp(Buffer.from(body)),{bytes:pin?.bytes,sha256:pin?.sha256},label);
}
export async function probe(handler,raw,method="GET",host=HOST){
  const out={};
  await handler({url:raw,method,headers:{host}},{
    writeHead(code,headers){out.code=code;out.headers=headers;return this;},
    end(body){out.body=body;return this;}
  });
  assert(Number.isInteger(out.code),"No response: "+raw);
  return out;
}
const get=async(handler,path)=>{
  const r=await probe(handler,path);
  assert.equal(r.code,200,path);assert(Buffer.isBuffer(r.body),path);
  return r;
};
const fallbackAPI=async()=>{
  await read(fallback+"launch.mjs");
  return import(absolute(fallback+"launch.mjs"));
};

async function compose(stable){
  const [frozenBytes,testedBytes,wireJS,stateJS,artJS,e,b,r,a]=await Promise.all([
    read(fallback+"candidate-pins.json"),read(impactSeal),read(impact+"wire-niangao-impact.mjs"),
    read(impact+"pet-impact-state.mjs"),read(ownerRig),get(stable,FALLBACK),
    get(stable,priorBench),get(stable,resilientPlayer),get(stable,resilientRig)
  ]);
  const frozen=JSON.parse(frozenBytes),tested=JSON.parse(testedBytes);
  const approved=tested.delta;
  assert.equal(tested.optIn,COMBINED);
  for(const [base,path] of [[e,FALLBACK],[b,priorBench],[r,resilientPlayer],[a,resilientRig]])pinned(base.body,frozen.responses[path],path);
  pinned(stateJS,approved[impactState]?.after,"Impact rules are the independently checked bytes");
  pinned(artJS,approved[impactArt]?.after,"Use the tested joined short arc, not the older painter");
  pinned(wireJS,tested.inputs[impact+"wire-niangao-impact.mjs"],"Composer matches verified standalone trial");
  assert.equal(b.body.toString().split(resilientPlayer).length,2,"The fallback bench must still use its protected renderer");
  const normalizeRenderer=s=>swap(s,resilientPlayer,sharedPlayer);
  pinned(normalizeRenderer(b.body.toString()),approved[previousImpactBench]?.before,"Fallback input differs from tested v3 only in renderer URL");
  const {wireNiangaoImpactWorkbench}=await import(absolute(impact+"wire-niangao-impact.mjs"));
  const bench=wireNiangaoImpactWorkbench(b.body.toString());
  pinned(normalizeRenderer(bench),approved[previousImpactBench]?.after,"Combined script differs from tested impact script only in renderer URL");
  const html=e.body.toString(),oldTag='src="./'+scriptPart(priorBench)+'"';
  pinned(swap(html,oldTag,'src="./'+scriptPart(previousImpactBench)+'"'),approved[COMBINED]?.after,"Combined HTML otherwise matches the independently tested page");
  for(const p of newPaths)assert.equal((await probe(stable,p)).code,404,"Do not replace the baseline asset: "+p);
  const rows=new Map();
  const add=(path,body,base)=>rows.set(path,{body:Buffer.from(body),headers:base.headers});
  add(COMBINED,swap(html,oldTag,'src="./'+scriptPart(COMBINED_BENCH)+'"'),e);
  add(COMBINED_BENCH,bench,b);
  add(impactState,stateJS,b);
  add(impactArt,artJS,b);
  return {rows,manifest:{version:1,scope:"independent local resilience + tested Niangao impact; no workshop XP",
    optIn:COMBINED,
    inputs:{resilientManifest:stamp(frozenBytes),testedImpactManifest:stamp(testedBytes),impactWire:stamp(wireJS)},
    inheritedArt:{[resilientPlayer]:stamp(r.body),[resilientRig]:stamp(a.body)},
    impactBenchNormalizedSHA256:approved[previousImpactBench].after.sha256,
    responses:Object.fromEntries([...rows].map(([p,q])=>[p,stamp(q.body)]))
  }};
}
export async function computeCombinedManifest(){
  const {createResilientRouter}=await fallbackAPI();
  return (await compose(await createResilientRouter({petLoadout:true}))).manifest;
}
export async function createCombinedRouter({petLoadout=false,niangaoImpact=false}={}){
  assert.equal(typeof petLoadout,"boolean");assert.equal(typeof niangaoImpact,"boolean");
  assert(!niangaoImpact||petLoadout,"Use --pet-loadout with --niangao-impact");
  const {createResilientRouter}=await fallbackAPI();
  const stable=await createResilientRouter({petLoadout});
  if(!niangaoImpact)return stable; // byte-for-byte delegation without the second switch
  const [{rows,manifest},expected]=await Promise.all([compose(stable),read("candidate-pins.json")]);
  assert.deepEqual(manifest,JSON.parse(expected),"Combined response bytes changed; stop");
  return async(req,res)=>{
    if(req.headers?.host!==HOST){res.writeHead(421,noCache).end();return;}
    const raw=req.url??"",path=pure(raw);
    const asset=rows.get(path===ENTRY?raw:path);
    if(!asset)return stable(req,res);
    if(req.method!=="GET"&&req.method!=="HEAD"){res.writeHead(405,{...noCache,Allow:"GET, HEAD"}).end();return;}
    res.writeHead(200,{...asset.headers,"Content-Length":asset.body.length});
    res.end(req.method==="HEAD"?undefined:asset.body);
  };
}
export async function checkCombined(){
  const [{createResilientRouter},plain,baseline,active]=await Promise.all([
    fallbackAPI(),createCombinedRouter(),createCombinedRouter({petLoadout:true}),
    createCombinedRouter({petLoadout:true,niangaoImpact:true})
  ]);
  const [plainPrior,stable]=await Promise.all([createResilientRouter(),createResilientRouter({petLoadout:true})]);
  const routes=[
    "/",ENTRY,FALLBACK,ENTRY+"?niangaoImpact=1",FALLBACK+"&niangaoImpact=0",
    COMBINED+"&niangaoImpact=1",COMBINED+"&petStyles=1",ENTRY+"?niangaoImpact=1&petStyles=1",
    ENTRY+"workbench.mjs",priorBench,"/classic/",resilientPlayer,resilientRig,
    "/ai21-render/player.mjs","/ai21-render/role-4.json",
    ENTRY+"simulation-pet-loadout.mjs",ENTRY+"readable-cue-pet-loadout.mjs",ENTRY+"pet-combat-pose.mjs",
    "/adventure/progression/windbell-host.mjs","/adventure/ui/charm-button.mjs",
    "/adventure/starter-gear/ui.mjs","/adventure/starter-gear/starter-gear.mjs"
  ];
  const xpProtected=["/adventure/ridge/","/adventure/ridge/adventure-xp.mjs","/adventure/ridge/ridge-gate.mjs",
    "/adventure/ridge/ridge-equipment.mjs","/adventure/workshop/","/adventure/workshop/workshop-gate.mjs",
    "/adventure/workshop/workshop-game.mjs","/adventure/workshop/workshop-settlement.mjs"];
  for(const p of [...routes,...xpProtected])for(const method of ["GET","HEAD"]){
    const [a,b,c,d,e]=await Promise.all([probe(active,p,method),probe(stable,p,method),probe(baseline,p,method),probe(plain,p,method),probe(plainPrior,p,method)]);
    assert.deepEqual(a,b,p);assert.deepEqual(c,b,p);assert.deepEqual(d,e,p);
  }
  assert.deepEqual(await probe(plain,COMBINED),await probe(plain,ENTRY));
  assert.deepEqual(await probe(baseline,COMBINED),await probe(stable,FALLBACK));
  await assert.rejects(createCombinedRouter({niangaoImpact:true}),/--pet-loadout/);
  assert.equal((await probe(active,COMBINED,"GET","localhost:41774")).code,421);
  const sealed=JSON.parse(await read("candidate-pins.json"));
  for(const p of [COMBINED,...newPaths]){
    const g=await get(active,p),head=await probe(active,p,"HEAD"),bad=await probe(active,p,"POST");
    pinned(g.body,sealed.responses[p],p);
    assert.equal(head.code,200,p);assert.equal(head.body,undefined,p);assert.equal(head.headers["Content-Length"],g.body.length,p);
    assert.equal(bad.code,405,p);
    if(p!==COMBINED){
      assert.equal((await probe(plain,p)).code,404,p);
      assert.equal((await probe(baseline,p)).code,404,p);
      const syntax=spawnSync(process.execPath,["--check","--input-type=module"],{input:g.body,encoding:"utf8"});
      assert.equal(syntax.status,0,syntax.stderr);
    }
  }
  return {verifiedPairwiseGetHead:(routes.length+xpProtected.length)*2*3,
    unchangedRidgeWorkshopRoutes:xpProtected.length,combinedRoutes:4,normalizedVerifiedImpactSHA:sealed.impactBenchNormalizedSHA256,
    inheritedResilientArt:true,independentXPIncluded:false,browserMeasurement:false,portOpened:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    const args=process.argv.slice(2),permit=["--check","--manifest-draft","--pet-loadout","--niangao-impact"];
    assert(args.every(x=>permit.includes(x))&&new Set(args).size===args.length,"Unknown or repeated option");
    if(args.includes("--check")||args.includes("--manifest-draft")){
      assert.equal(args.length,1,"Use a check by itself");
      console.log(JSON.stringify(args[0]==="--check"?await checkCombined():await computeCombinedManifest(),null,2));
    }else{
      const petLoadout=args.includes("--pet-loadout"),niangaoImpact=args.includes("--niangao-impact");
      const route=await createCombinedRouter({petLoadout,niangaoImpact});
      const server=createServer((req,res)=>route(req,res).catch(error=>{
        if(!res.headersSent)res.writeHead(500,noCache);
        res.end();console.error(error.message);
      }));
      await new Promise((ok,fail)=>{server.once("error",fail);server.listen(41774,"127.0.0.1",ok);});
      console.log("本机独立合流候选 http://"+HOST+(niangaoImpact?COMBINED:petLoadout?FALLBACK:ENTRY));
    }
  }catch(e){console.error(e.code==="EADDRINUSE"?"HOLD: 已有 41774 监听，原服务不变。":"HOLD: "+e.message);process.exitCode=2;}
}
