import { chromium } from "playwright-core";
import { once } from "node:events";
import assert from "node:assert/strict";
import { arena } from "../server.mjs";

// Launch an isolated browser. The listen address stays inside IPv4 loopback.
// Use 127.0.0.2 to exercise the invitation UI, which hides QR on localhost.
const server = arena();
const errors = [];
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: "chrome" }),
  headless: true,
  args: [
    "--enable-unsafe-swiftshader",
    "--disable-background-networking",
    "--mute-audio",
  ],
});
const mobile = {
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
};
const tablet = await browser.newPage(mobile);
const pc = await browser.newPage({ viewport: { width: 1240, height: 740 } });
const errorsFrom = (page) =>
  page.on("pageerror", (e) => errors.push(e.message));
errorsFrom(tablet);
errorsFrom(pc);
const click = async (page, selector) =>
  page.locator(selector).click({ timeout: 10000 });
const waitFight = () =>
  !document.getElementById("fight").hidden &&
  !document.getElementById("announce").innerText;
try {
  await tablet.goto(new URL("../dist/index.html", import.meta.url).href);
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
  ]) {
    await tablet.setViewportSize({ width, height });
    const missed = await tablet.evaluate(async () => {
      await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(r)),
      );
      return [...document.querySelectorAll("#home button")]
        .filter((b) => {
          const r = b.getBoundingClientRect();
          return (
            r.left < 0 ||
            r.right > innerWidth ||
            r.top < 0 ||
            r.bottom > innerHeight ||
            document
              .elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
              ?.closest("button") !== b
          );
        })
        .map((b) => b.id || b.innerText);
    });
    assert.deepEqual(missed, [], width + " × " + height + " 大厅按键");
  }
  await click(tablet, "#padBtn");
  await tablet.locator("#padScale").fill("0.7");
  await click(tablet, "#padSave");
  await click(tablet, "#galleryOpen");
  for (const id of [0, 1, 2, 4, 5, 6, 7, 3]) {
    await click(tablet, '[data-model="' + id + '"]');
    assert.equal(
      await tablet.locator("#faces .pick").getAttribute("data-model"),
      String(id),
    );
  }
  await click(tablet, "#galleryClose");
  await click(tablet, "[data-mode=ai]");
  assert.equal(await tablet.locator("[data-pet]").count(), 8);
  await click(tablet, '[data-level="3"]');
  await click(tablet, '[data-map="1"]');
  await click(tablet, "#begin");
  await tablet.waitForFunction(
    () => document.querySelector("#timer small").textContent === "练习",
  );
  const hitArea = () =>
    tablet
      .locator('.pad button[aria-label="普攻"]')
      .evaluate((b) => b.getBoundingClientRect().width);
  const small = await hitArea();
  await tablet.keyboard.press("o");
  await tablet.waitForFunction(() =>
    document.querySelector("#tip").textContent.includes("9 连击 · 36 伤害"),
  );
  await click(tablet, "#pause");
  await click(tablet, "#block");
  await tablet.waitForFunction(
    () => document.querySelector("#tip").textContent === "陪练防御中",
  );
  const sizes = [
    [320, 568],
    [375, 667],
    [390, 844],
    [430, 932],
    [680, 680],
    [768, 1024],
    [1024, 768],
    [568, 320],
    [640, 320],
    [844, 390],
    [915, 412],
    [1280, 720],
    [1560, 720],
  ];
  for (const [width, height] of sizes) {
    await tablet.setViewportSize({ width, height });
    const actual = await tablet.evaluate(async () => {
      await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(r)),
      );
      return Array.from(
        document.querySelectorAll("#controls button,#pause"),
      ).filter((b) => {
        const r = b.getBoundingClientRect();
        return (
          r.width > 0 &&
          r.height > 0 &&
          r.left >= 0 &&
          r.top >= 0 &&
          r.bottom <= innerHeight &&
          r.right <= innerWidth &&
          document
            .elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
            ?.closest("button") === b
        );
      }).length;
    });
    assert.equal(actual, 10, width + " × " + height);
  }
  console.log("离线练习、九连击、防守切换、13 组尺寸的操作区通过");
  await tablet.setViewportSize(mobile.viewport);
  await click(tablet, "#pause");
  await click(tablet, "#leave");
  await click(tablet, "#padBtn");
  await tablet.locator("#padScale").fill("1.6");
  await click(tablet, "#padSave");
  await click(tablet, "#galleryOpen");
  await click(tablet, "#tryout");
  const large = await hitArea();
  assert(large > small + 7, "实体按键没有随设置变大");
  const input = await tablet.context().newCDPSession(tablet);
  const fingers = (type, ...touchPoints) =>
    input.send("Input.dispatchTouchEvent", { type, touchPoints });
  const [dir, fist] = await tablet.evaluate(() =>
    ["右", "普攻"].map((label, i) => {
      const r = document
        .querySelector('.pad button[aria-label="' + label + '"]')
        .getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, id: i + 1 };
    }),
  );
  await fingers("touchStart", dir, fist);
  await fingers("touchMove", { ...dir, y: dir.y - 64 }, fist);
  await tablet.waitForFunction(
    () => document.querySelectorAll(".pad .pressed").length === 3,
    null,
    { timeout: 3000 },
  );
  assert.deepEqual(
    await tablet
      .locator(".pad .pressed")
      .evaluateAll((bs) => bs.map((b) => b.dataset.label)),
    ["右", "跳跃", "普攻"],
  );
  await fingers("touchCancel");
  await tablet.waitForFunction(
    () => !document.querySelector(".pad .pressed"),
    null,
    { timeout: 3000 },
  );
  console.log(
    "三组大厅、按键缩放、双指上滑跳攻、触点取消通过",
    small.toFixed(1),
    large.toFixed(1),
  );
  server.listen(0, "127.0.0.2");
  await once(server, "listening");
  const url = "http://127.0.0.2:" + server.address().port + "/";
  await pc.addInitScript(() => {
    const Native = window.WebSocket;
    window.WebSocket = class extends Native {
      constructor(...args) {
        super(...args);
        window.activeWs = this;
        window.opens = (window.opens ?? 0) + 1;
        this.addEventListener("message", (event) => {
          const m = JSON.parse(event.data);
          if (!m.g) return;
          if (m.g.p[1].y > 0 && m.g.p[1].act === "hit" && m.g.p[1].prev === 22)
            window.triple = true;
          if (m.g.p[1].prev === 21) window.swapped = true;
        });
      }
    };
  });
  await pc.goto(url);
  await click(pc, "[data-mode=friend]");
  await click(pc, "#create");
  const code = await pc.locator("#roomNumber").textContent();
  const invite = await pc.locator("#shareURL").inputValue();
  assert.equal(invite, url + "#room=" + code);
  assert.equal(await pc.locator("#qr svg").count(), 1);
  await tablet.goto(invite);
  assert.equal(await tablet.locator("#code").inputValue(), code);
  await click(tablet, "#panel .close");
  await tablet.goto(invite);
  assert.equal(await tablet.locator("#code").inputValue(), code);
  await click(tablet, '[data-pet="6"]');
  await click(tablet, "#join");
  await Promise.all([
    pc.waitForFunction(waitFight),
    tablet.waitForFunction(waitFight),
  ]);
  assert.equal(
    await pc.locator(".hp.b .fighterIcon img").first().getAttribute("alt"),
    "水獭",
  );
  const cdp = await tablet.context().newCDPSession(tablet);
  const touch = (type, ...touchPoints) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  const [left, right, jump, , hit] = await tablet.evaluate(() =>
    [...document.querySelectorAll(".pad button")].map((b, i) => {
      const r = b.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: i + 1 };
    }),
  );
  await touch("touchStart", right, jump, hit);
  await pc.waitForFunction(() => window.triple, null, { timeout: 7000 });
  await touch("touchMove", { ...left, id: right.id }, jump, hit);
  await pc.waitForFunction(() => window.swapped, null, { timeout: 7000 });
  await touch("touchEnd");
  await tablet.setViewportSize({ width: 844, height: 390 });
  assert.equal(await tablet.locator(".pad .pressed").count(), 0);
  await pc.evaluate(() => window.activeWs.close());
  await pc.waitForFunction(
    () => window.opens >= 2 && window.activeWs.readyState === 1,
  );
  await pc.waitForFunction(() =>
    document.querySelector("#quality").textContent.includes("WS"),
  );
  await pc.keyboard.press("u");
  const damage = () =>
    parseInt(document.querySelector(".hp.b .life u").style.width) < 100;
  await Promise.all([
    pc.waitForFunction(damage),
    tablet.waitForFunction(damage),
  ]);
  const bars = () =>
    Array.from(document.querySelectorAll(".hp .life u"), (e) => e.style.width);
  assert.deepEqual(await pc.evaluate(bars), await tablet.evaluate(bars));
  console.log("双客户端邀请、三指跳攻、滑动、旋屏、断线重连、血量同步通过");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
