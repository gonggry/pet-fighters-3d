import {makeWorkshopHandler} from "./workshop-routes.mjs";
import {makeRidgeHandler} from './ridge-routes.mjs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {lstat,readFile} from 'node:fs/promises';
const p='adventure-level-alone/src/adventure/';
const one=p+'ui/charm-button.mjs';
const route='/adventure/ui/charm-button.mjs';
const entry='/adventure/level/';
const host='127.0.0.1:41774';
const input=new URL('../r1-first-player-guidance/R2/',import.meta.url);
const base=new URL('preview-source/',input);
const over=new URL('../r22-solo-overlay-20261219/overlay/'+one,import.meta.url);
const sha=b=>createHash('sha256').update(b).digest('hex');
async function readLocked(u,d,n){
 const st=await lstat(u);assert(st.isFile()&&!st.isSymbolicLink(),'非普通材料文件');
 if(n!==undefined)assert.equal(st.size,n,'材料大小不符');
 const bytes=await readFile(u);assert.equal(sha(bytes),d,'材料摘要不符');return bytes;
}
async function checkFile(u,r,rel){
 const st=await lstat(u);assert(st.isFile()&&!st.isSymbolicLink(),rel);
 assert.equal(st.size,r.bytes,rel);
 const h=createHash('sha256');for await(const b of createReadStream(u))h.update(b);
 assert.equal(h.digest('hex'),r.sha256,rel);
}
async function probe(handler,url,method){
 const out={};const res={writeHead(code,headers){out.code=code;out.headers=headers;return this;},end(body){out.body=body;return this;}};
 await handler({url,method,headers:{host}},res);return out;
}
try{
 const args=process.argv.slice(2);assert(args.length===0||(args.length===1&&args[0]==='--check'),'仅支持 --check 或不带参数');
 const lock=JSON.parse(await readLocked(new URL('../windbell-r22-local-20261219/runtime-lock.json',import.meta.url),'ec4143772a7eb331fe49ddc2560ccdbbc5dac22084c3b746b57cf5c104536045'));
 const originals=JSON.parse(await readLocked(new URL('BUILD-MANIFEST.json',input),lock.baselineSHA256)).files;
 const rows=Object.entries(lock.effectiveFiles);assert.equal(rows.length,30);assert.equal(Object.keys(originals).length,30);
 for(const [rel,r] of rows){
  const prior=originals[rel];assert(prior,rel);
  if(rel!==one){assert.equal(r.sha256,prior.sha256,rel);assert.equal(r.bytes,prior.bytes,rel);}
  await checkFile(new URL(rel,base),prior,rel);
 }
 const pin=lock.effectiveFiles[one];assert.equal(pin.sha256,lock.uiSHA256);
 const patch=await readLocked(over,pin.sha256,pin.bytes);
 const {localWorkbench}=await import(new URL(p+'level/serve-local.mjs',base));
 const app=localWorkbench(),handlers=app.listeners('request');assert.equal(handlers.length,1);
 const orig=handlers[0].bind(app),e=await probe(orig,entry,'GET'),h=await probe(orig,route,'HEAD');
 assert.equal(e.code,200);assert.equal(sha(e.body),lock.entrySHA256);
 assert.equal(h.code,200);assert.equal(+h.headers['Content-Length'],originals[one].bytes);
 assert.equal(h.headers['Content-Type'],'text/javascript; charset=utf-8');assert(!app.listening);
 const tryRidge=await makeRidgeHandler(base);
 const tryWorkshop=await makeWorkshopHandler();
 const ridgeLinkUI=await readLocked(new URL('./windbell-workbench-with-ridge.mjs',import.meta.url),'1b7c2ab8a696ed6762612c6f68329ae974c011b27d5c16c030c979d26f19164c',17589);
 const originalWorkbenchResponse=await probe(orig,entry+'workbench.mjs','HEAD');
 assert.equal(originalWorkbenchResponse.code,200);
 function live(req,res){
  if(req.headers.host!==host){res.writeHead(421,{'Cache-Control':'no-store'}).end();return;}
  if(tryRidge(req,res)||tryWorkshop(req,res))return;
  if(req.url.split('?')[0]===entry+'workbench.mjs'&&(req.method==='GET'||req.method==='HEAD')){
   res.writeHead(200,{...originalWorkbenchResponse.headers,'Content-Length':ridgeLinkUI.length});
   res.end(req.method==='HEAD'?undefined:ridgeLinkUI);return;
  }
  if(req.url.split('?')[0]===route&&(req.method==='GET'||req.method==='HEAD')){
   res.writeHead(200,{...h.headers,'Content-Length':patch.length});
   res.end(req.method==='HEAD'?undefined:patch);return;
  }
  return orig(req,res);
 }
 const g=await probe(live,route,'GET'),head=await probe(live,route,'HEAD');
 assert.equal(g.code,200);assert.equal(sha(g.body),pin.sha256);assert.equal(head.code,200);assert.equal(head.body,undefined);assert.equal(+head.headers['Content-Length'],pin.bytes);
 if(args.length)console.log('PASS R2.2 30 项；未启动服务；旧页只核摘要');
 else{
  app.removeListener('request',handlers[0]);app.on('request',live);
  await new Promise((ok,fail)=>{app.once('error',fail);app.listen(41774,'127.0.0.1',ok);});
  console.log('风铃渡口 R2.2 http://'+host+entry+' （Ctrl+C 停止）');
 }
}catch(e){console.error(e.code==='EADDRINUSE'?'HOLD：固定端口 41774 已占用，未开启也未换端口。':'HOLD：'+e.message);process.exitCode=2;}
