import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { once } from "node:events";
import { arena, webBundle } from "../server.mjs";
import { observerBytes } from "../src/lulu-observer-bytes.js";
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

test("离线内嵌与本机 HTTP 按需模型一致，错误摘要禁止使用", async t => {
  const read = name => readFileSync(new URL("../" + name, import.meta.url));
  const model = read("src/art/lulu-observer.glb.gz");
  const html = read("dist/index.html");
  const { observer, home } = webBundle(html);
  assert.deepEqual(observer.bytes, model);
  assert.ok(html.includes(model.toString("base64")));
  assert.ok(!home.includes(model.toString("base64")));
  assert.ok(home.includes('data-observer-src=".' + observer.path + '"'));
  const server = arena();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const page = new URL("http://127.0.0.1:" + server.address().port);
  const dataset = { observerSrc: "." + observer.path, observerSha: observer.sha,
    observerBytes: String(model.length) };
  const bytes = await observerBytes({ dataset }, { page });
  assert.deepEqual(Buffer.from(bytes), model);
  const bad = async url => {
    const response = await fetch(url);
    const body = Buffer.from(await response.arrayBuffer());
    body[0] ^= 1;
    return { ok: true, headers: response.headers, url: response.url, body: new Response(body).body };
  };
  await assert.rejects(observerBytes({ dataset }, { page, fetchImpl: bad }), /integrity/);
});
