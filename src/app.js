import qrcode from "qrcode-generator";
import { world } from "./world.js";
import { pets, stages, K, match, bot, step, training } from "./game.js";
import { sound, unlock, toggle, enabled } from "./audio.js";
import { connect } from "./net.js";
import * as identity from "./identity.js";
import * as layout from "./layout.js";
import * as cloudApp from "./cloud.js";
import { version } from "../version.json";
const $ = (id) => document.getElementById(id);
const icons = {
  left: "M16 4 5 12l11 8V4Z",
  right: "M8 4l11 8-11 8V4Z",
  jump: "m4 14 8-8 8 8M5 20h14M12 6v11",
  dash: "m8 4 8 8-8 8m7-16 8 8-8 8M1 12h8",
  hit: "M6 15 3 9l2-5 4 1 2-2 4 1 3 1 2 5-3 6M6 15h11v6H6zM9 5v4m5-4v4m-8 2 6-1 2 3",
  guard: "m12 2 8 4v6c0 5-5 8-8 10-3-2-8-5-8-10V6Z",
  one: "m5 8-3 3m11-9L3 20l16-9-8 1 2-10ZM16 18h4m-7 3h2",
  two: "M13 2 5 9l5 2-6 9 14-8-4-2 5-7Z",
  super:
    "M13 2c2 7-9 9-5 15-2-1-3-3-3-4-3 11 16 13 15 0 0-3-1-4-3-6 1 4-2 4-2 4s2-5-2-9Z",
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
  rank: "M5 4h14M5 12h9M5 20h5m6-5 2-3 2 3-2 3Z",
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
let preview = null;
let hero = 3,
  foe = 2,
  map = 0,
  level = 1,
  mode = "ai",
  g = null,
  me = 0,
  net = null,
  peers = null,
  account = null,
  pendingSettle = null,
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
  ["one", "U", "远程"],
  ["two", "I", "专属"],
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
  $("panel").scrollTop = 0;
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
  if (!net) tap |= next & ~mask;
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
  peers = null;
  active = done = false;
  reset();
  hide();
  $("fight").hidden = true;
  $("home").hidden = false;
  document.body.classList.remove("playing");
}
function openGame() {
  hide();
  $("toast").hidden = true;
  active = true;
  sum = 0;
  done = false;
  reset();
  $("home").hidden = true;
  $("fight").hidden = false;
  document.body.classList.add("playing");
  applyLayout();
  const bar = (c) =>
    '<div class="bar ' +
    c +
    '">' +
    (c === "life" ? "<i></i>" : "") +
    "<u></u></div>";
  $("hud").innerHTML = g.p
    .map(
      (p, i) =>
        '<div class="hp ' +
        (i ? "b" : "a") +
        '"><div class="fighterIcon"><img alt="' +
        pets[p.id][1] +
        '" src="' +
        w.portraits[p.id] +
        '">' +
        (peers?.[i]?.avatar != null &&
        peers[i].avatar !== p.id &&
        w.portraits[peers[i].avatar]
          ? '<img class="playerIcon" alt="玩家头像" src="' +
            w.portraits[peers[i].avatar] +
            '">'
          : "") +
        '</div><div class="stats"><div class="name"></div>' +
        bar("life") +
        bar("mp") +
        bar("guard") +
        "</div></div>",
    )
    .join("");
}
const orientationQuery = matchMedia("(orientation: portrait)");
orientationQuery.addEventListener("change", reset);
// 安卓微信 X5 内核锁竖屏，页面无法强制旋转，改为引导用户切换横屏
(() => {
  const guide = $("rotateGuide");
  if (!guide) return;
  const inWeChat = /MicroMessenger/i.test(navigator.userAgent);
  const dismissedKey = "rotateGuideDismissed";
  let dismissed = false;
  try {
    dismissed = sessionStorage.getItem(dismissedKey) === "1";
  } catch {}
  const sync = () => {
    const show = inWeChat && orientationQuery.matches && !dismissed;
    guide.hidden = !show;
  };
  $("rgLater").onclick = () => {
    dismissed = true;
    try {
      sessionStorage.setItem(dismissedKey, "1");
    } catch {}
    sync();
  };
  orientationQuery.addEventListener("change", sync);
  sync();
})();
document.addEventListener("visibilitychange", () => {
  if (document.hidden) reset();
});
function cpu() {
  me = 0;
  ai = {};
  g = level === 3 ? training([hero, foe], map) : match([hero, foe], map);
  openGame();
}
function menu() {
  if (!active || done) return;
  reset();
  paused = !net;
  dialog(
    g.drill ? "练习暂停" : paused ? "对战暂停" : "联机对战仍在继续",
    "<p>" +
      skills(g.p[me].id) +
      "</p>" +
      (g.drill
        ? '<div class="row"><button id="block">陪练 · ' +
          (g.drill.block ? "持续防御" : "站立") +
          '</button><button id="restart">重置站位</button></div>'
        : "") +
      '<div class="row"><button id="leave">退出对战</button><button id="resume" class="primary">继续</button></div>',
  );
  if (g.drill) {
    $("block").onclick = () => {
      g.drill.block = !g.drill.block;
      hide();
    };
    $("restart").onclick = () => {
      const block = g.drill.block;
      cpu();
      g.drill.block = block;
    };
  }
  $("leave").onclick = home;
  $("resume").onclick = hide;
}
function finish() {
  done = true;
  const doSettle = pendingSettle === "rank" && account && peers?.length === 2;
  const opp = doSettle ? peers[1 - me] : null;
  const score = g.winner === me ? 1 : 0;
  net?.stop();
  net = null;
  pendingSettle = null;
  if (doSettle && opp?.uid) {
    cloudApp
      .settle(opp.uid, score)
      .then((r) => {
        if (r)
          toast(
            (score ? "胜场已记 +" : "负场 -") +
              Math.abs(r.delta) +
              " 分 · " +
              r.rating +
              " 分",
          );
        refreshAccount();
      })
      .catch(() => toast("积分结算失败，请稍后查看排行"));
  }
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
    '<p>每回合 60 秒，先赢两局获胜。时间耗尽时血量高者获胜，平血加时至分出胜负。</p><div class="story"><b>A / D</b> 左右移动　<b>W</b> 跳跃　<b>K</b> 冲刺<br><b>J</b> 按住三连击　<b>L</b> 按住防御　<b>Esc</b> 菜单<br><b>U</b> 远程技　<b>I</b> 专属技　<b>O</b> 满能量必杀</div><p>横竖屏都能多指操作，按住方向可左右滑动换向，也能上滑起跳，右手同时按普攻就能打出移动跳攻。跳跃和普攻同按也可跳攻，冲刺中可接普攻，普通攻击后可接技能。绿色护盾条耗尽会破防，松开防御会逐渐恢复。打中对方或受到攻击可积累紫色能量。跳跃能躲开飞行道具。</p><p>人机的练习档可无限时试招，必杀会自动充能。暂停菜单可重置站位或切换陪练防御。</p><p>好友房间由房主选地图，随机匹配沿用先入队玩家的地图。联机时打开菜单不会暂停。</p>',
  );
}
const specials = [
  "向前冲出一记重拳",
  "短暂反弹来袭的攻击",
  "近距离重击并击飞",
  "快速突进，连续攻击三次",
  "贴身四连击",
  "命中后减缓对手移动",
  "滑步近身，接两段连击",
  "冲上前使出两记重掌",
];
function skills(i) {
  const p = pets[i];
  return "<b>" + p[1] + " · " + p[0] + "　" + p[2] + "</b>" + skillList(i);
}
function skillList(i) {
  const p = pets[i];
  return (
    '<span class="moveList">' +
    [4, 5, 6]
      .map(
        (v, j) =>
          "<span><kbd>" + ["U", "I", "O"][j] + "</kbd>" + p[v] + "</span>",
      )
      .join("") +
    '</span><span class="desc">' +
    specials[i] +
    "</span>"
  );
}
import { slide, layoutPads } from "./touch.js";
function applyLayout() {
  layoutPads($("controls"), layout.get(), $("pause"));
}
function padPanel() {
  const cfg = layout.get();
  let cur = { ...cfg };
  dialog(
    "按键设置",
    '<p class="idTip">按住方向上滑可起跳，另一只手能同时出拳。按键大小和位置会根据屏幕空间自动限幅。</p>' +
      '<label class="idLabel">按键大小 <span id="scaleVal">' +
      cur.scale.toFixed(2) +
      "×</span></label>" +
      '<input id="padScale" type="range" min="0.7" max="1.6" step="0.05" value="' +
      cur.scale +
      '">' +
      '<label class="idLabel">左侧按键左右</label>' +
      '<input id="padLX" type="range" min="-40" max="40" step="1" value="' +
      cur.leftX +
      '">' +
      '<label class="idLabel">左侧按键上下</label>' +
      '<input id="padLY" type="range" min="-40" max="40" step="1" value="' +
      cur.leftY +
      '">' +
      '<label class="idLabel">右侧按键左右</label>' +
      '<input id="padRX" type="range" min="-40" max="40" step="1" value="' +
      cur.rightX +
      '">' +
      '<label class="idLabel">右侧按键上下</label>' +
      '<input id="padRY" type="range" min="-40" max="40" step="1" value="' +
      cur.rightY +
      '">' +
      '<div class="row"><button id="padReset">恢复默认</button><button id="padSave" class="primary">保存</button></div>',
  );
  const bind = (id, key, label) => {
    const el = $(id);
    el.oninput = () => {
      cur[key] = +el.value;
      if (label) $(label).textContent = cur[key].toFixed(2) + "×";
      layout.set(cur);
      applyLayout();
    };
  };
  bind("padScale", "scale", "scaleVal");
  bind("padLX", "leftX");
  bind("padLY", "leftY");
  bind("padRX", "rightX");
  bind("padRY", "rightY");
  $("padReset").onclick = () => {
    cur = layout.reset();
    layoutPanelRefresh();
    applyLayout();
  };
  $("padSave").onclick = () => {
    layout.set(cur);
    applyLayout();
    hide();
    toast("按键设置已保存");
  };
}
function layoutPanelRefresh() {
  const c = layout.get();
  $("padScale").value = c.scale;
  $("scaleVal").textContent = c.scale.toFixed(2) + "×";
  $("padLX").value = c.leftX;
  $("padLY").value = c.leftY;
  $("padRX").value = c.rightX;
  $("padRY").value = c.rightY;
}
async function refreshAccount() {
  account = await cloudApp.session();
  const btn = $("accountBtn");
  if (account) {
    const me = await cloudApp.myRank().catch(() => null);
    btn.textContent = me
      ? me.owner_name + " · " + me.rating
      : account.user.name || "已登录";
    btn.classList.add("logged");
  } else {
    btn.textContent = "登录";
    btn.classList.remove("logged");
  }
  return account;
}
function rankTier(r) {
  if (r >= 2000) return "王者";
  if (r >= 1800) return "钻石";
  if (r >= 1600) return "铂金";
  if (r >= 1400) return "黄金";
  if (r >= 1200) return "白银";
  return "青铜";
}
async function rankPanel() {
  dialog(
    "排位排行榜",
    '<div class="rankBoard"><p class="idTip">加载中…</p></div>',
  );
  try {
    const [top, mine] = await Promise.all([
      cloudApp.leaderboard(50),
      account ? cloudApp.myRank() : Promise.resolve(null),
    ]);
    const row = (p, i) =>
      '<div class="rankRow' +
      (mine && p.rating === mine.rating && p.owner_name === mine.owner_name
        ? " me"
        : "") +
      '">' +
      '<span class="rk">' +
      (i + 1) +
      "</span>" +
      '<span class="rn">' +
      (p.owner_name || "玩家") +
      "</span>" +
      '<span class="rt">' +
      rankTier(p.rating) +
      "</span>" +
      '<span class="rr">' +
      p.rating +
      "</span>" +
      '<span class="rw">' +
      p.wins +
      "胜" +
      p.losses +
      "负</span></div>";
    const body =
      (mine
        ? '<div class="rankMe">我的段位：<b>' +
          rankTier(mine.rating) +
          "</b> · " +
          mine.rating +
          " 分 · " +
          mine.wins +
          "胜" +
          mine.losses +
          "负</div>"
        : '<p class="idTip">登录后即可参与排位并上榜。</p>') +
      (top.length
        ? top.map(row).join("")
        : '<p class="idTip">暂无排行数据</p>');
    const box = $("panel").querySelector(".rankBoard");
    if (box) box.innerHTML = body;
  } catch (e) {
    const box = $("panel").querySelector(".rankBoard");
    if (box) box.innerHTML = '<p class="idTip">排行榜加载失败，请稍后重试</p>';
  }
}
function identityPanel() {
  const me = identity.get();
  let pick = me.avatar;
  dialog(
    "我的身份",
    '<p class="idTip">联机时对手会看到这个昵称和头像。</p>' +
      '<label class="idLabel">昵称</label>' +
      '<input id="idName" type="text" maxlength="12" value="' +
      me.name.replace(/"/g, "&quot;") +
      '" aria-label="昵称">' +
      '<label class="idLabel">头像</label>' +
      '<div class="idAvatars">' +
      w.portraits
        .map(
          (src, i) =>
            '<button data-avatar="' +
            i +
            '" class="' +
            (i === pick ? "pick" : "") +
            '"><img src="' +
            src +
            '" alt="' +
            pets[i][0] +
            '"></button>',
        )
        .join("") +
      "</div>" +
      '<div class="row"><button id="idSave" class="primary">保存</button></div>',
  );
  document.querySelectorAll("[data-avatar]").forEach(
    (b) =>
      (b.onclick = () => {
        pick = +b.dataset.avatar;
        document
          .querySelectorAll("[data-avatar]")
          .forEach((x) => x.classList.toggle("pick", x === b));
      }),
  );
  $("idSave").onclick = () => {
    const name = $("idName").value.trim() || me.name;
    identity.set(name, pick);
    hide();
    toast("身份已保存");
  };
}
function select(kind, code = "") {
  mode = kind;
  const labels = {
    ai: "人机对战",
    friend: "好友房间",
    random: "随机匹配",
    rank: "排位赛",
  };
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
        ? buttons("难度", ["简单", "普通", "困难", "练习"], level, "level") +
          '<div class="row"><label>对手</label><button id="foe">‹　' +
          pets[foe][0] +
          '　›</button><button id="begin" class="primary">' +
          (level === 3 ? "开始练习" : "开始对战") +
          "</button></div>"
        : kind === "friend"
          ? '<div class="row"><button id="create" class="primary">创建房间</button><input id="code" type="text" inputmode="numeric" maxlength="6" placeholder="六位房间号"><button id="join">加入房间</button></div>'
          : '<button class="primary action" id="begin">开始匹配</button>'),
  );
  const render = () => select(kind, $("code")?.value);
  document.querySelectorAll("[data-pet]").forEach(
    (b) =>
      (b.onclick = () => {
        hero = +b.dataset.pet;
        if (hero === foe) foe = (foe + 1) % pets.length;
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
      foe = (foe + 1) % pets.length;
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
  } else if (kind === "rank") {
    $("begin").onclick = () => {
      if (!account) {
        dialog(
          "排位赛需要登录",
          '<p class="idTip">排位赛通过微信登录绑定积分，换设备也不丢失。</p>' +
            '<button id="rankLogin" class="primary action">微信登录</button>',
        );
        $("rankLogin").onclick = () =>
          cloudApp
            .signInWeChat()
            .catch((e) => toast("登录失败：" + (e?.message || "请重试")));
        return;
      }
      pendingSettle = kind;
      online("random");
    };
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
  if (
    location.protocol === "file:" &&
    !window.PET_CONFIG.cloudEnv &&
    !window.PET_CONFIG.ws
  ) {
    toast("联机请先启动随包的联机服务，再从浏览器进入房间");
    return;
  }
  wait("正在连接擂台…");
  let state = "";
  const local = identity.get();
  const who =
    pendingSettle && account
      ? {
          name: account.user.name || local.name,
          avatar: local.avatar,
          uid: account.user.id,
        }
      : local;
  net = connect(
    {
      mode: type,
      code,
      id: hero,
      map,
      name: who.name,
      avatar: who.avatar,
      uid: who.uid || "",
    },
    (d) => {
      if (d.error) {
        home();
        toast(d.error);
        return;
      }
      if (d.g) {
        g = d.g;
        me = d.i;
        if (d.peers) peers = d.peers;
        if (!active) openGame();
        if (g.phase === "end" && !done) finish();
        return;
      }
      if (d.room && state !== d.room) {
        state = d.room;
        const url = new URL(location.href);
        url.hash = "room=" + state;
        const local =
          ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) &&
          !window.PET_CONFIG.cloudEnv;
        wait(
          local
            ? "同一台电脑可另开页面加入。手机联机请使用启动窗口给出的局域网网址。"
            : "好友扫码选角或输入房间号，等待加入…",
          '<div class="invite"><div id="qr"></div><div><div id="roomHost" class="roomHost"></div><h1 id="roomNumber"></h1><input readonly id="shareURL" aria-label="邀请链接"><button class="primary action" id="copy">复制邀请链接</button></div></div>',
        );
        if (d.host) {
          $("roomHost").innerHTML =
            '<img src="' +
            w.portraits[d.host.avatar || 0] +
            '" alt="">' +
            "<span>" +
            (d.host.name || "玩家") +
            "</span>";
        }
        $("roomNumber").textContent = state;
        const field = $("shareURL");
        field.value = url.href;
        field.onclick = () => field.select();
        if (!local && url.href.length < 1024) {
          const qr = qrcode(0, "M");
          qr.addData(url.href);
          qr.make();
          $("qr").innerHTML = qr.createSvgTag({
            cellSize: 4,
            margin: 16,
            scalable: true,
          });
        }
        $("copy").onclick = async () => {
          try {
            await navigator.clipboard.writeText(url.href);
            toast("已复制邀请链接");
          } catch {
            field.focus();
            field.select();
            toast(
              document.execCommand?.("copy")
                ? "已复制邀请链接"
                : "已选中地址，长按复制",
            );
          }
        };
      }
      if (d.waiting && !state) {
        state = "q";
        wait(type === "join" ? "正在连接房主…" : "正在寻找在线对手…");
      }
    },
  );
}
function hud() {
  const p = g.p[me];
  for (let i = 0; i < 2; i++) {
    const h = $("hud").children[i],
      a = g.p[i],
      online = peers && !g.drill && mode !== "ai" && peers.length === 2,
      who = online
        ? (me === i ? "你 · " : "") + (peers[i]?.name || "玩家")
        : me === i
          ? "你"
          : g.drill
            ? "陪练"
            : mode === "ai"
              ? "电脑"
              : "对手",
      title =
        who +
        " · " +
        pets[a.id][0] +
        "　" +
        (g.score[i] ? "◆" : "◇") +
        (g.score[i] > 1 ? "◆" : "◇");
    let name = h.querySelector(".name");
    if (name.textContent !== title) name.textContent = title;
    const lag = h.querySelector(".life i");
    if (lag.style.width !== a.hp + "%") {
      lag.style.transition = a.hp === 100 ? "none" : "";
      lag.style.width = a.hp + "%";
    }
    h.querySelectorAll("u").forEach(
      (b, k) => (b.style.width = [a.hp, a.sp, a.shield][k] + "%"),
    );
  }
  $("timer").firstChild.textContent = g.drill
    ? "∞"
    : g.ot
      ? "OT"
      : Math.ceil(g.clock / 60);
  $("timer").lastChild.textContent = g.drill
    ? "练习"
    : "第 " + g.round + " 回合";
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
        : g.drill
          ? g.drill.block
            ? "陪练防御中"
            : g.drill.chain
              ? g.drill.chain + " 连击 · " + g.drill.damage + " 伤害"
              : "自由练习"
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
    b.innerHTML =
      "<b>" + key + "</b>" + svg(name) + "<span>" + label + "</span>";
    b.setAttribute("aria-label", label);
    pressed.set(K[name], b);
    const anchors = new Map();
    b.onpointerdown = (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      if (name === "left" || name === "right")
        anchors.set(e.pointerId, { y: e.clientY, d: K[name] });
      inputs.set(e.pointerId, K[name]);
      updateKeys();
    };
    b.onpointermove = (e) => {
      if (!inputs.has(e.pointerId)) return;
      const current = inputs.get(e.pointerId);
      const origin = anchors.get(e.pointerId);
      if (origin) {
        const next = slide(
          origin,
          current,
          e.clientX,
          e.clientY,
          pressed.get(K.left).getBoundingClientRect(),
          pressed.get(K.right).getBoundingClientRect(),
        );
        if (current !== next) {
          inputs.set(e.pointerId, next);
          updateKeys();
        }
        return;
      }
      const under = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest(".pad button");
      if (under) {
        for (const [key, el] of pressed)
          if (el === under && current !== key) {
            inputs.set(e.pointerId, key);
            updateKeys();
            break;
          }
      } else {
        let rect = b.getBoundingClientRect();
        if (
          e.clientX < rect.left - 18 ||
          e.clientX > rect.right + 18 ||
          e.clientY < rect.top - 18 ||
          e.clientY > rect.bottom + 18
        ) {
          inputs.set(e.pointerId, 0);
          updateKeys();
        }
      }
    };
    b.onpointerup =
      b.onpointercancel =
      b.onlostpointercapture =
        (e) => {
          anchors.delete(e.pointerId);
          inputs.delete(e.pointerId);
          updateKeys();
        };
    b.oncontextmenu = (e) => e.preventDefault();
  }
}
// 微信 WebView 里抬起事件可能在元素外丢失，导致虚拟按键粘住持续触发。
// 用 window 捕获阶段兜底清除对应指针，并对窗口尺寸/焦点变化清空全部输入。
function clearPointer(e) {
  if (inputs.delete(e.pointerId)) updateKeys();
}
addEventListener("pointerup", clearPointer, true);
addEventListener("pointercancel", clearPointer, true);
addEventListener("lostpointercapture", clearPointer, true);
let viewportW = innerWidth;
addEventListener("resize", () => {
  if (viewportW !== innerWidth) reset();
  viewportW = innerWidth;
  if (active) applyLayout();
});
addEventListener("pagehide", reset);
addEventListener("keydown", (e) => {
  if (e.code === "Escape" && !e.repeat) {
    if (preview) closeGallery();
    else if (!$("shade").hidden) $("panel").querySelector(".close").click();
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
    if (e.target.closest("button") && !e.target.closest(".pad")) {
      unlock();
      sound("click");
    }
  },
  true,
);
document
  .querySelectorAll("[data-mode]")
  .forEach((b) => (b.onclick = () => select(b.dataset.mode)));
$("audio").innerHTML = svg(enabled ? "sound" : "mute");
$("audio").onclick = () =>
  ($("audio").innerHTML = svg(toggle() ? "sound" : "mute"));
$("guide").onclick = guide;
$("padBtn").onclick = padPanel;
$("identityOpen").onclick = identityPanel;
$("rankBoardBtn").onclick = rankPanel;
$("accountBtn").onclick = () => {
  if (account) {
    dialog(
      "账号",
      '<p class="idTip">已通过微信登录：' +
        (account.user.name || "微信用户") +
        "</p>" +
        '<div class="row"><button id="acctLogout">退出登录</button><button id="acctBoard" class="primary">查看排行</button></div>',
    );
    $("acctLogout").onclick = async () => {
      await cloudApp.signOut();
      hide();
      refreshAccount();
      toast("已退出登录");
    };
    $("acctBoard").onclick = () => rankPanel();
  } else {
    dialog(
      "排位赛登录",
      '<p class="idTip">排位赛需要微信登录，积分会绑定你的微信账号，换设备也不丢失。</p>' +
        '<button id="acctLogin" class="primary action">微信登录</button>',
    );
    $("acctLogin").onclick = () =>
      cloudApp
        .signInWeChat()
        .catch((e) => toast("登录失败：" + (e?.message || "请重试")));
  }
};
$("pause").onclick = menu;
$("switch").onclick = () => {
  const pairs = [
    [3, 2],
    [1, 7],
    [4, 5],
    [0, 6],
  ];
  [hero, foe] =
    pairs[(pairs.findIndex((a) => a[0] === hero) + 1) % pairs.length];
  map = (map + 1) % 3;
};
function showPet(id) {
  hero = id;
  if (foe === hero) foe = (hero + 1) % pets.length;
  preview = { angle: 0.14 };
  const p = pets[id];
  $("petName").textContent = p[0];
  $("className").textContent = p[1] + " · " + p[2];
  $("catalog").style.setProperty("--accent", p[3]);
  $("techs").innerHTML = skillList(id);
  for (const [i, b] of Array.from($("faces").children).entries()) {
    b.classList.toggle("pick", i === hero);
    b.setAttribute("aria-pressed", String(i === hero));
  }
}
function closeGallery() {
  preview = null;
  $("gallery").hidden = true;
  $("home").hidden = false;
}
$("galleryOpen").onclick = () => {
  $("home").hidden = true;
  $("gallery").hidden = false;
  showPet(hero);
};
for (const [i, p] of pets.entries()) {
  const b = document.createElement("button");
  b.dataset.model = i;
  const img = new Image();
  img.src = w.portraits[i];
  img.alt = p[1] + " " + p[0];
  b.append(img);
  b.onclick = () => showPet(i);
  $("faces").append(b);
}
$("galleryClose").onclick = closeGallery;
$("tryout").onclick = () => {
  closeGallery();
  mode = "ai";
  level = 3;
  cpu();
};
const turntable = $("turntable");
turntable.onpointerdown = (e) => {
  if (!preview || !e.isPrimary) return;
  turntable.setPointerCapture(e.pointerId);
  preview.start = e.clientX;
  preview.anchor = preview.angle;
};
turntable.onpointermove = (e) => {
  if (!preview || !turntable.hasPointerCapture(e.pointerId)) return;
  preview.angle =
    preview.anchor +
    ((e.clientX - preview.start) * Math.PI * 2) /
      Math.max(240, Math.min(innerWidth * 0.73, innerHeight * 0.76));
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
      step(g, [mask | tap, g.drill ? 0 : bot(g, level, ai)]);
      tap = 0;
      sum -= 1000 / 60;
    }
  }
  if (g && !paused) hud();
  const state = g && net ? net.view(g, performance.now()) : g;
  const quality = net?.status ?? "";
  if ($("quality").textContent !== quality) $("quality").textContent = quality;
  w.draw(
    state,
    [hero, foe],
    g?.map ?? map,
    now / 1000,
    sound,
    paused,
    preview,
    !net && !paused && !g?.freeze ? sum / (1000 / 60) : 0,
  );
  requestAnimationFrame(loop);
}
applyLayout();
home();
loop(performance.now());
$("loading").hidden = true;
// 处理微信登录回调 / 恢复会话，异步刷新账号按钮；不阻塞游戏启动。
(async () => {
  const r = await cloudApp
    .restoreAuth()
    .catch(() => ({ session: null, error: null }));
  if (r.error) toast("登录状态恢复失败：" + r.error);
  if (r.session) {
    const who = identity.get();
    cloudApp
      .ensurePlayer(r.session.user.name || who.name, who.avatar)
      .catch(() => {});
  }
  await refreshAccount();
})();
function readInvite() {
  const invite = location.hash.match(/^#room=(\d{6})$/);
  if (!invite || active || net) return;
  if (preview) closeGallery();
  select("friend", invite[1]);
  // Reopening the same link after cancelling should trigger another hash change.
  if (location.protocol !== "file:")
    history.replaceState(null, "", location.pathname + location.search);
}
addEventListener("hashchange", readInvite);
readInvite();
