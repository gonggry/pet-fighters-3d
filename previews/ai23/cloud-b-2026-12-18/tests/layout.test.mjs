import test from "node:test";
import assert from "node:assert/strict";
import { get, set, reset, normalize, DEFAULTS } from "../src/layout.js";

test("默认布局值完整", () => {
  assert.deepEqual({ ...DEFAULTS }, {
    scale: 1, leftX: 0, leftY: 0, rightX: 0, rightY: 0, keys: {},
  });
});

test("normalize 钳制越界值并回退非法输入", () => {
  const n = normalize({ scale: 99, leftX: -999, leftY: "abc", rightX: 12, rightY: 3 });
  assert.equal(n.scale, 1.6);
  assert.equal(n.leftX, -40);
  assert.equal(n.leftY, 0);
  assert.equal(n.rightX, 12);
  assert.equal(n.rightY, 3);
  assert.deepEqual(normalize(null), { ...DEFAULTS });
});

test("设置后读取稳定，reset 恢复默认", () => {
  reset();
  const saved = set({ scale: 1.3, leftX: 10, leftY: -5, rightX: -8, rightY: 6 });
  assert.equal(saved.scale, 1.3);
  assert.deepEqual(get(), saved);
  assert.deepEqual(reset(), { ...DEFAULTS });
});

test("直接拖拽布局保存每个按键的偏移与缩放，并钳制越界值", () => {
  reset();
  const saved = set({ keys: { hit: { x: 99, y: -0.5, s: 9 }, left: { x: 0.25, y: 0.1, s: 1.3 }, jump: { x: 0, y: 0, s: 1 } } });
  assert.deepEqual(saved.keys.hit, { x: 4, y: -0.5, s: 1.8 });
  assert.deepEqual(saved.keys.left, { x: 0.25, y: 0.1, s: 1.3 });
  assert.equal(saved.keys.jump, undefined);
  assert.deepEqual(get().keys, saved.keys);
  assert.deepEqual(reset().keys, {});
});
