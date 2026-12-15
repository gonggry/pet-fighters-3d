import { build } from "esbuild";
import { readFile, mkdir, writeFile } from "node:fs/promises";
const read = (p) => readFile(p, "utf8");
const { outputFiles } = await build({
  entryPoints: ["src/app.js"],
  write: false,
  bundle: true,
  minify: true,
  legalComments: "inline",
  target: "es2021",
  format: "iife",
});
const style = await read("src/style.css");
const license = await read("node_modules/three/LICENSE");
const config = await read("src/config.js");
const html = (await read("src/page.html"))
  .replace("</head>", () => "<!--\n" + license + "\n--></head>")
  .replace("/*STYLE*/", () => style)
  .replace("/*CONFIG*/", () => config)
  .replace("/*GAME*/", () =>
    outputFiles[0].text.replaceAll(/<\/script/gi, "<\\/script"),
  );
await mkdir("dist", { recursive: true });
await writeFile("dist/index.html", html);
console.log("dist/index.html", Buffer.byteLength(html), "bytes");
