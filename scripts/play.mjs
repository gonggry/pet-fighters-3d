import { arena } from "../server.mjs";
import { spawn } from "node:child_process";
import { once } from "node:events";

const check = process.argv.includes("--self-test");
const host = "127.0.0.1";
const server = arena();
for (let port = 5173; port <= 5193; port++) {
  try {
    server.listen(port, host);
    await once(server, "listening");
    break;
  } catch (e) {
    if (e.code !== "EADDRINUSE" || port === 5193) throw e;
  }
}
const url = "http://" + host + ":" + server.address().port + "/";
if (check) {
  try {
    const health = await (await fetch(url + "api/health")).json();
    const html = await (await fetch(url)).text();
    if (
      !health.ok ||
      !html.includes(health.version) ||
      !html.includes("PAW FIGHTERS")
    )
      throw Error("请重新打包游戏");
    console.log("LOCAL_OK", health.version, Buffer.byteLength(html));
  } finally {
    server.close();
  }
} else {
  console.log("\n  萌宠格斗场   PAW FIGHTERS\n");
  console.log("  " + url + "\n");
  console.log("  对战期间请保留本窗口，按 Ctrl+C 关闭服务。\n");
  if (process.platform === "win32" && !process.argv.includes("--no-open")) {
    const child = spawn("explorer.exe", [url], {
      windowsHide: true,
      stdio: "ignore",
      detached: true,
    });
    child.on("error", () => console.log("  请在浏览器中打开上方网址。"));
    child.unref();
  }
}
