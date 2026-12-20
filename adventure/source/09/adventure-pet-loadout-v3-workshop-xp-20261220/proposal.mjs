// Non-production v3+Workshop XP proposal. No listen(), external fetch or writes.
// Only two existing Workshop responses are replaced; V3 and Ridge are reused as-is.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
const v3=new URL("../adventure-pet-loadout-shared-20261220/",import.meta.url);
const xp=new URL("../pinebell-workshop-xp-display-20261220/",import.meta.url);
const host="127.0.0.1:41774";
const keyHTML="/adventure/workshop/",keyGame=keyHTML+"workshop-game.mjs";
const h=b=>createHash("sha256").update(b).digest("hex");
const fp=b=>({sha256:h(b),bytes:b.length});
export const unchangedV3Manifest="a8ea74fc746a25ef15b57e9559f117979408fbdbddceb6221d54c0f2aa5a6c6b";
const original=new Map([
 [keyHTML,"cc5cf2b1692cec953e0df1dca00b9df50f65c3e7c87019fd27c8d970af3948a7"],
 [keyGame,"81d532bd792f909907b4d293407c0aa48da1629080b2c024ddaa8059aa5bc9dc"]
]);
const expectedXP={
 "adventure-xp.mjs":"c6e0e5b74fb19c1995f8633925378261f5f41d162148a042b36ad510079ab5cc",
 "workshop-xp.mjs":"e35007eba2db558b070f0387917bcda256840e4f821daa1be02788ccd33c42f6",
 "workshop.html":"c7066f71ea5bfc026c1b0c23f4dafc778ffd519f967ecd2fe8a6c872715894b2",
 "workshop-game.mjs":"f300ac30ce286813921c119bf10e78cd7cb1b8732bb09f782471e20f7a0c1235"
};
const launchHash="5f14ce7d4441d88918c6ddc232a6ef30212edec59dc418a933887e4b9a40621b";
async function locked(u,expected){
 const st=await lstat(u);assert(st.isFile()&&!st.isSymbolicLink(),"Input must be a regular source file");
 const raw=await readFile(u);assert.equal(h(raw),expected,"Input pin drift "+u.pathname);return raw;
}
function once(source,needle,to){
 const ix=source.indexOf(needle);
 assert(ix>=0&&source.indexOf(needle,ix+needle.length)<0,"Exact source anchor drift: "+needle);
 return source.slice(0,ix)+to+source.slice(ix+needle.length);
}
const helperLine='import {mountWorkshopExperience} from "./workshop-xp.mjs";\n';
const composerLine='import {projectAdventureExperience,firstClearDelta} from "/adventure/ridge/adventure-xp.mjs";\n';
const attachAt="\nexport function mountWorkshop({source}){";
function privateCode(text,num){
 assert.equal(text.split(/^export /m).length-1,num);
 assert(!/^(?:import |export\s*\{)/m.test(text));
 return text.replace(/^export /gm,"");
}
function composeGame(patched,xpCode,mount){
 const code=[privateCode(xpCode,3),privateCode(mount,1)].join("\n").trimEnd();
 const bundle=`\n// V3 local Workshop XP view, build-time only: no new asset route.\nconst {projectAdventureExperience,firstClearDelta,mountWorkshopExperience}=(()=>{\n${code}\n  return Object.freeze({projectAdventureExperience,firstClearDelta,mountWorkshopExperience});\n})();\n`;
 const trimmed=once(once(patched,helperLine,""),composerLine,"");
 const compiled=once(trimmed,attachAt,bundle+attachAt);
 assert(!compiled.includes("workshop-xp.mjs")&&!compiled.includes("/adventure/ridge/adventure-xp.mjs"));
 return Buffer.from(compiled);
}
async function sourceInputs(){
 await Promise.all([locked(new URL("launch.mjs",v3),launchHash),locked(new URL("candidate-pins.json",v3),unchangedV3Manifest)]);
 return Promise.all([import(new URL("launch.mjs",v3)),
  ...Object.entries(expectedXP).map(async ([n,p])=>[n,await locked(new URL(n,xp),p)])]);
}
async function prepare({petLoadout=false}={}){
 assert.equal(typeof petLoadout,"boolean");
 const [api,...pairs]=await sourceInputs();
 const sources=Object.fromEntries(pairs);
 const base=await api.createSharedRouter({petLoadout});
 const originals=new Map();
 for(const [path,expected] of original){
  const r=await api.probe(base,path,"GET");assert.equal(r.code,200,path);assert(Buffer.isBuffer(r.body));
  assert.equal(h(r.body),expected,"Workshop role-relay baseline drift: "+path);
  originals.set(path,r);
 }
 const oldPage=originals.get(keyHTML).body.toString("utf8");
 const newPage=sources["workshop.html"].toString("utf8");
 assert.equal(once(newPage,'<p id="workshop-xp">冒险经验暂不可读</p>',""),oldPage);
 const game=composeGame(sources["workshop-game.mjs"].toString("utf8"),sources["adventure-xp.mjs"].toString("utf8"),sources["workshop-xp.mjs"].toString("utf8"));
 const rows=new Map([[keyHTML,sources["workshop.html"]],[keyGame,game]]);
 const manifest=Object.fromEntries([...rows].map(([p,b])=>[p,{before:fp(originals.get(p).body),after:fp(b)}]));
 return {api,base,rows,originals,manifest};
}
// Exports a pure Node-compatible router. Compose in a new preview if accepted.
export async function createV3WorkshopXpRouter({petLoadout=false}={}){
 const {base,rows,originals,manifest}=await prepare({petLoadout});
 assert.deepEqual(manifest,{
  [keyHTML]:{before:{sha256:original.get(keyHTML),bytes:2514},after:{sha256:expectedXP["workshop.html"],bytes:2562}},
  [keyGame]:{before:{sha256:original.get(keyGame),bytes:8019},after:{sha256:"0fadfa039181246b9848ef522b5c72fe11bc387b4736cb00f3696617efc1eae2",bytes:11950}}
 },"V3+Workshop XP output changed; hold integration");
 const handler=async(req,res)=>{
  if(req.headers?.host!==host||!rows.has(req.url)||!["GET","HEAD"].includes(req.method))return base(req,res);
  const bytes=rows.get(req.url),{headers}=originals.get(req.url);
  res.writeHead(200,{...headers,"Content-Length":bytes.length});
  res.end(req.method==="HEAD"?undefined:bytes);
 };
 return Object.freeze({handler,manifest});
}
export async function previewManifest(){return (await prepare()).manifest;}
