import test from "node:test";
import assert from "node:assert/strict";
import { K, challenge, match, step, training } from "../src/game.js";
import { practiceHistory, readPractice } from "../src/practice-input.js";
import { setPace } from "../src/practice.js";
import { lessonGame } from "../src/lesson.js";

function session(id = 3, opponent = 2) {
  const g = training([id, opponent]), s = practiceHistory();
  readPractice(s, g);
  const frame = (mask = 0) => {
    step(g, [mask, 0]);
    readPractice(s, g);
    return s.result[0];
  };
  return { g, s, frame, hero: g.p[0], dummy: g.p[1] };
}

test("history ignores standard matches, trials and all lessons; never changes game state", () => {
  for (const g of [match([0, 1]), challenge("trial", [0, 1]),
    ...[0, 1, 2, 3, 4].map(i => lessonGame([0, 1], 0, i))]) {
    const s = practiceHistory();
    step(g, [K.jump, 0]);
    assert.equal(readPractice(s, g), false);
    assert.deepEqual(s, practiceHistory());
  }
  const g = training([0, 1]), s = practiceHistory();
  step(g, [K.right | K.hit, 0]);
  const before = structuredClone(g);
  readPractice(s, g);
  assert.deepEqual(g, before);
  assert.equal(readPractice(s, g), false);
  assert.deepEqual(s.inputs, [{ move: "right", tick: 1 }, { move: "hit", tick: 1 }]);
});

test("history captures received edges once, including a buffered tap after hit-stop", () => {
  const { g, s, frame } = session();
  g.freeze = 2;
  frame(K.hit | K.left);
  frame();
  assert.deepEqual(s.inputs, []);
  frame();
  assert.deepEqual(s.inputs, [{ move: "hit", tick: 3 }]);
  for (let i = 0; i < 22; i++) frame(K.hit);
  assert.equal(s.inputs.length, 1, "hold/autorepeat isn't a second input");
  for (const mask of [0, K.jump, K.jump | K.right, K.guard, K.dash, K.one, K.two, K.super])
    frame(mask);
  assert.deepEqual(s.inputs.map(e => e.move), ["right", "guard", "dash", "one", "two", "super"]);
});

test("only a completed, unconnected basic punch reports a whiff for each pet", () => {
  for (let id = 0; id < 8; id++) {
    const { hero, s, frame } = session(id, (id + 1) % 8);
    assert.equal(frame(K.hit), "ready");
    assert.equal(hero.act, "hit");
    for (let i = 0; i < 18 && hero.act === "hit"; i++) {
      frame();
      if (hero.act === "hit") assert.notEqual(s.result[0], "miss");
    }
    assert.equal(s.result[0], "miss");
    assert.match(s.result[2], /靠近/);
  }
});

test("real contact, shield absorption and guard break survive recovery as distinct feedback", () => {
  for (const outcome of ["hit", "block", "break"]) {
    const { g, s, hero, dummy, frame } = session();
    dummy.x = hero.x + 1.7;
    g.drill.block = outcome !== "hit";
    if (outcome === "break") dummy.shield = 2;
    frame(K.hit);
    for (let i = 0; i < 36; i++) frame();
    const e = g.fx.find(e => e.kind === outcome);
    assert.ok(e, outcome + " was resolved by the engine");
    assert.equal(s.result[0], outcome);
    if (outcome !== "block") assert.ok(s.result[1].includes(e.n));
    else assert.equal(s.result[1], "被格挡");
  }
});

test("a flying projectile is neither a whiff nor evidence that an overlapping punch connected", () => {
  const { g, s, hero, dummy, frame } = session();
  hero.x = -3;
  dummy.x = 3;
  frame(K.one);
  while (g.tick < 31) assert.equal(frame(), "ready");
  assert.ok(g.shots.length);
  frame(K.hit);
  assert.equal(hero.act, "hit");
  while (g.tick < 62 && !g.drill.shotHit) frame();
  assert.equal(g.drill.shotHit, g.tick);
  assert.equal(s.result[0], "hit");
  assert.equal(s.punch.contact, false);
  while (g.tick < 70) frame();
  assert.equal(s.result[0], "miss");
});

test("multi-hit specials are not judged as missed during startup or between contacts", () => {
  const { g, s, frame } = session();
  frame(K.super);
  for (let i = 0; i < 110; i++) assert.notEqual(frame(), "miss");
  assert.equal(g.drill.chain, 9);
  assert.equal(s.result[0], "hit");
});

test("projectile coaching follows resolved incoming events, not just the guard key", () => {
  for (const expected of ["hurt", "guard", "parry"]) {
    const { g, s, hero, frame } = session();
    setPace(g, 1);
    for (let i = 0; i < 9; i++) frame(expected === "guard" ? K.guard : 0);
    assert.equal(s.result[0], "ready");
    g.shots.push({ i: 1, x: hero.x + 1, y: 1.1, v: -.18 });
    assert.equal(frame(expected === "hurt" ? 0 : K.guard), expected);
    assert.equal(frame(), expected, "the same hit-stop cannot duplicate or change the result");
    setPace(g, 0);
    assert.equal(frame(), "ready");
  }
});
