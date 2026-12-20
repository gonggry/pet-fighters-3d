import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createReadStream} from "node:fs";
import {lstat,readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {pathToFileURL} from "node:url";

export const HOST="127.0.0.1:41774",ENTRY="/adventure/level/",GEAR="/adventure/starter-gear/";
const CANDIDATE=ENTRY+"?petStyles=1";
const ROOT=new URL("../",import.meta.url);
const BASE=new URL("r1-first-player-guidance/R2/",ROOT),PREVIEW=new URL("preview-source/",BASE);
const FROZEN="pinebell-workshop-roles-local-20261219/",COMBAT="windbell-pet-styles-combat-20261220/";
const OWN="adventure-pet-loadout-preview-20261220/",GEAR_DATA="adventure-starter-gear-20261220/starter-gear.mjs";
const ART="pet-art-loadout-20261220/icons/";
const LEVEL="adventure-level-alone/src/adventure/level/",CHARM="adventure-level-alone/src/adventure/ui/charm-button.mjs";
const LOCK="windbell-r22-local-20261219/runtime-lock.json";
const LOCK_SHA="ec4143772a7eb331fe49ddc2560ccdbbc5dac22084c3b746b57cf5c104536045";
const FROZEN_WORKBENCH="windbell-workbench-with-ridge.mjs";
const FROZEN_WORKBENCH_SHA="e96c949f3bf292dbea72b2ce61e3f18723fdd2ae34e22bb25959579eac64b4f7";
const COMBAT_WIRING="wire-windbell-pet-combat.mjs";
const COMBAT_WIRING_SHA="6768e9ab231aad5930b48818e794afdaa2729bb5cf71c19569bdd3b7c8d7c37d";
const UI_WIRING=OWN+"ui/wire-ui.mjs";
const CSS=OWN+"ui/ui.css",UI=OWN+"ui/ui.mjs";
const iconNames=[0,3,4].flatMap(id=>["weapon","armor"].map(slot=>"role-"+id+"-"+slot+".svg"));
const stablePaths=[FROZEN+"ridge-routes.mjs",FROZEN+"workshop-routes.mjs",FROZEN+"workshop-pins.json",FROZEN+FROZEN_WORKBENCH];
const trialPaths=[COMBAT+COMBAT_WIRING,COMBAT+"pet-combat-overlay.mjs",COMBAT+"pet-combat-kit.mjs",
  UI_WIRING,UI,CSS,GEAR_DATA,...iconNames.map(n=>ART+n)];
const stylesName="ui.css",trialModule="workbench-pet-loadout.mjs",trialSim="simulation-pet-loadout.mjs",
  trialCue="readable-cue-pet-loadout.mjs",kit="pet-combat-kit.mjs";
const mutableTrialRoutes=[ENTRY+trialModule,ENTRY+trialSim,ENTRY+trialCue,ENTRY+kit];
const getMethods={Allow:"GET, HEAD","Cache-Control":"no-store"};
const basic=Object.freeze({"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"same-origin"});
const imageProtection="default-src 'none'; script-src 'none'; style-src 'none'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'";
const mime={js:"text/javascript; charset=utf-8",css:"text/css; charset=utf-8",svg:"image/svg+xml"};
const sha=b=>createHash("sha256").update(b).digest("hex");
const fp=b=>({bytes:b.length,sha256:sha(b)});
const fromRoot=p=>new URL(p,ROOT);

async function read(url,pin){
  const st=await lstat(url);
  assert(st.isFile()&&!st.isSymbolicLink(),"Not a regular candidate input: "+url.pathname);
  const body=await readFile(url);
  if(pin?.bytes!==undefined)assert.equal(body.length,pin.bytes,"Size mismatch: "+url.pathname);
  if(pin?.sha256!==undefined)assert.equal(sha(body),pin.sha256,"Digest mismatch: "+url.pathname);
  return body;
}
async function verifyPinnedBase(url,pin){
  const st=await lstat(url);
  assert(st.isFile()&&!st.isSymbolicLink(),"Not a regular frozen input: "+url.pathname);
  assert.equal(st.size,pin.bytes,"Frozen size mismatch: "+url.pathname);
  const h=createHash("sha256");
  for await(const chunk of createReadStream(url))h.update(chunk);
  assert.equal(h.digest("hex"),pin.sha256,"Frozen digest mismatch: "+url.pathname);
}
async function readSet(paths,pins){
  if(pins)assert.deepEqual(Object.keys(pins),paths,"Exact input allowlist changed");
  return Object.fromEntries(await Promise.all(paths.map(async p=>[p,await read(fromRoot(p),pins?.[p])])));
}
async function loadPins(){
  const p=JSON.parse(await read(new URL("candidate-pins.json",import.meta.url)));
  assert.equal(p.version,1,"Candidate manifest version");
  assert.deepEqual(Object.keys(p),["version","base","trial","trialResponses"]);
  return p;
}

export async function probe(handler,url,method="GET",host=HOST){
  const out={};
  await handler({url,method,headers:{host}},{
    writeHead(code,headers){out.code=code;out.headers=headers;return this;},
    end(body){out.body=body;return this;}
  });
  assert(Number.isInteger(out.code),"Request was not answered: "+url);
  return out;
}
function readPath(raw=""){return raw.split("?",1)[0];}
function optedIn(raw){
  if(readPath(raw)!==ENTRY||!raw.includes("?"))return false;
  const values=new URLSearchParams(raw.slice(raw.indexOf("?")+1)).getAll("petStyles");
  return values.length===1&&values[0]==="1";
}
function once(input,from,to){
  const idx=input.indexOf(from);
  assert(idx>=0&&input.indexOf(from,idx+from.length)===-1,"Expected one exact routing anchor: "+from);
  return input.slice(0,idx)+to+input.slice(idx+from.length);
}
function send(req,res,row){
  res.writeHead(200,{...row.headers,"Content-Length":row.body.length});
  res.end(req.method==="HEAD"?undefined:row.body);
}

async function openStable(input){
  const lock=JSON.parse(await read(fromRoot(LOCK),{sha256:LOCK_SHA}));
  const src=JSON.parse(await read(new URL("BUILD-MANIFEST.json",BASE),{sha256:lock.baselineSHA256}));
  assert.equal(Object.keys(src.files).length,30);
  assert.equal(Object.keys(lock.effectiveFiles).length,30);
  await Promise.all(Object.entries(lock.effectiveFiles).map(async ([path,pin])=>{
    const r=src.files[path];
    assert(r,"Missing frozen file declaration: "+path);
    if(path!==CHARM){
      assert.equal(pin.bytes,r.bytes);
      assert.equal(pin.sha256,r.sha256);
    }
    await verifyPinnedBase(new URL(path,PREVIEW),r);
  }));
  const charmRoute="/adventure/ui/charm-button.mjs";
  const charm=await read(fromRoot("r22-solo-overlay-20261219/overlay/"+CHARM),lock.effectiveFiles[CHARM]);
  const {localWorkbench}=await import(new URL(LEVEL+"serve-local.mjs",PREVIEW));
  const server=localWorkbench(),listeners=server.listeners("request");
  assert.equal(listeners.length,1);assert.equal(server.listening,false);
  const original=listeners[0].bind(server);
  const [e,workbenchHead,charmHead]=await Promise.all([
    probe(original,ENTRY),probe(original,ENTRY+"workbench.mjs","HEAD"),probe(original,charmRoute,"HEAD")
  ]);
  assert.equal(e.code,200);assert.equal(sha(e.body),lock.entrySHA256);
  assert.equal(workbenchHead.code,200);assert.equal(charmHead.code,200);
  assert.equal(sha(input[FROZEN+FROZEN_WORKBENCH]),FROZEN_WORKBENCH_SHA);
  const [{makeRidgeHandler},{makeWorkshopHandler}]=await Promise.all([
    import(fromRoot(FROZEN+"ridge-routes.mjs")),import(fromRoot(FROZEN+"workshop-routes.mjs"))
  ]);
  const [ridge,workshop]=await Promise.all([makeRidgeHandler(PREVIEW),makeWorkshopHandler()]);
  async function stable(req,res){
    if(req.headers?.host!==HOST){res.writeHead(421,{"Cache-Control":"no-store"}).end();return;}
    if(ridge(req,res)||workshop(req,res))return;
    const path=readPath(req.url);
    if(req.method==="GET"||req.method==="HEAD"){
      if(path===ENTRY+"workbench.mjs"){send(req,res,{headers:workbenchHead.headers,body:input[FROZEN+FROZEN_WORKBENCH]});return;}
      if(path===charmRoute){send(req,res,{headers:charmHead.headers,body:charm});return;}
    }
    return original(req,res);
  }
  return {stable,entry:e,workbenchHead,classicSHA:lock.classicByteSHA256};
}

async function buildTrial(baseline,trial){
  const rows=new Map();
  const {entry,workbenchHead}=baseline;
  assert.equal(sha(trial[COMBAT+COMBAT_WIRING]),COMBAT_WIRING_SHA,"Combat wiring moved after cross-lane agreement");
  const [{candidatePetCombatAssets},{wireStarterGearWorkbench}]=await Promise.all([
    import(fromRoot(COMBAT+COMBAT_WIRING)),import(fromRoot(UI_WIRING))
  ]);
  const combat=await candidatePetCombatAssets();
  assert.deepEqual(Object.keys(combat).sort(),["pet-combat-kit.mjs","readable-cue.mjs","simulation.mjs","workbench.mjs"]);
  const usage='data-starter-gear="on"';
  let html=entry.body.toString("utf8");
  html=once(html,'<select id="hero">','<select id="hero" '+usage+'>');
  html=once(html,"</head>",'<link rel="stylesheet" href="'+GEAR+stylesName+'"></head>');
  html=once(html,'src="./workbench.mjs"','src="./'+trialModule+'"');
  let workbench=wireStarterGearWorkbench(combat["workbench.mjs"]);
  workbench=once(workbench,'from "./simulation.mjs"','from "./'+trialSim+'"');
  workbench=once(workbench,'from "./readable-cue.mjs"','from "./'+trialCue+'"');
  const row=(path,body,headers)=>rows.set(path,{body:typeof body==="string"?Buffer.from(body):body,headers});
  const asset=(path,body,type)=>row(path,body,{...basic,"Content-Type":mime[type],...(type==="svg"?{"Content-Security-Policy":imageProtection}:{})});
  // HTML variant keys use one canonical query. Request routing normalizes valid query variants to it.
  row(CANDIDATE,html,entry.headers);
  row(ENTRY+trialModule,workbench,workbenchHead.headers);
  row(ENTRY+trialSim,combat["simulation.mjs"],workbenchHead.headers);
  row(ENTRY+trialCue,combat["readable-cue.mjs"],workbenchHead.headers);
  row(ENTRY+kit,combat[kit],workbenchHead.headers);
  asset(GEAR+"ui.mjs",trial[UI],"js");
  asset(GEAR+"starter-gear.mjs",trial[GEAR_DATA],"js");
  asset(GEAR+stylesName,trial[CSS],"css");
  for(const name of iconNames)asset(GEAR+"icons/"+name,trial[ART+name],"svg");
  return rows;
}
const fingerprintObject=o=>Object.fromEntries(Object.entries(o).map(([p,b])=>[p,fp(b)]));
const fingerprintRoutes=rows=>Object.fromEntries([...rows].map(([p,r])=>[p,fp(r.body)]));

// Emit a reviewable seal; this module never rewrites an existing pin.
export async function computeCandidateManifest(){
  const [base,trial]=await Promise.all([readSet(stablePaths),readSet(trialPaths)]);
  const rows=await buildTrial(await openStable(base),trial);
  return {version:1,base:fingerprintObject(base),trial:fingerprintObject(trial),trialResponses:fingerprintRoutes(rows)};
}
async function createRouting({petLoadout=false}={}){
  assert.equal(typeof petLoadout,"boolean","Explicit opt-in required");
  const pins=await loadPins();
  const frozen=await openStable(await readSet(stablePaths,pins.base));
  const rows=petLoadout?await buildTrial(frozen,await readSet(trialPaths,pins.trial)):new Map();
  if(petLoadout)assert.deepEqual(fingerprintRoutes(rows),pins.trialResponses,"Composed route byte mismatch");
  const route=async(req,res)=>{
    if(req.headers?.host!==HOST){res.writeHead(421,{"Cache-Control":"no-store"}).end();return;}
    const path=readPath(req.url);
    const row=rows.get(optedIn(req.url??"")?CANDIDATE:path);
    if(row){
      if(req.method!=="GET"&&req.method!=="HEAD"){res.writeHead(405,getMethods).end();return;}
      send(req,res,row);return;
    }
    if(path.startsWith(GEAR)||mutableTrialRoutes.includes(path)){
      res.writeHead(404,{"Cache-Control":"no-store"}).end();return;
    }
    return frozen.stable(req,res);
  };
  return {route,rows,classicSHA:frozen.classicSHA};
}
export async function createCandidateRouter(options){
  return (await createRouting(options)).route;
}

export async function checkCandidate(){
  const [{route:off,classicSHA},{route:on,rows}]=await Promise.all([createRouting(),createRouting({petLoadout:true})]);
  const stable=[
    "/",ENTRY,ENTRY+"?petStyles=0",ENTRY+"?petStyles=1&petStyles=1",ENTRY+"?petStyles=true",ENTRY+"?foo=1",
    ENTRY+"workbench.mjs",ENTRY+"simulation.mjs",ENTRY+"readable-cue.mjs",ENTRY+"layout.mjs",
    "/classic/","/adventure/ui/charm-button.mjs","/adventure/progression/windbell-host.mjs",
    "/adventure/ridge/","/adventure/ridge/adventure-xp.mjs","/adventure/ridge/ridge-gate.mjs","/adventure/ridge/ridge-equipment.mjs",
    "/adventure/workshop/","/adventure/workshop/workshop-game.mjs","/adventure/workshop/workshop-settlement.mjs",
    "/ai21-render/player.mjs","/ai21-render/role-0.json","/ai21-render/role-3.json","/ai21-render/role-4.json",
    "/ai21-render/roster-a.webp","/ai21-render/roster-b.webp"
  ];
  for(const path of stable){
    for(const method of ["GET","HEAD"]){
      const [a,b]=await Promise.all([probe(off,path,method),probe(on,path,method)]);
      assert.equal(a.code,path==="/"?302:200,path);
      assert.deepEqual(b,a,"Unrelated path drifted: "+path);
    }
  }
  const old=await probe(off,ENTRY),disabled=await probe(off,CANDIDATE);
  assert.deepEqual(disabled,old,"No process opt-in should serve the frozen view even with query");
  const classic=await probe(on,"/classic/");
  assert.equal(sha(classic.body),classicSHA);
  assert(!classic.body.includes("adventure-starter-gear")&&!classic.body.includes("workbench-pet-loadout"));
  const fetched=await probe(on,CANDIDATE);
  assert.notDeepEqual(fetched.body,old.body);
  assert(fetched.body.includes('data-starter-gear="on"'));
  assert(fetched.body.includes('src="./'+trialModule+'"'));
  assert(fetched.body.includes(GEAR+stylesName));
  for(const [path,row] of rows){
    const r=await probe(on,path),h=await probe(on,path,"HEAD"),bad=await probe(on,path,"POST");
    assert.deepEqual(r.body,row.body,path);
    assert.equal(r.code,200,path);assert.equal(h.code,200,path);assert.equal(bad.code,405,path);
    assert.equal(h.body,undefined,path);assert.equal(h.headers["Content-Length"],r.body.length,path);
    assert.equal(h.headers["X-Content-Type-Options"],"nosniff",path);
    if(path!==CANDIDATE)assert.equal((await probe(off,path)).code,404,path);
    if(path.endsWith(".svg"))assert.equal(h.headers["Content-Type"],mime.svg,path);
  }
  assert.equal((await probe(on,GEAR+"icons/role-7-weapon.svg")).code,404);
  assert.equal((await probe(on,CANDIDATE,"GET","localhost:41774")).code,421);
  return {stableRoutes:stable.length,stableResponses:stable.length*2,trialRoutes:rows.size,icons:iconNames.length,classicUnchanged:true,
    duplicateSwitchStaysOff:true,portOpened:false,workshopXPChanged:false};
}

const argv=process.argv[1];
if(argv&&pathToFileURL(argv).href===import.meta.url){
  try{
    const flags=process.argv.slice(2);
    assert(new Set(flags).size===flags.length&&flags.every(s=>["--check","--pet-loadout","--manifest-draft"].includes(s)),"Usage: node launch.mjs [--check | --pet-loadout | --manifest-draft]");
    if(flags.includes("--manifest-draft")){
      assert.equal(flags.length,1,"Use --manifest-draft separately");
      process.stdout.write(JSON.stringify(await computeCandidateManifest(),null,2)+"\n");
    }else if(flags.includes("--check")){
      console.log(JSON.stringify(await checkCandidate(),null,2));
    }else{
      const petLoadout=flags.includes("--pet-loadout");
      const route=await createCandidateRouter({petLoadout});
      const server=createServer((req,res)=>route(req,res).catch(error=>{
        if(!res.headersSent)res.writeHead(500,{"Cache-Control":"no-store"});
        res.end();console.error(error.message);
      }));
      await new Promise((ok,fail)=>{server.once("error",fail);server.listen(41774,"127.0.0.1",ok);});
      console.log((petLoadout?"装备／动作候选":"跨关原候选")+" http://"+HOST+(petLoadout?CANDIDATE:ENTRY));
    }
  }catch(error){
    console.error(error.code==="EADDRINUSE"?"HOLD: 本机固定端口 41774 已占用，未替换服务。":"HOLD: "+error.message);
    process.exitCode=2;
  }
}
