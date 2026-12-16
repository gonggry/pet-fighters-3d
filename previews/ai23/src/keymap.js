import { K } from "./game.js";

const STORAGE = "petKeyboard";
export const defaults = Object.freeze({
  left: "A", right: "D", jump: "W", dash: "K", hit: "J",
  guard: "L", one: "U", two: "I", super: "O",
});
const actions = Object.keys(defaults);

// 只接受完整且互不冲突的主键区字母/数字映射。按实体键位识别，不受输入法影响。
export function normalizeKeys(value) {
  const keys = actions.map(action => value?.[action]);
  if (new Set(keys).size !== actions.length ||
      !keys.every(key => typeof key === "string" && /^[A-Z0-9]$/.test(key)))
    return { ...defaults };
  return Object.fromEntries(actions.map(action => [action, value[action]]));
}
export function loadKeys() {
  try { return normalizeKeys(JSON.parse(localStorage.getItem(STORAGE))); }
  catch { return { ...defaults }; }
}
export function saveKeys(keys) {
  try {
    localStorage.setItem(STORAGE, JSON.stringify(normalizeKeys(keys)));
    return true;
  } catch { return false; }
}
export function codesFor(keys) {
  const codes = { ArrowLeft: K.left, ArrowRight: K.right, ArrowUp: K.jump, Space: K.jump };
  for (const name of actions) {
    const key = keys[name];
    codes[(/[A-Z]/.test(key) ? "Key" : "Digit") + key] = K[name];
  }
  return codes;
}
export function assignKey(keys, action, code) {
  if (!actions.includes(action) || !/^(Key[A-Z]|Digit[0-9])$/.test(code)) return null;
  const key = code.slice(-1);
  const other = actions.find(name => name !== action && keys[name] === key);
  const next = { ...keys, [action]: key };
  if (other) next[other] = keys[action];
  return { next, other };
}
