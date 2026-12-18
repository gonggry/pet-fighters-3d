// npm run build && node tests/ai22-training-ux.mjs
// Exercise the unmodified release entry, not an injected game state. Only loopback is allowed.
import assert from "node:assert/strict";
import { once } from "node:events";
import { createHash } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { arena } from "../server.mjs";

const file = new URL("../dist/index.html", import.meta.url);
const digest = async () => createHash("sha256").update(await readFile(file)).digest("hex");
const sha = await digest(), errors = [], shots = ".qa/ai22-training/";
await mkdir(shots,{ recursive:true });
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath:process.env.CHROME_PATH } : { channel:"chrome" }),
  headless:true, args:["--enable-unsafe-swiftshader","--disable-background-networking","--mute-audio"],
});
console.log("Release",sha,"|",process.platform,"| Chrome",browser.version(),"| emulated touch");
async function open(touch = false, url = file) {
  const page = await browser.newPage({
    viewport: touch ? {width:320,height:568} : {width:1366,height:768},
    hasTouch:touch, isMobile:touch, locale:"zh-CN",
  });
  page.setDefaultTimeout(20000);
  page.on("pageerror",e => errors.push(e.message));
  page.on("console",m => { if (m.type() === "error") errors.push(m.text()); });
  await page.route(/^https?:/,route => new URL(route.request().url()).origin === url.origin
    ? route.continue() : route.abort());
  await page.goto(url.href);
  await page.waitForSelector("#home:visible");
  return page;
}
const settle = p => p.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
const shot = (p,name) => p.screenshot({path:shots+name+".jpg",quality:92,scale:"css"});
const rows = "#practiceInputs li[data-move]";
const moves = p => p.locator(rows).evaluateAll(list => list.map(el => el.dataset.move));
const pressed = async (p,...wanted) => assert.deepEqual(
  await p.locator(".pad .pressed").evaluateAll(list => list.map(el=>el.dataset.action).sort()),wanted.sort());
