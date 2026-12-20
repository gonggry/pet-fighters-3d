import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";
export const HOST="127.0.0.1:41774", ENTRY="/adventure/level/";
export const baseQuery="?petStyles=1&niangaoImpact=1", recoveryQuery=baseQuery+"&recoveryJump=1",
 touchQuery=baseQuery+"&touchCancel=1", comboSearch=recoveryQuery+"&touchCancel=1", comboEntry=ENTRY+comboSearch;
export const comboBench=ENTRY+"workbench-pet-input-combined.mjs";
export const recoverySim=ENTRY+"simulation-pet-recovery-jump.mjs", recoveryModule=ENTRY+"pet-recovery-jump.mjs";
const priorBench="workbench-pet-recovery-jump.mjs";
const sealSHA256="81730c801552846d4bdd27f2cf476f64fa21d51696d67dab1f00e302d9056c4d";
const owners={
 recovery:"windbell-pet-recovery-jump-20261220/candidate.mjs",
 touch:"adventure-pet-touch-cancel-20261220/candidate.mjs"
};
const touchPaths=new Set([ENTRY+touchQuery,ENTRY+"workbench-pet-touch-cancel.mjs"]);
const sha=b=>createHash("sha256").update(b).digest("hex");
const stamp=b=>({bytes:b.length,sha256:sha(b)});
function swapOnce(s,a,b){
 assert.equal(s.split(a).length,2,"Expected one input-combo anchor: "+a);
 return s.replace(a,()=>b);
}
function routeKey(raw=""){const p=raw.split("?",1)[0];return p===ENTRY?raw:p;}
async function pinnedFile(path,url,pin){
 const st=await lstat(url);assert(st.isFile()&&!st.isSymbolicLink(),path);
 const body=await readFile(url);assert.equal(sha(body),pin,path);return body;
}
export function withInputComboWorkbench(reviewedRecoveryWorkbench){
 let s=swapOnce(reviewedRecoveryWorkbench,
  "const petInputOn=()=>!!petTrial&&state.petStyleTrial===petTrial&&(!state.gateOpen||keepsRecoveryPadTaps(state));",
  "const petInputOn=()=>!!petTrial;");
 s=swapOnce(s,"import {cancelRecoveryJump,keepsRecoveryPadTaps}","import {cancelRecoveryJump}");
 return swapOnce(s,"location.search==="+JSON.stringify(recoveryQuery),"location.search==="+JSON.stringify(comboSearch));
}
// Closed, read-only overlay: no server, browser, or default branch changes.
export async function prepareInputComboDraft(){
 const seal=JSON.parse(await pinnedFile("candidate-pins.json",new URL("./candidate-pins.json",import.meta.url),sealSHA256));
 assert.equal(seal.entry,comboEntry);
 const ownerURL=p=>new URL("../"+p,import.meta.url);
 await Promise.all(Object.entries(seal.inputs).map(([p,pin])=>pinnedFile(p,ownerURL(p),pin)));
 const [{prepareRecoveryDraft},{prepareTouchCancelDraft}]=await Promise.all(
  [import(ownerURL(owners.recovery)),import(ownerURL(owners.touch))]);
 const [recovery,touch]=await Promise.all([prepareRecoveryDraft(),prepareTouchCancelDraft()]);
 const {probe}=recovery;
 const singles=(req,res)=>(
  touchPaths.has(routeKey(req.url))?touch.route:recovery.route
 )(req,res);
 const inherited=new Map();
 for(const [p,pin] of Object.entries(seal.inherited)){
  const result=await probe(singles,p);assert.equal(result.code,200,p);assert(Buffer.isBuffer(result.body),p);
  assert.deepEqual(stamp(result.body),pin,p);inherited.set(p,result);
 }
 assert.equal((await probe(singles,comboBench)).code,404,"Do not replace any owned module");
 const html=inherited.get(ENTRY+recoveryQuery),bench=inherited.get(ENTRY+priorBench);
 const overlay=new Map();
 function add(path,text,inherited){
  const body=Buffer.from(text);
  assert.deepEqual(stamp(body),seal.responses[path],path);
  overlay.set(path,{body,headers:inherited.headers});
 }
 add(comboEntry,swapOnce(html.body.toString("utf8"),'src="./'+priorBench+'"','src="./'+comboBench.slice(ENTRY.length)+'"'),html);
 add(comboBench,withInputComboWorkbench(bench.body.toString("utf8")),bench);
 const route=async(req,res)=>{
  if(req.headers?.host!==HOST)return singles(req,res);
  const row=overlay.get(routeKey(req.url));
  if(!row)return singles(req,res);
  if(req.method!=="GET"&&req.method!=="HEAD"){
   res.writeHead(405,{"Cache-Control":"no-store",Allow:"GET, HEAD"}).end();return;
  }
  res.writeHead(200,{...row.headers,"Content-Length":row.body.length})
   .end(req.method==="HEAD"?undefined:row.body);
 };
 return {base:recovery.base,route,probe,manifest:{...seal,sealSHA256},entry:comboEntry};
}
