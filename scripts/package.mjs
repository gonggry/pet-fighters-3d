import { mkdir, writeFile, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import buildInfo from "../version.json" with { type: "json" };

const dir = resolve("release", "萌宠格斗场-" + buildInfo.version);
const website = process.env.PAW_WEBSITE ||
  (await readFile("docs/RUNBOOK.md","utf8")).match(/https:\/\/pet-fighters-3d\.app\.workbuddy\.host\/\?sharecode=[a-zA-Z0-9]+/)?.[0];
if (!website || !website.startsWith("https://") || /[<>"\r\n]/.test(website)) throw Error("请配置公开的游戏网址 PAW_WEBSITE");
await mkdir(dir,{recursive:true});
await writeFile(dir + "/在线对战.url", "[InternetShortcut]\r\nURL=" + website + "\r\n");
const html = await readFile("dist/index.html","utf8");
await writeFile(dir + "/双击开玩.html", html.replace("window.PET_CONFIG = {", () =>
  "window.PET_CONFIG = { website:" + JSON.stringify(website) + ","));
await writeFile(dir + "/玩法说明.txt","\ufeff" + (await readFile("docs/PLAY.txt","utf8")).replace(/\r?\n/g,"\r\n"));
console.log(dir);
