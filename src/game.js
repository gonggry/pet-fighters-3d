// All timers use 60 Hz simulation ticks. Rendering never owns health or hit tests.
export const pets = [
  ["噜噜", "水豚", "爆发", "#ff922d", "橘子飞弹", "烈日冲拳", "黄金橘子拳", 1],
  [
    "噜妹",
    "水豚",
    "反击",
    "#ff76ab",
    "花瓣旋风",
    "樱花反弹",
    "樱花水晶盾",
    1.04,
  ],
  [
    "团团",
    "熊猫",
    "力量",
    "#58d8ad",
    "竹林掌风",
    "震地重击",
    "太极震山掌",
    0.89,
  ],
  [
    "绯绯",
    "狐狸",
    "敏捷",
    "#ff5b46",
    "狐火流星",
    "幻影突袭",
    "幻影九连击",
    1.18,
  ],
  ["年糕", "橘猫", "连击", "#ffca45", "铃铛弹", "猫爪连打", "暴走猫猫拳", 1.1],
  ["冰宝", "企鹅", "控制", "#63ccff", "雪球投掷", "寒冰新星", "极地冰封", 0.98],
];
export const stages = ["樱花庭院", "竹林山谷", "海滨落日"];
export const K = {
  left: 1,
  right: 2,
  jump: 4,
  dash: 8,
  hit: 16,
  guard: 32,
  one: 64,
  two: 128,
  super: 256,
};
export const cds = [38, 132, 246];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const fighter = (id, i) => ({
  id,
  x: i ? 2.45 : -2.45,
  y: 0,
  vx: 0,
  vy: 0,
  dir: i ? -1 : 1,
  hp: 100,
  sp: 0,
  shield: 100,
  cd: [0, 0, 0],
  act: "idle",
  left: 0,
  len: 0,
  prev: 0,
  chain: 0,
  combo: 0,
  grace: 0,
  buffer: 0,
  ttl: 0,
  slow: 0,
  inv: 0,
});
export function match(ids, map = 0) {
  return {
    p: ids.map(fighter),
    map,
    score: [0, 0],
    phase: "ready",
    wait: 132,
    clock: 3600,
    round: 1,
    winner: -1,
    tick: 0,
    freeze: 0,
    shots: [],
    fx: [],
    serial: 0,
    ot: false,
  };
}
function effect(g, kind, i, x, y, n = 0) {
  g.fx.push({ key: ++g.serial, kind, i, x, y, n, t: g.tick });
  if (g.fx.length > 14) g.fx.shift();
}
function pose(p, act, t) {
  p.act = act;
  p.left = p.len = t;
}
function energy(p, v) {
  p.sp = clamp(p.sp + v, 0, 100);
}
function impact(g, i, damage, push, lift = 0, ice = 0) {
  let a = g.p[i],
    b = g.p[1 - i],
    dir = b.x >= a.x ? 1 : -1;
  if (b.inv > 0 || b.hp <= 0) return;
  let guard = b.act === "guard",
    counter = b.act === "two" && b.id === 1 && b.len - b.left < 31;
  if (counter) {
    pose(a, "hurt", 26);
    a.vx = -dir * 0.17;
    a.hp = Math.max(0, a.hp - 9);
    energy(b, 15);
    b.inv = 16;
    effect(g, "counter", 1 - i, b.x, 1.1);
    g.freeze = 5;
    return;
  }
  let broken = false;
  if (guard) {
    b.shield = Math.max(0, b.shield - damage * 3.4 - 4);
    if (b.shield > 0) {
      b.vx = dir * push * 0.39;
      energy(b, 5);
      effect(g, "block", 1 - i, b.x - dir * 0.72, 1.2);
      g.freeze = 3;
      return;
    }
    broken = true;
  }
  b.hp = Math.max(0, b.hp - damage);
  b.vx = dir * push;
  b.vy = Math.max(b.vy, lift);
  b.slow = Math.max(b.slow, ice);
  if (b.act !== "super" || broken)
    pose(b, "hurt", broken ? 43 : lift ? 26 : 14);
  b.chain = 0;
  b.buffer = 0;
  b.combo = 0;
  a.combo = a.grace ? a.combo + 1 : 1;
  a.grace = 48;
  if (a.act !== "super") energy(a, damage + 4);
  energy(b, damage * 0.68);
  effect(g, broken ? "break" : "hit", i, b.x - dir * 0.48, b.y + 1.22, damage);
  g.freeze = damage >= 15 ? 7 : 3;
}
function move(g, i, mask) {
  const p = g.p[i],
    b = g.p[1 - i],
    d = Math.sign(b.x - p.x) || p.dir;
  const newKeys = mask & ~p.prev;
  p.prev = mask;
  let run = Number(!!(mask & 2)) - Number(!!(mask & 1));
  for (let k = 0; k < 3; k++) p.cd[k] = Math.max(0, p.cd[k] - 1);
  for (let k of ["grace", "inv", "slow", "ttl"]) if (p[k]) p[k]--;
  if (!p.grace) p.combo = 0;
  if (newKeys & 476) {
    p.buffer = newKeys & 476;
    p.ttl = 10;
  }
  if (!p.ttl) p.buffer = 0;
  if (p.left && !--p.left) p.act = "idle";
  let speed = 0.082 * pets[p.id][7] * (p.slow ? 0.55 : 1);
  if (!p.left) {
    p.dir = d;
    let key = p.buffer;
    if (key & 256 && p.sp >= 100) {
      pose(p, "super", 66);
      p.sp = 0;
      p.inv = 29;
      effect(g, "power", i, p.x, 1.2);
    } else if (key & 128 && !p.cd[2]) {
      pose(p, "two", 38);
      p.cd[2] = cds[2];
    } else if (key & 64 && !p.cd[1]) {
      pose(p, "one", 30);
      p.cd[1] = cds[1];
    } else if (key & 8 && !p.cd[0]) {
      pose(p, "dash", 12);
      p.vx = (run || d) * 0.238;
      p.cd[0] = cds[0];
      p.inv = 8;
      effect(g, "dust", i, p.x, 0.1);
    } else if (mask & 32 && p.shield > 1 && !p.y) p.act = "guard";
    else if ((key | mask) & 16) {
      p.chain = g.tick - (p.last || -1000) < 39 ? (p.chain % 3) + 1 : 1;
      p.last = g.tick;
      pose(p, "hit", p.chain === 3 ? 28 : 18);
    } else {
      if (key & 4 && !p.y) {
        p.vy = 0.202;
        effect(g, "dust", i, p.x, 0.1);
      }
      p.x += run * speed;
      p.act = p.y || p.vy ? "jump" : run ? "run" : "idle";
    }
    p.buffer = 0;
  }
  if (p.act !== "guard") p.shield = Math.min(100, p.shield + 0.225);
  let t = p.len - p.left;
  if (p.act === "two" && [0, 3, 4].includes(p.id) && t > 4 && t < 15)
    p.x += p.dir * (p.id === 3 ? 0.245 : 0.168);
  if (p.act === "hit" && t < 6) p.x += p.dir * 0.042;
  p.x = clamp(p.x + p.vx, -5.65, 5.65);
  p.vx *= p.act === "dash" ? 0.99 : 0.77;
  p.y = Math.max(0, p.y + p.vy);
  p.vy = p.y ? p.vy - 0.012 : 0;
}
function strike(g, i) {
  const a = g.p[i],
    b = g.p[1 - i],
    t = a.len - a.left,
    dist = (b.x - a.x) * a.dir;
  const near = (r) => dist >= -0.25 && dist < r && Math.abs(a.y - b.y) < 1.52;
  if (
    a.act === "hit" &&
    t === (a.chain === 3 ? 9 : 6) &&
    near(a.chain === 3 ? 2.73 : 2.54)
  ) {
    impact(
      g,
      i,
      [0, 5, 6, 10][a.chain] + (a.id === 2 ? 1 : 0),
      a.chain === 3 ? 0.225 : 0.066,
      a.chain === 3 ? 0.112 : 0,
    );
  }
  if (a.act === "one" && t === 12) {
    g.shots.push({
      i,
      x: a.x + a.dir * 0.76,
      y: a.y + 1.16,
      v: a.dir * [0.146, 0.128, 0.11, 0.187, 0.164, 0.13][a.id],
    });
    effect(g, "cast", i, a.x, a.y + 1);
  }
  if (a.act === "two") {
    const times = [[14], [31], [19], [10, 15, 20], [9, 14, 19, 24], [16]][a.id];
    if (times.includes(t)) {
      const last = t === times.at(-1);
      effect(g, "wave", i, a.x, a.y + 0.92);
      if (near([2.74, 2.86, 3.44, 2.64, 2.6, 3.24][a.id]))
        impact(
          g,
          i,
          [16, 10, 19, 6, 5, 13][a.id],
          last ? 0.26 : 0.02,
          last ? 0.128 : 0,
          a.id === 5 ? 120 : 0,
        );
    }
  }
  if (a.act === "super") {
    if (t === 29) effect(g, "wave", i, a.x, 1.3);
    const count = [1, 2, 1, 9, 6, 1][a.id],
      gap = Math.floor(24 / count);
    if (
      t >= 29 &&
      t < 29 + gap * count &&
      (t - 29) % gap === 0 &&
      Math.abs(b.x - a.x) < [6, 5, 5, 6, 5, 7][a.id] &&
      Math.abs(a.y - b.y) < 2
    ) {
      const last = t === 29 + gap * (count - 1);
      impact(
        g,
        i,
        [34, 16, 38, 4, 6, 31][a.id],
        last ? 0.47 : 0,
        last ? 0.195 : 0,
        a.id === 5 ? 160 : 0,
      );
    }
  }
}
export function step(g, keys) {
  g.tick++;
  if (g.phase === "end") return;
  if (g.phase === "round" || g.phase === "ready") {
    if (--g.wait <= 0) {
      if (g.phase === "ready") g.phase = "fight";
      else if (g.score.includes(2)) g.phase = "end";
      else {
        let next = match(
          g.p.map((p) => p.id),
          g.map,
        );
        Object.assign(g, next, {
          round: g.round + 1,
          score: g.score,
          tick: g.tick,
          serial: g.serial,
        });
      }
    }
    return;
  }
  if (g.freeze) {
    g.freeze--;
    g.held = keys.map((k, i) => k | (g.held?.[i] || 0));
    return;
  }
  if (g.held) {
    keys = keys.map((k, i) => k | g.held[i]);
    delete g.held;
  }
  const [a, b] = g.p;
  if (!g.ot) g.clock--;
  move(g, 0, keys[0]);
  move(g, 1, keys[1]);
  let gap = b.x - a.x;
  if (Math.abs(gap) < 2.13 && Math.abs(b.y - a.y) < 1.32) {
    let mid = clamp((a.x + b.x) / 2, -4.585, 4.585),
      sign = gap < 0 ? -1 : 1;
    a.x = mid - 1.065 * sign;
    b.x = mid + 1.065 * sign;
  }
  strike(g, g.tick % 2);
  strike(g, 1 - (g.tick % 2));
  g.shots = g.shots.filter((s) => {
    s.x += s.v;
    let p = g.p[1 - s.i],
      id = g.p[s.i].id;
    if (
      Math.abs(p.x - s.x) < 0.9 &&
      Math.abs(p.y + 1 - s.y) < 1.13 &&
      p.inv <= 0
    ) {
      impact(g, s.i, [11, 10, 13, 9, 10, 9][id], 0.157, 0, id === 5 ? 98 : 0);
      return false;
    }
    return Math.abs(s.x) < 7;
  });
  if (a.hp <= 0 || b.hp <= 0 || !g.clock) {
    if (a.hp === b.hp) {
      g.ot = true;
      g.clock = 0;
      if (!a.hp) a.hp = b.hp = 1;
      return;
    }
    g.winner = a.hp > b.hp ? 0 : 1;
    g.score[g.winner]++;
    g.phase = "round";
    g.wait = 138;
    g.shots = [];
    g.p.forEach((p, i) => {
      p.y = 0;
      pose(p, g.winner === i ? "win" : "ko", 0);
    });
    effect(g, "ko", g.winner, 0, 1);
  }
}
export function bot(g, level, mem, rng = Math.random) {
  let a = g.p[1],
    b = g.p[0],
    d = Math.abs(a.x - b.x),
    towards = a.x > b.x ? 1 : 2;
  if (g.tick < mem.next) return mem.keys;
  mem.next = g.tick + [25, 14, 8][level] + Math.floor(rng() * 7);
  let danger =
    g.shots.some((s) => s.i === 0 && Math.abs(s.x - a.x) < 3) ||
    (d < 2.55 && ["hit", "two", "super"].includes(b.act));
  let r = rng();
  mem.keys =
    danger && r < [0.14, 0.48, 0.76][level]
      ? a.id === 1 && !a.cd[2]
        ? 128
        : 32
      : a.sp >= 100 && d < 4.65
        ? 256
        : r < [0.29, 0.13, 0.04][level]
          ? 0
          : d > 2.35
            ? !a.cd[1] && rng() < 0.32
              ? 64
              : towards | (rng() < 0.12 ? 4 : rng() < 0.17 ? 8 : 0)
            : !a.cd[2] && rng() < 0.44
              ? 128
              : rng() < 0.82
                ? 16
                : 3 - towards;
  return mem.keys;
}
