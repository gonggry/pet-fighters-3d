// Stage 5 only, in-process review. No endpoint, storage, browser, renderer or save migration.
// Build a reproducible new reducer from the exact sealed bare rules and pure gear module.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";

const BASE="../adventure-stage5-copper-rain-core-20261220/copper-rain-corridor.mjs";
const ARMOR="../adventure-stage5-folded-armor-20261220/stage5-armor.mjs";
const SEALED=Object.freeze({
 [BASE]:"8d3751768e4a40eaf28175be6b9c16d8af5f577f10f44b3c34011cafef1378db",
 [ARMOR]:"c1e3cf54a9daeb9434953dcdabeb58f2cd9559ee90a9cb553cedb28df013b7e8"
});
const here=s=>new URL(s,import.meta.url);
const sha=b=>createHash("sha256").update(b).digest("hex");
const info=s=>({bytes:Buffer.byteLength(s),sha256:sha(s)});
function swap(source,a,b){
 const i=source.indexOf(a);assert(i>=0&&i===source.lastIndexOf(a),"Expected one sealed reducer anchor: "+a);
 return source.slice(0,i)+b+source.slice(i+a.length);
}
async function read(p){
 const u=here(p),st=await lstat(u);assert(st.isFile()&&!st.isSymbolicLink(),"Expected regular candidate input: "+p);
 const b=await readFile(u);if(SEALED[p])assert.equal(sha(b),SEALED[p],p+" input seal moved");return b;
}

export function wireCopperRainArmorSource(baseSource){
 assert.equal(typeof baseSource,"string");assert.equal(sha(baseSource),SEALED[BASE],"Sealed empty-gear core only");
 let source=swap(baseSource,'function initial(roleId,attempt){','function initial(roleId,attempt,armorSnapshot){');
 source=swap(source,'x:eave(1),facing:1,act:"idle",age:0,len:0,chain:0,vx:0,run:0,gait:0,travel:0,lastMask:0,',
  'x:eave(1),facing:1,act:"idle",age:0,len:0,chain:0,vx:0,run:0,gait:0,travel:0,lastMask:0,\n'+
  '  armorGuard:beginStageFiveArmorAttempt(armorSnapshot,{stageId:B.stageId,roleId,attempt}),');
 source=swap(source,'export function createCopperRainCorridor({roleId=0}={}){',
  'export function createCopperRainCorridor({roleId=0,armorSnapshot=null}={}){');
 source=swap(source,'let s=initial(roleId,1);','let s=initial(roleId,1,armorSnapshot);');
 source=swap(source,'s=initial(roleId,s.attempt+1);return snapshot();',
  's=initial(roleId,s.attempt+1,armorSnapshot);return snapshot();');
 source=swap(source,'s.hp--;s.resetAt=s.hp>0?s.tick+B.soakRecovery:null;',
  'const resolved=applyStageFiveArmorContact(s.armorGuard,{stageId:B.stageId,levelId:B.stageId,hazardId:B.hazardId,\n'+
  '  roleId:s.roleId,attempt:s.attempt,cycleId:s.cycleId,segment:s.segment,slot:id,tick:s.tick,contactX,damage:1});\n'+
  ' if(!resolved.applyContact)return; // A real hit is still processed when the applied damage happens to be zero.\n'+
  ' const {damage}=resolved;\n'+
  ' if(damage!==0&&damage!==1)throw Error("Unexpected applied wet-floor damage");\n'+
  ' s.armorGuard=resolved.guard;s.hp-=damage;s.resetAt=s.hp>0?s.tick+B.soakRecovery:null;');
 source=swap(source,'hazardId:B.hazardId,slot:id,contactX,damage:1,hpBefore,hpAfter:s.hp,resetAt:s.resetAt,returnX:eave(s.segment)',
  'hazardId:B.hazardId,slot:id,contactX,damage,hpBefore,hpAfter:s.hp,resetAt:s.resetAt,returnX:eave(s.segment)');
 return `import {beginStageFiveArmorAttempt,applyStageFiveArmorContact} from ${JSON.stringify(ARMOR)};\n`+source;
}

export async function buildCopperRainArmorDraft(){
 const [base]=await Promise.all([read(BASE),read(ARMOR)]);
 const source=wireCopperRainArmorSource(base.toString("utf8"));
 const manifest={version:1,scope:"independent, no route, Stage 5 sole real wet-floor contact HP decrement",
  defaultArmor:false,sourceInputs:SEALED,portableModule:info(source)};
 return Object.freeze({source,manifest:Object.freeze(manifest)});
}
let ready;
async function loadCandidate(){
 if(!ready){
  ready=(async()=>{
   const [draft,raw]=await Promise.all([buildCopperRainArmorDraft(),read("candidate-pins.json")]);
   assert.deepEqual(draft.manifest,JSON.parse(raw),"Sealed armor candidate moved");
   // Only this in-process review reader resolves the exact physical module URL.
   // The portable output and its digest never contain machine-specific filesystem paths.
   const executable=swap(draft.source,JSON.stringify(ARMOR),JSON.stringify(here(ARMOR).href));
   return import("data:text/javascript;base64,"+Buffer.from(executable).toString("base64"));
  })().catch(e=>{ready=undefined;throw e;});
 }
 return ready;
}

export async function createCopperRainArmorCandidate(options={}){
 const m=await loadCandidate();return m.createCopperRainCorridor(options);
}
export async function isCopperRainArmorCandidateRun(run){
 const m=await loadCandidate();return m.isCopperRainCorridorRun(run);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  assert.deepEqual(process.argv.slice(2),["--manifest-draft"],"Only --manifest-draft; no listener");
  console.log(JSON.stringify((await buildCopperRainArmorDraft()).manifest,null,2));
 }catch(e){console.error("HOLD: "+e.message);process.exitCode=2;}
}
