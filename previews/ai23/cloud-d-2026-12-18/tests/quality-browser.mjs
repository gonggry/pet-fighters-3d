// node tests/quality-browser.mjs (run from project root, no dist or server required).
// --measure prints an older build's results without enforcing the new invariants.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { build } from "esbuild";

const { outputFiles } = await build({
  stdin: { resolveDir:process.cwd(), contents:`
    import { world } from "./src/world.js";
    import { match, step, bot } from "./src/game.js";
    import { loadCoats } from "./src/atelier.js";
    import a from "./src/art/roster-a.webp";
    import b from "./src/art/roster-b.webp";
    window.ready = loadCoats([a,b]).then(() => {
      const ids = [0, 1, 2, 3], ai = ids.map(() => ({}));
      const w = world(document.querySelector("canvas"));
      const g = match(ids, 0, {mode:"brawl"});
      g.phase = "fight"; g.wait = 0;
      let seed = 918, elapsed = 0;
      const rng = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 2**32);
      window.frame = (dt, gallery = false) => {
        if (!gallery) step(g, ai.map((s, i) => bot(g, 1, s, rng, i)));
        w.draw(gallery ? null : g, ids, 0, elapsed += dt, () => {}, false, gallery ? {angle:1.2} : null);
        return g.phase;
      };
    });
  `},
  loader:{ ".webp":"dataurl" }, bundle:true, write:false, minify:true,
});
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:"chrome"}),
  args:["--enable-unsafe-swiftshader", "--disable-background-networking", "--mute-audio"],
});
const portrait = { width:390, height:844 }, landscape = { width:844, height:390 };
const errors = [];
async function start(viewport) {
  const page = await browser.newPage({ viewport, isMobile:true, hasTouch:true, deviceScaleFactor:2 });
  await page.route(/^https?:/, route => route.abort());
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text().slice(0,300)); });
  await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><style>#land,canvas{position:absolute;inset:0;width:100%;height:100%;background-size:cover}</style><div id="land"></div><canvas></canvas>');
  await page.addScriptTag({content:outputFiles[0].text});
  await page.evaluate(() => window.ready);
  return page;
}
try {
  // Real rAF intervals, one fixed simulation tick per sample. Not GPU timings or phone results.
  const page = await start(portrait);
  await page.evaluate(() => {
    window.frame(1/60);
    window.changes = [];
    new MutationObserver(records => window.changes.push(...records.map(r => r.attributeName)))
      .observe(document.querySelector("canvas"), {attributes:true,attributeFilter:["width","height"]});
  });
  await page.setViewportSize(landscape);
  const live = await page.evaluate(async () => {
    const canvas = document.querySelector("canvas"), gl = canvas.getContext("webgl2");
    const gpu = gl.getExtension("WEBGL_debug_renderer_info");
    const raf = () => new Promise(requestAnimationFrame);
    for (let i=0;i<30;i++) { await raf(); window.frame(1/60); }
    const rotate = window.changes.splice(0);
    dispatchEvent(new Event("resize")); await raf();
    const redundant = window.changes.splice(0);
    const intervals = [];
    let t = await raf();
    for (let i=0;i<240;i++) {
      const next = await raf();
      intervals.push(next-t); window.frame((next-t)/1000); t=next;
    }
    intervals.sort((a,b)=>a-b);
    return {
      gpu:gpu && gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL), rotate, redundant,
      frame:[canvas.width, canvas.height], p95:+intervals[227].toFixed(1),
      over50:intervals.filter(t=>t>50).length, lost:gl.isContextLost(),
    };
  });
  await page.close();
  // Isolate deterministic overload from the live timing run. Each sample calls the actual renderer.
  const stress = await start(landscape);
  const replay = await stress.evaluate(() => {
    const canvas = document.querySelector("canvas"), gl = canvas.getContext("webgl2");
    const changes = new MutationObserver(()=>{});
    changes.observe(canvas, {attributes:true,attributeFilter:["width","height"]});
    // This renderer only binds an offscreen framebuffer for the sun shadow map.
    const bind = gl.bindFramebuffer.bind(gl), stages = [];
    let offscreen = false, firstShadow = false;
    gl.bindFramebuffer = (target,buffer) => {
      if (buffer) offscreen = true;
      return bind(target,buffer);
    };
    for (const [label, count, dt] of [["slow",500,1/30], ["fast",300,1/60], ["gallery",1,1/60]]) {
      for (let i=1;i<=count;i++) {
        offscreen = false;
        const phase = window.frame(dt,label==="gallery");
        if (label==="slow" && i===2) firstShadow = offscreen;
        if (i%100===0 || count===1) stages.push({
          label, i, phase, offscreen, buffer:[canvas.width,canvas.height], writes:changes.takeRecords().length,
        });
      }
    }
    return { stages, firstShadow, lost:gl.isContextLost() };
  });
  console.log(JSON.stringify({chrome:browser.version(), live, replay, errors}, null, 2));
  assert.deepEqual(errors, []);
  assert.equal(live.lost || replay.lost, false);
  if (!process.argv.includes("--measure")) {
    assert.deepEqual(live.rotate, ["width","height"]);
    assert.deepEqual(live.redundant, []);
    const s = replay.stages;
    assert.ok(s.every(p => p.phase === "fight" && p.writes <= 2));
    assert.ok(replay.firstShadow && !s[0].offscreen && s.at(-1).offscreen);
    assert.equal(s[0].writes, 0, "only shadows change at first slow window");
    assert.ok(s[1].buffer[0] < 1688, "second slow window must release pixels");
    assert.ok(s[7].buffer[0] > s[4].buffer[0], "sustained headroom restores detail");
    assert.deepEqual(s.at(-1).buffer,[1688,780], "gallery must not inherit combat blur");
  }
} finally {
  await browser.close();
}
