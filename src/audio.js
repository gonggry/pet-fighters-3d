let ctx,
  master,
  idx = 0,
  enabled = true;
function tone(a, b, d, v = 0.08, type = "sine") {
  if (!ctx || !enabled) return;
  const t = ctx.currentTime,
    o = ctx.createOscillator(),
    gain = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(a, t);
  o.frequency.exponentialRampToValueAtTime(b, t + d);
  gain.gain.setValueAtTime(v, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(gain);
  gain.connect(master);
  o.start();
  o.stop(t + d);
}
export function unlock() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume();
    return;
  }
  if (!window.AudioContext) return;
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0.56;
  master.connect(ctx.destination);
  setInterval(() => {
    if (document.hidden || !enabled) return;
    const n = idx++ % 32,
      m = [
        0, 4, 7, 9, 12, 9, 7, 4, 2, 4, 7, 9, 7, 2, 0, 4, 5, 9, 12, 14, 16, 12,
        9, 7, 2, 7, 11, 9, 7, 4, 2, 7,
      ][n];
    const hz = 261.63 * 2 ** (m / 12);
    if (n % 8 !== 7) tone(hz, hz, 0.32, 0.049, "triangle");
    if (n % 2 === 0) {
      let base = [130.8, 110, 87.3, 98][n >> 3];
      tone(base, base, 0.45, 0.075);
      tone(151, 43, 0.17, 0.091);
    }
  }, 208);
}
export function toggle() {
  enabled = !enabled;
  if (master) master.gain.value = enabled ? 0.56 : 0;
  return enabled;
}
export function sound(k) {
  if (k === "hit" || k === "counter" || k === "break") {
    tone(216, 26, 0.212, 0.49, "triangle");
    tone(k === "break" ? 1800 : 447, 71, 0.108, 0.1, "sawtooth");
  } else if (k === "power" || k === "ko") {
    tone(84, 722, 0.6, 0.24, "triangle");
    tone(102, 24, 0.98, 0.31);
  } else if (k === "click") tone(573, 922, 0.126, 0.111);
  else if (k === "block") tone(1210, 421, 0.25, 0.125);
  else tone(344, 93, 0.182, 0.071, "triangle");
}
