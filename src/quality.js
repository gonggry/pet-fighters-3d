// 画质降档策略的纯函数，便于在 Node 里单测；world.js 只负责把结果应用到 WebGLRenderer。
// 目标：中低端机持续低于 ~36fps 时，先关阴影，再逐级降低渲染像素比（允许低于物理分辨率）。
export const MAX_PIXELS = 2450000;
export const MIN_QUALITY = 0.6;
export const MIN_RATIO = 0.45;
export const SLOW_FRAME = 0.028;
export const Q_WINDOW = 100;
export const SLOW_BUDGET = 54;

// 原生上限：物理 dpr、不超过 2、总像素预算；quality>1 不放大，quality<1 才真正降分辨率。
export function pixelRatio(deviceDpr, width, height, quality = 1) {
  const native = Math.min(
    Number(deviceDpr) || 1,
    2,
    Math.sqrt(MAX_PIXELS / Math.max(1, width * height)),
  );
  return Math.max(MIN_RATIO, native * Math.min(1, quality));
}

// 每 Q_WINDOW 帧结算一次：窗口内慢帧超过 SLOW_BUDGET 就降一档并钳在 MIN_QUALITY。
export function nextQuality(quality, slowFrames, frames) {
  if (frames < Q_WINDOW) return quality;
  if (slowFrames <= SLOW_BUDGET) return quality;
  return Math.max(MIN_QUALITY, +(quality - 0.2).toFixed(2));
}

// 宽屏且 quality>1 才开阴影；降到 1 及以下即关闭，把阴影开销让给帧率。
export function shadowsEnabled(width, quality) {
  return width > 760 && quality > 1;
}