async function result(p,kind){
  await p.waitForSelector('#practiceResult[data-kind="'+kind+'"]:visible');
  const coach = (await p.innerText("#practiceCoach")).trim();
  assert.ok(coach, "missing coach: "+kind);
  return coach;
}
async function latest(p,move) {
  await p.waitForFunction(({rows,move}) => [...document.querySelectorAll(rows)].at(-1)?.dataset.move === move,{rows,move});
  return p.locator(rows).last().innerText();
}
async function fresh(p) {
  await p.waitForSelector("#practiceLab:visible");
  await result(p,"ready");
  assert.deepEqual(await moves(p),[]);
  await pressed(p);
}
async function excluded(p,where){
  await settle(p);
  assert.equal(await p.locator("#practiceLab").isVisible(),false,where+" unexpectedly shows lab");
  assert.deepEqual(await moves(p),[],where+" captured inputs");
}
async function inspect(p,scene) {
  await settle(p);
  const report = await p.evaluate(() => {
    const rect = el => el.getBoundingClientRect();
    const visible = selector => [...document.querySelectorAll(selector)].filter(el=>rect(el).width && rect(el).height);
    const name = el => el.id || el.dataset.action || el.dataset.move || el.className;
    const issue = [], lab = document.querySelector("#practiceLab");
    const pads = visible("#controls button[data-action],#pause");
    const hud = visible("#hud .hp,#timer,#tip,#objective,#announce");
    const parts = visible("#practiceInputs li,#practiceResult,#practiceCoach");
    const all = [...pads,...hud,lab];
    for (const el of all.concat(parts)) {
      const r = rect(el);
      if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth+0.5 || r.bottom > innerHeight+0.5)
        issue.push(["offscreen",name(el)]);
      if (pads.includes(el) && !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
        issue.push(["obscured",name(el)]);
      if (parts.includes(el) && (el.scrollWidth > el.clientWidth+1 || el.scrollHeight > el.clientHeight+1))
        issue.push(["clipped",name(el)]);
    }
    for (const group of [all,parts]) for (const [i,el] of group.entries()) for (const other of group.slice(i+1)) {
      const a = rect(el), b = rect(other);
      const w = Math.min(a.right,b.right)-Math.max(a.left,b.left);
      const h = Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
      if (w>1 && h>1) issue.push(["overlap",name(el),name(other),Math.round(w),Math.round(h)]);
    }
    return {viewport:[innerWidth,innerHeight],pads:pads.length,hp:visible("#hud .hp").length,
      entries:visible("#practiceInputs li[data-move]").length,issue};
  });
  await shot(p,scene);
  assert.equal(report.pads,10);
  assert.equal(report.hp,2);
  assert.ok(report.entries > 0,scene+" missing input history");
  assert.deepEqual(report.issue,[],scene+" "+JSON.stringify(report));
  console.log(scene,report.viewport.join("×"),report.entries+" visible inputs, 9 actions + pause, no HUD collisions");
}
let firstHit;
async function keyboard() {
  const p = await open();
  const click = s=>p.click(s);
  await click("#padBtn"); await click("#editKeys");
  for (const [action,key] of [["hit","KeyL"],["right","Digit9"],["one","KeyP"]]) {
    await click("[data-bind="+action+"]"); await p.keyboard.press(key);
  }
  await excluded(p,"pad editor");
  await click("#editSave"); await p.reload();
  await click("#learn");
  assert.match(await p.innerText("#lessonText"), /9/);
  await p.keyboard.press("KeyL"); await excluded(p,"lesson");
  await click("#skipLesson");
  await click("[data-mode=ai]"); await click('[data-level="2"]'); await p.keyboard.press("Escape");
  await click("#training"); await click("#drills"); await click('[data-pet="0"]'); await click("#begin");
  await fresh(p);
  assert.equal(await p.getAttribute(".pad [data-action=hit]","aria-keyshortcuts"),"L");
  await p.keyboard.press("KeyL");
  assert.match(await latest(p,"hit"),/L/);
  const miss = await result(p,"miss");
  await p.keyboard.press("KeyP");
  assert.match(await latest(p,"one"),/P/);
  assert.notEqual(await result(p,"hit"),miss);
  firstHit = await p.innerText("#practiceResult");
  assert.match(firstHit,/11/,"噜噜 first ranged contact damage");
  await p.keyboard.down("KeyJ"); await pressed(p,"guard");
  assert.match(await latest(p,"guard"),/J/); await p.keyboard.up("KeyJ");
  await p.keyboard.down("Digit9"); await p.keyboard.down("Digit9"); await p.keyboard.down("ArrowRight");
  assert.match(await latest(p,"right"),/9/); await p.keyboard.up("Digit9"); await pressed(p,"right");
  const seen = ["hit","one","guard","right"];
  await inspect(p,"keyboard");
  assert.deepEqual(await moves(p),seen,"repeats and held aliases count once");
  await p.keyboard.press("Escape"); await p.waitForSelector("#resume");
  await pressed(p); await p.keyboard.up("ArrowRight"); await p.keyboard.press("KeyP");
  await click("#resume"); await settle(p); await pressed(p);
  assert.deepEqual(await moves(p),seen,"paused presses ignored, history retained");
  await click("#pause"); await click("#block"); await click("#pause"); await click("#restart");
  await fresh(p); await p.keyboard.press("KeyP"); await result(p,"block");
  await click("#pause"); await click("#leave"); await excluded(p,"lobby");
  await click("[data-mode=ai]");
  assert.equal(await p.getAttribute("[data-level].pick","data-level"),"2","practice replaced AI difficulty");
  await click("#begin");
  await p.waitForFunction(()=> !document.querySelector("#fight").hidden &&
    !document.querySelector("#announce").innerText && /^\d+$/.test(document.querySelector("#timer strong").innerText));
  await p.keyboard.press("KeyL"); await excluded(p,"regular AI");
  await click("#pause"); await click("#leave");
  await click("#adventure"); await click("[data-quest=trial]"); await click('[data-runpet="0"]'); await click("#goRun");
  await p.waitForSelector("#objective:not(:empty)"); await p.keyboard.press("KeyL"); await excluded(p,"combo trial");
  await click("#pause");
  assert.equal(await p.locator("#drillPace").isVisible(),false,"pace in combo trial");
  await p.close();
  console.log("Remap, miss → hit → block, hold/alias, pause, restart, prior difficulty and exclusions OK");
}
async function checkPause(p) {
  await p.waitForSelector("#drillPace");
  await p.waitForFunction(()=>document.querySelector("#panel").getAnimations().length===0);
  const bad = await p.locator("#panel button").evaluateAll(buttons => buttons.filter(b=>{
    const r = b.getBoundingClientRect();
    return r.width<32 || r.height<32 || r.x<0 || r.y<0 || r.right>innerWidth || r.bottom>innerHeight ||
      b.scrollWidth>b.clientWidth+1 || !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  }).map(b=>b.id || b.className));
  assert.deepEqual(bad,[],"practice menu must be tappable");
}
async function touch() {
  const p = await open(true), tap = s=>p.tap(s);
  const press = name=>tap(".pad [data-action="+name+"]");
  await tap("#galleryOpen"); await tap('#faces [data-model="0"]'); await tap("#tryout"); await fresh(p);
  const cdp = await p.context().newCDPSession(p);
  const send = (type,...touchPoints) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints});
  const points = () => p.evaluate(()=>["right","hit"].map((name,i)=>{
    const r = document.querySelector(".pad [data-action="+name+"]").getBoundingClientRect();
    return {x:r.x+r.width/2,y:r.y+r.height/2,id:i+1};
  }));
  for (const [width,height] of [[320,568],[568,320],[390,844],[844,390]]) {
    await p.setViewportSize({width,height}); await settle(p);
    await tap("#pause"); await checkPause(p); await tap("#restart"); await fresh(p);
    await press("hit"); assert.match(await latest(p,"hit"),/普攻/);
    await result(p,"miss");
    await press("one"); await result(p,"hit");
    assert.equal(await p.innerText("#practiceResult"),firstHit,"same character, same outcome on keyboard and touch");
    const [right,hit] = await points();
    await send("touchStart",right,hit); await pressed(p,"right","hit");
    await p.waitForFunction(selector=>document.querySelectorAll(selector).length===4,rows);
    assert.deepEqual((await moves(p)).slice(-2).sort(),["hit","right"]);
    await send("touchMove",{...right,y:right.y-64},hit);
    await latest(p,"jump"); await pressed(p,"right","hit","jump");
    await send("touchCancel"); await settle(p); await pressed(p);
    assert.equal((await moves(p)).length,5,"no repeated actions after two-finger cancel");
    for (const move of ["guard","left","dash","super","two","hit"]) {
      const r = await p.locator(".pad [data-action="+move+"]").boundingBox();
      await send("touchStart",{x:r.x+r.width/2,y:r.y+r.height/2,id:4});
      await latest(p,move); await send("touchEnd");
    }
    assert.deepEqual(await moves(p),["guard","left","dash","super","two","hit"]);
    const labels = await p.locator(rows).evaluateAll(list => list.map(li=>li.getAttribute("aria-label")));
    assert.ok(labels.slice(1).every(label=>/帧/.test(label)),"accessible input intervals");
    await inspect(p,"touch-"+width);
  }
  await send("touchStart",...await points()); await pressed(p,"right","hit");
  await p.setViewportSize({width:568,height:320}); await settle(p); await pressed(p);
  await send("touchCancel");
  await tap("#pause"); await tap("#restart"); await fresh(p);
  await tap("#pause"); await tap("#drillPace");
  await p.waitForFunction(()=>/受击\s*[1-9]/.test(document.querySelector("#tip").innerText));
  assert.deepEqual(await moves(p),[],"dummy's shots must not enter player history");
  // A tap released entirely during impact stop isn't a held guard; hold through the next volley.
  const guard = await p.locator(".pad [data-action=guard]").boundingBox();
  await send("touchStart",{x:guard.x+guard.width/2,y:guard.y+guard.height/2,id:3});
  await latest(p,"guard");
  await p.waitForFunction(()=>/格挡\s*[1-9]/.test(document.querySelector("#tip").innerText));
  await send("touchEnd"); await pressed(p);
  await inspect(p,"pace-568");
  await tap("#pause"); await tap("#restart"); await fresh(p);
  assert.match(await p.innerText("#tip"),/受击\s*0/);
  await tap("#pause"); assert.match(await p.innerText("#drillPace"),/定拍/);
  await tap("#drillPace"); await tap("#pause");
  assert.match(await p.innerText("#drillPace"),/变拍/);
  await tap("#block"); await tap("#pause");
  assert.match(await p.innerText("#drillPace"),/关/);
  await tap("#leave"); await excluded(p,"touch exit");
  await cdp.detach(); await p.close();
  console.log("Touch miss → hit, two-finger slide/cancel, history limit, rotation, dummy pace and reset OK");
}
async function loopback() {
  const server = arena({queueFillMs:0,rankKey:"",statsKey:""});
  const clients = [];
  try {
    server.listen(0,"127.0.0.1"); await once(server,"listening");
    const url = new URL("http://127.0.0.1:"+server.address().port+"/");
    for (const mobile of [false,true]) {
      const p = await open(mobile,url);
      clients.push(p);
      if (!mobile) {
        await p.click("#galleryOpen"); await p.click("#tryout");
        await p.keyboard.press("KeyJ"); await latest(p,"hit");
        await p.click("#pause"); await p.click("#leave");
        await excluded(p,"practice before matchmaking");
      }
      await p.click("[data-mode=random]"); await p.click("#begin");
    }
    for (const p of clients) {
      await p.waitForFunction(()=> !document.querySelector("#fight").hidden &&
        document.querySelector("#versus").hidden && !document.querySelector("#announce").innerText &&
        /^\d+$/.test(document.querySelector("#timer strong").innerText));
    }
    const [pc,phone] = clients;
    await pc.keyboard.down("KeyJ"); await pressed(pc,"hit");
    await phone.tap(".pad [data-action=guard]");
    await settle(phone); await pc.keyboard.up("KeyJ"); await pressed(pc);
    for (const p of clients) await excluded(p,"loopback match");
    const stats = server.arenaStats();
    assert.equal(stats.matchesStarted,1); assert.equal(stats.queueBots,0);
    console.log("Two loopback clients, one match, no bots; no practice HUD or input rows OK");
  } finally {
    await Promise.all(clients.map(p=>p.close()));
    server.close();
  }
}
try {
  await keyboard(); await touch(); await loopback();
  assert.deepEqual(errors,[]);
  assert.equal(await digest(),sha,"dist changed during test; rerun on the candidate");
  console.log("Training UX passed. Local screenshots:",shots);
} finally {
  await browser.close();
}
