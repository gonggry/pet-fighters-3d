import { practiceInput, scorePractice } from "./practice.js";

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
export const stages = ["云上春庭", "月影竹林", "珊瑚海湾", "极光雪原", "霓虹天台", "熔岩工坊", "星空列车", "糖果王国", "深海遗迹", "云端神殿", "萤火森林", "冠军竞技场"];
export const validStage = n => Number.isInteger(n) && n >= 0 && n < stages.length;
// ai11 娱乐玩法：竞技默认 classic，娱乐模式各自独立规则。排位赛强制 classic 且关闭机关。
export const modes = [
  { id: "classic", name: "经典对战", hint: "先赢两局，标准竞技规则" },
  { id: "brawl", name: "四人乱斗", hint: "各自为战，最后存活者获胜" },
  { id: "control", name: "据点争夺", hint: "占据中央擂台累积占领值" },
  { id: "items", name: "道具大乱斗", hint: "随机道具与机关齐飞" },
  { id: "mayhem", name: "无限火力", hint: "技能冷却极短、能量飞涨" },
  { id: "morph", name: "随机变身", hint: "每隔数秒随机更换角色" },
];
export const validMode = m => modes.some(x => x.id === m);
// 每张地图的机关类型；前 3 张竞技地图无机关。
export const hazards = [null, null, null, "ice", "boost", "lava", "wind",
  "bounce", "lowgrav", "updraft", "buff", "finale"];
