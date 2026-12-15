import { world } from "./world.js";
import { pets, stages, K, match, bot, step, cds } from "./game.js";
import { sound, unlock, toggle } from "./audio.js";
import { connect } from "./net.js";
import { version } from "../version.json";
const $ = (id) => document.getElementById(id);
const icons = {
  bot: "M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM12 7V3m-1 0h2M8 12v2m8-2v2M1 12v3m22-3v3M10 17h4",
  users:
    "M3 20v-1a6 6 0 0 1 12 0v1M9 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8Zm7-7a4 4 0 0 1 0 7m1 3q5 1 5 6",
  world:
    "M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20Zm0 0c-6-5-6-15 0-20 6 5 6 15 0 20ZM2 12h20",
  book: "M12 6Q9 3 2 5v15q7-2 10 1 3-3 10-1V5q-7-2-10 1v15",
  sound: "M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14",
  mute: "M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m-6 0 6-6",
  full: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  pause: "M8 5v14M16 5v14",
  close: "M5 5l14 14M19 5 5 19",
  shuffle:
    "M3 6h3c6 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3M14 9q2-3 4-3h3m-3-3 3 3-3 3",
};
const svg = (k) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  icons[k] +
  '"/></svg>';
document
  .querySelectorAll("[data-icon]")
  .forEach((b) => (b.innerHTML = svg(b.dataset.icon)));
let w;
try {
  w = world($("view"));
} catch (e) {
  $("loading").textContent = "无法启动 3D 擂台，请开启 WebGL 2 和硬件加速";
  throw e;
}
$("version").textContent = "BUILD " + version;
let hero = 0,
  foe = 1,
  map = 0,
  level = 1,
  mode = "ai",
  g = null,
  me = 0,
  net = null,
  ai = {},
  paused = false,
  active = false,
  last = performance.now(),
  sum = 0,
  mask = 0,
  tap = 0,
  done = false,
  toastID;
const inputs = new Map(),
  pressed = new Map();
