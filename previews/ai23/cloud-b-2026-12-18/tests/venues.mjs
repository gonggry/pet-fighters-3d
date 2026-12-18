import {chromium} from "playwright-core";
import {once} from "node:events";
import assert from "node:assert/strict";
import {arena} from "../server.mjs";
import {stages} from "../src/game.js";
import {mkdir} from "node:fs/promises";
await mkdir(".qa",{recursive:true});
const s=arena();
s.listen(0,"127.0.0.1");
await once(s,"listening");
const b=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader","--mute-audio"]});
try{
 const p=await b.newPage({viewport:{width:850,height:480}});
 const issues=[], loaded=new Set();
 p.on("pageerror",e=>issues.push(e.message));
 p.on("response",r=>{
   if(r.url().includes('/assets/')) {
     if(!r.url().endsWith("sharecode=local") || !r.ok()) issues.push(r.url());
     loaded.add(r.url());
   }
 });
 await p.goto("http://127.0.0.1:"+s.address().port+"/?sharecode=local");
 await p.click("[data-mode=ai]");
 await p.click('[data-level="3"]');
 for(let id=0;id<stages.length;id++){
   if(id) {
     await p.click("#pause");await p.click("#leave");await p.click("[data-mode=ai]");await p.click("#nextMap");
   }
   assert((await p.locator("#stageName").innerText()).includes(stages[id]));
   await p.click("#begin");
   await p.waitForSelector("#fight:visible");
   await p.waitForTimeout(300);
   await p.screenshot({path:".qa/stage"+id+".jpg"});
   if([3,6,11].includes(id)) {
     await p.setViewportSize({width:390,height:844});
     await p.waitForTimeout(170);
     await p.screenshot({path:".qa/phone"+id+".jpg"});
     await p.setViewportSize({width:850,height:480});
   }
 }
 assert.deepEqual(issues,[]);
 assert.equal(loaded.size,stages.length+2);
 console.log("Verified",stages.length,"stages and both character atlases");
} finally {await b.close();s.close()}
