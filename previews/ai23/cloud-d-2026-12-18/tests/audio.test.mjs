import test from "node:test";
import assert from "node:assert/strict";
import { arenaCues, playHazard } from "../src/arenaAudio.js";
import { K, match, step } from "../src/game.js";

function fight(map) {
  const g = match([0, 1], map, { mode: "items", hazard: true });
  g.phase = "fight";
  g.p[0].x = 0;
  g.p[1].x = 4.5;
  return g;
}

test("熔岩预警 / 喷发与实际战斗 tick 一致，观察快照不改回放", () => {
  const g = fight(5), cue = arenaCues(), events = [];
  const silent = structuredClone(g);
  for (let frame = 0; frame < 620; frame++) {
    step(g, [0, 0]);
    step(silent, [0, 0]);
    const note = cue(g);
    if (note) events.push([g.tick, note]);
    assert.equal(cue(g), null);
  }
  assert.deepEqual(events, [[145, "warning"], [210, "eruption"], [445, "warning"], [510, "eruption"]]);
  assert.deepEqual(g, silent);
});

test("掉帧跨过预警边界也只响一次，旧快照、结算、练习与无机关时不触发", () => {
  const cue = arenaCues(), g = fight(5);
  const at = tick => cue({ ...g, tick });
  assert.deepEqual([144, 148, 148, 142, 150, 216, 200, 221, 271].map(at),
    [null, "warning", null, null, null, "eruption", null, null, null]);
  for (const phase of ["round", "ready", "end"]) assert.equal(cue({ ...g, phase, tick: 445 }), null);
  assert.equal(cue({ ...g, tick: 145, drill: {} }), null);
  assert.equal(cue({ ...match([0, 1], 5), tick: 145, phase: "fight" }), null);
  assert.equal(cue(null), null);
  assert.equal(at(145), "warning");
  assert.equal(cue({ ...g, round: 2, tick: 145 }), "warning");
});

test("加速、双向阵风、增益和决胜聚光按有效窗口触发", () => {
  for (const [map, ticks, expected] of [
    [4, [149, 150, 239, 242, 243], ["boost", null, null, "boost", null]],
    [6, [19, 20, 48, 108, 142, 220, 261], [null, "east", null, null, "west", null, "east"]],
    [10, [89, 90, 359, 363, 388], ["buff", null, null, "buff", null]],
    [11, [2699, 2700, 2701, 2791], [null, null, "spotlight", null]],
  ]) {
    const g = fight(map), cue = arenaCues();
    assert.deepEqual(ticks.map(tick => cue({ ...g, tick, clock: 3600 - tick })), expected);
  }
});

test("冰面、弹跳、低重力、上升气流跟随角色真实接触，连续动作不连响", () => {
  for (const [map, input, expected] of [[3, K.right, "ice"], [7, K.jump, "bounce"],
    [8, K.jump, "lowgrav"], [9, K.jump, "updraft"]]) {
    const g = fight(map), cue = arenaCues(), heard = [];
    assert.equal(cue(g), null);
    for (let i = 0; i < 76; i++) {
      step(g, [i < 7 ? input : 0, 0]);
      const name = cue(g);
      if (name) heard.push(name);
    }
    assert.deepEqual(heard, [expected], "map " + map);
  }
});

test("四人同刻触发合并，随后新落地仍可发声，退场角色不会触发", () => {
  const g = fight(7), cue = arenaCues();
  g.p = Array.from({length: 4}, () => ({ hp: 100, bounced: true }));
  assert.equal(cue(g), "bounce");
  g.p[2].bounced = g.p[3].bounced = false;
  assert.equal(cue({ ...g, tick: 2 }), null);
  g.p[2].hp = 0;
  g.p[2].bounced = true;
  assert.equal(cue({ ...g, tick: 10 }), null);
  g.p[3].bounced = true;
  assert.equal(cue({ ...g, tick: 11 }), "bounce");
});

test("机关音色各异，单次发声最多三层且一秒内收尾", () => {
  const signatures = new Set();
  for (const cue of ["warning", "eruption", "boost", "east", "west", "buff", "spotlight",
    "ice", "bounce", "lowgrav", "updraft"]) {
    const sounds = [];
    const voice = kind => (...args) => {
      const [a, b, d, v] = args;
      assert.ok(a > 0 && b > 0 && d > .005 && v > 0 && v <= .25);
      assert.ok(d + (args[kind === "tone" ? 5 : 4] || 0) < 1);
      sounds.push([kind, ...args]);
    };
    playHazard(cue, voice("tone"), voice("noise"));
    assert.ok(sounds.length > 0 && sounds.length <= 3, cue);
    signatures.add(JSON.stringify(sounds));
  }
  assert.equal(signatures.size, 11);
});
