import test from "node:test";
import assert from "node:assert/strict";
import {
  pixelRatio,
  nextQuality,
  qualityGovernor,
  shadowsEnabled,
  MIN_QUALITY,
  MIN_RATIO,
  MAX_PIXELS,
  Q_WINDOW,
  SLOW_BUDGET,
} from "../src/quality.js";

test("原生像素比受物理 dpr、2 倍与像素预算三重上限约束", () => {
  assert.equal(pixelRatio(1, 1280, 800, 1.5), 1, "桌面 dpr=1 不应被放大");
  assert.ok(pixelRatio(2, 1280, 800, 1.5) <= 2);
  const big = pixelRatio(2, 3000, 2000, 1.5);
  assert.ok(Math.abs(big - Math.sqrt(MAX_PIXELS / 6e6)) < 1e-9);
  assert.equal(pixelRatio(3, 400, 300, 1), 2, "物理 dpr 再高也封顶 2");
});

test("降档质量低于 1 时真正降低渲染分辨率，并有绝对下限", () => {
  const native = pixelRatio(1, 1280, 800, 1);
  const reduced = pixelRatio(1, 1280, 800, 0.6);
  assert.equal(native, 1);
  assert.equal(reduced, 0.6, "旧实现 min(devicePixelRatio, dpr) 永远到不了 1 以下");
  assert.ok(reduced < native);
  assert.equal(pixelRatio(1, 1280, 800, 0.01), MIN_RATIO);
  assert.ok(pixelRatio(2, 1280, 800, 0.6) < pixelRatio(2, 1280, 800, 0.8));
});

test("每 100 帧结算一次：慢帧超过预算降 0.2，不超过则保持，且不低于下限", () => {
  assert.equal(nextQuality(1.5, SLOW_BUDGET + 1, Q_WINDOW), 1.3);
  assert.equal(nextQuality(1.5, SLOW_BUDGET, Q_WINDOW), 1.5);
  assert.equal(nextQuality(1.5, 99, Q_WINDOW - 1), 1.5, "窗口未满不决策");
  assert.equal(nextQuality(0.7, 99, Q_WINDOW), MIN_QUALITY);
  assert.equal(nextQuality(MIN_QUALITY, 99, Q_WINDOW), MIN_QUALITY);
});

test("阴影只在宽屏且未降档到 1 及以下时开启", () => {
  assert.equal(shadowsEnabled(1280, 1.5), true);
  assert.equal(shadowsEnabled(1280, 1.3), true);
  assert.equal(shadowsEnabled(1280, 1), false);
  assert.equal(shadowsEnabled(1280, 0.8), false);
  assert.equal(shadowsEnabled(760, 1.5), false);
});

const feed = (q, count, hz = 30, phase = "fight", suspended = false) => {
  let result;
  for (let i = 0; i < count; i++) result = q.sample(1 / hz, phase, suspended);
  return result;
};

test("真实档位：横屏先关阴影、再降像素，窄屏首个窗口即可省像素", () => {
  const q = qualityGovernor();
  assert.equal(q.resize(844), 1.2);
  assert.equal(feed(q, Q_WINDOW), 1);
  assert.equal(feed(q, Q_WINDOW), 0.8);
  assert.equal(feed(q, 2 * Q_WINDOW), MIN_QUALITY);
  assert.equal(q.sample(1 / 60, null), 1.2, "离开战斗恢复图鉴和首页");
  assert.equal(q.resize(390), 1);
  assert.equal(feed(q, Q_WINDOW), 0.8);
  assert.equal(q.resize(844), 0.8, "旋屏不抹掉已测到的实际压力");
});

test("孤立长帧、暂停或切回前后台、结算限帧与旋屏不污染采样", () => {
  const q = qualityGovernor();
  q.resize(844);
  for (const pause of [
    () => q.sample(1 / 30, "fight", true),
    () => q.sample(0.25, "fight"),
    () => feed(q, Q_WINDOW, 30, "end"),
    () => q.resize(844),
  ]) {
    assert.equal(feed(q, Q_WINDOW - 1), 1.2);
    assert.equal(pause(), 1.2);
  }
  assert.equal(feed(q, SLOW_BUDGET), 1.2);
  assert.equal(feed(q, Q_WINDOW - SLOW_BUDGET, 60), 1.2);
});

test("持续稳定才逐档恢复，120Hz 不提前试探；回退后延长试探间隔", () => {
  const q = qualityGovernor();
  q.resize(844);
  assert.equal(feed(q, 2 * Q_WINDOW), 0.8);
  assert.equal(feed(q, 4 * Q_WINDOW, 40), 0.8, "只有 40 fps 不升档");
  assert.equal(feed(q, 5 * Q_WINDOW, 120), 0.8);
  assert.equal(feed(q, Q_WINDOW, 120), 1);
  assert.equal(feed(q, Q_WINDOW), 0.8, "试升失败");
  assert.equal(feed(q, 5 * Q_WINDOW, 60), 0.8);
  assert.equal(feed(q, Q_WINDOW, 60), 1);
  assert.equal(feed(q, 3 * Q_WINDOW, 60), 1.2);
  assert.equal(feed(q, 8 * Q_WINDOW, 60), 1.2);
});

test("升档需要连续的稳定窗口，窄屏恢复不引入隐形阴影档", () => {
  const q = qualityGovernor();
  q.resize(390);
  assert.equal(feed(q, Q_WINDOW), 0.8);
  assert.equal(feed(q, 2 * Q_WINDOW, 60), 0.8);
  feed(q, 6, 30);
  assert.equal(feed(q, Q_WINDOW - 6, 60), 0.8);
  assert.equal(feed(q, 2 * Q_WINDOW, 60), 0.8);
  assert.equal(feed(q, 4 * Q_WINDOW, 60), 1);
  assert.equal(feed(q, Q_WINDOW), 0.8);
});
