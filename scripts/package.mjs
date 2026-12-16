import { mkdir, copyFile, cp, writeFile, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import buildInfo from "../version.json" with { type: "json" };
const dir = resolve("release", "萌宠格斗场-" + buildInfo.version),
  runtime = dir + "/游戏文件";
for (const part of ["src", "scripts", "node_modules", "dist"])
  await mkdir(runtime + "/" + part, { recursive: true });
for (const name of [
  "server.mjs",
  "version.json",
  "src/game.js",
  "src/ranked.mjs",
  "scripts/play.mjs",
  "dist/index.html",
])
  await copyFile(name, runtime + "/" + name);
await writeFile(
  runtime + "/package.json",
  '{"type":"module","private":true}\n',
);
await cp("node_modules/ws", runtime + "/node_modules/ws", { recursive: true });
await copyFile("dist/index.html", dir + "/双击开玩.html");
const command = [
  "@echo off",
  "chcp 65001 >nul",
  'cd /d "%~dp0游戏文件"',
  "where node.exe >nul 2>&1",
  "if errorlevel 1 (",
  "  echo 请先安装 Node.js 22 或 24，再启动局域网联机。",
  "  pause",
  "  exit /b 1",
  ")",
  'if /i "%~1"=="--self-test" (',
  "  node.exe scripts/play.mjs --self-test",
  "  exit /b",
  ")",
  "node.exe scripts/play.mjs --lan",
  "if errorlevel 1 pause",
  "",
];
await writeFile(dir + "/启动局域网对战.cmd", command.join("\r\n"));
await writeFile(
  dir + "/玩法与联机说明.txt",
  "\ufeff" +
    (await readFile("docs/PLAY.txt", "utf8")).replace(/\r?\n/g, "\r\n"),
);
console.log(dir);
