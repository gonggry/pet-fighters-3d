import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
} from "node:fs";
import { match, step, bot, K } from "../src/game.js";

// 确定性回归：固定种子生成输入计划或电脑决策，同一版本必须逐字节复现同一状态。
// 若战斗内核数值/时序被有意修改，测试会指出偏离基线的场景；确认后在仓库根执行
//   UPDATE_GOLDEN=1 node --test tests/replay.test.mjs
// 显式重写 tests/golden/replay.json 并在提交说明里写清原因。
const GOLDEN = new URL("./golden/replay.json", import.meta.url);

function lcg(seed) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// 分段保持的出招计划：长按方向与招式若干帧，再随机穿插单帧点按，覆盖连段/冲刺/防御/必杀。
const PRESS = [4, 8, 16, 32, 64, 128, 256];
function inputPlan(seats, seed, ticks) {
  const rnd = lcg(seed),
    hold = Array.from({ length: seats }, () => ({
      remain: 0,
      move: 0,
      action: 0,
    })),
    plan = [];
  for (let t = 0; t < ticks; t++) {
    const row = [];
    for (let i = 0; i < seats; i++) {
      const h = hold[i];
      if (h.remain-- <= 0) {
        h.remain = 8 + Math.floor(rnd() * 24);
        h.move = rnd() < 0.5 ? K.left : K.right;
        h.action = rnd() < 0.72 ? PRESS[Math.floor(rnd() * PRESS.length)] : 0;
        // 50% 概率带方向，保证走位靠近并发生碰撞、命中与破防。
        if (rnd() < 0.5) h.move = 0;
      }
      let mask = h.move | h.action;
      if (rnd() < 0.12) mask |= K.hit; // 单帧按下形成 tap
      if (rnd() < 0.05) mask &= ~(K.left | K.right);
      row.push(mask);
    }
    plan.push(row);
  }
  return plan;
}
function runInputs(ids, map, plan) {
  const g = match(ids, map);
  for (const row of plan) {
    if (g.phase === "end") break;
    step(g, row);
  }
  return g;
}
function runBots(ids, map, seed, ticks, levels) {
  const g = match(ids, map),
    rnds = ids.map((_, i) => lcg(seed + i * 7919)),
    mem = ids.map(() => ({}));
  for (let t = 0; t < ticks && g.phase !== "end"; t++)
    step(
      g,
      ids.map((_, i) => bot(g, levels[i], mem[i], rnds[i], i)),
    );
  return g;
}
const SCENARIOS = [
  {
    name: "1v1 水豚 vs 狐狸 · 脚本输入 1800 tick",
    kind: "input",
    ids: [0, 3],
    map: 0,
    seed: 20261216,
    ticks: 1800,
  },
  {
    name: "1v1 雪兔 vs 白虎 · 双满级电脑 1800 tick",
    kind: "bot",
    ids: [1, 7],
    map: 1,
    seed: 77,
    ticks: 1800,
    levels: [2, 2],
  },
  {
    name: "2v2 熊猫+橘猫 vs 雪兔+企鹅 · 脚本输入 1200 tick",
    kind: "input",
    ids: [2, 4, 1, 5],
    map: 2,
    seed: 424242,
    ticks: 1200,
  },
];
function run(s) {
  if (s.kind === "bot") return runBots(s.ids, s.map, s.seed, s.ticks, s.levels);
  return runInputs(s.ids, s.map, inputPlan(s.ids.length, s.seed, s.ticks));
}
const digest = (g) =>
  createHash("sha256").update(JSON.stringify(g)).digest("hex");
const summary = (g) => ({
  phase: g.phase,
  round: g.round,
  tick: g.tick,
  clock: g.clock,
  score: g.score,
  winner: g.winner,
  hp: g.p.map((p) => p.hp),
  sp: g.p.map((p) => +p.sp.toFixed(2)),
  x: g.p.map((p) => +p.x.toFixed(4)),
  shots: g.shots.length,
});

test("同种子输入计划与电脑决策逐字节复现，状态不含 NaN/undefined", () => {
  for (const s of SCENARIOS) {
    const a = run(s),
      b = run(s),
      ja = JSON.stringify(a);
    assert.equal(ja, JSON.stringify(b), s.name + " 两次运行不一致");
    assert.equal(digest(a), digest(b));
    assert.doesNotMatch(ja, /NaN|Infinity|undefined|null,"p"/);
    assert.equal(a.tick > 60, true, s.name + " 应推进若干模拟帧");
  }
});

test("golden 基线锁定战斗内核输出；改动内核须显式更新基线", () => {
  const update = process.env.UPDATE_GOLDEN === "1",
    base = existsSync(GOLDEN)
      ? JSON.parse(readFileSync(GOLDEN, "utf8"))
      : { scenarios: {} },
    next = {
      note: "由 tests/replay.test.mjs 维护的确定性基线；更新方式见该文件头注释。",
      scenarios: {},
    };
  for (const s of SCENARIOS) {
    const g = run(s),
      rec = {
        name: s.name,
        kind: s.kind,
        ids: s.ids,
        map: s.map,
        seed: s.seed,
        ticks: s.ticks,
        ...(s.levels ? { levels: s.levels } : {}),
        digest: digest(g),
        summary: summary(g),
      };
    next.scenarios[s.name] = rec;
    if (update) continue;
    const golden = base.scenarios?.[s.name];
    assert.ok(
      golden,
      `缺少基线「${s.name}」，执行 UPDATE_GOLDEN=1 node --test tests/replay.test.mjs 生成`,
    );
    assert.equal(
      rec.digest,
      golden.digest,
      `「${s.name}」状态摘要偏离基线；若为预期改动请显式更新 tests/golden/replay.json`,
    );
    assert.deepEqual(rec.summary, golden.summary);
  }
  if (update) {
    mkdirSync(new URL("./golden/", import.meta.url), { recursive: true });
    writeFileSync(GOLDEN, JSON.stringify(next, null, 2) + "\n");
  }
});
