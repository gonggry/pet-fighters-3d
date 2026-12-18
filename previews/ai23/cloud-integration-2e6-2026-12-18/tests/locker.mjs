import {chromium} from "playwright-core";
import {pathToFileURL} from "node:url";
import {rookie} from "../src/career.js";
import assert from "node:assert/strict";
const b=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]});
try{
 const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const errors=[];p.on("pageerror",e=>errors.push(e.message));p.setDefaultTimeout(10000);
 await p.route(/^https?:/,route=>route.abort());
 await p.goto(pathToFileURL("dist/index.html").href);
 await p.waitForSelector("#loading",{state:"hidden"});
 await p.click("#career");await p.click("[data-tab=背包]");
 assert.equal(await p.locator("[data-wear]:disabled").count(),5);
 await p.evaluate(c=>localStorage.setItem("arena-career-2:guest",JSON.stringify(c)),{...rookie(),xp:420});
 await p.reload();
 await p.click("#career");
 for(const tab of ["任务","熟练度","成就","战绩","赛季","背包"])await p.click("[data-tab="+tab+"]");
 for(const key of ["skin","frame","gloves","intro","pose"])await p.click("[data-wear="+key+"]");
 await p.reload();await p.click("#career");await p.click("[data-tab=背包]");
 assert.equal(await p.locator("[data-wear]").filter({hasText:"已装备"}).count(),5);
 await p.click("#panel .close");await p.click("[data-mode=ai]");await p.click("#begin");await p.waitForSelector(".starFrame");
 assert.deepEqual(errors,[]);console.log("Inventory, refresh and equipped frame verified");
}finally{await b.close()}
