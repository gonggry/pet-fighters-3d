import { readFileSync, writeFileSync, existsSync } from "node:fs";
const read = (p) => readFileSync(p, "utf8");
const prev = JSON.parse(read("version.json")).version;
const [, , id, ...rest] = process.argv;
const summary = rest.join(" ").trim();
const next = "ai" + String(+prev.split("-ai")[1] + 1).padStart(2, "0");
if (id !== next || !summary)
  throw Error("用法 npm run bump -- " + next + ' "改动简述"');
const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" })
  .format(new Date())
  .replaceAll("-", "");
const version = date + "-" + next,
  doc = "docs/HANDOFF-" + version + ".md";
if (existsSync(doc)) throw Error("交接文档已存在");
const changelog = read("CHANGELOG.md");
const entry =
  "## " +
  version +
  " · " +
  summary +
  "\n\n- 动了　待补充\n- 为什么　待补充\n- 验证　未验证\n\n";
const body = read("docs/HANDOFF-TEMPLATE.md")
  .replaceAll("VERSION", version)
  .replace("SUMMARY", summary);
writeFileSync(doc, body, { flag: "wx" });
writeFileSync(
  "version.json",
  JSON.stringify({ version, summary }, null, 2) + "\n",
);
writeFileSync(
  "CHANGELOG.md",
  changelog.replace(/^# .*?\n\n/, (s) => s + entry),
);
writeFileSync("README.md", read("README.md").replaceAll(prev, version));
console.log(version, doc, "请补全变更与交接，重新构建并测试。");
