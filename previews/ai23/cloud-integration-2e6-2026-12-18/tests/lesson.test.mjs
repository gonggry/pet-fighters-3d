import test from "node:test";
import assert from "node:assert/strict";
import { lessons, lessonGame, passed } from "../src/lesson.js";
import { step, K, pets } from "../src/game.js";

test("八名角色都能完成五步教学，等待不会自动过关", () => {
  for (const hero of pets.keys())
    for (const [i, part] of lessons.entries()) {
      const g = lessonGame([hero, (hero + 1) % pets.length], 0, i);
      for (let n = 0; n < (part.key === "guard" ? 2200 : 100); n++) {
        step(g, [0, 0]);
        assert.ok(!passed(g, i));
      }
      let ok = false;
      for (let n = 0; n < 240; n++) {
        step(g, [K[part.key], 0]);
        if (passed(g, i)) {
          ok = true;
          break;
        }
      }
      assert.ok(ok, pets[hero][0] + " · " + part.text);
    }
});

test("空挥或打错招不能算命中，防御必须真的挡住来袭飞弹", () => {
  const g = lessonGame([0, 1], 0, 1);
  g.p[0].x = -5;
  for (let i = 0; i < 90; i++) {
    step(g, [K.hit, 0]);
    assert.ok(!passed(g, 1));
  }
  const block = lessonGame([0, 1], 0, 2);
  for (let i = 0; i < 40; i++) {
    step(block, [K.guard, 0]);
    assert.ok(!passed(block, 2));
  }
});
