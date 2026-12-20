import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";

const BASE="../adventure-stage6-suspended-lamp-core-20261220/suspended-lamp-lift.mjs";
const BASE_SHA="beb4b8f2f4ec58dccd3a159a73e9578bb988e2265ba2e0081ea08fcc146702c8";
const sha=data=>createHash("sha256").update(data).digest("hex");
const describe=data=>({sha256:sha(data),bytes:Buffer.byteLength(data)});
const at=path=>new URL(path,import.meta.url);
const manifestPath="./candidate-pins.json";
export const LIFT_TUNING_TRIAL=Object.freeze({
 recommended:Object.freeze({"hold-window":6,"quick-recover":6}),
 anchorWindow:44,anchorGroundHurt:14,maxQuickRecoveryReduction:8
});
const read=async path=>{
 const url=at(path),st=await lstat(url);
 assert(st.isFile()&&!st.isSymbolicLink(),"Expected a regular sealed source file: "+path);
 return readFile(url);
};
function once(source,from,to){
 const i=source.indexOf(from);
 assert(i>=0&&i===source.lastIndexOf(from),"Expected one pinned lift tuning anchor: "+from);
 return source.slice(0,i)+to+source.slice(i+from.length);
}

// No previously sealed gameplay callers are changed; the old quick-dock effect cannot activate here.
// No listeners, persistence, web routes, or default tuning resolver are installed.
export function wireSuspendedLampTuningSource(source){
 assert.equal(typeof source,"string");
 assert.equal(sha(source),BASE_SHA,"Expected the unchanged canonical sixth-stage rule source");
 const a=once(source,
  ' // Bounds are integrity guards, not a shipped item/magnitude. Never skip the required safe dock pause.\n if(p.effect==="hold-window"&&p.ticks<=B.lightWindow||\n    p.effect==="quick-dock"&&p.ticks<=B.dockWait-B.boardSteps)',
  ' // Bounds are integrity guards, not shipped item magnitudes; keep at least 6 real hurt steps.\n if(p.effect==="hold-window"&&p.ticks<=B.lightWindow||\n    p.effect==="quick-recover"&&p.ticks<=8)');
 const b=once(a,
  'const dockWait=(s,legitimateHit)=>B.dockWait-(legitimateHit&&s.tuning.effect==="quick-dock"?s.tuning.ticks:0);',
  'const sweepRecovery=s=>14-(s.tuning.effect==="quick-recover"?s.tuning.ticks:0);');
 const c=once(b,' else act(s,"hurt",14);',' else act(s,"hurt",sweepRecovery(s));');
 return once(c,
  'n.phase="dock-rest";n.due=n.tick+dockWait(n,s.downHit);n.downHit=false;',
  'n.phase="dock-rest";n.due=n.tick+B.dockWait;n.downHit=false;');
}
export async function buildSuspendedLampTuningDraft(){
 const raw=await read(BASE);
 assert.equal(sha(raw),BASE_SHA,"Sealed sixth-stage input moved");
 const source=wireSuspendedLampTuningSource(raw.toString("utf8"));
 return Object.freeze({source,manifest:Object.freeze({
  version:1,stageId:"suspended-lamp-lift",
  scope:"Isolated Stage 6 tuning rules trial: legal lamp start deadline or real ordinary sweep recovery only. No default effect, route, saves, graphics, or reward.",
  sourceInputs:Object.freeze({[BASE]:describe(raw)}),portableModule:describe(source),
  trial:LIFT_TUNING_TRIAL
 })});
}
let loading;
export function loadSuspendedLampTuningCore(){
 if(!loading)loading=(async()=>{
  const [draft,stamp]=await Promise.all([buildSuspendedLampTuningDraft(),read(manifestPath)]);
  assert.deepEqual(draft.manifest,JSON.parse(stamp),"Sealed lift tuning pins no longer match");
  return import("data:text/javascript;base64,"+Buffer.from(draft.source).toString("base64"));
 })().catch(error=>{loading=undefined;throw error;});
 return loading;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  assert.deepEqual(process.argv.slice(2),["--manifest-draft"],"Only --manifest-draft (no server or listener)");
  console.log(JSON.stringify((await buildSuspendedLampTuningDraft()).manifest,null,2));
 }catch(error){console.error("HOLD: "+error.message);process.exitCode=2;}
}
