// All timers use 60 Hz simulation ticks. Rendering never owns health or hit tests.
export const pets = [
  ["噜噜", "水豚", "爆发", "#ff922d", "橘子飞弹", "烈日冲拳", "黄金橘子拳", 1],
  [
    "绒月",
    "雪兔",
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
  ["小满", "水獭", "灵巧", "#23d6dc", "潮汐弹", "游龙双击", "碧海叠浪", 1.12],
  ["凛风", "白虎", "强攻", "#aca0ff", "破风啸", "穿云掌", "天雷震岳", 0.95],
];
export const stages = ["云上春庭", "月影竹林", "珊瑚海湾"];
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
export const specialHits = [
  [14],
  [31],
  [19],
  [10, 15, 20],
  [9, 14, 19, 24],
  [16],
  [11, 20],
  [14, 24],
];
export const ultCount = [1, 2, 1, 9, 6, 1, 4, 2];
// Authored distances from the body origin in arena units. Keep gameplay independent of rendering.
export const reach = [0.75, 0.66, 0.74, 0.69, 0.71, 0.72, 0.74, 0.79];
export const extent = (p) => (p.chain === 3 ? 1.56 : 1.32);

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
  inputs: [],
  run: 0,
  stride: 0,
  gait: 0,
  trauma: 0,
  landed: 0,
  parry: 0,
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
// Created only by the offline client. Live matches never inherit a training flag.
export function training(ids, map = 0) {
  const g = match(ids, map);
  g.drill = { block: false, damage: 0, chain: 0 };
  g.p[0].sp = 100;
  g.p[0].x = -1.35;
  g.p[1].x = 1.35;
  g.phase = "fight";
  g.wait = 0;
  return g;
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
  const from = a.x + dir * Math.min(Math.abs(b.x - a.x), extent(a));
  const tx =
    Math.abs(b.x - from) < 1.2
      ? (from + b.x - dir * reach[b.id]) / 2
      : b.x - dir * reach[b.id];
  let guard = b.act === "guard",
    counter = b.act === "two" && b.id === 1 && b.len - b.left < 31;
  if (counter) {
    pose(a, "hurt", 26);
    a.vx = -dir * 0.17;
    a.trauma = 0.73;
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
      b.parry = 6;
      energy(b, 5);
      effect(g, "block", 1 - i, tx, 1.2);
      g.freeze = 3;
      return;
    }
    broken = true;
  }
  b.hp = Math.max(0, b.hp - damage);
  b.trauma = broken ? 1 : Math.min(1, 0.35 + damage * 0.035);
  b.vx = dir * push;
  b.vy = Math.max(b.vy, lift);
  b.slow = Math.max(b.slow, ice);
  if (b.act !== "super" || broken)
    pose(b, "hurt", broken ? 43 : lift ? 26 : 14);
  b.chain = 0;
  b.inputs.length = 0;
  b.combo = 0;
  a.combo = a.grace ? a.combo + 1 : 1;
  a.grace = 48;
  if (g.drill && i === 0) {
    g.drill.damage = (a.combo === 1 ? 0 : g.drill.damage) + damage;
    g.drill.chain = a.combo;
  }
  if (a.act !== "super") energy(a, damage + 4);
  energy(b, damage * 0.68);
  effect(g, broken ? "break" : "hit", i, tx, b.y + 1.24, damage);
  g.freeze = Math.max(
    g.freeze,
    broken ? 9 : damage >= 15 ? 7 : damage >= 10 ? 5 : damage <= 4 ? 2 : 3,
  );
}
// A direction is continuous. Presses are retained individually until consumed or expired.
function move(g, i, mask) {
  const p = g.p[i],
    b = g.p[1 - i],
    d = Math.sign(b.x - p.x) || p.dir;
  const edge = mask & ~p.prev;
  p.prev = mask;
  const run = (p.run = Number(!!(mask & K.right)) - Number(!!(mask & K.left)));
  for (let k = 0; k < 3; k++) p.cd[k] = Math.max(0, p.cd[k] - 1);
  for (const k of ["grace", "inv", "slow", "landed", "parry"]) if (p[k]) p[k]--;
  if (!p.grace) p.combo = 0;
  // Keep one fully charged command alive through recovery while its key is
  // actually held. Taps still expire normally, and consuming it never auto-repeats.
  p.inputs = p.inputs.filter(
    (q) => --q.life > 0 || (q.k === K.super && mask & K.super && p.sp === 100),
  );
  for (const k of [K.jump, K.super, K.two, K.one, K.dash, K.hit])
    if (edge & k) {
      p.inputs = p.inputs.filter((q) => q.k !== k);
      p.inputs.push({ k, life: k === K.jump ? 7 : 11 });
    }
  const has = (k) => p.inputs.some((q) => q.k === k);
  const use = (k) => {
    p.inputs = p.inputs.filter((q) => q.k !== k);
  };
  if (p.left && !--p.left) p.act = "idle";
  const elapsed = p.len - p.left,
    attacking = p.act === "hit";
  const canCancel = attacking && elapsed >= (p.chain === 3 ? 14 : 8);
  const evade = p.act === "dash" && elapsed >= 5;
  const free = !p.left;
  if (free || canCancel || evade) p.dir = d;
  const chord = attacking && elapsed <= 3;
  if (has(K.jump) && !p.y && (free || evade || canCancel || chord)) {
    use(K.jump);
    p.vy = 0.202;
    p.landed = 0;
    if (!chord) {
      p.act = "jump";
      p.left = 0;
    }
    p.vx *= 0.26;
    effect(g, "dust", i, p.x, 0.1);
  }
  const air = !!(p.y || p.vy);
  const chainOK = canCancel || evade || !p.left;
  const begin = (act, frames, k) => {
    pose(p, act, frames);
    use(k);
    p.vx *= 0.22;
    if (act !== "hit") p.chain = 0;
  };
  if (chainOK) {
    if (has(K.super) && p.sp >= 100) {
      begin("super", 66, K.super);
      p.sp = 0;
      p.inv = 29;
      effect(g, "power", i, p.x, 1.2);
    } else if (has(K.two) && !p.cd[2]) {
      begin("two", 38, K.two);
      p.cd[2] = cds[2];
    } else if (has(K.one) && !p.cd[1]) {
      begin("one", 30, K.one);
      p.cd[1] = cds[1];
    } else if (has(K.dash) && !p.cd[0]) {
      begin("dash", 12, K.dash);
      p.vx = (run || d) * 0.21;
      p.cd[0] = cds[0];
      p.inv = 6;
      effect(g, "dust", i, p.x, 0.1);
    } else if (!air && mask & K.guard && p.shield > 1 && !p.left)
      p.act = "guard";
    else if (
      (has(K.hit) || mask & K.hit) &&
      (!p.left ||
        evade ||
        (attacking && has(K.hit) && p.chain < 3 && elapsed >= 11))
    ) {
      const chain =
        p.chain && g.tick - (p.last ?? -1000) < 42 ? (p.chain % 3) + 1 : 1;
      begin("hit", chain === 3 ? 26 : 17, K.hit);
      p.chain = chain;
      p.last = g.tick;
    } else if (!p.left) p.act = air ? "jump" : run ? "run" : "idle";
  }
  const t = p.len - p.left;
  if (p.act !== "guard") p.shield = Math.min(100, p.shield + 0.225);
  const mobility =
    {
      guard: 0.28,
      hurt: 0,
      super: 0,
      dash: 0,
      hit: air ? 0.83 : 0.6,
      one: 0.34,
      two: 0.22,
    }[p.act] ?? 1;
  const walk = run * mobility * 0.082 * pets[p.id][7] * (p.slow ? 0.55 : 1);
  p.x += walk;

  if (p.act === "two" && [0, 3, 4, 6, 7].includes(p.id) && t > 3 && t < 15)
    p.x += p.dir * (p.id === 3 ? 0.221 : 0.14);
  if (p.act === "hit" && t === 2)
    effect(g, "swish", i, p.x, p.y + 1.04, p.chain);
  if (p.act === "hit" && t < 6 && !run)
    p.x += p.dir * [0, 0.01, 0.025, 0.063, 0.095, 0.077][t];
  if (p.act === "super" && t >= 19 && t < 29)
    p.x += p.dir * Math.min(0.36, Math.max(0, Math.abs(b.x - p.x) - 1.82));
  p.x = clamp(p.x + p.vx, -5.65, 5.65);
  p.vx *= p.act === "dash" ? 0.978 : 0.72;
  const wasAir = p.y > 0;
  p.y = Math.max(0, p.y + p.vy);
  p.vy = p.y ? p.vy - 0.012 : 0;
  if (wasAir && !p.y) {
    p.landed = 7;
    if (p.act === "jump") p.act = run ? "run" : "idle";
    effect(g, "dust", i, p.x, 0.04);
  }
}
function strike(g, i, source = g.p[i]) {
  const a = source,
    b = g.p[1 - i],
    t = a.len - a.left,
    dist = (b.x - a.x) * a.dir;
  const near = (r) => dist >= -0.25 && dist < r && Math.abs(a.y - b.y) < 1.52;
  if (
    a.act === "hit" &&
    t === (a.chain === 3 ? 9 : 6) &&
    near(extent(a) + reach[b.id] + 0.025)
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
      v: a.dir * [0.146, 0.128, 0.11, 0.187, 0.164, 0.13, 0.18, 0.148][a.id],
    });
    effect(g, "cast", i, a.x, a.y + 1);
  }
  if (a.act === "two") {
    const times = specialHits[a.id];
    if (times.includes(t)) {
      const last = t === times.at(-1);
      effect(g, "wave", i, a.x, a.y + 0.92);
      if (near([2.42, 2.86, 3.44, 2.38, 2.3, 3.24, 2.65, 2.65][a.id]))
        impact(
          g,
          i,
          [16, 10, 19, 6, 5, 13, 9, 11][a.id],
          last ? 0.26 : 0.02,
          last ? 0.128 : 0,
          a.id === 5 ? 120 : 0,
        );
    }
  }
  if (a.act === "super") {
    if (t === 29) effect(g, "wave", i, a.x, 1.3);
    const count = ultCount[a.id],
      gap = Math.floor(24 / count);
    if (
      t >= 29 &&
      t < 29 + gap * count &&
      (t - 29) % gap === 0 &&
      Math.abs(b.x - a.x) < [5.4, 5, 5, 5, 5, 6, 5, 5][a.id] &&
      Math.abs(a.y - b.y) < 2
    ) {
      const last = t === 29 + gap * (count - 1);
      impact(
        g,
        i,
        [34, 16, 38, 4, 6, 31, 9, 18][a.id],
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
    // Buffer action edges during the stop. Never combine stale left/right directions.
    g.held = keys.map(
      (k, i) => (k & ~(K.left | K.right | K.guard)) | (g.held?.[i] || 0),
    );
    return;
  }
  if (g.held) {
    keys = keys.map((k, i) => k | g.held[i]);
    delete g.held;
  }
  const [a, b] = g.p;
  if (!g.ot && !g.drill) g.clock--;
  if (g.drill) keys = [keys[0], g.drill.block ? K.guard : 0];
  const starts = [a.x, b.x];
  move(g, 0, keys[0]);
  move(g, 1, keys[1]);
  let gap = b.x - a.x;
  const radius = (reach[a.id] + reach[b.id] + 0.17) / 2;
  if (Math.abs(gap) < 2 * radius && Math.abs(b.y - a.y) < 1.32) {
    let mid = clamp((a.x + b.x) / 2, -5.65 + radius, 5.65 - radius),
      sign = gap < 0 ? -1 : 1;
    a.x = mid - radius * sign;
    b.x = mid + radius * sign;
  }
  // Drive the foot cycle from distance actually travelled after separation and stage limits.
  for (const [i, p] of g.p.entries()) {
    const dx = p.x - starts[i];
    p.gait =
      !p.y &&
      p.run * dx > 0.002 &&
      !["dash", "hurt", "super", "two"].includes(p.act)
        ? Math.min(1, Math.abs(dx) / 0.058)
        : 0;
    if (p.gait) p.stride += (dx * p.dir * 2 * Math.PI) / 1.64;
  }
  // Collect simultaneous hits before either player's hurt state can erase the other attack.
  const simultaneous =
    b.act === "hit" || b.act === "one" || b.act === "two" || b.act === "super";
  const intent = simultaneous ? { ...b } : b;
  strike(g, 0);
  strike(g, 1, intent);
  g.shots = g.shots.filter((s) => {
    s.x += s.v;
    let p = g.p[1 - s.i],
      id = g.p[s.i].id;
    if (
      Math.abs(p.x - s.x) < 0.9 &&
      Math.abs(p.y + 1 - s.y) < 1.13 &&
      p.inv <= 0
    ) {
      impact(
        g,
        s.i,
        [11, 10, 13, 9, 10, 9, 10, 12][id],
        0.157,
        0,
        id === 5 ? 98 : 0,
      );
      return false;
    }
    return Math.abs(s.x) < 7;
  });
  if (g.drill) {
    if (b.hp === 0 || !a.combo) b.hp = 100;
    if (a.act !== "super") a.sp = 100;
    return;
  }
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
  // Being interrupted clears queued commands. Release the stale key before
  // attempting the next press, otherwise both bots can wait forever at full meter.
  if (
    a.sp === 100 &&
    mem.keys & K.super &&
    a.prev & K.super &&
    !a.inputs.some((q) => q.k === K.super)
  ) {
    mem.next = g.tick + 3;
    return (mem.keys = 0);
  }
  let danger =
    g.shots.some((s) => s.i === 0 && Math.abs(s.x - a.x) < 3) ||
    (d < 2.55 && ["hit", "two", "super"].includes(b.act));
  let r = rng();
  if (level === 2 && g.phase === "fight") {
    // Decide from visible poses on the existing reaction timer, never from raw input.
    const away = 3 - towards;
    const open = b.act === "hit" && b.len - b.left >= (b.chain === 3 ? 10 : 7);
    const retreat = (a.x > b.x ? 5.65 - a.x : a.x + 5.65) > 1.13;
    const blocked = a.parry || a.act === "guard";
    if (a.sp === 100 && d < 4.41 && !b.inv && (open || b.act !== "guard"))
      return (mem.keys = K.super);
    if (d < 2.29 && (open || (blocked && b.act === "idle")) && !a.left) {
      mem.next = g.tick + 9;
      return (mem.keys = towards | K.hit);
    }
    if (
      danger &&
      d < 2.6 &&
      retreat &&
      !a.cd[0] &&
      (a.shield < 36 || r < 0.21)
    ) {
      mem.next = g.tick + 8;
      return (mem.keys = away | K.dash);
    }
    if (d > 2.54 && d < 4.24 && b.act === "hit" && !a.cd[1])
      return (mem.keys = K.one);
    if (!danger && d < 1.94 && r < 0.58) return (mem.keys = towards | K.hit);
  }
  mem.keys =
    danger && r < [0.14, 0.48, 0.76][level]
      ? a.id === 1 && !a.cd[2]
        ? 128
        : 32
      : a.sp >= 100 && d < 4.65
        ? 256
        : r < [0.29, 0.13, 0.04][level]
          ? 0
          : d > 1.92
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
