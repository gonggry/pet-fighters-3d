// Independent read-only HUD projection for the sealed fifth-stage equipment attempt.
// No route, browser, persistence, in-place modification, or combat policy override.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";

const BEFORE="../adventure-stage5-copper-rain-armor-20261220/candidate.mjs";
const BEFORE_MANIFEST="../adventure-stage5-copper-rain-armor-20261220/candidate-pins.json";
const ARMOR="../adventure-stage5-folded-armor-20261220/stage5-armor.mjs";
const OLD_SOURCE="604c624407cca4827199790d39b7ff0c06ddbe451f44c361a2caf4c225f32178";
const PINS=Object.freeze({
 [BEFORE]:"23a64cca8f6f749f69287f9aac5562cd23085721ecd2c8cee44c5644a83cf10b",
 [BEFORE_MANIFEST]:"0714a609aec07ef276de063c859a25b0e784ab2bdef4f0b0329a0e3fbb06b124",
 [ARMOR]:"c1e3cf54a9daeb9434953dcdabeb58f2cd9559ee90a9cb553cedb28df013b7e8"
});
const at=p=>new URL(p,import.meta.url);
const sha=b=>createHash("sha256").update(b).digest("hex");
const info=b=>({bytes:Buffer.byteLength(b),sha256:sha(b)});
function once(s,a,b){
 const i=s.indexOf(a);assert(i>=0&&i===s.lastIndexOf(a),"Expected one sealed HUD-source anchor: "+a);
 return s.slice(0,i)+b+s.slice(i+a.length);
}
async function read(p){
 const u=at(p),st=await lstat(u);
 assert(st.isFile()&&!st.isSymbolicLink(),"Expected regular candidate input: "+p);
 const b=await readFile(u);
 if(PINS[p])assert.equal(sha(b),PINS[p],"Candidate input seal moved: "+p);
 return b;
}
export function wireCopperRainArmorStateSource(before){
 assert.equal(typeof before,"string");assert.equal(sha(before),OLD_SOURCE,"Expected unchanged 604c portable source");
 let s=once(before,"function initial(roleId,attempt,armorSnapshot){",
  "function initial(roleId,attempt,armorSnapshot){\n const armorGuard=beginStageFiveArmorAttempt(armorSnapshot,{stageId:B.stageId,roleId,attempt});");
 s=once(s,"armorGuard:beginStageFiveArmorAttempt(armorSnapshot,{stageId:B.stageId,roleId,attempt}),",
  'armorGuard,armorIssuedReady:armorGuard?.chargesRemaining===1,');
 s=once(s,"hp:s.hp,bossHp:s.bossHp,bossAlive:s.bossHp>0,bossX:base(s.phase===\"advance\"?2:s.segment)+B.bossLocalX,",
  'hp:s.hp,bossHp:s.bossHp,bossAlive:s.bossHp>0,bossX:base(s.phase==="advance"?2:s.segment)+B.bossLocalX,\n'+
  '  armorState:!s.armorIssuedReady?"not-equipped":s.armorGuard?.chargesRemaining===1?"ready":"spent",');
 return s;
}
export async function buildCopperRainArmorStateDraft(){
 const [,pin]=await Promise.all([read(BEFORE),read(BEFORE_MANIFEST),read(ARMOR)]);
 const {buildCopperRainArmorDraft}=await import(at(BEFORE));
 const before=await buildCopperRainArmorDraft();
 assert.deepEqual(before.manifest,JSON.parse(pin),"Previous sealed candidate composition drifted");
 const source=wireCopperRainArmorStateSource(before.source);
 return Object.freeze({source,manifest:Object.freeze({
  version:1,scope:"Stage 5 readonly frame.armorState only; no default armor, route, save, or combat changes",
  sourceInputs:PINS,beforePortable:info(before.source),portableModule:info(source),
  outputField:Object.freeze({name:"armorState",states:Object.freeze(["not-equipped","ready","spent"])})
 })});
}
let loaded;
function load(){
 if(!loaded){
  loaded=(async()=>{
   const [draft,stamp]=await Promise.all([buildCopperRainArmorStateDraft(),read("candidate-pins.json")]);
   assert.deepEqual(draft.manifest,JSON.parse(stamp),"Sealed HUD candidate drifted");
   const inProcess=once(draft.source,JSON.stringify(ARMOR),JSON.stringify(at(ARMOR).href));
   return import("data:text/javascript;base64,"+Buffer.from(inProcess).toString("base64"));
  })().catch(e=>{loaded=undefined;throw e;});
 }
 return loaded;
}
export async function createCopperRainArmorStateCandidate(options={}){
 return (await load()).createCopperRainCorridor(options);
}
export async function isCopperRainArmorStateCandidateRun(run){
 return (await load()).isCopperRainCorridorRun(run);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  assert.deepEqual(process.argv.slice(2),["--manifest-draft"],"Only --manifest-draft; no listener");
  console.log(JSON.stringify((await buildCopperRainArmorStateDraft()).manifest,null,2));
 }catch(e){console.error("HOLD: "+e.message);process.exitCode=2;}
}
