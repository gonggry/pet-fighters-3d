// 虚拟按键布局：全局缩放 + 左右手柄偏移，存 localStorage。
const KEY = "petPadLayout";
const DEFAULTS = { scale: 1, leftX: 0, leftY: 0, rightX: 0, rightY: 0 };
const memory = { value: null };

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
export function normalize(d) {
  if (!d || typeof d !== "object") return { ...DEFAULTS };
  const num = (v, lo, hi, def) =>
    Number.isFinite(+v) ? clamp(+v, lo, hi) : def;
  return {
    scale: num(d.scale, 0.7, 1.6, 1),
    leftX: num(d.leftX, -40, 40, 0),
    leftY: num(d.leftY, -40, 40, 0),
    rightX: num(d.rightX, -40, 40, 0),
    rightY: num(d.rightY, -40, 40, 0),
  };
}
function read() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch {}
  return memory.value ? normalize(memory.value) : { ...DEFAULTS };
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
  return { ...DEFAULTS };
}
export { DEFAULTS };