export const hazardOf = map => hazards[map] || null;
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
// 2v2 area skills strike every enemy in range. Single-target moves only hit the nearest one.
const multiTwo = new Set([2, 5]);
const multiSuper = new Set([2, 5]);

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const teamOf = (g, i) => g.p[i].team ?? (g.p.length === 2 ? i : i < g.p.length / 2 ? 0 : 1);
export const fightersPerTeam = (g) => g.p.length / 2;
const fighter = (id, i, size) => {
  const half = size / 2,
    team = i < half ? 0 : 1,
    slot = i % half,
    x =
      size === 2
        ? i
          ? 2.45
          : -2.45
        : (team ? 1 : -1) * (1.5 + (half - 1 - slot) * 1.85);
  return {
    id,
    team,
    x,
    y: 0,
    vx: 0,
    vy: 0,
    dir: team ? -1 : 1,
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
  };
};
export function match(ids, map = 0, opts = {}) {
  const mode = opts.mode === "boss" ? "boss" : validMode(opts.mode) ? opts.mode : "classic";
  const hazard = opts.hazard === true && mode !== "classic" ? hazardOf(map) : null;
  const g = {
    p: ids.map((id, i) => fighter(id, i, ids.length)),
    mode, hazard,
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
    // 娱乐模式状态
    ...(mode === "control" ? { hold: -1, cap: 0, capScore: [0, 0] } : {}),
    ...(mode === "items" ? { drops: [] } : {}),
    ...(mode === "morph" ? { morphAt: 360 } : {}),
  };
  // 经典模式保持与原版完全一致的对象结构，回放基线逐字节不变。
  if (mode === "classic" || !hazard) delete g.hazard;
  if (mode === "classic") delete g.mode;
  if (mode === "boss") { g.boss = 1; g.p[2].hp = 280; g.clock = 5400; g.p.forEach((p,i)=>p.x=[-3,-1.6,2.5][i]); }
  if (mode === "brawl") g.score = ids.map(()=>0);
  if (mode === "brawl") g.p.forEach((p, i) => (p.team = i));
  return g;
}
// Created only by the offline client. Live matches never inherit a training flag.
export function training(ids, map = 0) {
  const g = match(ids.slice(0, 2), map);
  g.drill = { block: false, damage: 0, chain: 0 };
  g.p[0].sp = 100;
  g.p[0].x = -1.35;
  g.p[1].x = 1.35;
  g.phase = "fight";
  g.wait = 0;
  return g;
}
function effect(g, kind, i, x, y, n = 0, t = -1) {
  g.fx.push({ key: ++g.serial, kind, i, t, x, y, n, tick: g.tick });
  if (g.fx.length > 24) g.fx.shift();
}
function pose(p, act, t) {
  p.act = act;
  p.left = p.len = t;
}
function energy(p, v) {
  p.sp = clamp(p.sp + v, 0, 100);
}
// Nearest living enemy along the ground. Falls back to the current facing when none remain.
function nearestEnemy(g, p, self = -1, facingX = null) {
  const ownX = facingX === null ? p.x : facingX[self];
  let best = null,
    dist = Infinity;
  for (let j = 0; j < g.p.length; j++) {
    const e = g.p[j];
    if (j === self || e === p || e.team === p.team || e.hp <= 0) continue;
    const d = Math.abs((facingX === null ? e.x : facingX[j]) - ownX);
    if (d < dist) {
      dist = d;
      best = e;
    }
  }
  return best;
}
function facing(g, p, self = -1, facingX = null) {
  const e = nearestEnemy(g, p, self, facingX);
  if (!e) return p.dir;
  const dx = facingX === null ? e.x - p.x : facingX[g.p.indexOf(e)] - facingX[self];
  return Math.sign(dx) || p.dir;
}
function impact(g, i, j, damage, push, lift = 0, ice = 0, comboFrame) {
  let a = g.p[i],
    b = g.p[j];
  if (!b || a.team === b.team || b.inv > 0 || b.hp <= 0) return;
  const dir = b.x >= a.x ? 1 : -1;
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
    effect(g, "counter", j, b.x, 1.1, 0, i);
    g.freeze = Math.max(g.freeze, 5);
    return;
  }
  // A timed guard preserves shield and grants a short opportunity to retaliate.
  if (guard && b.precise && !b.guardLock) {
    b.guardLock = 45;
    b.precise = 0;
    b.parry = 12;
    b.inv = 8;
    energy(b, 13);
    effect(g, "block", i, tx, 1.2, 0, j);
    b.perfectAt = g.tick;
    g.freeze = Math.max(g.freeze, 3);
    return;
  }
  let broken = false;
  if (guard) {
    b.shield = Math.max(0, b.shield - damage * (a.id === 2 ? 3.85 : 3.4) - 4);
    if (b.shield > 0) {
      b.vx = dir * push * 0.39;
      b.parry = 6;
      energy(b, 5);
      effect(g, "block", i, tx, 1.2, damage, j);
      g.freeze = Math.max(g.freeze, 3);
      return;
    }
    broken = true;
  }
  // Use the strike-phase credit. A simultaneous incoming hit must not
  // change this attack, but previous landed targets of the same attack still count.
  const credit = comboFrame ? comboFrame.attack[i] : a;
  if (credit.act !== "super" && credit.grace && credit.combo >= 4)
    damage = Math.max(1, Math.round(damage * Math.max(.6, 1 - (credit.combo - 3) * .08)));
  if (a.id === 7 && a.act === "two" && broken) damage += 4;
  if (a.id === 4 && a.act === "two" && a.combo >= 2) energy(a, 2);
  if(a.id===6 && a.evadedAt && g.tick-a.evadedAt<27 && a.act==="hit")damage+=3;
  b.hp = Math.max(0, b.hp - damage);
  b.trauma = broken ? 1 : Math.min(1, 0.35 + damage * 0.035);
  b.vx = dir * push;
  b.vy = Math.max(b.vy, lift);
  b.slow = Math.max(b.slow, ice);
  const braced = b.id === 0 && b.act === "two" && b.len-b.left < 14 && damage <= 6;
  if (!braced && (b.act !== "super" || broken))
    pose(b, "hurt", broken ? 43 : lift ? 26 : 14);
  if (b.act === "hurt" && credit.act !== "super" && credit.grace && credit.combo >= 7) {
    // Only this newly earned anti-loop protection waits until all currently
    // committed strikes and projectiles have resolved. Legacy mode events
    // and other existing invulnerability/guard branches remain immediate.
    if (comboFrame) comboFrame.pendingAntiLoop |= 1 << j;
    else b.inv = 22;
    b.left = Math.min(b.left, 10);
    b.vx = dir * .25;
  }
  b.chain = 0;
  b.inputs.length = 0;
  b.combo = 0;
  if (comboFrame) {
    comboFrame.interrupted |= 1 << j;
    credit.combo = credit.grace ? credit.combo + 1 : 1;
    credit.grace = 48;
  }
  // Keep the ordinary live counter for legacy on-hit effects and drill
  // bookkeeping; strike-phase credit controls damage separately.
  a.combo = a.grace ? a.combo + 1 : 1;
  a.grace = 48;
  if (g.drill && i === 0) {
    g.drill.damage = (a.combo === 1 ? 0 : g.drill.damage) + damage;
    g.drill.chain = a.combo;
    if (g.trial) g.trial.moves = a.combo===1 ? [a.act] : [...g.trial.moves,a.act].slice(-3);
  }
  const gain = g.mode === "mayhem" ? 2 : 1;
  if (a.act !== "super") energy(a, (damage + 4) * gain);
  energy(b, damage * 0.68 * gain);
  effect(g, broken ? "break" : "hit", i, tx, b.y + 1.24, damage, j);
  g.freeze = Math.max(
    g.freeze,
    broken ? 9 : damage >= 15 ? 7 : damage >= 10 ? 5 : damage <= 4 ? 2 : 3,
  );
}
// ---- ai11 地图机关：全部基于 g.tick 计算，保证联机两端确定性同步 ----
const hazardPhase = (g, period) => g.tick % period;
// 影响水平位移倍率：加速带/阵风/冰面滑行/风场
function hazardWalk(g, p) {
  if (!g.hazard) return 1;
  switch (g.hazard) {
    case "boost":
      // 霓虹天台：位于中央加速带时提速
      return Math.abs(p.x) < 1.7 && g.tick%240<150 ? 1.42 : 1;
    case "wind":
      // 星空列车：周期性横风，方向由 tick 决定
      return 1 + 0.24 * Math.sin(hazardPhase(g, 240) / 240 * Math.PI * 2);
    case "ice":
      // 极光雪原：冰面更难急停（惯性更大），位移本身略增
      return 1.1;
    case "updraft":
      // 云端神殿：浮空区域水平阻力更小
      return p.y > 0 ? 1.16 : 1;
    default:
      return 1;
  }
}
// 落地反弹与重力修正
function hazardVertical(g, p) {
  if (!g.hazard) return null;
  if (g.hazard === "updraft" && p.y>0 && Math.abs(p.x)<1.8)return .0075;
  if (g.hazard === "lowgrav" && p.y > 0 && Math.abs(p.x)<4.8) return 0.0062; // 深海遗迹低重力
  if (g.hazard === "bounce" && p.landed === 6 && !p.y && Math.abs(p.x)<1.8 && !p.bounced) {
    // 糖果王国弹跳软糖：落地瞬间弹起
    p.vy = 0.128; p.bounced = true;
    p.landed = 0;
    effect(g, "dust", g.p.indexOf(p), p.x, 0.1);
  }
  return null;
}
// 持续区域伤害/增益：熔岩喷发、萤火增益
function hazardArea(g) {
  if (!g.hazard) return;
  if (g.hazard === "lava") {
    // 熔岩工坊：每 300 tick 一轮，喷射期 60 tick 站在中央受击
    const ph = hazardPhase(g, 300);
    if (ph >= 210 && ph < 270 && ph % 6 === 0) {
      for (let i = 0; i < g.p.length; i++) {
        const p = g.p[i];
        if (p.hp > 0 && p.y < 0.6 && Math.abs(p.x) < 3.2 && p.inv <= 0) {
          p.hp = Math.max(0, p.hp - 4);
          p.vy = Math.max(p.vy, 0.09);
          p.inv = 18;
          pose(p, "hurt", 14);
          effect(g, "hit", i, p.x, 1.1, 4);
        }
      }
    }
  }
  if (g.hazard === "buff") {
    // 萤火森林：每 360 tick 在中央降下增益，站在光环内的角色回血并充能
    if (hazardPhase(g, 360) < 90) {
      for (let i = 0; i < g.p.length; i++) {
        const p = g.p[i];
        if (p.hp > 0 && Math.abs(p.x) < 1.6) {
          p.hp = Math.min(100, p.hp + 0.25);
          energy(p, 0.4);
        }
      }
    }
  }
}
// A direction is continuous. Presses are retained individually until consumed or expired.
function move(g, i, mask, facingX) {
  const p = g.p[i],
    d = facing(g, p, i, facingX);
  const edge = mask & ~p.prev;
  p.prev = mask;
  const run = (p.run = Number(!!(mask & K.right)) - Number(!!(mask & K.left)));
  const mayhem = g.mode === "mayhem";
  for (let k = 0; k < 3; k++) p.cd[k] = Math.max(0, p.cd[k] - (mayhem ? 3 : 1));
  for (const k of ["grace", "inv", "slow", "landed", "parry"]) if (p[k]) p[k]--;
  if (p.precise) p.precise--;
  if (p.guardLock) p.guardLock--;
  if (edge & K.guard && !p.left && !p.y && !p.guardLock)
    p.precise = p.id === 1 ? 6 : 4;
  if (p.act === "hurt" && p.y > 0 && p.vy < 0 && p.left <= 14 &&
      edge & K.dash && !p.cd[0]) {
    p.left = 0;
    p.vy = -.045;
    p.inv = 8;
    p.recovered = g.tick;
  }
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
  const canCancel = attacking && elapsed >= (p.chain === 3 ? 14 : p.id===4 && p.combo ? 7 : 8);
  const evade = p.act === "dash" && elapsed >= 5;
  const free = !p.left;
  if (free || canCancel || evade) p.dir = d;
  const chord = attacking && elapsed <= 3;
  if (has(K.jump) && !p.y && (free || evade || canCancel || chord)) {
    use(K.jump);
    p.vy = p.id===1 && run ? .215 : .202;
    p.landed = 0;
    if (!chord) {
      p.act = "jump";
      p.left = 0;
    }
    p.vx *= 0.26;
    effect(g, "dust", i, p.x, 0.1);
  }
  const air = !!(p.y || p.vy);
  // Hold guard + special for a heavy palm. Releasing special commits it.
  if(p.id===0 && p.act==="charge"){
    if((mask&K.two) && p.left>1){
      p.vx*=.5;
      return;
    }
    const amount=p.len-p.left;
    pose(p,"two",38);use(K.two);p.cd[2]=cds[2];p.charged=amount;
  }else if(p.charged && p.act!=="two")delete p.charged;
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
    } else if(!air && p.id===0 && mask&K.guard && has(K.two) && !p.cd[2]){
      begin("charge",40,K.two);
    } else if (has(K.two) && !p.cd[2]) {
      begin("two", 38, K.two);
      p.cd[2] = cds[2];
    } else if (has(K.one) && !p.cd[1]) {
      begin("one", 30, K.one);
      p.cd[1] = cds[1];
    } else if (has(K.dash) && !p.cd[0]) {
      begin("dash", 12, K.dash);
      if(p.id===6 && run===-d)p.evadedAt=g.tick;
      p.vx = (run || d) * 0.21;
      p.cd[0] = p.id === 6 ? 31 : cds[0];
      p.inv = p.recovered === g.tick || (run === -d && p.id === 6) ? 8 : 6;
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
  if (p.act !== "guard") p.shield = Math.min(100, p.shield + (mayhem ? 0.5 : 0.225));
  if (mayhem && p.hp > 0) energy(p, 0.32);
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
  const walk = run * mobility * 0.082 * pets[p.id][7] * (p.slow ? 0.55 : 1) * hazardWalk(g, p);
  if(g.hazard === "ice" && Math.abs(p.x)<3.8) {
    p.slide = mobility ? (p.slide || 0)*.82 + walk*.18 : 0;
    p.x += p.slide;
  } else p.x += walk;
  if(g.hazard==="wind") p.x += .023*Math.sin(g.tick*Math.PI/120);
  if(g.hazard==="finale" && g.clock < 900 && Math.abs(p.x)<1.65) energy(p,.7);
  const target = p.act === "super" ? nearestEnemy(g, p, i) : null;

  if (p.act === "two" && [0, 3, 4, 6, 7].includes(p.id) && t > 3 && t < 15)
    p.x += p.dir * (p.id === 3 ? 0.221 : 0.14);
  if (p.act === "hit" && t === 2)
    effect(g, "swish", i, p.x, p.y + 1.04, p.chain);
  if (p.act === "hit" && t < 6 && !run)
    p.x += p.dir * [0, 0.01, 0.025, 0.063, 0.095, 0.077][t];
  if (p.act === "super" && t >= 19 && t < 29 && target)
    p.x += p.dir * Math.min(0.36, Math.max(0, Math.abs(target.x - p.x) - 1.82));
  p.x = clamp(p.x + p.vx, -5.65, 5.65);
  p.vx *= p.act === "dash" ? 0.978 : 0.72;
  const wasAir = p.y > 0;
  const grav = hazardVertical(g, p);
  p.y = Math.max(0, p.y + p.vy);
  p.vy = p.y ? p.vy - (grav ?? 0.012) : 0;
  if (wasAir && !p.y) {
    if(p.bounced) delete p.bounced; else p.landed = 7;
    if (p.act === "jump") p.act = run ? "run" : "idle";
    effect(g, "dust", i, p.x, 0.04);
  }
}
function enemyHits(
  g,
  i,
  source,
  comboFrame,
  inRange,
  damage,
  push,
  lift = 0,
  ice = 0,
  multi = false,
) {
  let best = -1,
    bestDist = Infinity;
  for (let j = 0; j < g.p.length; j++) {
    const b = g.p[j];
    if (j === i || b.team === source.team || b.hp <= 0 || b.inv > 0) continue;
    const dist = (b.x - source.x) * source.dir;
    if (dist >= -0.25 && inRange(dist, b, source)) {
      if (multi) impact(g, i, j, damage, push, lift, ice, comboFrame);
      else if (dist < bestDist) {
        best = j;
        bestDist = dist;
      }
    }
  }
  if (!multi && best >= 0) impact(g, i, best, damage, push, lift, ice, comboFrame);
}
function strike(g, i, source, comboFrame) {
  const a = source,
    t = a.len - a.left;
  if (a.act === "hit" && t === (a.chain === 3 ? 9 : 6))
    enemyHits(
      g,
      i,
      a,
      comboFrame,
      (dist, b) =>
        dist < extent(a) + reach[b.id] + 0.025 && Math.abs(a.y - b.y) < 1.52,
      [0, 5, 6, 10][a.chain] + (a.id === 2 ? 1 : 0),
      a.chain === 3 ? 0.225 : 0.066,
      a.chain === 3 ? 0.112 : 0,
    );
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
      const range = [2.42, 2.86, 3.44, 2.38, 2.3, 3.24, 2.65, 2.65][a.id];
      enemyHits(
        g,
        i,
        a,
        comboFrame,
        (dist, b) => dist < range && Math.abs(a.y - b.y) < 1.52,
        [16, 10, 19, 6, 5, 13, 9, 11][a.id]+(a.id===0 ? Math.floor((a.charged||0)/4) : 0),
        last ? 0.26 : 0.02,
        last ? 0.128 : 0,
        a.id === 5 ? 120 : 0,
        multiTwo.has(a.id),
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
      (t - 29) % gap === 0
    ) {
      const last = t === 29 + gap * (count - 1);
      const range = [5.4, 5, 5, 5, 5, 6, 5, 5][a.id];
      enemyHits(
        g,
        i,
        a,
        comboFrame,
        (dist, b) => Math.abs(dist) < range && Math.abs(a.y - b.y) < 2,
        [34, 16, 38, 4, 6, 31, 9, 18][a.id],
        last ? 0.47 : 0,
        last ? 0.195 : 0,
        a.id === 5 ? 160 : 0,
        multiSuper.has(a.id),
      );
    }
  }
}
function separate(g) {
  const n = g.p.length;
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++) {
      const p = g.p[a],
        q = g.p[b];
      if (p.team === q.team || p.hp <= 0 || q.hp <= 0) continue;
      if (Math.abs(p.y - q.y) >= 1.32) continue;
      const radius = (reach[p.id] + reach[q.id] + 0.17) / 2;
      let gap = q.x - p.x;
      if (Math.abs(gap) >= 2 * radius) continue;
      if (gap === 0) gap = a < b ? -0.001 : 0.001;
      const sign = gap < 0 ? -1 : 1,
        mid = clamp((p.x + q.x) / 2, -5.65 + radius, 5.65 - radius);
      p.x = mid - radius * sign;
      q.x = mid + radius * sign;
    }
  // Clamp after any chain push so bodies never leave the arena.
  for (const p of g.p) p.x = clamp(p.x, -5.65, 5.65);
}
// 娱乐模式的逐帧逻辑：随机变身、道具、据点、机关区域效果。
function modeTick(g) {
  if (g.hazard) hazardArea(g);
  if (g.boss) {
    const chief = g.p[2];
    const stage = chief.hp <= 84 ? 3 : chief.hp <= 180 ? 2 : 1;
    if(stage > g.boss) {
      g.boss = stage;
      chief.sp = 100;
      chief.inv = 35;
      effect(g,"power",2,chief.x,1);
    }
    if(stage > 1 && g.tick % 240 === 0 && chief.hp>0)
      for(let j=0;j<2;j++) if(g.p[j].y<.35)
        impact(g,2,j,stage*3,.14,.12);
  }
  if (g.mode === "morph" && --g.morphAt <= 0) {
    g.morphAt = 360;
    for (let i = 0; i < g.p.length; i++) {
      const p = g.p[i];
      const before = p.id;
      if (!p.hp) continue;
      p.id = (before+1+((Math.imul(g.tick+g.map*23+i*71,0x9e3779b1)>>>12)%(pets.length-1)))%pets.length;
      pose(p, "idle", 12);
      p.cd = [0, 0, 0];
      energy(p, 30);
      effect(g, "power", i, p.x, 1.2);
    }
  }
  if (g.mode === "items" && g.tick % 180 === 0 && g.drops.length < 4) {
    // 道具落点由 tick 决定，两端一致。kind: 0 治疗 1 能量 2 冲击波 3 护盾
    const roll=Math.imul(g.tick+g.map*617+g.p[0].id*47,0x9e3779b1)>>>0;
    g.drops.push({x:((roll>>>11)%83)/10-4.1,kind:(roll>>>21)%4,born:g.tick});
  }
  if (g.mode === "items") {
    const kinds = ["heal", "energy", "burst", "shield"];
    g.drops = g.drops.filter((d) => {
      if (g.tick - d.born > 600) return false;
      for (let i = 0; i < g.p.length; i++) {
        const p = g.p[i];
        if (p.hp > 0 && Math.abs(p.x - d.x) < 0.62 && p.y < 1.2) {
          if (d.kind === 0) p.hp = Math.min(100, p.hp + 22);
          else if (d.kind === 1) energy(p, 55);
          else if (d.kind === 2) {
            // 冲击波：击退附近对手
            for (let j = 0; j < g.p.length; j++)
              if (g.p[j].team !== p.team && g.p[j].hp > 0 && Math.abs(g.p[j].x - p.x) < 2)
                impact(g, i, j, 7, 0.2, 0.06);
          } else p.shield = 100;
          effect(g, "power", i, p.x, 1.4, d.kind);
          d.x = NaN;
          return false;
        }
      }
      return true;
    });
  }
  if (g.mode === "control" && g.phase === "fight") {
    // 据点争夺：站在中央擂台（|x|<1.4）的队伍累积占领值，先达 100 得一分。
    let holder = -1, count = 0;
    for (let i = 0; i < g.p.length; i++) {
      const p = g.p[i];
      if (p.hp > 0 && Math.abs(p.x) < 1.4) {
        if (holder === -1 || holder === p.team) { holder = p.team; count++; }
        else { holder = -2; break; } // 双方混战，暂停占领
      }
    }
    if (holder >= 0 && count > 0) {
      if (g.hold !== holder) { g.hold = holder; g.cap = 0; }
      g.cap = Math.min(100, g.cap + 1);
      if (g.cap >= 100) {
        g.capScore[holder]++;
        g.cap = 0;
        g.hold = -1;
        for (const p of g.p) if (p.team === holder) energy(p, 20);
        effect(g, "ko", g.p.findIndex((p) => p.team === holder), 0, 1);
      }
    }
  }
}
function simulate(g, keys) {
  g.tick++;
  if (g.phase === "end") return;
  if (g.phase === "round" || g.phase === "ready") {
    if (--g.wait <= 0) {
      if (g.phase === "ready") g.phase = "fight";
      else if (g.score.includes(2)) g.phase = "end";
      else {
        let next = match(
          g.p.map((p) => p.id),
          g.map, {mode:g.mode, hazard:!!g.hazard},
        );
        delete g.extra;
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
  if (!g.ot && !g.drill) g.clock--;
  if (g.mode || g.hazard) modeTick(g);
  if (g.drill) {
    const fire = g.drill.returnFire && g.tick % 150 === 48;
    const dummy = g.drill.pace ? practiceInput(g, K) : fire ? K.one : 0;
    keys = [keys[0], g.drill.block ? K.guard : dummy];
  }
  const starts = g.p.map((p) => p.x);
  // In classic 2v2, all early facing decisions see the same positions.
  // Crossing updates the next eligible move; authored action locks remain.
  const facingX = g.p.length === 4 && !g.mode ? starts : null;
  for (let i = 0; i < g.p.length; i++)
    if (g.p[i].hp > 0) move(g, i, keys[i] | 0, facingX);
  separate(g);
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
  // Collect simultaneous hits before any fighter's hurt state can erase another attack.
  const snaps = g.p.map((p) => ({ ...p }));
  // Drills, lessons and timed trials keep their legacy impact and combo
  // lifecycle. In particular, the dummy's heal-on-combo-end uses that timing.
  const comboFrame = g.drill ? null : { attack: snaps, interrupted: 0, pendingAntiLoop: 0 };
  for (let i = 0; i < g.p.length; i++)
    if (snaps[i].hp > 0) strike(g, i, snaps[i], comboFrame);
  g.shots = g.shots.filter((s) => {
    s.x += s.v;
    let hit = -1,
      best = Infinity;
    const owner = g.p[s.i];
    for (let j = 0; j < g.p.length; j++) {
      const p = g.p[j];
      if (j === s.i || p.team === owner.team || p.inv > 0 || p.hp <= 0) continue;
      if (
        Math.abs(p.x - s.x) < 0.9 &&
        Math.abs(p.y + 1 - s.y) < 1.13
      ) {
        const d = Math.abs(p.x - s.x);
        if (d < best) {
          best = d;
          hit = j;
        }
      }
    }
    if (hit >= 0) {
      const id = owner.id;
      if (g.drill && s.i === 0) g.drill.shotHit = g.tick;
      impact(
        g,
        s.i,
        hit,
        [11, 10, 13, 9, 10, 9, 10, 12][id],
        0.157,
        0,
        id === 5 ? 98 : 0,
        comboFrame,
      );
      return false;
    }
    return Math.abs(s.x) < 7;
  });
  // An incoming damaging hit ends the uninterrupted combo for next tick,
  // regardless of which of the simultaneous impacts was applied first.
  if (comboFrame) for (let i = 0; i < g.p.length; i++) {
    if (comboFrame.interrupted & (1 << i)) g.p[i].combo = 0;
    if (comboFrame.pendingAntiLoop & (1 << i)) g.p[i].inv = Math.max(g.p[i].inv, 22);
  }
  if (g.drill) {
    const a = g.p[0],
      b = g.p[1];
    if (g.drill.pace) scorePractice(g);
    if ((g.drill.returnFire || g.drill.pace) && !a.hp) a.hp = 100;
    if (b.hp === 0 || !a.combo) b.hp = 100;
    if (a.act !== "super") a.sp = 100;
    return;
  }
  // 同帧交手和已发射的道具先结算。之后倒下的角色不再出招、挡路或自动起身。
  if (g.p.length > 2) {
    for (const p of g.p) {
      if (p.hp > 0 || p.act === "ko") continue;
      pose(p, "ko", 0);
      p.inputs.length = 0;
      p.vx = p.vy = p.y = p.run = p.gait = p.prev = p.combo = p.chain = 0;
    }
  }
  // 四人乱斗：各自为战，存活人数 <=1 或时间耗尽时按剩余血量裁决。
  if (g.mode === "brawl") {
    const alive = g.p.filter((p) => p.hp > 0);
    if (alive.length <= 1 || !g.clock) {
      alive.sort((a,b)=>b.hp-a.hp);
      const top = alive[0]?.hp === alive[1]?.hp ? null : alive[0];
      g.phase = "end";
      g.winner = top ? top.team : -1;
      g.timeout = alive.length > 1;
      if (top) {
        g.score[top.team]++;
        effect(g, "ko", g.p.indexOf(top), top.x, 1);
      }
      return;
    }
    return;
  }
  if(g.boss) {
    if(!g.p[2].hp || !g.clock || !g.p[0].hp && !g.p[1].hp) {
      g.winner = g.p[2].hp ? 1 : 0; g.score[g.winner]++; g.phase="end";
    }
    return;
  }
  // 据点争夺：占领值满 2 分或时间耗尽时按占领分裁决，血量作平局裁决。
  if (g.mode === "control") {
    const decided = g.capScore[0] >= 2 || g.capScore[1] >= 2;
    const hp = [0,0];
    for(const p of g.p) hp[p.team]+=p.hp;
    if (decided || !g.clock || !hp[0] || !hp[1]) {
      g.phase = "end";
      const diff = !hp[0] || !hp[1] ? hp[0]-hp[1] : g.capScore[0]-g.capScore[1] || hp[0]-hp[1];
      g.winner = diff>0 ? 0 : diff<0 ? 1 : -1;
      g.score = g.capScore.slice();
      g.timeout = !g.clock;
    }
    return;
  }
  if(g.bench && g.p.some((p,i)=>!p.hp && g.bench[i].length)) return;
  if (!g.p.some((p) => p.team === 0 && p.hp > 0) || !g.p.some((p) => p.team === 1 && p.hp > 0) || !g.clock) {
    const left = [0, 0];
    for (const p of g.p) left[p.team] += p.hp;
    if (left[0] === left[1]) {
      if (!g.ot) g.extra = 900;
      else if (--g.extra <= 0) {
        g.phase = "end";
        g.winner = g.score[0] === g.score[1] ? -1 : g.score[0] > g.score[1] ? 0 : 1;
        g.timeout = true;
        return;
      }
      g.ot = true;
      g.clock = 0;
      if (!left[0]) {
        // Both teams down to the last fighter: revive one representative each.
        for (const team of [0, 1]) {
          const alive = g.p.find((p) => p.team === team);
          if (alive) {
            alive.hp = 1;
            if (alive.act === "ko") pose(alive, "idle", 0);
          }
        }
      }
      return;
    }
    g.winner = left[0] > left[1] ? 0 : 1;
    g.score[g.winner]++;
    g.phase = "round";
    g.wait = 138;
    g.shots = [];
    g.p.forEach((p) => {
      p.y = 0;
      pose(p, p.hp > 0 && p.team === g.winner ? "win" : "ko", 0);
    });
    const star = g.p.findIndex((p) => p.team === g.winner && p.hp > 0);
    effect(g, "ko", star < 0 ? 0 : star, 0, 1);
  }
}
export function bot(g, level, mem, rng = Math.random, index = 1) {
  let a = g.p[index];
  if (!a || (g.phase === "fight" && a.hp <= 0)) return 0;
  let b = nearestEnemy(g, a, index);
  if (!b) return (mem.keys = 0);
  let d = Math.abs(a.x - b.x),
    towards = a.x > b.x ? K.left : K.right;
  let away = towards === K.left ? K.right : K.left;
  if (g.tick < mem.next) return mem.keys;
  mem.next = g.tick + [19, a.id===1?18:a.id===5?11:13, 14][level] + Math.floor(rng() * 7);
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
  const threats = [];
  for (let j = 0; j < g.p.length; j++) {
    const e = g.p[j];
    if (j === index || e.team === a.team || e.hp <= 0) continue;
    if (Math.abs(e.x - a.x) < 2.55 && ["hit", "two", "super"].includes(e.act))
      threats.push(e);
  }
  const enemyShot = g.shots.some(
    (s) => g.p[s.i].team !== a.team && Math.abs(s.x - a.x) < 3,
  );
  let danger = enemyShot || threats.length > 0;
  let r = rng();
  if(g.mode==="control" && Math.abs(a.x)>1.37 && d>2.3)return (mem.keys=a.x>0?K.left:K.right);
  // Read visible recovery frames, never the opponent's pending input.
  if(level===1 && a.id===5 && d<2.55 && b.act==="hit" && !a.left && !a.cd[2] && r<.66)
    return (mem.keys=K.two);
  if (level === 1 && g.phase === "fight" && b.act === "hit" && d < 2.65) {
    if (b.len - b.left >= (b.chain === 3 ? 10 : 7) && r < .20 && !a.left)
      return (mem.keys = towards | K.hit);
    if (!a.cd[0] && a.shield < 40 && (a.x - b.x) * a.x <= 0 && r < .5)
      return (mem.keys = away | K.dash);
    if (!a.cd[1] && d > 2.25 && r < .17) return (mem.keys = K.one);
  }
  if (level === 2 && g.phase === "fight" && (r > .59 || a.shield < 36)) {
    // Decide from visible poses on the existing reaction timer, never from raw input.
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
    danger && r < [.34, a.id===5 ? .61 : .56, .57][level]
      ? a.id === 1 && !a.cd[2] && r < [0.05, 0.08, 0.34][level]
        ? 128
        : 32
      : a.sp >= 100 && d < 4.65
        ? 256
        : r < [.22, .13, .08][level]
          ? 0
          : d > 1.92
            ? !a.cd[1] && rng() < 0.32
              ? 64
              : towards | (rng() < 0.12 ? 4 : rng() < 0.17 ? 8 : 0)
            : !a.cd[2] && rng() < (a.id===1&&level===1 ? .1 : .44)
              ? 128
              : rng() < 0.82
                ? 16
                : away;
  return mem.keys;
}

export const chapters = [
  ["春庭初遇",0,4,60,"赢下对决"],
  ["逆风快车",6,3,40,"限时击倒"],
  ["冰海追击",8,5,50,"完成 3 连击并获胜"],
  ["竹林试心",1,2,55,"至少保留 35 生命获胜"],
  ["决赛之夜",11,7,45,"限时击倒"],
];
export const trials = [
  ["hit","two"],["hit","one"],["hit","hit","two"],["hit","two"],
  ["hit","hit","two"],["hit","two"],["hit","two"],["hit","hit","two"]
];
export function challenge(kind, roster, n=0, life=100) {
  const id=roster[0], chapter=chapters[n];
  if(kind==="trial"){
    const g=training([id,(id+1)%8],1);
    g.p[0].x=-.7; g.p[1].x=.7;
    g.trial={moves:[],grade:"",goal:trials[id]};
    return g;
  }
  if(kind==="boss") return match([id,(id+1)%7,7],11,{mode:"boss"});
  const story=kind==="story";
  const g=match([id,story?chapter[2]:(id+1+n*3)%8],story?chapter[1]:(2+n)%12);
  g.challenge=kind;
  g.clock=60*(story?chapter[3]:60);
  g.p[0].hp=life;
  if(story){
    g.chapter=n; g.best=0;
    if(hazardOf(g.map)) g.hazard=hazardOf(g.map);
  }
  if(kind==="relay") g.bench=[roster.slice(1),[(id+3)%8,(id+6)%8]];
  return g;
}
export function step(g,keys){
  if(g.phase==="end" && (g.challenge || g.trial)) return;
  simulate(g,keys);
  if(g.trial){
    const t=g.trial;
    if(t.goal.every((move,i)=>move===t.moves.at(i-t.goal.length))){
      t.grade=g.tick<=300?"S":g.tick<=900?"A":"B";
      g.phase="end";g.winner=0;g.score[0]=1;
    }
    return;
  }
  if(!g.challenge)return;
  if(g.chapter!==undefined) g.best=Math.max(g.best,g.p[0].combo);
  if(g.bench && g.phase==="fight"){
    for(let i=0;i<2;i++) if(!g.p[i].hp && g.bench[i].length) {
      const next=fighter(g.bench[i].shift(),i,2);
      next.inv=60;
      g.p[i]=next;
      g.shots=g.shots.filter(s=>s.i!==i);
      effect(g,"power",i,next.x,1);
    }
  }
  if(g.phase==="round" || g.clock===0 && g.phase==="fight"){
    if(!g.clock) {
      const diff=g.p[0].hp-g.p[1].hp+100*((g.bench?.[0].length||0)-(g.bench?.[1].length||0));
      g.winner=diff===0?-1:diff>0?0:1;
    }
    if(g.chapter===2 && g.best<3 || g.chapter===3 && g.p[0].hp<35 ||
       [1,4].includes(g.chapter) && g.p[1].hp>0) g.winner=1;
    g.phase="end";g.score=[+(g.winner===0),+(g.winner===1)];
  }
}
