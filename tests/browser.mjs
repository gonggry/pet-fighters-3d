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
  // 微信长按：操作区不可选中文字，selectstart 被全局拦截
  const selectable = await tablet.evaluate(() => {
    const style = getComputedStyle(document.querySelector("#home nav button"));
    const ev = new Event("selectstart", { cancelable: true, bubbles: true });
    document.querySelector("#home").dispatchEvent(ev);
    return [style.userSelect || style.webkitUserSelect, ev.defaultPrevented];
  });
  assert.equal(selectable[0], "none");
  assert.equal(selectable[1], true);
  // 游客身份与验证码绑定面板（不真正发送验证码）
  await click(tablet, "#identityOpen");
  assert.match(
    await tablet.locator("#panel .idTip").first().innerText(),
    /#[A-Z0-9]{4}/,
  );
  await click(tablet, "#panel .close");
  await click(tablet, "#accountBtn");
  await tablet.waitForSelector("#otpTarget");
  await click(tablet, "#otpSend");
  assert.match(
    await tablet.locator("#otpMsg").innerText(),
    /11 位手机号/,
  );
  await click(tablet, '[data-login="email"]');
  assert.match(
    await tablet.locator("#otpTarget").getAttribute("placeholder"),
    /邮箱地址/,
  );
  await tablet.locator("#otpTarget").fill("bad");
  await click(tablet, "#otpSend");
  assert.match(await tablet.locator("#otpMsg").innerText(), /邮箱地址/);
  await click(tablet, "#panel .close");
  // 直接拖动 / 缩放按键：改位置与大小后保存，再进入练习验证实际尺寸变大
  await click(tablet, "#padBtn");
  await tablet.waitForSelector("#editBar:not([hidden])");
  const hitBtn = tablet.locator('.pad button[aria-label="普攻"]');
  const before = await hitBtn.evaluate((b) => {
    const r = b.getBoundingClientRect();
    return {
      w: r.width,
      x: r.left + r.width / 2,
      y: r.top + r.height / 2,
    };
  });
  await tablet.mouse.move(before.x, before.y);
  await tablet.mouse.down();
  await tablet.mouse.move(before.x - 32, before.y - 26, { steps: 6 });
  await tablet.mouse.up();
  const handle = tablet.locator(
    '.pad button[aria-label="普攻"] .pad-handle',
  );
  const hb = await handle.boundingBox();
  const center = await hitBtn.evaluate((b) => {
    const r = b.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  assert(hb && hb.width >= 14, "缩放角标不可见");
  await tablet.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await tablet.mouse.down();
  await tablet.mouse.move(hb.x + hb.width / 2 + 28, hb.y + hb.height / 2 + 22, {
    steps: 6,
  });
  await tablet.mouse.up();
  await click(tablet, "#editSave");
  await tablet.waitForSelector("#editBar", { state: "hidden" });
  const savedLayout = await tablet.evaluate(() =>
    JSON.parse(localStorage.getItem("petPadLayout")),
  );
  assert(savedLayout.keys?.hit, "按键拖拽结果没有保存");
  assert(savedLayout.keys.hit.s > 1.04, "缩放角标没有改变按键大小");
  assert(
    savedLayout.keys.hit.x < -0.04 || savedLayout.keys.hit.y < -0.04,
    "拖动没有改变按键位置",
  );
  console.log("大厅三组视口、长按禁选、验证码表单校验、按键直拖与缩放保存通过");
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
  const large = await hitArea();
  assert(large > before.w * 1.04, "保存的缩放没有在实战中生效");
  // 从暂停菜单进入同一套直接编辑，恢复默认后再回归 13 组尺寸检查
  await click(tablet, "#pause");
  await click(tablet, "#battlePads");
  await tablet.waitForSelector("#editBar:not([hidden])");
  await click(tablet, "#editReset");
  await click(tablet, "#editSave");
  await tablet.waitForSelector("#resume");
  await click(tablet, "#resume");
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
  console.log("离线练习、缩放生效、九连击、防守切换、13 组尺寸的操作区通过");
  await tablet.setViewportSize(mobile.viewport);
  await click(tablet, "#pause");
  await click(tablet, "#leave");
  await click(tablet, "#padBtn");
  await tablet.waitForSelector("#editBar:not([hidden])");
  await click(tablet, "#editReset");
  await click(tablet, "#editSave");
  await click(tablet, "#galleryOpen");
  await click(tablet, "#tryout");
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
  console.log("按键恢复默认、双指上滑跳攻、触点取消通过");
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
  await pc.waitForFunction(() =>
    /^你 · .+#[A-Z0-9]{4} · /.test(
      document.querySelector(".hp.a .name")?.innerText || "",
    ),
  );
  assert.match(
    await pc.locator(".hp.a .name").innerText(),
    /^你 · .+#[A-Z0-9]{4} · /,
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
  console.log("双客户端 1v1 邀请、三指跳攻、滑动、旋屏、断线重连、血量同步通过");

  // 2v2 人机：真实选择赛制后出现队友/对手二按钮，开局 HUD 为四人两队
  const teamPage = await browser.newPage({
    viewport: { width: 1240, height: 740 },
  });
  errorsFrom(teamPage);
  await teamPage.goto(url);
  await click(teamPage, "[data-mode=ai]");
  await click(teamPage, '[data-format="2"]');
  assert.equal(await teamPage.locator("#mate").count(), 1);
  assert.equal(await teamPage.locator("#foe2").count(), 1);
  assert.equal(await teamPage.locator("[data-level]").count(), 3);
  await click(teamPage, "#begin");
  await teamPage.waitForFunction(waitFight, null, { timeout: 12000 });
  assert.equal(await teamPage.locator("#hud .hp").count(), 4);
  assert.equal(await teamPage.locator("#hud .team").count(), 2);
  assert.equal(await teamPage.locator("#hud .hp.b").count(), 2);
  await teamPage.waitForFunction(
    () =>
      document.querySelectorAll("#hud .name").length === 4 &&
      [...document.querySelectorAll("#hud .name")].every(
        (e) => e.innerText.length > 0,
      ),
  );
  const hudNames = await teamPage
    .locator("#hud .name")
    .allInnerTexts();
  assert.match(hudNames[0], /^你 · /);
  assert.match(hudNames[1], /^队友 · /);
  assert.match(hudNames[2], /^电脑 · /);
  assert.match(hudNames[3], /^电脑 · /);
  console.log("2v2 人机选角、四人两队 HUD 与队友标识通过");

  // 2v2 好友房：两名真人分在 A 队，空位电脑补位；手机端同步四人血量
  const host = await browser.newPage({
    viewport: { width: 1240, height: 740 },
  });
  const mate = await browser.newPage(mobile);
  errorsFrom(host);
  errorsFrom(mate);
  await host.goto(url);
  await click(host, "[data-mode=friend]");
  await click(host, '[data-format="2"]');
  await click(host, "#create");
  await host.waitForSelector("#roomNumber");
  assert.equal(await host.locator(".seat").count(), 4);
  assert.equal(await host.locator(".seat.filled").count(), 1);
  const invite2 = await host.locator("#shareURL").inputValue();
  assert.match(invite2, /#room=\d{6}$/);
  await host.screenshot({ path: ".qa/ai04-lobby-host.jpg", quality: 88 });
  await mate.goto(invite2);
  await click(mate, '[data-pet="6"]');
  await click(mate, "#join");
  await host.waitForFunction(
    () => document.querySelectorAll(".seat.filled").length === 2,
  );
  await mate.waitForFunction(
    () => document.querySelectorAll(".seat.filled").length === 2,
  );
  await host.screenshot({ path: ".qa/ai04-lobby-two.jpg", quality: 88 });
  await click(host, "#lobbyStart");
  await Promise.all([
    host.waitForFunction(waitFight, null, { timeout: 12000 }),
    mate.waitForFunction(waitFight, null, { timeout: 12000 }),
  ]);
  for (const page of [host, mate]) {
    assert.equal(await page.locator("#hud .hp").count(), 4);
    assert.equal(await page.locator("#hud .hp.b").count(), 2);
  }
  await host.waitForFunction(
    () =>
      document.querySelectorAll("#hud .name").length === 4 &&
      [...document.querySelectorAll("#hud .name")].every(
        (e) => e.innerText.length > 0,
      ),
  );
  await mate.waitForFunction(
    () =>
      document.querySelectorAll("#hud .name").length === 4 &&
      [...document.querySelectorAll("#hud .name")].every(
        (e) => e.innerText.length > 0,
      ),
  );
  const hostNames = await host.locator("#hud .name").allInnerTexts();
  const mateNames = await mate.locator("#hud .name").allInnerTexts();
  assert.match(hostNames[0], /^你 · .+#[A-Z0-9]{4} · /);
  assert.match(hostNames[1], /^队友 · .+#[A-Z0-9]{4} · /);
  assert.match(hostNames[2], /^电脑 · /);
  assert.match(mateNames[0], /^队友 · .+#[A-Z0-9]{4} · /);
  assert.match(mateNames[1], /^你 · .+#[A-Z0-9]{4} · /);
  await host.screenshot({ path: ".qa/ai04-fight-desktop.jpg", quality: 88 });
  await mate.screenshot({ path: ".qa/ai04-fight-mobile.jpg", quality: 88 });
  await host.keyboard.press("u");
  const anyHurt = () =>
    [...document.querySelectorAll("#hud .life u")].some(
      (e) => parseInt(e.style.width) < 100,
    );
  await Promise.all([
    host.waitForFunction(anyHurt, null, { timeout: 7000 }),
    mate.waitForFunction(anyHurt, null, { timeout: 7000 }),
  ]);
  const bars4 = () =>
    [...document.querySelectorAll("#hud .life u")].map((e) => e.style.width);
  assert.deepEqual(await host.evaluate(bars4), await mate.evaluate(bars4));
  console.log("2v2 好友房邀请、电脑补位、双人同队、手机四人血量同步通过");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
