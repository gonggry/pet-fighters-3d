let ctx,
  master,
  air,
  timer,
  idx = 0;
export let enabled = true;
try {
  enabled = localStorage.getItem("paw.sound") !== "0";
} catch {}
function contour(o, d, v, delay = 0) {
  const start = ctx.currentTime + delay,
    g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(v, start + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, start + d);
  o.connect(g);
  g.connect(master);
  return start;
}
function tone(a, b, d, v = 0.08, type = "sine", delay = 0) {
  const o = ctx.createOscillator(),
    t = contour(o, d, v, delay);
  o.type = type;
  o.frequency.setValueAtTime(a, t);
  o.frequency.exponentialRampToValueAtTime(b, t + d);
  o.start(t);
  o.stop(t + d);
}
function noise(a, b, d, v, delay = 0) {
  const o = ctx.createBufferSource(),
    f = ctx.createBiquadFilter();
  o.buffer = air;
  f.type = "bandpass";
  f.Q.value = 0.85;
  o.connect(f);
  const t = contour(f, d, v, delay);
  f.frequency.setValueAtTime(a, t);
  f.frequency.exponentialRampToValueAtTime(b, t + d);
  o.start(t, Math.random() * 0.15);
  o.stop(t + d);
}
const chords = [
  [50, 57, 64, 69],
  [46, 53, 60, 65],
  [48, 55, 62, 67],
  [45, 52, 60, 64],
];
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
function music() {
  if (document.hidden || !enabled || ctx.state !== "running") return;
  const i = idx++ % 128,
    bar = i >> 4,
    beat = i % 16,
    ch = chords[[0, 1, 2, 3, 0, 1, 2, 2][bar]];
  if ([0, 3, 6, 10, 12].includes(beat)) {
    const bass = hz(ch[0] - 12 + (beat === 6 ? 7 : 0));
    tone(bass, bass, 0.46, 0.083, "triangle");
    if (beat !== 3) tone(128, 35, 0.21, 0.116);
  }
  if (beat % 4 === 2) noise(6800, 2300, 0.085, 0.058);
  if (beat % 8 === 4) {
    noise(2800, 370, 0.152, 0.133);
    tone(216, 119, 0.095, 0.048);
  }
  if (beat === 2 || beat === 11)
    for (let note of ch.slice(1))
      tone(hz(note), hz(note), 0.44, 0.022, "triangle");
  const phrase = (bar % 2 ? [2, 5, 8, 10, 15] : [0, 3, 6, 9, 12]).indexOf(beat);
  if (phrase !== -1) {
    const pitch = hz(
      ch[(bar % 2 ? [3, 2, 1, 2, 1] : [1, 2, 3, 2, 1])[phrase]] +
        (bar >= 4 ? 12 : 0),
    );
    tone(pitch, pitch, 0.43, 0.031, "triangle");
    tone(pitch * 2, pitch * 2, 0.13, 0.016);
    tone(pitch, pitch, 0.41, 0.012, "sine", 0.25);
  }
}
export function unlock() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return;
  }
  if (!window.AudioContext) return;
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = enabled ? 0.53 : 0;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -13;
  limiter.ratio.value = 5;
  master.connect(limiter);
  limiter.connect(ctx.destination);
  air = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = air.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  timer = setInterval(music, 125);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearInterval(timer);
      ctx.suspend().catch(() => {});
    } else {
      ctx.resume().catch(() => {});
      clearInterval(timer);
      timer = setInterval(music, 125);
    }
  });
}
export function toggle() {
  enabled = !enabled;
  if (master)
    master.gain.setTargetAtTime(enabled ? 0.53 : 0, ctx.currentTime, 0.012);
  try {
    localStorage.setItem("paw.sound", enabled ? "1" : "0");
  } catch {}
  return enabled;
}
export function sound(k, n = 0, id = 0) {
  if (!ctx || !enabled || document.hidden) return;
  if (["victory","defeat","found","reveal"].includes(k)) {
    const notes = { victory: [62,66,69,74,81], defeat: [66,62,57], found: [64,71,76,83], reveal: [52,64] }[k];
    notes.forEach((v,i) => {
      tone(hz(v), hz(v), 0.52, 0.124, "triangle", i * .081);
      tone(hz(v-12), hz(v-12), 0.65, 0.083, "sine", i * .081);
    });
    if (k === "reveal") noise(310,4500,.42,.24);
    return;
  }
  const pitch = [0.96, 1.42, 0.74, 1.19, 1.27, 1.06, 1.34, 0.84][id] ?? 1;
  if (k === "hit" || k === "counter" || k === "break") {
    const strong = k !== "hit" || n >= 10;
    const short = !strong && n <= 5;
    // A quick leather snap and a separate low thud. Leave some air in flurries.
    noise(
      short ? 4800 : 3360,
      short ? 826 : 267,
      short ? 0.103 : 0.169,
      short ? 0.42 : 0.57,
    );
    tone(
      (short ? 257 : 188) * pitch,
      43,
      short ? 0.153 : 0.232,
      short ? 0.37 : 0.5,
      "triangle",
    );
    tone(
      strong ? 122 : 95,
      strong ? 32 : 49,
      strong ? 0.341 : 0.192,
      short ? 0.21 : 0.38,
      "sine",
      0.011,
    );
    if (!short)
      noise(954, 134, strong ? 0.28 : 0.167, strong ? 0.53 : 0.37, 0.018);
    if (strong) {
      noise(4300, 450, 0.314, 0.25, 0.033);
      tone(450, 56, 0.15, 0.075, "sawtooth");
    }
    if (k === "break")
      for (let i = 0; i < 4; i++)
        tone(1440 + i * 506, 577, 0.26, 0.094, "sine", i * 0.042);
  } else if (k === "power" || k === "ko") {
    tone(99, k === "ko" ? 25 : 733, 0.77, 0.3, "triangle");
    noise(143, 2260, 0.68, 0.27);
    for (let [i, v] of [57, 64, 69, 73].entries())
      tone(hz(v), hz(v), 0.8, 0.093, "triangle", 0.083 * i);
  } else if (k === "click") {
    tone(523, 786, 0.104, 0.12);
    tone(784, 1047, 0.089, 0.069, "sine", 0.031);
  } else if (k === "block") {
    tone(1110, 460, 0.2, 0.132);
    tone(723, 576, 0.35, 0.078);
    noise(3130, 433, 0.179, 0.36);
  } else if (k === "swish") {
    noise(
      [0, 2330, 1680, 1050][n] * pitch,
      235,
      n === 3 ? 0.279 : 0.151,
      n === 3 ? 0.398 : 0.291,
    );
    if (n === 3) noise(621, 2140, 0.104, 0.18, 0.048);
  } else {
    const base = pitch * (k === "cast" ? 440 : 239);
    tone(base * 0.65, base * 1.33, 0.207, 0.127, "triangle");
    tone(base * 1.5, base * 0.56, 0.29, 0.093, "sine", 0.052);
    noise(1960 * pitch, 167, 0.26, 0.26);
  }
}
