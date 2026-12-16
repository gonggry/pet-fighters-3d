// 虚拟按键布局：整体缩放/偏移 + 每个按键的独立位移与大小（直接拖动编辑器产生）。
// 每键的 x/y 以该按键当前基础尺寸的倍数保存，s 为该按键的缩放倍数。
const KEY = "petPadLayout";
export const ACTIONS = [
  "left",
  "right",
  "jump",
  "dash",
  "hit",
  "guard",
  "one",
  "two",
  "super",
];
const DEFAULTS = {
  scale: 1,
  leftX: 0,
  leftY: 0,
  rightX: 0,
  rightY: 0,
  keys: {},
};
const memory = { value: null };

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
const round = (v, n = 3) => Math.round(v * 10 ** n) / 10 ** n;
export function normalize(d) {
  if (!d || typeof d !== "object") return { ...DEFAULTS, keys: {} };
  const num = (v, lo, hi, def) =>
    Number.isFinite(+v) ? clamp(+v, lo, hi) : def;
  const keys = {};
  if (d.keys && typeof d.keys === "object")
    for (const name of ACTIONS) {
      const k = d.keys[name];
      if (!k || typeof k !== "object") continue;
      const x = Number.isFinite(+k.x) ? clamp(+k.x, -4, 4) : 0,
        y = Number.isFinite(+k.y) ? clamp(+k.y, -4, 4) : 0,
        s = Number.isFinite(+k.s) ? clamp(+k.s, 0.55, 1.8) : 1;
      if (Math.abs(x) > 0.001 || Math.abs(y) > 0.001 || Math.abs(s - 1) > 0.001)
        keys[name] = { x: round(x), y: round(y), s: round(s) };
    }
  return {
    scale: num(d.scale, 0.7, 1.6, 1),
    leftX: num(d.leftX, -40, 40, 0),
    leftY: num(d.leftY, -40, 40, 0),
    rightX: num(d.rightX, -40, 40, 0),
    rightY: num(d.rightY, -40, 40, 0),
    keys,
  };
}
function read() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch {}
  return memory.value ? normalize(memory.value) : normalize(null);
}
function write(data) {
  const value = normalize(data);
  memory.value = value;
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(value));
  } catch {}
  return value;
}
export function get() {
  return read();
}
export function set(data) {
  return write(data);
}
export function reset() {
  memory.value = null;
  try {
    globalThis.localStorage?.removeItem(KEY);
  } catch {}
  return normalize(null);
}
export { DEFAULTS };
