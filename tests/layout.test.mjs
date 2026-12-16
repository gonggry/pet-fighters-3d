import test from "node:test";
import assert from "node:assert/strict";
import { get, set, reset, normalize, DEFAULTS } from "../src/layout.js";

test("默认布局值完整", () => {
  assert.deepEqual({ ...DEFAULTS }, {
    scale: 1, leftX: 0, leftY: 0, rightX: 0, rightY: 0,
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
