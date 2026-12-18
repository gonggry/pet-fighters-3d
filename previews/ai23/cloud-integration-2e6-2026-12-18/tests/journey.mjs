import {chromium} from "playwright-core";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const b=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]});
try{
const p=await b.newPage({viewport:{width:960,height:600},hasTouch:true});
const errors=[];p.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
p.setDefaultTimeout(9000);
await p.route(/^https?:/,route=>route.abort());
await p.goto(pathToFileURL("dist/index.html").href);
const click=s=>p.locator(s).click();
for(const kind of ["boss","relay","story","trial","survival","brawl","items","control","morph","mayhem"]){
 await click(["boss","relay","story","trial","survival"].includes(kind)?"#adventure":"#playMode");
 if(await p.locator("[data-quest="+kind+"]").isVisible()){
  await click("[data-quest="+kind+"]");
  for(const i of kind==="relay"?[0,1,5]:[3])await click("[data-runpet='"+i+"']");
  await click("#goRun");
 }else{
  await click("[data-play="+kind+"]");await click("#playSolo");await click("#begin");
 }
 await p.waitForSelector("#fight .hp");
 assert.equal(await p.locator("#fight .hp").count(),kind==="brawl"?4:kind==="boss"?3:2);
 await p.waitForTimeout(260);
 console.log(kind,await p.locator("#objective").textContent());
 await click("#pause");await click("#leave");
}
assert.deepEqual(errors,[]);
}finally{await b.close()}
