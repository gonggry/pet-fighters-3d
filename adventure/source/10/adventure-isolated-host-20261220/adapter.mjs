// In-process isolated host candidate only. No listener, deployment or network client.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";

export const LOOPBACK_ORIGIN="http://127.0.0.1:41774";
export const TEST_ORIGIN="https://pet-fighters-test.app.workbuddy.host";
export const GROWTH="/adventure/progression/windbell-host.mjs";
export const START="/adventure/",FIRST=START+"level/",RIDGE=START+"ridge/",WORKSHOP=START+"workshop/";
const localAuthority=new URL(LOOPBACK_ORIGIN).host;
const methods=new Set(["GET","HEAD"]);
const noStore=Object.freeze({"Cache-Control":"no-store"});
const parent="../adventure-pet-loadout-combined-workshop-xp-20261220/";
const parentPins=Object.freeze({
 "launch.mjs":"6fd232e360562ac944c453c5fed5b278295d5518fe6c6f8e1ce0808f8950040c",
 "candidate-pins.json":"82b29439f802051a76ba5911bf2f59dcec2f28d078c4442157937d3423d7138c"
});
const growthPin="2ece0e16609fefdc3a05befdf352464151ce2811ba61bacfdcc6e5d0ed97718d";
const sha=b=>createHash("sha256").update(b).digest("hex");
const under=(prefix,list)=>list.map(n=>prefix+n);
export const ADVENTURE_RESOURCES=Object.freeze([
 ...under(FIRST,["","workbench.css","workbench.mjs","simulation.mjs","layout.mjs","readable-cue.mjs","local-effect.mjs","role-ready-gate.mjs"]),
 ...under(START+"ui/",["presentation.css","charm-button.css","charm-button.mjs","role-gate-view.mjs"]),
 ...under(START+"progression/",["index.mjs","level-session.mjs","windbell-host.mjs"]),
 ...under(RIDGE,["","lab.css","lantern-ridge-core.mjs","ridge-view-model.mjs","feedback.mjs","role-ready-gate.mjs",
  "ridge-gate.mjs","ridge-bootstrap.mjs","ridge-entry.mjs","lab.mjs","ridge-input.mjs","ridge-lab-steps.mjs",
  "windbox-stage-view.mjs","ridge-settlement-ui.mjs","ridge-boss-nameplate.mjs","ridge-settlement.mjs","windbox-lantern-boss.mjs",
  "ridge-equipment.mjs","ridge-equipment-ui.mjs","adventure-xp.mjs","ridge-player-frame.mjs","story-role.mjs"]),
 ...under(WORKSHOP,["","workshop.css","workshop-bootstrap.mjs","workshop-game.mjs","workshop-gate.mjs","pinebell-workshop.mjs",
  "workshop-view.mjs","workshop-settlement.mjs","workshop-entry.mjs"]),
 ...under("/ai21-render/",["player.mjs","roster-a.webp","roster-b.webp",...Array.from({length:8},(_,id)=>"role-"+id+".json")])
]);
const exactPaths=new Set(ADVENTURE_RESOURCES);
assert.equal(exactPaths.size,ADVENTURE_RESOURCES.length);
async function original(){
 const location=new URL(parent,import.meta.url);
 for(const [file,want] of Object.entries(parentPins)){
  const path=new URL(file,location),st=await lstat(path);
  assert(st.isFile()&&!st.isSymbolicLink(),"Expected regular pinned input");
  assert.equal(sha(await readFile(path)),want,"Input seal moved: "+file);
 }
 const api=await import(new URL("launch.mjs",location));
 return api.createCombinedWorkshopXpRouter({workshopXp:true});
}
function configured(value){
 if(value===LOOPBACK_ORIGIN)return value;
 if(typeof value!=="string"||value!==TEST_ORIGIN)throw new TypeError("Origin is not the exact written preview origin");
 const parsed=new URL(value);
 if(parsed.origin!==value||parsed.protocol!=="https:"||parsed.username||parsed.password||parsed.search||parsed.hash)
  throw new TypeError("Origin must be one canonical HTTPS origin with no path");
 return value;
}
async function capture(call){
 const out={};
 const handled=await call({writeHead(code,headers){out.code=code;out.headers=headers;return this;},end(body){out.body=body;return this;}});
 return {handled:handled!==false,...out};
}
const methodResponse=(res,code,headers=noStore,body)=>{res.writeHead(code,headers).end(body);return true;};
function composedGrowth(before,origin){
 assert.equal(before.code,200);
 assert(Buffer.isBuffer(before.body));assert.equal(sha(before.body),growthPin,"Common origin input was not pinned");
 const line="export const WINDBELL_GROWTH_ORIGIN='"+LOOPBACK_ORIGIN+"';";
 const output="export const WINDBELL_GROWTH_ORIGIN="+JSON.stringify(origin)+";";
 const source=before.body.toString("utf8"),i=source.indexOf(line);
 assert(i>=0&&i===source.lastIndexOf(line),"Expected the single common origin export");
 const body=Buffer.from(source.slice(0,i)+output+source.slice(i+line.length));
 assert.equal(body.toString("utf8").replace(output,line),source);
 return {headers:Object.freeze({...before.headers,"Content-Length":body.length}),body};
}

export async function createIsolatedAdventureAdapter({configuredOrigin=LOOPBACK_ORIGIN}={}){
 const origin=configured(configuredOrigin),authority=new URL(origin).host;
 const base=await original();
 // Keep the original loopback transport/routes byte-identical. Never synthesize a TLS trust context here.
 if(origin===LOOPBACK_ORIGIN)return Object.freeze({origin,authority,handle:base});
 const parentCall=(url,method,res)=>base({url,method,headers:{host:localAuthority}},res);
 const inner=await capture(res=>parentCall(GROWTH,"GET",res));
 const growth=composedGrowth(inner,origin);
 // verifiedOrigin must come from the isolated listener's verified TLS/site binding, NOT request headers.
 // This candidate intentionally supplies no edge bridge; only its in-process probe below can exercise it.
 const handle=async(req,res,{verifiedOrigin}={})=>{
  const raw=typeof req?.url==="string"?req.url:"";
  const path=raw.split(/[?#]/,1)[0];
  if(!path.startsWith(START)&&!path.startsWith("/ai21-render/"))return false;
  if(verifiedOrigin!==origin||req.headers?.host!==authority)return methodResponse(res,421);
  if(!methods.has(req.method))return methodResponse(res,405,{...noStore,Allow:"GET, HEAD"});
  if(raw!==path||path!==START&&!exactPaths.has(path))return methodResponse(res,404);
  if(path===START)return methodResponse(res,302,{...noStore,Location:FIRST});
  if(path===GROWTH)return methodResponse(res,200,growth.headers,req.method==="HEAD"?undefined:Buffer.from(growth.body));
  // No fetch: consume only the sealed same-process application's allowlisted response.
  await parentCall(path,req.method,res);return true;
 };
 return Object.freeze({origin,authority,handle});
}

// Anonymous offline fixture. Set verifiedOrigin:null to simulate lack of trusted TLS/site proof.
export async function probe(adapter,url,{method="GET",host=adapter.authority,verifiedOrigin=adapter.origin,extraHeaders={}}={}){
 return capture(res=>adapter.handle({url,method,headers:{...extraHeaders,host}},res,{verifiedOrigin}));
}
