import { arena } from "../server.mjs";
import { networkInterfaces } from "node:os";
import { spawn } from "node:child_process";
import { once } from "node:events";

const check = process.argv.includes("--self-test");
const lan = !check && process.argv.includes("--lan");
const adapters = Object.entries(networkInterfaces())
  .flatMap(([name, items]) =>
    items
      .filter(
        (n) =>
          !n.internal &&
          n.family === "IPv4" &&
          /^(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(n.address),
      )
      .map((n) => ({
        address: n.address,
        order:
          /vmware|wsl|hyper-v|virtual|vEthernet|vpn|tunnel|docker|tailscale|clash|tun\b/i.test(
            name,
          )
            ? 4
            : /wifi|wi-fi|wlan|无线/i.test(name)
              ? 0
              : /^192\.168\./.test(n.address)
                ? 1
                : 2,
      })),
  )
  .sort((a, b) => a.order - b.order);
const host = lan && adapters.length ? adapters[0].address : "127.0.0.1";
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
  if (lan && host === "127.0.0.1")
    console.log(
      "  未检测到可用的局域网，请连接 Wi-Fi 后重试。当前仅本机可用。",
    );
  console.log("  " + url + "\n");
  if (host !== "127.0.0.1")
    console.log(
      "  让手机和电脑连接同一局域网。用浏览器打开上方地址，创建好友房间后即可扫码。",
    );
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
