// node tests/match-draft.mjs — build the actual client in memory, with no server or external assets.
import { pets, stages } from "../src/game.js";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const read = path => readFileSync(path, "utf8");
const { outputFiles } = await build({
  entryPoints: ["src/boot.js"], write: false, bundle: true, minify: true,
  loader: { ".webp": "dataurl" }, target: "es2021", format: "iife",
});
const html = read("src/page.html")
  .replace("/*STYLE*/", () => read("src/style.css"))
  .replace("/*CONFIG*/", () => read("src/config.js"))
  .replace("/*GAME*/", () => outputFiles[0].text.replaceAll(/<\/script/gi, "<\\/script"));
const browser = await chromium.launch({
  channel: "chrome", headless: true,
  args: ["--enable-unsafe-swiftshader", "--disable-background-networking", "--mute-audio"],
});
const shots = ".qa/draft";
mkdirSync(shots, {recursive:true});
const errors = [];
async function load(hasTouch, width, height) {
  const page = await browser.newPage({hasTouch, viewport:{width, height}, reducedMotion:"reduce"});
  page.on("pageerror", e => {errors.push(e.message); console.error(e);});
  await page.route("**/*", route => route.request().url() === "http://localhost/"
    ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
  await page.goto("http://localhost/");
  await page.waitForSelector("#home:visible");
  return page;
}

const desktop = [1366,768];
const portrait = [390,844];
const compact = [320,568];
const landscape = [568,320];
const screens = [desktop, [1280,720], [1024,768], [768,1024], portrait, [375,667],
  compact, landscape, [667,375], [844,390]];
async function checkLayout(page, sizes, scene) {
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    const bad = await page.locator("#panel").evaluate(panel => {
      const issues = [];
      const rect = el => el.getBoundingClientRect();
      const overlaps = (a,b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      if (panel.scrollWidth > panel.clientWidth+1 || panel.scrollHeight > panel.clientHeight+1)
        issues.push(["scroll", panel.scrollWidth-panel.clientWidth, panel.scrollHeight-panel.clientHeight]);
      for (const el of panel.querySelectorAll("button, input")) {
        const r = rect(el);
        if (!el.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2)) ||
            r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight ||
            el.scrollWidth > el.clientWidth+1 || el.scrollHeight > el.clientHeight+1)
          issues.push(["clipped",el.id || el.textContent]);
      }
      if (panel.querySelector(".matchDraft")) {
        if (overlaps(rect(panel.querySelector("#stageName span")),rect(panel.querySelector("#nextMap"))))
          issues.push("stage badge over arrow");
        const title = document.createRange();
        title.selectNodeContents(panel.querySelector("h2"));
        const format = rect(panel.querySelector(".draftFormat"));
        if (overlaps(title.getBoundingClientRect(),format) ||
            overlaps(format,rect(panel.querySelector(".close")))) issues.push("header collision");
      }
      return issues;
    });
    assert.deepEqual(bad, [], scene + " " + width + "x" + height + " " + JSON.stringify(bad));
    if (width === 1366 || width === 390 || width === 320 || width === 568)
      await page.screenshot({ path:shots+"/"+scene+"-"+width+".jpg", quality:92 });
  }
}

const pick = (attr, i) => '[data-'+attr+'="'+i+'"]';
const fighter = i => pick("pet",i);
const focused = (p,selector) => p.locator(selector).evaluate(el => el === document.activeElement);
const names = p => p.locator(".spotlight strong, .draftSeats button").allTextContents();
const leave = async p => {
  await p.keyboard.press("Escape");
  await p.locator("#leave").click();
  await p.waitForSelector("#home:visible");
};

