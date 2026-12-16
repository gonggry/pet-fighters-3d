// node tests/gallery.mjs — isolated source build, no dist or game server required.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "esbuild";
import { chromium } from "playwright-core";

const read = path => readFileSync(path, "utf8");
const { outputFiles } = await build({
  entryPoints: ["src/boot.js"], write: false, bundle: true, minify: true,
  loader: { ".webp": "dataurl" }, target: "es2021", format: "iife",
  // Observe the live model only in this test build, not just the button state.
  plugins: [{
    name: "observe-gallery",
    setup(builder) {
      builder.onLoad({ filter: /[/\\]src[/\\]world\.js$/ }, ({ path }) => {
        const anchor = "a.root.rotation.y = preview ? preview.angle : 0;";
        const source = read(path);
        assert(source.includes(anchor), "Update the test observation point in world.js");
        return { contents: source.replace(anchor, anchor +
          "if (preview) window.galleryPose = [key, a.root.rotation.y, p.showAngle];") };
      });
    },
  }],
});
const html = read("src/page.html")
  .replace("/*STYLE*/", () => read("src/style.css"))
  .replace("/*CONFIG*/", () => read("src/config.js"))
  .replace("/*GAME*/", () => outputFiles[0].text.replaceAll(/<\/script/gi, "<\\/script"));
const browser = await chromium.launch({
  channel: "chrome", headless: true,
  args: ["--enable-unsafe-swiftshader", "--disable-background-networking", "--mute-audio"],
});
try {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 1024, height: 768 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/*", route => route.request().url() === "http://localhost/"
    ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
  await page.goto("http://localhost/");
  const buttons = page.locator("#rotateHint button");
  const selected = page.locator("#rotateHint [aria-pressed=true]");
  const labels = ["正面", "右侧", "背面", "左侧"];
  async function checkView(view, id) {
    assert.deepEqual(await selected.allTextContents(), [labels[view]]);
    await page.waitForFunction(([view, id]) => {
      const [model, yaw, offset] = window.galleryPose || [];
      return (id == null || model === id) && offset === 0 &&
        Math.abs(yaw - view * Math.PI / 2) < 1e-6;
    }, [view, id], { timeout: 5000 });
  }

  await page.locator("#galleryOpen").focus();
  await page.keyboard.press("Enter");
  await checkView(0);
  for (const [key, view] of [["ArrowLeft",3], ["ArrowRight",0], ["End",3], ["Home",0]]) {
    await page.keyboard.press(key);
    await checkView(view);
    assert(await buttons.nth(view).evaluate(el => el.matches(":focus")));
  }
  // The user can interrupt a transition and freely drag, then recover a preset.
  await buttons.nth(2).click();
  await page.mouse.move(270, 300);
  await page.mouse.down();
  await page.mouse.move(380, 300, { steps: 4 });
  await page.mouse.up();
  assert.equal(await selected.count(), 0);
  assert.match(await page.locator("#turntable").getAttribute("aria-label"), /自由视角/);
  await page.keyboard.press("Escape");
  assert(await page.locator("#galleryOpen").evaluate(el => el.matches(":focus")));

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator("#galleryOpen").tap();
  await checkView(0);
  for (const [width, height] of [[320,568], [375,667], [390,844], [768,1024],
                                 [1024,768], [844,390], [667,375], [568,320]]) {
    await page.setViewportSize({ width, height });
    const bar = await page.locator("#rotateHint").boundingBox();
    const card = await page.locator("#catalog").boundingBox();
    assert(bar.x >= 0 && bar.y >= 0 && bar.x + bar.width <= width &&
      bar.y + bar.height <= height && (bar.y + bar.height <= card.y || bar.x + bar.width <= card.x),
      JSON.stringify({ width, height, bar, card }));
    assert(await buttons.evaluateAll(els => els.every(el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return width >= 32 && height >= 28 && document.elementFromPoint(x + width/2, y + height/2) === el;
    })));
  }

  // Switching fighters preserves the back view. Check all 32 actual model rotations.
  await page.setViewportSize({ width: 390, height: 844 });
  await buttons.nth(2).tap();
  for (let id = 0; id < 8; id++) {
    await page.locator('[data-model="' + id + '"]').tap();
    await checkView(2, id);
    for (const view of [3, 0, 1, 2]) {
      await buttons.nth(view).tap();
      await checkView(view, id);
    }
  }
  await page.locator("#tryout").tap();
  await page.waitForSelector("#fight:not([hidden])");
  await page.keyboard.press("Escape");
  await page.locator("#leave").tap();

  await page.setViewportSize({ width: 568, height: 320 });
  for (const selector of ["#playMode", "[data-play=brawl]", "#playSolo"]) await page.locator(selector).tap();
  assert.deepEqual(await page.locator("#panel .row label").allTextContents(), ["难度","对手一","对手二","对手三"]);
  await page.locator("#begin").tap();
  await page.waitForSelector("#objective:not(:empty)");
  for (const [width, height] of [[568,320],[667,375],[844,390]]) {
    await page.setViewportSize({ width, height });
    const objective = await page.locator("#objective").boundingBox();
    const left = await page.locator("#hud .hp.a").last().boundingBox();
    const right = await page.locator("#hud .hp.b").last().boundingBox();
    assert(left.x + left.width < objective.x && right.x > objective.x + objective.width);
  }
  assert.deepEqual(errors, []);
  console.log("Gallery: 32 orientations, keyboard, pointer, touch, 8 viewports and practice passed; compact brawl HUD passed.");
} finally {
  await browser.close();
}
