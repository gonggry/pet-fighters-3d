import test from "node:test";
import assert from "node:assert/strict";
import { once, on } from "node:events";
import { request } from "node:http";
import { gunzipSync, brotliDecompressSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { WebSocket } from "ws";
import { arena, webBundle } from "../server.mjs";

const OFFLINE = readFileSync(new URL("../dist/index.html", import.meta.url));
const {home:DIST,assets} = webBundle(OFFLINE);

async function boot(t, options = {}) {
  const server = arena(options);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port;
  t.after(() => server.close());
  return { server, port };
}
function rawRequest(port, path, headers = {}, method = "GET") {
  return new Promise((resolve, reject) => {
    const req = request(
      { host: "127.0.0.1", port, path, method, headers },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () =>
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks),
          }),
        );
      },
    );
    req.on("error", reject);
    req.end();
  });
}
const json = (r) => JSON.parse(r.body.toString("utf8"));
async function socket(t, port) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/arena`);
  t.after(() => ws.terminate());
  const messages = on(ws, "message", {
    signal: AbortSignal.timeout(20000),
    close: ["close"],
  });
  t.after(() => messages.return());
  await once(ws, "open");
  return {
    ws,
    send: (o) => ws.send(JSON.stringify(o)),
    async until(check = () => true) {
      for (let i = 0; i < 700; i++) {
        const next = await messages.next();
        if (next.done) throw Error("socket closed while waiting");
        const m = JSON.parse(next.value[0]);
        if (check(m)) return m;
      }
      throw Error("no event");
    },
  };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function untilTrue(check, timeoutMs = 3000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const v = check();
    if (v) return v;
    await sleep(20);
  }
  throw Error("condition not met before timeout");
}

test("首页按 Accept-Encoding 返回 br/gzip，并带 ETag 可 304 复用", async (t) => {
  const { port } = await boot(t);
  const gz = await rawRequest(port, "/", { "accept-encoding": "gzip" });
  assert.equal(gz.status, 200);
  assert.equal(gz.headers["content-encoding"], "gzip");
  assert.equal(gz.headers.vary, "Accept-Encoding");
  assert.match(gz.headers["cache-control"], /must-revalidate/);
  assert.deepEqual(gunzipSync(gz.body), DIST);
  assert.ok(gz.body.length < DIST.length);

  const br = await rawRequest(port, "/", {
    "accept-encoding": "gzip, deflate, br",
  });
  assert.equal(br.headers["content-encoding"], "br");
  assert.deepEqual(brotliDecompressSync(br.body), DIST);
  assert.ok(br.body.length <= gz.body.length);

  const raw = await rawRequest(port, "/");
  assert.equal(raw.headers["content-encoding"], undefined);
  assert.deepEqual(raw.body, DIST);

  const cached = await rawRequest(port, "/index.html", {
    "accept-encoding": "br",
    "if-none-match": br.headers.etag,
  });
  assert.equal(cached.status, 304);
  assert.equal(cached.body.length, 0);

  const head = await rawRequest(
    port,
    "/",
    { "accept-encoding": "gzip" },
    "HEAD",
  );
  assert.equal(head.status, 200);
  assert.equal(+head.headers["content-length"], gz.body.length);
  assert.equal(head.body.length, 0);
});

test("运行指标端点默认隐藏，配置密钥后返回计数并随对局增长", async (t) => {
  const closed = await boot(t);
  assert.equal((await rawRequest(closed.port, "/api/stats")).status, 404);

  const { port } = await boot(t, { statsKey: "s3cret", gcMs: 50 });
  assert.equal((await rawRequest(port, "/api/stats")).status, 404);
  assert.equal((await rawRequest(port, "/api/stats?key=wrong")).status, 404);
  const before = json(
    await rawRequest(port, "/api/stats?key=s3cret"),
  );
  assert.equal(before.gauges.users, 0);
  assert.equal(before.matchesStarted, 0);
  assert.ok(before.html.brBytes < before.html.gzipBytes + 1);
  assert.ok(before.html.gzipBytes < before.html.rawBytes);
  assert.equal(before.config.statsProtected, true);

  assert.equal(
    (await rawRequest(port, "/", { "accept-encoding": "gzip" })).status,
    200,
  );
  const a = await socket(t, port),
    b = await socket(t, port);
  a.send({ id: 0, map: 0, mode: "create" });
  const { room } = await a.until();
  b.send({ id: 1, map: 1, mode: "join", code: room });
  await b.until((m) => m.g && m.i === 1);
  await sleep(400);

  const after = json(
    await rawRequest(port, "/api/stats", { "x-stats-key": "s3cret" }),
  );
  assert.equal(after.matchesStarted, 1);
  assert.equal(after.wsOpened, 2);
  assert.equal(after.gauges.matches, 1);
  assert.equal(after.gauges.users, 2);
  assert.ok(after.snapshots > 0 && after.snapshotBytes > 0);
  assert.equal(after.htmlServed, 1);
  assert.ok(after.htmlBytes > 0);
  assert.ok(after.ticks > 0);
  assert.ok(after.uptimeSec > 0);
  assert.ok(after.loop.maxLagMs >= 0);
  // 未配置密钥的实例即使带 key 也不暴露。
  const closedKey = await boot(t, { statsKey: "" });
  assert.equal(
    (await rawRequest(closedKey.port, "/api/stats?key=s3cret")).status,
    404,
  );
});

test("结构化日志记录对局开始，休闲 1v1 超时由电脑补位并记录事件", async (t) => {
  const entries = [];
  const { port } = await boot(t, {
    logger: (e) => entries.push(e),
    queueFillMs: 60,
    gcMs: 40,
  });
  const a = await socket(t, port),
    b = await socket(t, port);
  a.send({ id: 0, map: 0, mode: "create" });
  const { room } = await a.until();
  b.send({ id: 1, map: 2, mode: "join", code: room });
  await a.until((m) => m.g && m.g.p.length === 2);

  const solo = await socket(t, port);
  solo.send({ id: 3, map: 1, mode: "random" });
  const notice = await solo.until((m) => m.queue);
  assert.equal(notice.queue.size, 1);
  assert.equal(notice.queue.ranked, false);
  assert.equal(notice.queue.fillMs, 60);
  const filled = await solo.until((m) => m.g);
  assert.equal(filled.g.p.length, 2);
  assert.equal(filled.g.map, 1);
  assert.equal(filled.peers[1].bot, true);
  assert.equal(filled.peers[1].name, "电脑");

  const start = entries.find((e) => e.event === "match_start");
  assert.ok(start, "应记录 match_start");
  assert.equal(start.level, "info");
  assert.equal(start.seats, 2);
  assert.equal(start.map, 0);
  assert.match(start.ts, /^\d{4}-\d{2}-\d{2}T/);
  const botFill = await untilTrue(() =>
    entries.find((e) => e.event === "queue_bot_fill"),
  );
  assert.equal(botFill.size, 1);
  assert.equal(botFill.humans, 1);
  assert.equal(botFill.bots, 1);
  assert.ok(botFill.waitedMs >= 60);
  assert.ok(
    entries.every(
      (e) =>
        typeof e.ts === "string" &&
        ["debug", "info", "warn", "error"].includes(e.level),
    ),
  );
});

test("排位排队不补电脑，取消排队立即出队，休闲队列随后仍可补齐", async (t) => {
  const { port } = await boot(t, { queueFillMs: 60, gcMs: 30 });
  const ranked = await socket(t, port);
  ranked.send({ id: 2, map: 0, mode: "random", ranked: true });
  const notice = await ranked.until((m) => m.queue);
  assert.equal(notice.queue.ranked, true);
  assert.equal(notice.queue.fillMs, 0);
  let gotGame = false;
  const end = Date.now() + 320;
  while (Date.now() < end) {
    const m = await ranked.until((x) => x.g || x.queue);
    if (m.g) gotGame = true;
  }
  assert.equal(gotGame, false, "排位队列不得被电脑补位");

  ranked.send({ leave: true });
  await sleep(100);

  const casual = await socket(t, port);
  casual.send({ id: 5, map: 1, mode: "random" });
  const first = await casual.until((m) => m.queue && !m.g);
  assert.equal(first.queue.size, 1);
  const snap = await casual.until((m) => m.g);
  assert.equal(snap.g.p.length, 2);
  assert.equal(snap.g.map, 1);
  assert.equal(snap.peers[1].bot, true, "排队者已取消，不应匹配到旧玩家");
});

test("2v2 休闲排队超时补齐四人并均衡分队，两名真人分属两队", async (t) => {
  const { port } = await boot(t, { queueFillMs: 80, gcMs: 30 });
  const a = await socket(t, port),
    b = await socket(t, port);
  a.send({ id: 0, map: 2, mode: "random", size: 2 });
  const q1 = await a.until((m) => m.queue);
  assert.equal(q1.queue.size, 2);
  assert.equal(q1.queue.fillMs, 80);
  b.send({ id: 4, map: 0, mode: "random", size: 2 });
  const [sa, sb] = await Promise.all([
    a.until((m) => m.g),
    b.until((m) => m.g),
  ]);
  assert.equal(sa.g.p.length, 4);
  assert.deepEqual(sa.peers, sb.peers);
  assert.equal(sa.g.map, 2);
  assert.equal(sa.peers.filter((p) => p.bot).length, 2);
  assert.equal(sa.peers.filter((p) => !p.bot).length, 2);
  const humanSeats = sa.peers
    .map((p, i) => (p.bot ? -1 : i))
    .filter((i) => i >= 0);
  assert.deepEqual(humanSeats, [0, 2], "两名真人分别落在 A1 与 B1");
  assert.deepEqual([sa.i, sb.i].sort(), [0, 2]);
});

test("休闲 2v2 倒计时跟随队首，队首离开后按新队首重新计算", async t => {
  const { port } = await boot(t,{queueFillMs:5000,gcMs:40});
  const a = await socket(t,port), b = await socket(t,port);
  const msg = {mode:"random",size:2,map:0,id:1};
  a.send(msg);
  await a.until(m=>m.queue);
  await sleep(150);
  b.send(msg);
  const {queue} = await b.until(m=>m.waiting);
  assert.equal(queue.count,2);
  assert.equal(queue.waitedMs,0);
  assert.ok(queue.remainingMs < 4900);
  a.send({leave:true});
  const next = (await b.until(m=>m.queue?.count===1)).queue;
  assert.equal(next.remainingMs + next.waitedMs,5000);
});

test("新版快速对战有开赛时钟，单挑退出判负，组队退出由电脑接手", async t => {
  const {port} = await boot(t);
  for(const size of [1,2]) {
    const seats = [];
    for(let id=0; id<size*2;id++) {
      const u=await socket(t,port);
      seats.push(u);
      u.send({mode:"random", id, map:0, size, cinematic:true});
    }
    const seen=await seats[0].until(m=>m.g);
    assert.equal(seen.g.wait,240);
    seats.at(-1).send({leave:true});
    const next=await seats[0].until(m=>m.g?.forfeit || m.peers?.some(p=>p.bot));
    if(size===1) {
      assert.equal(next.g.winner,0);
      assert.equal(next.g.phase,"end");
    } else {
      assert.equal(next.g.p.length,4);
      assert.equal(next.peers.filter(p=>p.bot).length,1);
      assert.notEqual(next.g.phase,"end");
    }
    for(const seat of seats) seat.ws.close();
  }
});

test("在线页面按需请求所有场景的原始贴图，离线页自包含",async t=>{
 const {port}=await boot(t);
 assert.ok(assets.size>=6);
 assert.ok(DIST.length<OFFLINE.length/2);
 assert(!DIST.includes("data:image/webp;base64,"));
 for(const [path,bytes] of assets) {
   const res=await rawRequest(port,path+"?sharecode=test");
   assert.equal(res.headers["content-type"],"image/webp");
   assert.deepEqual(bytes,res.body);
   assert(OFFLINE.includes(bytes.toString("base64")));
 }
});
