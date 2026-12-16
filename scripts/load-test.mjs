#!/usr/bin/env node
/**
 * 多对同时对战压测：启动 arena() 服务，模拟 N 场 WebSocket 客户端同时开打。
 * 支持 1v1（2 人）与 2v2（4 人好友房自动开局），并可在客户端侧注入延迟、抖动与丢包，
 * 用于在回环环境近似弱网。测量快照频率、输入确认耗时、事件循环间隔与推进帧数。
 *
 * 用法：
 *   node scripts/load-test.mjs --pairs=10 --seconds=12
 *   node scripts/load-test.mjs --pairs=6 --mode=2v2 --seconds=12
 *   node scripts/load-test.mjs --pairs=6 --delay=120 --jitter=40 --loss=0.03 --seconds=15
 * 仅本机回环 + 客户端侧扰动，不等价于真实公网；线上结果需另测。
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
const MODE = opt("mode", "1v1") === "2v2" ? "2v2" : "1v1";
const SEATS = MODE === "2v2" ? 4 : 2;
const DELAY = Math.max(0, Number(opt("delay", 0)));
const JITTER = Math.max(0, Number(opt("jitter", 0)));
const LOSS = Math.min(0.5, Math.max(0, Number(opt("loss", 0))));
const QUEUE_FILL_MS = Number(opt("queueFillMs", 20000));

const server = arena({ queueFillMs: QUEUE_FILL_MS });
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const url = `ws://127.0.0.1:${port}/arena`;

// 事件循环阻塞采样：每 10ms 记录一次实际间隔，超过 50ms 视为卡顿。
let lastTick = performance.now();
let maxGap = 0;
const watch = setInterval(() => {
  const now = performance.now();
  maxGap = Math.max(maxGap, now - lastTick);
  lastTick = now;
}, 10);

// 轻量链路：模拟出向输入延迟/丢包与入向快照延迟/丢包（仅扰动含 k 的输入与含 g 的快照）。
function link(impair) {
  const ws = new WebSocket(url);
  const handlers = { open: [], message: [], error: [], close: [] };
  const timers = new Set();
  const later = (fn) => {
    const ms = DELAY + Math.random() * JITTER;
    if (ms <= 0) return fn();
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };
  ws.on("open", () => handlers.open.forEach((f) => f()));
  ws.on("error", (e) => handlers.error.forEach((f) => f(e)));
  ws.on("close", () => handlers.close.forEach((f) => f()));
  ws.on("message", (raw) => {
    if (LOSS && raw.includes('"g"') && Math.random() < LOSS) return;
    later(() => handlers.message.forEach((f) => f(raw)));
  });
  return {
    on(ev, fn) {
      handlers[ev].push(fn);
      return this;
    },
    send(text) {
      if (LOSS && text.includes('"k"') && Math.random() < LOSS) return;
      later(() => {
        if (ws.readyState === 1) ws.send(text);
      });
    },
    close() {
      for (const id of timers) clearTimeout(id);
      timers.clear();
      try {
        ws.close();
      } catch {}
    },
  };
}

function scenario(idx) {
  return new Promise((resolve) => {
    const start = performance.now();
    const stat = { snaps: 0, lat: [], tick0: null, tick1: null, seats: 0 };
    const sent = new Map();
    let room = null;
    const clients = Array.from({ length: SEATS }, () => link());
    clients.forEach((c, i) => {
      c.on("error", () => {});
      let seq = 0;
      c.on("message", (raw) => {
        const d = JSON.parse(raw);
        if (i === 0 && d.room && !room) {
          room = d.room;
          clients
            .slice(1)
            .forEach((other, j) =>
              other.send(
                JSON.stringify({ id: j + 1, map: 0, mode: "join", code: room }),
              ),
            );
        }
        if (!d.g) return;
        stat.seats = Math.max(stat.seats, d.g.p.length);
        if (i === 0) {
          stat.snaps++;
          if (stat.tick0 === null) stat.tick0 = d.g.tick;
          stat.tick1 = d.g.tick;
          const now = performance.now();
          if (sent.has(d.ack)) {
            const since = sent.get(d.ack);
            if (since - start >= 500) stat.lat.push(now - since);
            for (const seq2 of sent.keys()) if (seq2 <= d.ack) sent.delete(seq2);
          }
          sent.set(stat.snaps, now);
          // Exercise collisions, blocks and hit-stop rather than holding both fighters against the walls.
          const strike = stat.snaps % 42 === 0 ? K.one : K.hit;
          c.send(
            JSON.stringify({ k: K.right | strike, seq: stat.snaps }),
          );
        } else {
          c.send(
            JSON.stringify({
              k: K.left | (d.g.tick % 90 < 32 ? K.guard : K.hit),
              seq: ++seq,
            }),
          );
        }
      });
    });
    let opened = 0;
    clients.forEach((c) =>
      c.on("open", () => {
        if (++opened < SEATS) return;
        clients[0].send(
          JSON.stringify({
            id: 0,
            map: 0,
            mode: "create",
            size: SEATS === 4 ? 2 : 1,
          }),
        );
      }),
    );
    setTimeout(() => {
      clients.forEach((c) => c.close());
      const hz = stat.snaps / SECONDS;
      const ticks = stat.tick1 - (stat.tick0 ?? 0);
      resolve({
        idx,
        hz,
        ticks,
        snaps: stat.snaps,
        seats: stat.seats,
        latency: stat.lat,
      });
    }, SECONDS * 1000);
  });
}

const results = await Promise.all(
  Array.from({ length: PAIRS }, (_, i) => scenario(i)),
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
  mode: MODE,
  seats: SEATS,
  impair: { delayMs: DELAY, jitterMs: JITTER, loss: LOSS },
  ackSamples: ack.length,
  inputAckP50Ms: percentile(0.5),
  inputAckP95Ms: percentile(0.95),
  inputAckMaxMs: percentile(1),
  matches: PAIRS,
  seconds: SECONDS,
  avgSnapshotHz: +avgHz.toFixed(1),
  minSnapshotHz: +minHz.toFixed(1),
  minTicks,
  maxEventLoopGapMs: +maxGap.toFixed(1),
};
console.log(JSON.stringify(summary, null, 2));
// 判定：每场都有输入确认样本、快照频率不低于目标 20Hz 的七成、事件循环最大阻塞 < 200ms、
// 对局有推进且每场都达到预期人数（1v1=2，2v2=4）。
const pass =
  results.every((r) => r.latency.length > 0) &&
  results.every((r) => r.seats === SEATS) &&
  minHz >= 14 &&
  maxGap < 200 &&
  minTicks > 0;
console.log("LOADTEST=" + (pass ? "PASS" : "FAIL"));
server.close();
