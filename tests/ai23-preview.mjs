import { chromium } from "playwright-core";
import { once } from "node:events";
import assert from "node:assert/strict";
import { arena } from "../server.mjs";

const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }),
  headless: true,
  args: ["--enable-unsafe-swiftshader", "--disable-background-networking", "--mute-audio"],
});
const server = arena();
try {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const served = new URL("http://127.0.0.1:" + server.address().port);
  for (const url of [new URL("../dist/index.html", import.meta.url), served]) {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    const errors = [], models = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("request", req => {
      if (req.url().includes("/assets/lulu-observer-")) models.push(req.url());
    });
    const click = selector => page.locator(selector).click({ timeout: 15000 });
    await page.goto(url.href);
    for (const selector of ["#training", "#drills", '[data-pet="0"]', "#begin", "#pause"])
      await click(selector);
    assert.equal(models.length, 0, "training entry must not fetch the optional model");
    await click("#calToggle");
    await click("#calEnable");
    await page.waitForSelector('#calStatus[data-mode="active"]');
    assert.equal(models.length, url === served ? 1 : 0);
    await click("#pause");
    await click("#luluObsToggle");
    await page.waitForSelector('#luluObs[data-state="ready"]');
    assert.deepEqual(errors, []);
    console.log(url.protocol, "噜噜动作外观预览与动作观察通过", browser.version());
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
