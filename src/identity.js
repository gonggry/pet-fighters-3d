// 玩家本地身份：nickname + 头像索引（对应 pets 的 8 个角色）。
// 存浏览器 localStorage；无存储环境（隐私模式/测试）时退化为内存态。
const KEY = "petPlayerIdentity";
const COUNT = 8;
const memory = { value: null };

function read() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch {}
  return memory.value ? normalize(memory.value) : null;
}
function write(data) {
  const value = normalize(data);
  memory.value = value;
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(value));
  } catch {}
  return value;
}
export function normalize(data) {
  const name =
    typeof data?.name === "string"
      ? data.name.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 12)
      : "";
  let avatar = Number(data?.avatar);
  if (!Number.isInteger(avatar) || avatar < 0 || avatar >= COUNT) avatar = 0;
  return { name: name || defaultName(), avatar };
}
export function defaultName() {
  const n = Math.floor(Math.random() * 9000) + 1000;
  return "玩家" + n;
}
export function get() {
  return read() || write({ name: defaultName(), avatar: Math.floor(Math.random() * COUNT) });
}
export function set(name, avatar) {
  return write({ name, avatar });
}
export function reset() {
  memory.value = null;
  try {
    globalThis.localStorage?.removeItem(KEY);
  } catch {}
  return get();
}
export const AVATAR_COUNT = COUNT;
