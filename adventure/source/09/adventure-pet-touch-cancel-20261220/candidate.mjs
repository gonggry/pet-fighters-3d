import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {lstat,readFile} from "node:fs/promises";

const sealed="../adventure-pet-loadout-combined-20261220/";
export const HOST="127.0.0.1:41774", ENTRY="/adventure/level/";
export const baseSearch="?petStyles=1&niangaoImpact=1", optIn=baseSearch+"&touchCancel=1";
const oldBench="workbench-pet-resilient-impact.mjs", bench="workbench-pet-touch-cancel.mjs";
const anchor="const petInputOn=()=>!!petTrial&&state.petStyleTrial===petTrial&&!state.gateOpen;";
const replace="const petInputOn=()=>!!petTrial;";
const stamp=b=>({bytes:b.length,sha256:createHash("sha256").update(b).digest("hex")});
const pins=Object.freeze({
 "launch.mjs":"106f41450095992bece77715cda82ff119533cefd6e32f9697ccfaab5535a8f3",
 "candidate-pins.json":"beda6977344521386997aeee86b745fbb38cef7d53930b4b8d886e63d33cf58e",
 [ENTRY+baseSearch]:"42dd657e1e1462f48e4a9cec5c1cf151c2b33ab357fb594fdc79ee2e0eef0614",
 [ENTRY+oldBench]:"b2e3cd57721a7614e9a31db50fab6193c22b4cec29a33cc5a716c14c987616ce",
 [ENTRY+optIn]:"88a5dc4028308eefebd58dbf9c047b12ec32cb6090bec954b8b718cdc0edc0a2",
 [ENTRY+bench]:"8c78be4ab00826d009c57dd47bb5ead314335347ec44e5239cac9452901a6813"
});
const sealedURL=n=>new URL(sealed+n,import.meta.url);
function requirePin(name,body){
 assert.equal(stamp(body).sha256,pins[name],name+" did not match its frozen SHA");
}
async function sealFile(n){
 const u=sealedURL(n),st=await lstat(u);
 assert(st.isFile()&&!st.isSymbolicLink(),n);
 requirePin(n,await readFile(u));
}
function swapOnce(s,a,b){
 assert.equal(s.split(a).length,2,"Expected one touch-input anchor: "+a);
 return s.replace(a,()=>b);
}
export function withTouchCancellation(source){return swapOnce(source,anchor,replace);}

// This is an in-memory localhost router only; import does not listen.
export async function prepareTouchCancelDraft(){
 await Promise.all(["launch.mjs","candidate-pins.json"].map(sealFile));
 const {createCombinedRouter,probe}=await import(sealedURL("launch.mjs"));
 const base=await createCombinedRouter({petLoadout:true,niangaoImpact:true});
 const get=async p=>{
  const r=await probe(base,p);
  assert.equal(r.code,200,p);assert(Buffer.isBuffer(r.body),p);requirePin(p,r.body);return r;
 };
 const [html,js]=await Promise.all([get(ENTRY+baseSearch),get(ENTRY+oldBench)]);
 const rows=new Map();
 function add(path,data,prior){
  const body=Buffer.from(data);requirePin(path,body);
  rows.set(path,{body,headers:prior.headers});
 }
 add(ENTRY+optIn,swapOnce(html.body.toString("utf8"),'src="./'+oldBench+'"','src="./'+bench+'"'),html);
 add(ENTRY+bench,withTouchCancellation(js.body.toString("utf8")),js);
 assert.equal((await probe(base,ENTRY+bench)).code,404,"Refusing to replace a sealed script");
 const route=async(req,res)=>{
  if(req.headers?.host!==HOST)return base(req,res);
  const raw=req.url??"",path=raw.split("?",1)[0];
  const row=rows.get(path===ENTRY?raw:path);
  if(!row)return base(req,res);
  if(req.method!=="GET"&&req.method!=="HEAD"){
   res.writeHead(405,{"Cache-Control":"no-store",Allow:"GET, HEAD"}).end();return;
  }
  res.writeHead(200,{...row.headers,"Content-Length":row.body.length})
   .end(req.method==="HEAD"?undefined:row.body);
 };
 return {base,route,probe,manifest:{route:ENTRY+optIn,parent:{launcher:pins["launch.mjs"],
  manifest:pins["candidate-pins.json"],page:stamp(html.body),workbench:stamp(js.body)},
  responses:Object.fromEntries([...rows].map(([p,r])=>[p,stamp(r.body)])),
  changedWorkbenchLines:1,changedReducers:0,portOpened:false}};
}