const controls = [
  ["left", "A", "左"],
  ["right", "D", "右"],
  ["jump", "W", "跳跃"],
  ["dash", "K", "冲刺"],
  ["hit", "J", "普攻"],
  ["guard", "L", "防御"],
  ["one", "U", "技能Ⅰ"],
  ["two", "I", "技能Ⅱ"],
  ["super", "O", "必杀"],
];
const codes = Object.fromEntries(
  controls.map(([name, key]) => ["Key" + key, K[name]]),
);
Object.assign(codes, { ArrowLeft: 1, ArrowRight: 2, ArrowUp: 4, Space: 4 });
function toast(s) {
  $("toast").textContent = s;
  $("toast").hidden = false;
  clearTimeout(toastID);
  toastID = setTimeout(() => ($("toast").hidden = true), 3200);
}
function dialog(title, content, close = hide) {
  $("panel").innerHTML =
    "<h2>" +
    title +
    '</h2><button class="close" aria-label="关闭">' +
    svg("close") +
    "</button>" +
    content;
  $("shade").hidden = false;
  $("panel").querySelector(".close").onclick = close;
}
function hide() {
  $("shade").hidden = true;
  paused = false;
}
function updateKeys() {
  let next = 0;
  for (let k of inputs.values()) next |= k;
  tap |= next & ~mask;
  mask = next;
  net?.keys(mask);
  for (let [k, b] of pressed) b.classList.toggle("pressed", !!(mask & k));
}
function reset() {
  inputs.clear();
  updateKeys();
  tap = 0;
}
function home() {
  net?.stop();
  net = null;
  g = null;
  active = done = false;
  reset();
  hide();
  $("fight").hidden = true;
  $("home").hidden = false;
  document.body.classList.remove("playing");
}
function openGame() {
  hide();
  active = true;
  sum = 0;
  done = false;
  reset();
  $("home").hidden = true;
  $("fight").hidden = false;
  document.body.classList.add("playing");
  const bar = (c) => '<div class="bar ' + c + '"><u></u></div>';
  $("hud").innerHTML = g.p
    .map(
      (p, i) =>
        '<div class="hp ' +
        (i ? "b" : "a") +
        '"><img src="' +
        w.portraits[p.id] +
        '"><div class="stats"><div class="name"></div>' +
        bar("life") +
        bar("mp") +
        bar("guard") +
        "</div></div>",
    )
    .join("");
}
function landscapeReady() {
  if (innerWidth > innerHeight) return true;
  toast("请先将设备横过来，再开始对战");
  return false;
}
addEventListener("resize", () => {
  if (active && !net && !paused && innerWidth <= innerHeight) menu();
});
function cpu() {
  if (!landscapeReady()) return;
  me = 0;
  ai = {};
  g = match([hero, foe], map);
  openGame();
}
function menu() {
  if (!active || done) return;
  reset();
  paused = !net;
  dialog(
    paused ? "对战暂停" : "联机对战仍在继续",
    "<p>" +
      skills(g.p[me].id) +
      '</p><div class="row"><button id="leave">退出对战</button><button id="resume" class="primary">继续</button></div>',
  );
  $("leave").onclick = home;
  $("resume").onclick = hide;
}
function finish() {
  done = true;
  net?.stop();
  net = null;
  dialog(
    g.winner === me ? "胜利！" : "再接再厉",
    "<h1>" +
      g.score[me] +
      " ∶ " +
      g.score[1 - me] +
      '</h1><div class="row"><button id="back">回到大厅</button><button class="primary" id="again">' +
      (mode === "ai" ? "再来一场" : "重新组局") +
      "</button></div>",
    home,
  );
  $("back").onclick = home;
  $("again").onclick = () => {
    home();
    if (mode === "ai") cpu();
    else select(mode);
  };
}
function guide() {
  dialog(
    "操作说明",
    '<p>每回合 60 秒，先赢两局获胜。时间耗尽时血量高者获胜，平血加时至分出胜负。</p><div class="story"><b>A / D</b> 左右移动　<b>W</b> 跳跃　<b>K</b> 冲刺<br><b>J</b> 按住三连击　<b>L</b> 按住防御　<b>Esc</b> 菜单<br><b>U</b> 远程技　<b>I</b> 专属技　<b>O</b> 满能量必杀</div><p>手机横屏后可同时按住方向与动作键。绿色护盾条耗尽会破防，松开防御会逐渐恢复。打中对方或受到攻击可积累紫色能量。跳跃能躲开飞行道具。</p><p>好友房间由房主选地图，随机匹配沿用先入队玩家的地图。联机时打开菜单不会暂停。</p>',
  );
}
const specials = [
  "向前冲出一记重拳",
  "短暂反弹来袭的攻击",
  "近距离重击并击飞",
  "快速突进，连续攻击三次",
  "贴身四连击",
  "命中后减缓对手移动",
];
function skills(i) {
  let p = pets[i];
  return (
    "<b>" +
    p[1] +
    p[0] +
    " · " +
    p[2] +
    "</b>　U " +
    p[4] +
    "　I " +
    p[5] +
    "　O " +
    p[6] +
    "<br>专属技　" +
    specials[i]
  );
}
function select(kind, code = "") {
  mode = kind;
  const labels = { ai: "人机对战", friend: "好友房间", random: "随机匹配" };
  const buttons = (label, names, value, key) =>
    '<div class="row"><label>' +
    label +
    "</label>" +
    names
      .map(
        (s, i) =>
          "<button data-" +
          key +
          '="' +
          i +
          '" class="' +
          (value === i ? "pick" : "") +
          '">' +
          s +
          "</button>",
      )
      .join("") +
    "</div>";
  dialog(
    labels[kind],
    '<div class="roster">' +
      pets
        .map(
          (p, i) =>
            '<button data-pet="' +
            i +
            '" class="' +
            (hero === i ? "pick" : "") +
            '"><img src="' +
            w.portraits[i] +
            '">' +
            p[0] +
            "</button>",
        )
        .join("") +
      '</div><div class="story">' +
      skills(hero) +
      "</div>" +
      buttons("场地", stages, map, "map") +
      (kind === "ai"
        ? buttons("难度", ["简单", "普通", "困难"], level, "level") +
          '<div class="row"><label>对手</label><button id="foe">‹　' +
          pets[foe][0] +
          '　›</button><button id="begin" class="primary">开始对战</button></div>'
        : kind === "friend"
          ? '<div class="row"><button id="create" class="primary">创建房间</button><input id="code" type="text" inputmode="numeric" maxlength="6" placeholder="六位房间号"><button id="join">加入房间</button></div>'
          : '<button class="primary action" id="begin">开始匹配</button>'),
  );
  const render = () => select(kind, $("code")?.value);
  document.querySelectorAll("[data-pet]").forEach(
    (b) =>
      (b.onclick = () => {
        hero = +b.dataset.pet;
        if (hero === foe) foe = (foe + 1) % 6;
        render();
      }),
  );
  document.querySelectorAll("[data-map]").forEach(
    (b) =>
      (b.onclick = () => {
        map = +b.dataset.map;
        render();
      }),
  );
  document.querySelectorAll("[data-level]").forEach(
    (b) =>
      (b.onclick = () => {
        level = +b.dataset.level;
        render();
      }),
  );
  if (kind === "ai") {
    $("foe").onclick = () => {
      foe = (foe + 1) % 6;
      render();
    };
    $("begin").onclick = cpu;
  } else if (kind === "friend") {
    $("code").value = code;
    $("code").onkeydown = (e) => {
      if (e.key === "Enter") $("join").click();
    };
    $("create").onclick = () => online("create");
    $("join").onclick = () =>
      /^\d{6}$/.test($("code").value)
        ? online("join", $("code").value)
        : toast("请输入六位房间号");
  } else $("begin").onclick = () => online("random");
}
function wait(msg, extra = "") {
  dialog(
    "联机对战",
    '<p class="center">' +
      msg +
      "</p>" +
      extra +
      '<button class="action" id="cancel">取消</button>',
    home,
  );
  $("cancel").onclick = home;
}
function online(type, code) {
  if (!landscapeReady()) return;
  wait("正在连接擂台…");
  let state = "";
  net = connect({ mode: type, code, id: hero, map }, (d) => {
    if (d.error) {
      home();
      toast(d.error);
      return;
    }
    if (d.g) {
      g = d.g;
      me = d.i;
      if (!active) openGame();
      if (g.phase === "end" && !done) finish();
      return;
    }
    if (d.room && state !== d.room) {
      state = d.room;
      wait(
        "把房间号发给好友，等待加入…",
        "<h1>" +
          state +
          '</h1><button class="action primary" id="copy">复制邀请链接</button>',
      );
      $("copy").onclick = async () => {
        let u = new URL(location.href);
        u.hash = "room=" + state;
        try {
          await navigator.clipboard.writeText(u.href);
          toast("已复制邀请链接");
        } catch {
          toast("请分享房间号 " + state);
        }
      };
    }
    if (d.waiting && !state) {
      state = "q";
      wait(type === "join" ? "正在连接房主…" : "正在寻找在线对手…");
    }
  });
}
function hud() {
  const p = g.p[me];
  for (let i = 0; i < 2; i++) {
    const h = $("hud").children[i],
      a = g.p[i],
      title =
        (me === i ? "你" : mode === "ai" ? "电脑" : "对手") +
        " · " +
        pets[a.id][0] +
        "　" +
        (g.score[i] ? "◆" : "◇") +
        (g.score[i] > 1 ? "◆" : "◇");
    let name = h.querySelector(".name");
    if (name.textContent !== title) name.textContent = title;
    h.querySelectorAll("u").forEach(
      (b, k) => (b.style.width = [a.hp, a.sp, a.shield][k] + "%"),
    );
  }
  $("timer").firstChild.textContent = g.ot ? "OT" : Math.ceil(g.clock / 60);
  $("timer").lastChild.textContent = "第 " + g.round + " 回合";
  let who = g.p.find((a) => a.act === "super"),
    combo = g.p.find((a) => a.combo > 1);
  $("announce").textContent =
    g.phase === "ready"
      ? g.wait > 32
        ? "第 " + g.round + " 回合"
        : "开战！"
      : g.phase === "round" && g.wait < 108
        ? g.winner === me
          ? "回合胜利"
          : "回合落败"
        : "";
  $("tip").textContent =
    g.phase !== "fight"
      ? ""
      : who
        ? pets[who.id][6]
        : combo
          ? pets[combo.id][0] + " · " + combo.combo + " 连击"
          : g.ot
            ? "加时决胜"
            : "";
  for (let [i, k] of [8, 64, 128].entries()) {
    let b = pressed.get(k),
      left = p.cd[i];
    b.lastChild.textContent = left ? (left / 60).toFixed(1) : b.dataset.label;
  }
  pressed.get(256).classList.toggle("ready", p.sp >= 100);
  if (g.phase === "end" && !done) finish();
}
for (let list of [controls.slice(0, 4), controls.slice(4)]) {
  const el = document.createElement("div");
  el.className = "pad";
  $("controls").append(el);
  for (let [name, key, label] of list) {
    const b = document.createElement("button");
    el.append(b);
    b.dataset.label = label;
    b.innerHTML = "<b>" + key + "</b><span>" + label + "</span>";
    pressed.set(K[name], b);
    b.onpointerdown = (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      inputs.set(e.pointerId, K[name]);
      updateKeys();
    };
    b.onpointerup =
      b.onpointercancel =
      b.onlostpointercapture =
        (e) => {
          inputs.delete(e.pointerId);
          updateKeys();
        };
    b.oncontextmenu = (e) => e.preventDefault();
  }
}
addEventListener("keydown", (e) => {
  if (e.code === "Escape" && !e.repeat) {
    if (!$("shade").hidden) $("panel").querySelector(".close").click();
    else menu();
    return;
  }
  if (
    !active ||
    paused ||
    done ||
    !$("shade").hidden ||
    !codes[e.code] ||
    e.repeat
  )
    return;
  e.preventDefault();
  inputs.set(e.code, codes[e.code]);
  updateKeys();
});
addEventListener("keyup", (e) => {
  if (inputs.delete(e.code)) updateKeys();
});
addEventListener("blur", () => {
  reset();
  if (active && !net && !done && !paused) menu();
});
document.addEventListener(
  "click",
  (e) => {
    if (e.target.closest("button")) {
      unlock();
      sound("click");
    }
  },
  true,
);
document
  .querySelectorAll("[data-mode]")
  .forEach((b) => (b.onclick = () => select(b.dataset.mode)));
$("audio").onclick = () =>
  ($("audio").innerHTML = svg(toggle() ? "sound" : "mute"));
$("guide").onclick = guide;
$("pause").onclick = menu;
$("switch").onclick = () => {
  hero = (hero + 2) % 6;
  foe = (hero + 1) % 6;
  map = (map + 1) % 3;
};
$("full").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    toast("此浏览器无法切换全屏，请使用横屏模式");
  }
};
function loop(now) {
  const dt = Math.min(180, now - last);
  last = now;
  if (g && !paused && !net && !done) {
    sum += dt;
    while (sum >= 1000 / 60) {
      step(g, [mask | tap, bot(g, level, ai)]);
      tap = 0;
      sum -= 1000 / 60;
    }
  }
  if (g) hud();
  w.draw(g, [hero, foe], map, now / 1000, sound);
  requestAnimationFrame(loop);
}
home();
loop(performance.now());
$("loading").hidden = true;
const invite = location.hash.match(/^#room=(\d{6})$/);
if (invite) select("friend", invite[1]);
