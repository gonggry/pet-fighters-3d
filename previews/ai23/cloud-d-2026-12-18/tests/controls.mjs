// npm run build && node tests/controls.mjs [optional local entry.html]
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const entry = process.argv[2] ? pathToFileURL(process.argv[2]) : new URL("../dist/index.html", import.meta.url);
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath:process.env.CHROME_PATH } : { channel:"chrome" }),
  headless:true, args:["--disable-background-networking", "--enable-unsafe-swiftshader", "--mute-audio"],
});
const errors = [];
async function open(touch = false) {
  const p = await browser.newPage({
    viewport:touch ? {width:390,height:844} : {width:1366,height:768},
    hasTouch:touch, isMobile:touch, deviceScaleFactor:touch ? 2 : 1,
  });
  p.setDefaultTimeout(14000);
  p.on("pageerror", e => errors.push(e.message));
  await p.route(/^https?:/, route => route.abort());
  await p.goto(entry.href);
  await p.waitForSelector("#home:visible");
  return p;
}
async function pressed(page, ...actions) {
  const got = await page.locator(".pad button.pressed").evaluateAll(btns => btns.map(b=>b.dataset.action));
  assert.deepEqual(got.sort(),actions.sort());
}
async function keyboard() {
  const p = await open();
  const click = selector => p.click(selector);
  const assign = async (name,code) => {
    await click("[data-bind="+name+"]");
    await p.keyboard.press(code);
  };
  const key = name => p.locator("[data-bind="+name+"] kbd").textContent();
  await click("#padBtn"); await click("#editKeys");
  await assign("hit","KeyL");
  assert.equal(await key("hit"), "L");
  assert.equal(await key("guard"), "J");
  await assign("right","Digit9");
  await assign("one","ArrowLeft");
  assert.equal(await key("one"), "…", "reserved alias cannot replace a key");
  await p.keyboard.press("Escape");
  assert.equal(await key("one"), "U");
  await click("#editSave");
  await click("[data-mode=ai]");
  assert.equal(await p.locator("[data-level].pick").getAttribute("data-level"),"1",
    "opening settings must not switch the next match to training");
  await p.keyboard.press("Escape");
  await p.reload();
  await click("#padBtn"); await click("#editKeys");
  assert.equal(await key("hit"),"L");
  await click("#editReset");
  assert.equal(await key("hit"),"J");
  await click("#editCancel");
  await click("#learn");
  assert.match(await p.locator("#lessonText").innerText(), /9/);
  await click("#skipLesson");
  await click("#galleryOpen"); await click("#tryout");
  await p.keyboard.down("KeyL"); await pressed(p, "hit");
  await p.keyboard.up("KeyL"); await pressed(p);
  await p.keyboard.down("KeyJ"); await pressed(p, "guard");
  await p.keyboard.down("Digit9"); await p.keyboard.down("ArrowRight");
  await p.keyboard.up("Digit9"); await pressed(p, "right", "guard");
  await p.keyboard.down("Space"); await pressed(p, "jump", "right", "guard");
  await p.evaluate(() => dispatchEvent(new Event("blur")));
  await p.waitForSelector("#resume"); await pressed(p);
  for (const code of ["ArrowRight","Space","KeyJ"]) await p.keyboard.up(code);
  await click("#battlePads"); await click("#editKeys"); await click("#editReset"); await click("#editSave");
  await click("#resume"); await p.keyboard.down("KeyJ"); await pressed(p,"hit");
  await p.keyboard.up("KeyJ"); await pressed(p);
  await p.close();
  console.log("Keyboard remap, swap, escape, persistence, cancel, tutorial, aliases, focus loss and pause reset passed");
}
async function touchscreen() {
  const p = await open(true);
  await p.tap("#padBtn");
  const hitButton = p.locator(".pad [data-action=hit]");
  const before = await hitButton.boundingBox();
  const drag = async (locator, dx, dy) => {
    const {x,y,width,height} = await locator.boundingBox();
    await p.mouse.move(x+width/2, y+height/2);
    await p.mouse.down();
    await p.mouse.move(x+width/2+dx,y+height/2+dy);
    await p.mouse.up();
  };
  await drag(hitButton,-23,-25);
  await drag(hitButton.locator(".pad-handle"),8,6);
  const edited = await hitButton.boundingBox();
  assert.ok(edited.x < before.x-17 && edited.width > before.width+4);
  await p.tap("#editKeys");
  for (const [width,height] of [[390,844],[320,568],[568,320],[844,390],[390,844]]) {
    await p.setViewportSize({width,height});
    await p.waitForFunction(()=>document.querySelector("#keyEditor article").getAnimations().length===0);
    const obscured = await p.locator("#keyEditor button").evaluateAll(list => list.filter(b=>{
      const r = b.getBoundingClientRect();
      return r.height < 32 || r.width < 32 || b.scrollWidth > b.clientWidth+1 ||
        !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }).map(b=>b.innerText));
    assert.deepEqual(obscured,[],width+"x"+height+": "+obscured);
  }
  await p.tap("#editSave"); await p.tap("#galleryOpen"); await p.tap("#tryout");
  const saved = await hitButton.boundingBox();
  for (const prop of ["x","y","width","height"]) {
    assert.ok(Math.abs(saved[prop]-edited[prop]) < 3, "drag/scale mismatch after rotation: "+prop);
  }
  const cdp = await p.context().newCDPSession(p);
  const send = (type,...touchPoints) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints});
  await p.evaluate(()=>{
    const seen = [];
    window.held = () => seen.filter(([b,id])=>b.hasPointerCapture(id)).length;
    addEventListener("pointerdown",e=>{
      const button = e.target.closest(".pad button");
      if (button) seen.push([button,e.pointerId]);
    }, true);
  });
  const points = () => p.evaluate(()=>["right","hit"].map((name,i)=>{
    const r = document.querySelector(".pad [data-action="+name+"]").getBoundingClientRect();
    return {x:r.x+r.width/2,y:r.y+r.height/2,id:i+1};
  }));
  const [right, hit] = await points();
  await p.keyboard.down("KeyD");
  await send("touchStart",right,hit);
  await send("touchMove",{...right,y:right.y-64},hit);
  await p.waitForFunction(()=>document.querySelectorAll(".pad .pressed").length===3);
  await pressed(p,"right","jump","hit");
  await send("touchCancel"); await pressed(p,"right");
  await p.keyboard.up("KeyD"); await pressed(p);
  await send("touchStart",right,hit);
  assert.equal(await p.evaluate(()=>window.held()),2);
  await p.evaluate(()=>dispatchEvent(new Event("pagehide")));
  assert.equal(await p.evaluate(()=>window.held()),0);
  await pressed(p); await send("touchCancel");
  await send("touchStart",right,hit);
  await p.setViewportSize({width:844,height:390});
  await p.waitForFunction(()=>!window.held() && !document.querySelector(".pad .pressed"));
  await send("touchCancel");
  await send("touchStart",...(await points())); await pressed(p,"right","hit");
  await send("touchEnd"); await pressed(p);
  await cdp.detach();
  await p.close();
  console.log("Drag/scale persistence, touch hit areas, two-finger slide/jump, keyboard overlap, cancel, pagehide, rotation and fresh re-press passed");
}
try {
  await keyboard(); await touchscreen();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
