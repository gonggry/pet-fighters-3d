// 玩家本地身份：昵称 + 头像索引（对应 pets 的 8 个角色）+ 唯一短码。
// 存浏览器 localStorage；无存储环境（隐私模式/测试）时退化为内存态。
const KEY = "petPlayerIdentity";
const COUNT = 8;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const memory = { value: null };

function validTag(tag) {
  return typeof tag === "string" && /^[A-Z0-9]{4,6}$/.test(tag.toUpperCase());
}
export function defaultTag() {
  let s = "";
  for (let i = 0; i < 4; i++)
    s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return s;
}
export function label(who) {
  return who ? who.name + (who.tag ? "#" + who.tag : "") : "玩家";
}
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
  const tag = validTag(data?.tag) ? data.tag.toUpperCase() : defaultTag();
  return { name: name || defaultName(), avatar, tag };
}
export function defaultName() {
  const n = Math.floor(Math.random() * 9000) + 1000;
  return "玩家" + n;
}
export function get() {
  const current = read();
  if (current) {
    // 旧版存档没有短码：补生成后立即写回，避免每次读取都换一个短码。
    try {
      const raw = JSON.parse(globalThis.localStorage?.getItem(KEY) || "null");
      if (raw && validTag(raw.tag)) return current;
    } catch {}
    return write(current);
  }
  return write({
    name: defaultName(),
    avatar: Math.floor(Math.random() * COUNT),
  });
}
export function set(name, avatar) {
  const current = read();
  return write({ name, avatar, tag: current?.tag });
}
export function reset() {
  memory.value = null;
  try {
    globalThis.localStorage?.removeItem(KEY);
  } catch {}
  return get();
}
export const AVATAR_COUNT = COUNT;
