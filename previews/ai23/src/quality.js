// 画质策略独立于 WebGL，world.js 只负责把结果应用到渲染器。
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

// 1.2 = 满分辨率 + 阴影，1 = 仅满分辨率，之后 0.8、0.6。
// 避免在效果完全相同的 1.5、1.3、1.1 三个档位间停留。
export function qualityGovernor() {
  let ceiling = 1, quality = 1;
  let frames = 0, slow = 0, late = 0, elapsed = 0;
  let stable = 0, probation = false, recovery = 4.5;

  function clearWindow() {
    frames = slow = late = elapsed = 0;
  }
  function reset() {
    clearWindow();
    stable = 0;
    probation = false;
    recovery = 4.5;
  }

  return {
    resize(width) {
      const full = quality === ceiling;
      ceiling = shadowsEnabled(width, 1.2) ? 1.2 : 1;
      quality = full ? ceiling : Math.min(ceiling, quality);
      reset();
      return quality;
    },
    sample(dt, phase, suspended = false) {
      // 大厅与图鉴始终按原生预算展示；暂停、结算及切回窗口不参与判定。
      if (!phase) {
        reset();
        return quality = ceiling;
      }
      if (phase !== "fight" || suspended || !(dt > 0 && dt < 0.25)) {
        clearWindow();
        stable = 0;
        return quality;
      }
      slow += dt > SLOW_FRAME;
      late += dt > 0.022;
      elapsed += dt;
      if (++frames < Q_WINDOW) return quality;

      const next = nextQuality(quality, slow, frames);
      // 每个窗口至少 95% 帧在 22ms 内才累计恢复时间。按秒而非帧，兼容 120Hz。
      stable = late <= Q_WINDOW * 0.05 ? stable + elapsed : 0;
      clearWindow();
      if (next < quality) {
        quality = next;
        // 试升档后马上又超载，延长下次试探间隔，避免在临界性能上来回跳档。
        if (probation) recovery = Math.min(36, 2 * recovery);
        probation = false;
      } else if (quality < ceiling && stable >= recovery) {
        quality = Math.min(ceiling, +(quality + 0.2).toFixed(2));
        stable = 0;
        probation = true;
      } else if (probation && stable >= 3) {
        probation = false;
        recovery = 4.5;
      }
      return quality;
    },
  };
}
