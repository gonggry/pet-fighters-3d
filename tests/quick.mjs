import {chromium} from "playwright-core";
import {once} from "node:events";
import assert from "node:assert/strict";
import {arena} from "../server.mjs";
import {mkdir} from "node:fs/promises";
await mkdir(".qa",{recursive:true});
const server=arena();
server.listen(0,"127.0.0.1");
await once(server,"listening");
const url="http://127.0.0.1:"+server.address().port+"/";
const b=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader","--mute-audio"]});
try{
 const errors=[];
 const pc=await b.newPage({viewport:{width:1152,height:648}});
 const m=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 for(const p of [pc,m]){
  p.on("pageerror",e=>errors.push(e.message));
  await p.goto(url);
  await p.waitForSelector("#home:visible");
  await p.screenshot({path:".qa/home"+p.viewportSize().width+".jpg"});
  await p.click("[data-mode=random]");
  await p.click('[data-pet="'+(p===pc?2:3)+'"]');
  await p.click("#begin");
 }
 await m.waitForSelector("#versus:visible");
 await m.waitForTimeout(740);
 for(const p of [pc,m]){
  await p.screenshot({path:".qa/intro"+p.viewportSize().width+".jpg"});
  assert.match(await p.innerText("#versus"),/匹配成功/);
 }
 await pc.waitForFunction(()=>document.getElementById('versus').hidden&&!document.getElementById('announce').textContent);
 await pc.keyboard.down("d"); await pc.keyboard.down("j");
 await pc.waitForSelector("#again",{timeout:45000});
 await pc.keyboard.up("d"); await pc.keyboard.up("j");
 assert.match(await pc.innerText(".podium"),/2 ∶ 0/);
 assert.ok(parseInt(await pc.innerText(".numbers b"))>0);
 await pc.screenshot({path:".qa/winner.jpg"});
 await Promise.all([m.click("#again"),pc.click("#again")]);
 await m.waitForSelector("#versus:visible",{timeout:5000});
 assert.deepEqual(errors,[]);
 console.log("Online match, reveal, final score, stats and requeue OK");
}finally{await b.close();server.close()}
