import { createHash } from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { once } from "node:events";
import { arena, webBundle } from "../server.mjs";
import { matchLinkNotice } from "../src/match-link-ui.js";
import { K, step, training } from "../src/game.js";
import { jumpSession, readJump, jumpAllowed } from "../src/jump-practice.js";
import { guardTimingCue } from "../src/guard-timing.js";
import { setPace } from "../src/practice.js";

test("每次起跳落地站稳只计一次，切换飞弹训练后只显示防御提示", () => {
  const g = training([0, 1]);
  const session = jumpSession(g);
  for (let i = 1; i <= 3; i++) {
    for (let frame = 0; frame < 90; frame++) {
      step(g, [frame === 0 ? K.jump : 0, 0]);
      readJump(session, g);
      assert.equal(readJump(session, g), false);
    }
    assert.equal(session.n, i);
  }
  assert.equal(session.phase, "done");
  assert.equal(guardTimingCue(g), null);
  setPace(g, 1);
  const before = structuredClone(g);
  assert.equal(jumpAllowed(g), false);
  assert.ok(guardTimingCue(g));
  assert.deepEqual(g, before);
});

test("联机计时过期时不宣告胜负，恢复、离线和结算清除提示", () => {
  const state = { active: true, onlineMatch: true, phase: "fight",
    status: "等待同步", ageMs: 900, remainingTicks: 600 };
  assert.equal(matchLinkNotice(state).pending, true);
  assert.match(matchLinkNotice({ ...state, remainingTicks: 10 }).note, /结果待确认/);
  for (const patch of [{ ageMs: 5 }, { onlineMatch: false }, { done: true }, { terminal: true }])
    assert.equal(matchLinkNotice({ ...state, ...patch }).pending, false);
});

test("native-only build does not serve a remnant of the optional embedded observer", async t => {
  const html = readFileSync(new URL("../dist/index.html", import.meta.url));
  const { observer, home } = webBundle(html);
  assert.equal(observer, null);
  assert.ok(!home.includes("data-observer-src="));
  const server = arena();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.closeAllConnections(); server.close(); });
  const origin = "http://127.0.0.1:" + server.address().port;
  const legacyGzip = readFileSync(new URL("../src/art/lulu-observer.glb.gz", import.meta.url));
  const sha = createHash("sha256").update(legacyGzip).digest("hex");
  const res = await fetch(origin + "/assets/lulu-observer-" + sha + ".glb.gz");
  assert.equal(res.status, 404);
});
