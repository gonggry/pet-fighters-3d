// Run from the project root: node tests/ai20-entry-qa.mjs
// Local dist, isolated Chrome profile, no servers, no game hooks, no outside requests.
// Optional: CHROME_PATH, QA_TAG (for retaining comparison captures), QA_MS (sample duration).
import { chromium } from "playwright-core";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
const file = new URL("../dist/index.html", import.meta.url);
const digest = async () => createHash("sha256").update(await readFile(file)).digest("hex");
const sha256 = await digest();
const tag = (process.env.QA_TAG || sha256.slice(0,12)).replace(/[^A-Za-z0-9_-]/g, "_");
const folder = new URL("../review/entry-qa/" + tag + "/", import.meta.url);
const duration = Math.min(20000, Math.max(1600, Number(process.env.QA_MS) || 3400));
await mkdir(folder,{ recursive:true });
const evidence = {
  entry: "dist/index.html (file://)", sha256, mtimeUTC: (await stat(file)).mtime.toISOString(),
  startUTC: new Date().toISOString(), platform: process.platform, node: process.version,
  limits: "Isolated headless Chrome. Touch and device pixels emulated; rAF intervals during active play are not physical GPU frame times. No servers or network, audio muted.",
  cases: [], errors: [], warnings: []
};
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath:process.env.CHROME_PATH } : { channel:"chrome" }),
  headless: true, args:["--enable-unsafe-swiftshader","--disable-background-networking","--mute-audio"]
});
evidence.browser = browser.version();
const issue = (name, message) => {
  const line = name + ": " + String(message).slice(0,400);
  if (!evidence.errors.includes(line)) evidence.errors.push(line);
};
const flush = async () => writeFile(new URL("report.json",folder), JSON.stringify(evidence,null,2)+"\n");
async function run(name, mobile) {
  const test = { name, mobile, images:[], measurements:[], layouts:[] };
  evidence.cases.push(test);
  const page = await browser.newPage({
    viewport: mobile ? { width:390, height:844 } : { width:1366,height:768 },
    deviceScaleFactor: mobile ? 2 : 1, isMobile:mobile, hasTouch:mobile, locale:"zh-CN"
  });
  page.setDefaultTimeout(30000);
  await page.route(/^https?:/, route => route.abort());
  page.on("pageerror",e => issue(name,e.message));
  page.on("console",m=>{
    if (m.type()==="error" || /context lost|shader error/i.test(m.text())) issue(name,m.text());
    if (m.type()==="warning" && evidence.warnings.length<12) evidence.warnings.push(name + ": " + m.text().slice(0,240));
  });
  const hit = selector => mobile ? page.tap(selector) : page.click(selector);
  const settle = () => page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  async function shot(label) {
    await page.waitForTimeout(240);
    await settle();
    const img = name+"-"+label+".jpg";
    await page.screenshot({ path:fileURLToPath(new URL(img,folder)), type:"jpeg", quality:94, scale:"css" });
    test.images.push(img);
  }
  async function check(label, selector) {
    await settle();
    const layout = await page.evaluate(({label,selector})=>{
      const nodes=[...document.querySelectorAll(selector)].filter(el=>el.getClientRects().length&&!el.disabled);
      const blocked=[], small=[], clipped=[], collisions=[];
      for (const el of nodes) {
        const r = el.getBoundingClientRect(), btn = el.id||el.dataset.action||el.textContent.trim();
        if (r.width<1||r.height<1) continue;
        const center = document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
        if (!el.contains(center)) blocked.push([btn, center?.id||center?.tagName||null]);
        if (Math.min(r.width,r.height)<32) small.push([btn,Math.round(r.width),Math.round(r.height)]);
        if (r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5) clipped.push(btn);
      }
      const hud=[...document.querySelectorAll("#hud .hp,#pause,#timer,#objective")].filter(el=>el.getClientRects().length);
      for(let i=0;i<hud.length;i++) for(let j=i+1;j<hud.length;j++){
        const a=hud[i].getBoundingClientRect(), b=hud[j].getBoundingClientRect();
        const w=Math.min(a.right,b.right)-Math.max(a.left,b.left), h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
        if(w>2&&h>2) collisions.push([hud[i].id||"hp"+i,hud[j].id||"hp"+j,Math.round(w),Math.round(h)]);
      }
      const canvas=document.querySelector("#view"), gl=canvas.getContext("webgl2");
      const gpu=gl?.getExtension("WEBGL_debug_renderer_info");
      return {label, width:innerWidth,height:innerHeight,dpr:devicePixelRatio,count:nodes.length,
        blocked, clipped, small, collisions, hp:document.querySelectorAll("#hud .hp").length,
        frame:[canvas.width,canvas.height], context:!!gl&&!gl.isContextLost(),
        renderer:gpu?gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL):"unspecified"};
    },{label,selector});
    test.layouts.push(layout);
    if(!layout.context || !layout.frame.every(Boolean)) issue(name,label+" WebGL unavailable");
    if(!layout.count || layout.blocked.length || layout.clipped.length) issue(name,label+" controls "+JSON.stringify([layout.count,layout.blocked,layout.clipped]));
    if(["fight","landscape","compact"].includes(label) && layout.hp!==4) issue(name,label+" missing fighter HUD");
  }
  async function sample(label) {
    const result = await page.evaluate(async ({label,duration}) => {
      const raf=()=>new Promise(requestAnimationFrame);
      const first=await raf(), dt=[];
      let now=first;
      const clock=()=>document.querySelector("#timer strong").innerText;
      const before=clock();
      while(now-first<duration){
        const next=await raf();
        dt.push(next-now);now=next;
      }
      dt.sort((a,b)=>a-b);
      const q=p=>+dt[Math.ceil(p*dt.length)-1].toFixed(1);
      return {label, ms:Math.round(now-first), frames:dt.length, rafPerSecond:+(1000*dt.length/(now-first)).toFixed(1),
        medianMs:q(.5),p95Ms:q(.95),longestMs:q(1), over50ms:dt.filter(t=>t>50).length,clock:[before,clock()]};
    },{label,duration});
    test.measurements.push(result);
    if(result.clock[0]===result.clock[1]) issue(name,label+" game timer stalled");
    console.log(name, label, result);
  }
  try {
    const t=Date.now();
    await page.goto(file.href,{waitUntil:"domcontentloaded"});
    await page.waitForSelector("#home:visible");
    test.homeMs=Date.now()-t;
    test.version=await page.locator("#version").textContent();
    await check("home","#home button,#tools button");
    await shot("home");
    await hit("#galleryOpen"); await page.waitForSelector("#gallery:visible");
    await check("gallery","#gallery button");
    await shot("gallery");
    const views=page.locator("#rotateHint button");
    test.views=await views.allTextContents();
    if(test.views.length===4) {
      const selected=()=>page.locator('#rotateHint button[aria-pressed=true]').allTextContents();
      const expectView=async (i,step)=>{
        if(JSON.stringify(await selected())!==JSON.stringify([test.views[i]])) issue(name,step+" wrong gallery orientation");
      };
      await expectView(0,"open");
      if(!mobile){
        await page.keyboard.press("ArrowRight");
        await expectView(1,"keyboard");
        await page.mouse.move(320,350); await page.mouse.down();
        await page.mouse.move(420,350,{steps:5}); await page.mouse.up();
        if((await selected()).length) issue(name,"free rotation not activated");
      }
      const initial=await page.locator("#faces [aria-pressed=true]").getAttribute("data-model");
      test.gallery=[];
      for(const i of [0,1,2,3,4,5,6,7]) {
        const target='#faces [data-model="'+i+'"]';
        const face=page.locator(target);
        const side=i%4;
        if(mobile) await views.nth(side).tap(); else await views.nth(side).click();
        await hit(target); await expectView(side,"select "+i);
        if(await face.getAttribute("aria-pressed")!=="true") issue(name,"gallery selection "+i);
        await page.waitForTimeout(300); await settle();
        test.gallery.push({pet:await page.locator("#petName").textContent(),side:test.views[side]});
        if((!mobile&&[3,5].includes(i))||(mobile&&i===6)) await shot("gallery-"+i);
      }
      if(new Set(test.gallery.map(e=>e.pet)).size!==8) issue(name,"gallery roster incomplete");
      await hit('#faces [data-model="'+initial+'"]');
    } else issue(name,"Expected four gallery viewpoints");
    await hit("#galleryClose");
    if(mobile) {
      await hit("#playMode"); await hit('[data-play="brawl"]'); await hit("#playSolo");
    } else {
      await hit("[data-mode=ai]"); await hit('[data-format="2"]');
    }
    test.seats=await page.locator("#panel label").allTextContents().then(labels=>labels.filter(s=>/^对手|^队友/.test(s)));
    const expectedSeats=mobile?["对手一","对手二","对手三"]:["队友","对手","对手二"];
    if(test.seats.join()!==expectedSeats.join()) issue(name,"incorrect lobby labels "+test.seats.join());
    await shot("lobby");
    const start=Date.now();
    await hit("#begin"); await page.waitForSelector("#fight:visible");
    test.enterMs=Date.now()-start;
    await page.waitForFunction(()=>!document.querySelector("#announce").innerText && document.querySelector("#timer strong").innerText);
    test.readyMs=Date.now()-start;
    test.roster=await page.locator("#hud .name").allInnerTexts();
    if(test.roster.length!==4||test.roster.some(s=>!s.trim())) issue(name,"incomplete roster");
    const fight="#controls [data-action],#pause";
    await check("fight",fight); await shot("fight");
    const punch=page.locator('#controls [data-action="hit"]');
    if(mobile) {
      const session=await page.context().newCDPSession(page);
      const box=await punch.boundingBox();
      await session.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2,id:2}]});
      await settle();
      test.press=await punch.evaluate(b=>b.classList.contains("pressed"));
      await session.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      await session.detach();
    } else {
      await page.keyboard.down("KeyJ"); await settle();
      test.press=await punch.evaluate(b=>b.classList.contains("pressed"));
      await page.keyboard.up("KeyJ");
    }
    await settle();
    test.release=await punch.evaluate(b=>!b.classList.contains("pressed"));
    if(!test.press||!test.release) issue(name,"attack press/release not reflected by input pad");
    await sample("fight");
    if(mobile) {
      await page.setViewportSize({width:844,height:390});
      await check("landscape",fight); await shot("landscape");
      await sample("landscape");
      await page.setViewportSize({width:568,height:320});
      await check("compact",fight); await shot("compact");
    }
    await hit("#pause"); await page.waitForSelector("#leave:visible");
    await shot("paused"); await hit("#leave");
    await page.waitForSelector("#home:visible");
    test.returnedHome=true;
  } catch(e) {
    issue(name,e.message);
    try { await shot("failed"); } catch {}
  } finally { await page.close(); await flush(); }
}
try {
  console.log("Entry",sha256,evidence.mtimeUTC);
  await run("desktop-team",false);
  await run("touch-brawl",true);
} finally {
  await browser.close();
  evidence.endUTC=new Date().toISOString();
  evidence.sameBuild=sha256===await digest();
  if (!evidence.sameBuild) issue("build","dist changed during run; rerun on a stable build");
  await flush();
  await writeSummary(evidence);
  console.log("Report review/entry-qa/"+tag+"/report.json",evidence.errors);
  if (evidence.errors.length) process.exitCode=1;
}

