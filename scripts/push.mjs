import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
const git = (...args) =>
  execFileSync("git", args, {
    encoding: "utf8",
    timeout: 45000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never" },
  }).trim();
function check(ok, msg) {
  if (!ok) throw Error(msg);
}
function audit() {
  const { version } = JSON.parse(readFileSync("version.json"));
  check(existsSync("docs/HANDOFF-" + version + ".md"), "缺少当版交接");
  check(readFileSync("CHANGELOG.md", "utf8").includes(version), "缺少变更记录");
  check(
    readFileSync("dist/index.html", "utf8").includes(version),
    "请先 npm run build",
  );
  check(git("branch", "--show-current") === "main", "当前分支不是 main");
  check(
    /[:/]gonggry\/pet-fighters-3d(?:\.git)?$/.test(
      git("remote", "get-url", "--push", "origin"),
    ),
    "核对 origin",
  );
  check(!git("status", "--porcelain"), "工作区未提交或不干净");
  return git("rev-parse", "HEAD");
}
function main() {
  const sha = audit();
  if (process.argv[2] === "--verify") {
    check(
      sha === process.argv[3] && git("rev-parse", "origin/main") === sha,
      "连接器回读值不一致",
    );
    console.log("VERIFIED=" + sha);
    return;
  }
  const head = () =>
    git("ls-remote", "origin", "refs/heads/main").split(/\s+/)[0];
  for (let i = 0; i < 5; i++) {
    try {
      const before = head();
      if (before === sha) {
        console.log("STATUS=NO_UPDATE", sha);
        return;
      }
      check(
        before && before === git("rev-parse", "origin/main"),
        "远端已变化，请同步后重新检查",
      );
      git("push", "origin", "main:main");
      if (head() === sha) {
        console.log("STATUS=PUSHED", sha);
        return;
      }
    } catch (e) {
      if (i === 4 || e.message.includes("远端已变化")) throw e;
      Atomics.wait(
        new Int32Array(new SharedArrayBuffer(4)),
        0,
        0,
        (i + 1) * 1000,
      );
    }
  }
  throw Error("未能回读同一提交");
}
try {
  main();
} catch (e) {
  console.error("STATUS=FAILED", e.message);
  process.exitCode = 1;
}
