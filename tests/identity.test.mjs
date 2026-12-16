import test from "node:test";
import assert from "node:assert/strict";
import { get, set, reset, normalize, defaultName, AVATAR_COUNT } from "../src/identity.js";

test("首次生成本地身份：昵称非空且头像在合法范围", () => {
  reset();
  const me = get();
  assert.match(me.name, /^玩家\d{4}$/);
  assert.ok(Number.isInteger(me.avatar));
  assert.ok(me.avatar >= 0 && me.avatar < AVATAR_COUNT);
});

test("设置后读取稳定，读取不生成新身份，短码保持不变", () => {
  reset();
  const saved = set("阿狸", 5);
  assert.match(saved.tag, /^[A-Z0-9]{4}$/);
  assert.deepEqual(saved, { name: "阿狸", avatar: 5, tag: saved.tag });
  assert.deepEqual(get(), saved);
  assert.deepEqual(get(), get());
  const renamed = set("小狸", 6);
  assert.equal(renamed.tag, saved.tag);
  assert.equal(normalize({ name: "阿狸", avatar: 5, tag: saved.tag }).tag, saved.tag);
});

test("normalize 过滤控制字符与标签，限制长度，纠正越界头像", () => {
  const cleaned = normalize({ name: "  小\n猫  ", avatar: 2 });
  assert.equal(cleaned.name, "小猫");
  // < > 与控制字符被剥离，不会留下 HTML 标签结构
  const tagged = normalize({ name: "<小猫>", avatar: 2 });
  assert.ok(!/[<>\u0000-\u001f]/.test(tagged.name));
  assert.equal(normalize({ name: "abcdefghijklmnopqrst", avatar: 99 }).name.length, 12);
  const bad = normalize({ name: "", avatar: -3 });
  assert.match(bad.name, /^玩家\d{4}$/);
  assert.equal(bad.avatar, 0);
});

test("非法类型输入回退到默认身份，defaultName 为四位数字", () => {
  const fallback = normalize(null);
  assert.match(fallback.name, /^玩家\d{4}$/);
  assert.equal(fallback.avatar, 0);
  assert.match(defaultName(), /^玩家\d{4}$/);
});

test("reset 清除后生成全新身份", () => {
  set("旧名字", 3);
  const fresh = reset();
  assert.notEqual(fresh.name, "旧名字");
});
