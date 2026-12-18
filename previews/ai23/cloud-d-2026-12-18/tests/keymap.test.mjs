import test from "node:test";
import assert from "node:assert/strict";
import { K } from "../src/game.js";
import { ACTIONS } from "../src/layout.js";
import { assignKey, codesFor, defaults, normalizeKeys } from "../src/keymap.js";

test("保留 9 个原键位，改字母或数字不影响方向键与空格", () => {
  assert.deepEqual(Object.keys(defaults), ACTIONS);
  const before = codesFor(defaults);
  assert.equal(before.KeyJ, K.hit);
  const draft = assignKey(defaults, "right", "Digit0").next;
  const after = codesFor(draft);
  assert.equal(after.KeyD, undefined);
  assert.equal(after.Digit0, K.right);
  assert.equal(after.ArrowRight, K.right);
  assert.equal(after.ArrowLeft, K.left);
  assert.equal(after.ArrowUp, K.jump);
  assert.equal(after.Space, K.jump);
  assert.equal(defaults.right, "D", "更改不污染原映射");
  assert.deepEqual(normalizeKeys(draft), draft);
});

test("冲突时互换而非覆盖，所有动作都保持可用", () => {
  for (const a of ACTIONS) for (const b of ACTIONS) {
    const { next, other } = assignKey(defaults, a, "Key" + defaults[b]);
    assert.equal(other, a === b ? undefined : b);
    assert.equal(next[a], defaults[b]);
    assert.equal(next[b], defaults[a]);
    assert.equal(new Set(Object.values(next)).size, 9);
    assert.deepEqual(assignKey(next, a, "Key" + defaults[a]).next, defaults);
  }
});

test("快捷键保留，残缺、重复或非法旧存档回退默认", () => {
  for (const code of ["Space", "Escape", "ArrowLeft", "F1", "Digit11", "Numpad0", "Keya"]) {
    assert.equal(assignKey(defaults, "hit", code), null);
  }
  assert.equal(assignKey(defaults, "unknown", "KeyN"), null);
  for (const value of [null, {}, {hit:"F"}, {...defaults, hit:"L"}, {...defaults, guard:"<"}, {...defaults, one:2}]) {
    assert.deepEqual(normalizeKeys(value), defaults);
  }
});
