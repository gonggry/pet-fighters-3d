import assert from "node:assert/strict";
import {readFile,lstat} from "node:fs/promises";
import {createHash} from "node:crypto";
const prefix="/adventure/workshop/";
const sha=b=>createHash("sha256").update(b).digest("hex");
const noStore={"Cache-Control":"no-store"};
const headers={...noStore,"Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"same-origin",
 "Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'none'"};
async function pinned(url,h){
 const s=await lstat(url);assert(s.isFile()&&!s.isSymbolicLink());
 const b=await readFile(url);assert.equal(sha(b),h,"Workshop input changed: "+url.pathname);return b;
}
export async function makeWorkshopHandler(){
 const map=new Map(),js="text/javascript; charset=utf-8";
 const manifest=JSON.parse(await readFile(new URL("./workshop-pins.json",import.meta.url),"utf8"));
 const allowed=["workshop.html","workshop.css","workshop-bootstrap.mjs","workshop-game.mjs","pinebell-workshop.mjs","workshop-settlement.mjs","workshop-view.mjs","workshop-entry.mjs"];
 assert.deepEqual(Object.keys(manifest),allowed);
 for(const n of allowed){
  const body=await pinned(new URL(n,import.meta.url),manifest[n]);
  map.set(prefix+(n==="workshop.html"?"":n),{body,type:n.endsWith(".html")?"text/html; charset=utf-8":n.endsWith(".css")?"text/css; charset=utf-8":js});
 }
 const gateSource=await pinned(new URL("../pinebell-workshop-gate-offline-20261219/workshop-gate.mjs",import.meta.url),"00ddbd63eae3c55cd63c7ae3a1b3c9e5360e8913d347fefd46414164923bafdf");
 const gate=gateSource.toString().replace("../windbell-r22-ridge-gear-local-20261219/ridge-settlement.mjs","/adventure/ridge/ridge-settlement.mjs").replace("../r1-first-player-guidance/R2/preview-source/adventure-level-alone/src/adventure/progression/windbell-host.mjs","/adventure/progression/windbell-host.mjs");
 assert(!gate.includes("../"));
 map.set(prefix+"workshop-gate.mjs",{body:Buffer.from(gate),type:js});
 return function handle(req,res){
  const path=req.url??"";if(!path.startsWith(prefix))return false;
  const row=map.get(path);if(!row){res.writeHead(404,noStore).end();return true;}
  if(req.method!=="GET"&&req.method!=="HEAD"){res.writeHead(405,{...noStore,Allow:"GET, HEAD"}).end();return true;}
  res.writeHead(200,{...headers,"Content-Type":row.type,"Content-Length":row.body.length});
  res.end(req.method==="HEAD"?undefined:row.body);return true;
 };
}
