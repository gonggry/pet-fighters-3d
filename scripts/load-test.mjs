#!/usr/bin/env node
/**
 * 多对同时对战压测：启动 arena() 服务，模拟 N 对 WebSocket 客户端同时开打，
 * 测量快照到达频率、输入发出到服务端快照确认的耗时及事件循环间隔。
 *
 * 用法：node scripts/load-test.mjs --pairs=10 --seconds=12
 * 输出各对快照频率的平均与最低值、确认耗时分布和模拟步数。仅本机回环，未计渲染与公网。
 */
import { arena } from "../server.mjs";
import WebSocket from "ws";
import { K } from "../src/game.js";

const argv = process.argv.slice(2);
const opt = (name, def) => {
  const hit = argv.find((x) => x.startsWith("--" + name + "="));
  return hit ? hit.slice(name.length + 3) : def;
};
const PAIRS = Math.max(1, Number(opt("pairs", 10)));
const SECONDS = Math.max(2, Number(opt("seconds", 12)));

const server = arena();
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;

// 事件循环阻塞采样：每 10ms 记录一次实际间隔，超过 50ms 视为卡顿。
let lastTick = performance.now();
let maxGap = 0;
const watch = setInterval(() => {
  const now = performance.now();
  maxGap = Math.max(maxGap, now - lastTick);
  lastTick = now;
}, 10);

function pair(idx) {
  return new Promise((resolve) => {
    const a = new WebSocket(`ws://127.0.0.1:${port}/arena`);
    const b = new WebSocket(`ws://127.0.0.1:${port}/arena`);
    // 连接失败也归入本对的统计，避免未捕获的 error 事件击穿整个压测进程。
    a.on("error", () => {});
    b.on("error", () => {});
    let open = 0,
      room = null;
    const sent = new Map();
    const start = performance.now();
    const stat = { snaps: 0, lat: [], tick0: null, tick1: null };
    const kick = () => {
      if (open < 2) return;
      a.send(JSON.stringify({ id: 0, map: 0, mode: "create" }));
    };
    a.on("open", () => {
      open++;
      kick();
    });
    b.on("open", () => {
      open++;
      kick();
    });
    a.on("message", (raw) => {
      const d = JSON.parse(raw);
      if (d.room && !room) {
        room = d.room;
        b.send(JSON.stringify({ id: 1, map: 0, mode: "join", code: room }));
      }
      if (d.g) {
        stat.snaps++;
        if (stat.tick0 === null) stat.tick0 = d.g.tick;
        stat.tick1 = d.g.tick;
        const now = performance.now();
        if (sent.has(d.ack)) {
          const since = sent.get(d.ack);
          if (since - start >= 500) stat.lat.push(now - since);
          for (const seq of sent.keys()) if (seq <= d.ack) sent.delete(seq);
        }
        sent.set(stat.snaps, now);
        // Exercise collisions, blocks and hit-stop rather than holding both fighters against the walls.
        const strike = stat.snaps % 42 === 0 ? K.one : K.hit;
        a.send(JSON.stringify({ k: K.right | strike, seq: stat.snaps }));
      }
    });
    b.on("message", (raw) => {
      const d = JSON.parse(raw);
      if (d.g)
        b.send(
          JSON.stringify({
            k: K.left | (d.g.tick % 90 < 32 ? K.guard : K.hit),
            seq: d.g.tick,
          }),
        );
    });
    setTimeout(() => {
      try {
        a.close();
      } catch {}
      try {
        b.close();
      } catch {}
      const hz = stat.snaps / SECONDS;
      const ticks = stat.tick1 - (stat.tick0 ?? 0);
      resolve({ idx, hz, ticks, snaps: stat.snaps, latency: stat.lat });
    }, SECONDS * 1000);
  });
}

const results = await Promise.all(
  Array.from({ length: PAIRS }, (_, i) => pair(i)),
);
clearInterval(watch);
const hz = results.map((r) => r.hz);
const avgHz = hz.reduce((a, b) => a + b, 0) / hz.length;
const minHz = Math.min(...hz);
const minTicks = Math.min(...results.map((r) => r.ticks));
const ack = results.flatMap((r) => r.latency).sort((a, b) => a - b);
const percentile = (q) =>
  ack.length ? +ack[Math.ceil(q * ack.length) - 1].toFixed(1) : null;
const summary = {
  ackSamples: ack.length,
  inputAckP50Ms: percentile(0.5),
  inputAckP95Ms: percentile(0.95),
  inputAckMaxMs: percentile(1),
  pairs: PAIRS,
  seconds: SECONDS,
  avgSnapshotHz: +avgHz.toFixed(1),
  minSnapshotHz: +minHz.toFixed(1),
  minTicks,
  maxEventLoopGapMs: +maxGap.toFixed(1),
};
console.log(JSON.stringify(summary, null, 2));
// 判定：快照频率不低于目标 20Hz 的七成、事件循环最大阻塞 < 200ms、对局有推进。
const pass =
  results.every((r) => r.latency.length > 0) &&
  minHz >= 14 &&
  maxGap < 200 &&
  minTicks > 0;
console.log("LOADTEST=" + (pass ? "PASS" : "FAIL"));
server.close();
