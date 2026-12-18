// npm run build && node tests/practice-pace.mjs
// Real offline entry and keyboard events. Playwright controls the frame clock,
// not health, projectile positions, inputs or results. This is not an FPS test.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const entry = new URL("../dist/index.html", import.meta.url);
const digest = createHash("sha256").update(await readFile(entry)).digest("hex");
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }),
  headless: true, args: ["--enable-unsafe-swiftshader", "--disable-background-networking", "--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1040, height: 680 }, locale: "zh-CN" });
  const errors = [];
  p.setDefaultTimeout(16000);
  p.on("pageerror", e => errors.push(e.message));
  await p.route(/^https?:/, r => r.abort());
  await p.clock.install();
  await p.goto(entry.href);
  for (const s of ["#training", "#drills", '[data-pet="3"]', "#foe", '[data-pet="2"]',
    "#begin", "#pause", "#drillPace", "#pause"]) await p.click(s);
  assert.match(await p.innerText("#drillPace"), /定拍/);
  await p.clock.pauseAt(new Date(await p.evaluate(() => Date.now()) + 2000));
  const click = id => p.locator("#" + id).evaluate(el => el.click());
  const advance = ms => p.clock.fastForward(ms);
  console.log("Chrome", browser.version(), "dist", digest);
  for (const [kind, score] of [
    ["parry", "精准 1 · 格挡 0 · 受击 0"],
    ["guard", "精准 0 · 格挡 1 · 受击 0"],
    ["hurt", "精准 0 · 格挡 0 · 受击 1"],
  ]) {
    await advance(120); // Let one paused frame settle, then reset the simulation.
    await click("restart");
    if (kind === "guard") await p.keyboard.down("KeyL");
    // 团团's first shot reaches 绯绯 at tick 102. Advance to tick 99 in
    // steps below the game's 180 ms catch-up cap, then guard for the hit.
    for (let i = 0; i < 10; i++) await advance(166);
    if (kind === "parry") await p.keyboard.down("KeyL");
    await advance(140);
    if (kind !== "hurt") await p.keyboard.up("KeyL");
    assert.equal(await p.innerText("#tip"), score);
    assert.equal(await p.getAttribute("#practiceResult", "data-kind"), kind);
    const coach = await p.innerText("#practiceCoach");
    assert.ok(coach.trim());
    console.log(kind, score, coach);
    await click("pause");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