async function writeSummary(e) {
  const local=t=>new Date(t).toLocaleString("zh-CN",{timeZone:"Asia/Shanghai",hour12:false});
  const sections=[
    "# 本机入口实测 · 萌宠格斗场",
    "",
    "**"+(e.errors.length ? "发现问题，需复查" : "入口冒烟检查通过")+"** · "+(e.cases[0]?.version||"未读到版本")+" · "+local(e.endUTC)+"（北京时间）",
    "",
    "直接打开 dist/index.html。构建时间 "+local(e.mtimeUTC)+"，SHA-256 "+e.sha256+"。"+(e.sameBuild?"实测前后文件一致。":"测试中构建被更新，需重新运行。"),
    "",
    "Windows 无头 Chrome "+e.browser+"，"+(e.cases[0]?.layouts[0]?.renderer||"未读到 GPU")+"。触屏为浏览器模拟，并非手机硬件。",
    "",
    "| 入口 | 入厅 / 进场¹ | 图鉴角色 / 视角² | 普攻按下与释放 | 暂停后返回大厅 |",
    "| --- | --- | --- | --- | --- |",
  ];
  const yes=v=>v?"通过":"待复查";
  for(const c of e.cases){
    sections.push("| "+(c.mobile?"触屏 · 娱乐玩法 → 四人乱斗":"桌面 · 人机 → 2v2")+" | "+(c.homeMs??"—")+" / "+(c.readyMs??"—")+" ms | "+(c.gallery?.length??"—")+" / "+(c.views?.length??"—")+" | "+yes(c.press&&c.release)+" | "+yes(c.returnedHome)+" |");
  }
  sections.push("","¹ 从打开文件到大厅可见；从点“开始对战”到倒计时结束，包含游戏倒计时。² 逐一切换角色并轮换视角，检查选中状态。桌面另测方向键及自由拖动；不是逐帧美术验收。","",
    "| 模式 / CSS 视口 | 画布像素 | 可见键数 / 中心遮挡 / 越界 | 采样时长 | rAF 中位 / P95 | >50 ms |",
    "| --- | --- | --- | --- | --- | --- |");
  for(const c of e.cases)for(const l of c.layouts) {
    const m=c.measurements.find(r=>r.label===l.label);
    const label=({home:"大厅",gallery:"图鉴"})[l.label]||(c.mobile?"乱斗":"2v2");
    const link="["+label+" "+l.width+"×"+l.height+"]("+c.name+"-"+l.label+".jpg)";
    sections.push("| "+link+" | "+l.frame.join("×")+" | "+[l.count,l.blocked.length,l.clipped.length].join(" / ")+" | "+(m?m.ms+" ms | "+m.medianMs+" / "+m.p95Ms+" ms | "+m.over50ms:"— | — | —")+" |");
  }
  sections.push("","采样在四人实战、普攻松开后进行；旋屏后另采一段。rAF 反映页面动画回调间隔，不等于真实 GPU 输出帧率或全局稳定性保证。未实测真机、微信内核、联网房间、音质、长时间发热与耗电。","",
    "## 复查线索");
  let notes=0;
  for(const c of e.cases)for(const l of c.layouts){
    if(l.collisions.length) {
      sections.push("- "+l.width+"×"+l.height+"："+l.collisions.map(([a,b,w,h])=>a+" 与 "+b+" 包围盒重叠 "+w+"×"+h+" px").join("；")+"。几何交集不一定遮住有效文字，见对应截图。");
      notes++;
    }
  }
  for(const err of e.errors) { sections.push("- "+err); notes++; }
  if(!notes) sections.push("- 未检出未捕获 JS 异常、控制台错误、已采样的 WebGL 上下文丢失或 HUD 几何交叠。");
  if(e.warnings.length)sections.push("- "+e.warnings.length+" 条控制台警告"+(e.warnings.some(v=>v.includes("X4000"))?"（含 ANGLE X4000 着色器警告）":"")+"，详见原始报告。");
  for(const c of e.cases) if(c.seats) sections.push("- ["+(c.mobile?"乱斗":"组队")+"选角]("+c.name+"-lobby.jpg)："+c.seats.join("、")+"。");
  sections.push("", "[原始记录](report.json) · 在项目根目录运行 node tests/ai20-entry-qa.mjs 复测，图像保存于同目录。","");
  await writeFile(new URL("实测说明.md",folder),sections.join("\n"));
}