try {
  const p = await load(false,...desktop);
  const click = selector => p.locator(selector).click();
  const press = key => p.keyboard.press(key);
  await click("#guide");
  assert(await p.locator(".manualActions kbd").first().isVisible());
  await checkLayout(p,[desktop], "keyboard");
  await press("ArrowRight");
  assert(await p.locator(".manualActions svg").first().isVisible());
  await press("ArrowLeft");
  assert(await p.locator(".manualActions kbd").first().isVisible());
  await click("#manualEdit");
  await p.waitForSelector("#keyEditor:visible");
  await click("[data-bind=right]");
  await press("f");
  await click("[data-bind=one]");
  await press("p");
  await click("#editSave");
  await p.waitForSelector("#toast",{state:"hidden"});
  await click("#guide");
  assert.deepEqual(await p.locator(".manualActions kbd").allTextContents(),
    ["A","F","W","K","Esc","J","L","P","I","O"]);
  await press("Escape");
  assert(await focused(p,"#guide"));
  await click("#learn");
  assert.match(await p.textContent("#lessonText"), / F/);
  await press("Escape");
  assert.match(await p.textContent("#panel"), / F/);
  await click("#leave");
  await click("#galleryOpen");
  assert.deepEqual(await p.locator("#techs .moveList kbd").allTextContents(), ["P","I","O"]);
  await click("#galleryClose");
  await p.locator("[data-mode=ai]").focus();
  await press("Enter");
  assert(await focused(p,".draftGrid .pick"));
  assert.deepEqual(await p.locator(".draftMoves kbd").allTextContents(),["P","I","O"]);
  await p.locator("#begin").focus();
  await press("Tab");
  assert(await focused(p, "#panel .close"));
  await press("Shift+Tab");
  assert(await focused(p, "#begin"));
  await p.locator(".draftGrid .pick").focus();
  await press("End");
  await press("Enter");
  assert(await focused(p, fighter(7)));
  for (let i=0; i<pets.length; i++) {
    await click(fighter(i));
    assert.equal(await p.locator(".spotlight strong").textContent(), pets[i][0]);
    assert.deepEqual(await p.locator(".draftMoves b").allTextContents(),pets[i].slice(4,7));
  }
  await click(fighter(3));
  await click(pick("format",2));
  const before = await names(p);
  const enemyId = pets.findIndex(([name]) => name === before[2]);
  await click("#mate");
  await click(fighter(enemyId));
  assert.deepEqual(await names(p), [before[0],before[2],before[1],before[3]]);
  await click("#foe2");
  await press("Escape");
  assert(await focused(p,"#foe2"));
  await checkLayout(p, screens, "team");

  await p.setViewportSize({width:1366,height:768});
  await click("#stageName");
  assert.deepEqual(await p.locator(".stageGrid strong").allTextContents(), stages);
  await press("ArrowDown");
  await press("ArrowRight");
  await press("Enter");
  assert(await focused(p,"#stageName"));
  assert.equal(await p.locator("#stageName").getAttribute("data-map"),"5");
  await press("ArrowLeft");
  assert.equal(await p.locator("#stageName").getAttribute("data-map"),"4");
  await click("#stageName");
  await checkLayout(p, screens, "maps");
  await click(pick("map",11));
  await click("#nextMap");
  assert.equal(await p.locator("#stageName").getAttribute("data-map"),"0");
  await click("#previousMap");
  assert.equal(await p.locator("#stageName").getAttribute("data-map"),"11");
  assert.equal(await p.locator("#stageName small").count(),0);
  await p.setViewportSize({width:1366,height:768});
  const seats = await names(p);
  await click("#begin");
  await p.waitForSelector("#hud .name");
  assert.deepEqual(await p.locator("#hud .name").evaluateAll(els =>
    els.map(el => el.innerText.split(" · ")[1].slice(0,2))), seats);
  await leave(p);
  await p.close();

  const m = await load(true,...portrait);
  const tap = selector => m.locator(selector).tap();
  await tap("#guide");
  assert(await m.locator(".manualActions svg").first().isVisible());
  await checkLayout(m,[portrait,compact,landscape,[844,390]], "touch");
  await m.locator(".manualTabs button").last().tap();
  await checkLayout(m,[portrait,compact,landscape,[844,390]], "rules");
  await m.locator(".manualTabs button").nth(1).tap();
  await tap("#manualEdit");
  await m.waitForSelector("#editBar:visible");
  assert(await m.locator("#keyEditor").isHidden());
  await tap("#editCancel");
  await m.waitForSelector("#toast",{state:"hidden"});
  await tap("[data-mode=friend]");
  await m.fill("#code","083124");
  await tap(pick("format",2));
  await tap(fighter(0));
  await tap("#stageName");
  await tap(pick("map",10));
  await tap("#stageName");
  await tap("#panel .close");
  assert.equal(await m.inputValue("#code"),"083124");
  assert.equal(await m.locator("#stageName").getAttribute("data-map"),"10");
  assert(await m.locator(".draftMoves svg").first().isVisible());
  await checkLayout(m, [portrait,compact,landscape], "friend");
  await tap("#panel .close");
  await tap("#playMode");
  await tap("[data-play=brawl]");
  await tap("#playSolo");
  await tap("#stageName");
  assert.equal(await m.locator(".stageGrid small").count(),9);
  await tap(pick("map",5));
  assert.equal(await m.locator("#stageName small").textContent(),"熔岩");
  await tap("#foe2");
  await tap(fighter(7));
  assert.equal(new Set(await names(m)).size,4);
  assert.equal(await m.locator("#foe2").textContent(),pets[7][0]);
  await checkLayout(m, [portrait,compact,landscape,[844,390]], "brawl");
  await tap("#begin");
  await m.waitForSelector("#objective:not(:empty)");
  assert.equal(await m.locator("#hud .hp").count(),4);
  await leave(m);
  // Returning to drills from a special mode must never reopen that mode.
  await tap("#training");
  await tap("#drills");
  assert.equal(await m.locator("#begin").textContent(),"开始练习");
  await tap("#begin");
  await m.waitForFunction(() => document.querySelector("#timer small").textContent === "练习");
  assert.equal(await m.locator("#hud .hp").count(),2);
  await leave(m);
  await tap("#guide");
  await tap("#manualStart");
  await m.waitForSelector("#lesson:visible");
  assert.doesNotMatch(await m.textContent("#lessonText"), /[A-Z]/);
  await tap("#skipLesson");
  await m.waitForSelector("#home:visible");
  assert.deepEqual(errors,[]);
  console.log("Match draft passed: 8 fighters, 12 stages, seat swaps, keyboard, touch, 10 viewports, remapped keyboard labels, room preservation, team/brawl HUDs, practice and tutorial.");
} finally {
  await browser.close();
}
