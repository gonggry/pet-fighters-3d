import { build } from "esbuild";
import { chromium } from "playwright-core";
import fs from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { relative } from "node:path";
import info from "../version.json" with { type: "json" };
// Fixed-step visual review, independent of the render rate. No server or accounts.
const baseline = "c7cdbb114f93813578af1ca38d6daa47b2e668b8";
const current = info.version.split("-").at(-1);
const previousSources = {
  name: "ai06",
  setup(build) {
    build.onLoad({ filter: /[\\/]src[\\/]/ }, ({ path }) => {
      const file = relative(process.cwd(), path).replaceAll("\\", "/");
      return {
        contents: execFileSync("git", ["show", baseline + ":" + file], {
          maxBuffer: 8388608,
        }),
        loader: file.endsWith(".webp") ? "dataurl" : "js",
      };
    });
  },
};
const timing = process.argv.includes("--timing");
const lengths = [123, 125, 116, 143];
async function render(which) {
  const out = ".qa/view-" + which;
  fs.mkdirSync(out, { recursive: true });
  const entry = `
import {world} from './src/world.js';
import {step,training,K} from './src/game.js';
const w=world(document.querySelector('canvas'));let g;
const cases=[
 [[3,2],0,4.4,f=>(f>=8 && f<73 ? K.right:0) | (f>=29 && f<87 ? K.hit:0)],
 [[6,5],2,6.1,f=>f<42 ? (f>=6 ? K.right:0) | (f===9 ? K.jump:0): f===49 ? K.dash : f===57 ? K.two:0],
 [[3,0],1,3.65,f=>f===12?K.super:0],
 [[2,7],0,4.75,f=>f===7 ? K.one : f>=60 && f<=89 ? K.right : f===90 ? K.two : 0],
];
window.render=(i,f,no)=>{
 const [ids,map,d,input]=cases[i];
 if(f===0){g=training(ids,map);g.p[0].x=-d/2;g.p[1].x=d/2;g.drill.block=i===3}
 step(g,[input(f),0]);
 w.draw(g,ids,map,1+no/60,()=>{},false,null,0,0);
 return [g.p[0].act,g.p[0].chain,g.p[0].len-g.p[0].left,g.p[1].hp,g.p[0].x,g.p[1].x,g.freeze,g.p[0].y,g.p[1].y,g.p[0].hp,g.p[1].act,g.serial];
};
`;
  const { outputFiles } = await build({
    stdin: { contents: entry, resolveDir: process.cwd() },
    plugins: which === "ai06" ? [previousSources] : [],
    loader: { ".webp": "dataurl" },
    bundle: true,
    minify: true,
    format: "iife",
    write: false,
  });
  const bundle = outputFiles[0].text;
  const b = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: [
      "--enable-unsafe-swiftshader",
      "--mute-audio",
      "--disable-background-networking",
    ],
  });
  try {
    const p = await b.newPage({ viewport: { width: 768, height: 432 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    await p.setContent(
      "<style>" +
        fs.readFileSync("src/style.css", "utf8") +
        ' body{margin:0} .ver{position:fixed;z-index:2;top:16px;left:20px;border-radius:9px;padding:6px 14px;background:#101935de;color:white;font:900 20px/1.4 "Microsoft YaHei",sans-serif;letter-spacing:1px}.ver b{color:#ffda5c;margin-right:10px}</style><body class="playing"><div id="land"></div><canvas id="view"></canvas><div class="ver"><b>' +
        which +
        "</b>" +
        (which === "ai06" ? "调整前" : "调整后") +
        "</div></body>",
    );
    await p.addScriptTag({ content: bundle });
    if (timing) {
      const info = await p.evaluate(async (sizes) => {
        const times = [],
          dispatch = [];
        let t = 0,
          last;
        for (let pass = 0; pass < 2; pass++)
          for (const [i, n] of sizes.entries())
            for (let f = 0; f < n; f++) {
              const stamp = await new Promise((r) =>
                requestAnimationFrame(() => r(performance.now())),
              );
              const start = performance.now();
              window.render(i, f, t++);
              if (pass === 1) {
                dispatch.push(performance.now() - start);
                times.push(stamp - last);
              }
              last = stamp;
            }
        const stats = (a) => {
          a.sort((x, y) => x - y);
          return {
            n: a.length,
            mean: +(a.reduce((sum, d) => sum + d, 0) / a.length).toFixed(2),
            p50: a[Math.floor(a.length * 0.5)].toFixed(2),
            p95: a[Math.floor(a.length * 0.95)].toFixed(2),
            over33: a.filter((d) => d > 33.5).length,
          };
        };
        const gl = document.querySelector("canvas").getContext("webgl2");
        const debug = gl.getExtension("WEBGL_debug_renderer_info");
        return {
          userAgent: navigator.userAgent,
          gpu: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : "",
          raf: stats(times),
          submit: stats(dispatch),
        };
      }, lengths);
      assert.deepEqual(errors, []);
      console.log(which, info);
      return;
    }
    let index = 0,
      rows = [];
    for (const [i, n] of lengths.entries()) {
      for (let f = 0; f < n; f++) {
        const value = await p.evaluate(
          ([i, f, no]) => window.render(i, f, no),
          [i, f, index],
        );
        rows.push([i, f, index, ...value]);
        if (f === 0) await p.waitForTimeout(200);
        await p.screenshot({
          path: out + "/" + String(index).padStart(4, "0") + ".jpg",
          type: "jpeg",
          quality: 94,
        });
        index++;
      }
      console.log(which, i, index);
    }
    assert.deepEqual(errors, []);
    fs.writeFileSync(out + "/rows.json", JSON.stringify(rows));
    return rows;
  } finally {
    await b.close();
  }
}
if (timing) {
  const order = ["ai06", current];
  if (process.argv.includes("--reverse")) order.reverse();
  for (const version of order) await render(version);
} else {
  const before = await render("ai06");
  const after = await render(current);
  assert.deepEqual(after, before);
  console.log(
    "Matched",
    after.length,
    "frame records for",
    current,
    "against ai06.",
  );
}
