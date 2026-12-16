import {
  group,
  color,
  oval,
  finish,
  ring,
  profile,
  cord,
  tuft,
  weld,
  limb,
  V,
  sin,
  cos,
  pi,
  max,
  min,
  abs,
  ease,
  mix,
  clamp,
} from "./sculpt.js";
import { face, palette } from "./faces.js";
import { extent, specialHits, ultCount } from "./game.js";
const honey = 0xffc040,
  vanilla = 0xffedcb,
  red = 0xc72e38;
function costume(chest, id, w, base, coat, ink, paw) {
  const bird = id === 5,
    panda = id === 2,
    fox = id === 3,
    bun = id === 1,
    tiger = id === 7;
  const fur = bird ? base : panda ? paw : base,
    lapel = panda ? 0xf4f1d8 : tiger ? 0x303b66 : ink;
  oval(
    chest,
    (x, y, z) =>
      color(fur).lerp(
        color(vanilla),
        ease((z - 0.52) * 9) * ease((0.29 - y) * 4),
      ),
    0,
    -0.057,
    0,
    w,
    0.468,
    w * 0.83,
    0,
    28,
    (v) => (v.x *= 1 - 0.12 * v.y),
  );
  // Harem trousers, sash, crossed lapels and stitched edges.
  oval(chest, ink, 0, -0.343, 0, w * 0.966, 0.205, w * 0.795, 0, 22);
  oval(chest, fur, 0, 0.266, 0, w * 0.56, 0.232, w * 0.57);
  const coatStyle = [true, false, true, true, false, false, true, true][id];
  if (coatStyle) {
    profile(
      chest,
      [
        [-0.35, w * 0.99, w * 0.8],
        [-0.22, w * 1.04, w * 0.837],
        [-0.09, w * 1.06, w * 0.851],
        [0.074, w * 1.02, w * 0.848],
        [0.18, w * 0.925, w * 0.746],
        [0.28, w * 0.62, w * 0.58],
      ],
      (x, y, z) => color(z > 0 && abs(x) < 0.24 + 0.69 * y ? vanilla : lapel),
    );
    for (let s of [-1, 1]) {
      const path = [
        [s * w * 0.74, 0.192, w * 0.477],
        [s * w * 0.45, 0.103, w * 0.767],
        [s * w * 0.165, -0.065, w * 0.874],
        [-s * w * 0.217, -0.22, w * 0.808],
      ];
      cord(chest, coat, path, 0.044);
      cord(
        chest,
        honey,
        path.map(([x, y, z]) => [x + s * 0.023, y - 0.023, z + 0.016]),
        0.011,
      );
    }
  }
  const belt = coatStyle ? coat : ink;
  profile(
    chest,
    [
      [-0.327, w * 1.03, w * 0.836],
      [-0.307, w * 1.046, w * 0.86],
      [-0.246, w * 1.058, w * 0.875],
      [-0.227, w * 1.044, w * 0.863],
    ],
    belt,
  );
  ring(chest, honey, 0, -0.303, 0, w * 1.04, 0.012, 0.83);
  oval(chest, honey, 0.038, -0.27, w * 0.875, 0.088, 0.075, 0.034);
  oval(chest, ink, 0.038, -0.27, w * 0.875 + 0.017, 0.058, 0.046, 0.028);
  if (bun) {
    profile(
      chest,
      [
        [-0.47, 0.512, 0.435],
        [-0.45, 0.52, 0.44],
        [-0.422, 0.496, 0.43],
        [-0.264, 0.354, 0.303],
      ],
      (x, y, z, j) => color(j === 0 ? vanilla : j === 1 ? 0xf788a8 : coat),
    );
  }
  if (fox || bun || id === 4 || id === 6 || bird) {
    ring(chest, coat, 0, 0.205, 0, w * 0.864, 0.104, 0.912).rotation.z = 0.097;
    ring(chest, coat, 0, 0.16, 0, w * 0.843, 0.064, 0.96).rotation.z = -0.16;
    const jewel = group(chest, 0.028, 0.125, w * 0.84 + 0.087);
    oval(jewel, honey, 0, 0, 0, 0.084, 0.084, 0.052);
    if (id === 4)
      cord(
        jewel,
        ink,
        [
          [-0.062, -0.014, 0.039],
          [0, -0.023, 0.056],
          [0.062, -0.014, 0.039],
        ],
        0.009,
      );
    else oval(jewel, ink, 0, 0, 0.034, 0.043, 0.043, 0.021);
    weld(jewel);
  }
  if (panda || tiger) {
    for (let i = -5; i <= 5; i++) {
      const t = i * 0.221;
      oval(
        chest,
        i ? 0x613432 : honey,
        sin(t) * w * 0.922,
        0.038 + 0.187 * (1 - cos(t)),
        cos(t) * w * 0.94,
        0.069,
        0.069,
        0.069,
        0,
        12,
      );
    }
  }
  weld(chest);
}
function train(parent, id, base, coat, ink) {
  const tail = group(parent);
  if (id === 3 || id === 4 || id === 7 || id === 6) {
    const bushy = id === 3,
      otter = id === 6;
    const path = [
      [-0.16, 0.02, 0],
      [-0.4, -0.12, 0.01],
      [-0.74, -0.01, 0.012],
      [-1.025, 0.286, 0.015],
      [-1.06, 0.612, 0.055],
      [-0.92, 0.783, 0.107],
    ];
    if (otter) {
      path.splice(3);
      path.push([-1.06, 0.092, 0], [-1.16, 0.22, 0]);
    }
    const w = bushy ? 0.235 : otter ? 0.134 : 0.084;
    if (bushy || otter) {
      oval(
        tail,
        (x, y, z) =>
          color(base).lerp(
            color(bushy ? vanilla : 0x442139),
            ease((y - 0.32) * 6),
          ),
        -0.677,
        0.114,
        -0.052,
        w,
        bushy ? 0.713 : 0.58,
        w * 1.02,
        0.959,
        28,
        (v) => {
          v.x += v.y * v.y * 0.78;
          v.z *= 1 + 0.26 * v.y;
        },
      );
      if (bushy)
        tuft(
          tail,
          vanilla,
          -1.078,
          0.674,
          -0.035,
          0.132,
          0.26,
          0.108,
          0.19,
          0.56,
        );
    } else {
      cord(tail, base, path, w, 22, 10);
      oval(tail, vanilla, ...path.at(-1), w, w, w);
      for (let i of [2, 3, 4])
        oval(
          tail,
          id === 7 ? ink : 0xcc5f16,
          ...path[i],
          w * 1.13,
          w * 1.13,
          w * 1.13,
        );
    }
  } else if (id === 1) oval(tail, vanilla, -0.29, 0.016, 0, 0.14, 0.14, 0.14);
  weld(tail);
  const ribbon = group(parent);
  if ([1, 3, 5, 7].includes(id)) {
    for (let i = 0; i < 2; i++) {
      const flap = tuft(
        ribbon,
        coat,
        -0.37,
        0.048 - i * 0.18,
        0,
        0.12,
        0.45 - i * 0.08,
        0.051,
        1.3 + i * 0.64,
      );
      flap.rotation.x = 0.19;
    }
    weld(ribbon);
  }
  return { tail, ribbon };
}
function motion(p) {
  const act = p.act,
    t = (p.len || 0) - (p.left || 0),
    isHit = act === "hit",
    ult = act === "super",
    skill = act === "two",
    cast = act === "one",
    kick = isHit && p.chain === 3;
  const frames = isHit
    ? [kick ? 9 : 6]
    : skill
      ? specialHits[p.id]
      : cast
        ? [12]
        : ult
          ? Array.from(
              { length: ultCount[p.id] },
              (_, k) => 29 + k * Math.floor(24 / ultCount[p.id]),
            )
          : [];
  let force = 0,
    wind = 0,
    hands = [0, 0];
  for (let [i, f] of frames.entries()) {
    const rhythm = frames.length > 1 ? min(6, frames[1] - frames[0]) : 10;
    const attack =
      ease((t - f + min(5, rhythm)) / min(5, rhythm)) *
      (1 - ease((t - f) / min(9, rhythm + 1)));
    const side = isHit ? (p.chain === 2 ? 1 : 0) : i % 2;
    if (!kick) {
      hands[side] = max(hands[side], attack);
      if (cast || (!isHit && frames.length === 1 && p.id !== 0))
        hands[1] = attack;
    }
    force = max(force, attack);
  }
  if (frames.length) wind = ease(t / 3) * (1 - ease((t - frames[0] + 5) / 4));
  return {
    t,
    force,
    wind,
    hands,
    attack: frames.length ? 1 : 0,
    kick: kick ? force : 0,
    ult,
    cast,
    skill,
  };
}
export function animal(id) {
  const [base, coat, ink, paws, iris, w, h, d, width, legs] = palette[id];
  const panda = id === 2,
    fox = id === 3,
    bun = id === 1,
    bird = id === 5,
    tiger = id === 7;
  const root = group(),
    balance = group(root),
    trunk = group(balance),
    head = group(balance);
  const expressions = face(id, head);
  costume(trunk, id, width, base, coat, ink, paws);
  const { tail, ribbon } = train(balance, id, base, coat, ink);
  const limbs = [];
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1,
      hand = group(balance),
      shoe = group(balance);
    const size = panda ? 0.206 : tiger ? 0.185 : bun ? 0.144 : 0.158;
    const sleeve = panda ? paws : bird ? base : fox || tiger ? ink : base;
    const arm = limb(
      balance,
      "arm" + i,
      size * 0.788,
      sleeve,
      coat,
      honey,
      0.695,
    );
    const leg = limb(balance, "leg" + i, width * 0.388, ink, ink, coat, 0.55);
    const mitt = bird ? base : paws;
    oval(hand, mitt, 0, 0, 0, size * 1.08, size, size, 0, 20);
    oval(
      hand,
      mitt,
      0.007,
      -size * 0.37,
      size * 0.702,
      size * 0.6,
      size * 0.524,
      size * 0.52,
      -0.36,
    );
    for (let q = -1; q <= 1; q++)
      oval(
        hand,
        mitt,
        size * 0.51,
        size * 0.119,
        q * size * 0.431,
        size * 0.632,
        size * 0.712,
        size * 0.456,
        0.16,
        12,
      );
    oval(shoe, ink, 0, 0.046, 0, 0.17, 0.137, 0.176);
    oval(shoe, paws, 0.061, -0.018, 0.026, 0.219, 0.134, 0.176, 0, 18);
    oval(shoe, ink, 0.027, -0.093, 0.016, 0.224, 0.067, 0.165);
    for (let q = -1; q <= 1; q++)
      oval(
        shoe,
        paws,
        0.196,
        -0.039,
        0.02 + q * 0.078,
        0.107,
        0.092,
        0.081,
        0,
        12,
      );
    for (const o of [shoe, hand]) weld(o);
    limbs.push({ hand, shoe, arm, leg, side, size });
  }
  const blend = { run: 0, air: 0, hurt: 0, guard: 0, dash: 0, ko: 0, win: 0 };
  let prev = null,
    oldX = 0,
    oldTick = -1;
  function pose(
    p,
    time,
    menu = false,
    frame = 1 / 60,
    tick = 0,
    paused = false,
  ) {
    const { t, force, wind, hands, attack, kick, ult, skill } = motion(p);
    const a = p.act,
      beat = sin(
        time * [3, 4.2, 2.83, 3.88, 3.7, 3.65, 4.4, 3.2][id] + id * 0.51,
      ),
      stride = p.stride || 0;
    const jump = p.y > 0.001 || p.vy > 0 || a === "jump";
    const active = p.act === "hurt" || p.act === "ko";
    const targets = {
      run:
        (p.run || a === "run") && !active && !jump && !menu && a !== "dash"
          ? 1
          : 0,
      air: jump ? 1 : 0,
      guard: a === "guard" || (skill && bun && t < 31) ? 1 : 0,
      dash: a === "dash" ? 1 : 0,
      hurt: a === "hurt" ? 1 : 0,
      ko: a === "ko" ? 1 : 0,
      win: a === "win" ? 1 : 0,
    };
    const reset =
      prev === null || menu !== prev || abs(p.x - oldX) > 2.4 || tick < oldTick;
    for (const k in blend)
      blend[k] = reset
        ? targets[k]
        : mix(
            blend[k],
            targets[k],
            paused
              ? 0
              : 1 -
                  Math.exp(-frame * (k === "ko" ? 6 : k === "hurt" ? 46 : 24)),
          );
    prev = menu;
    oldX = p.x;
    oldTick = tick;
    const { run, air, guard, dash, hurt, ko, win } = blend;
    const sway = sin(stride) * run;
    const settle = sin(((p.landed || 0) * pi) / 7) * 0.112;
    const prep = skill || ult ? wind : 0;
    const heavy = panda || tiger;
    const lower =
      guard * 0.1 +
      wind * 0.095 +
      dash * 0.11 +
      settle +
      (heavy ? 0.079 * prep : 0);
    const recoil = p.parry ? sin((p.parry * pi) / 6) : 0;
    const hop = win * 0.17 * abs(sin(time * 5)),
      bounce = 0.014 * beat + abs(sway) * 0.051 - lower + hop;
    const thrust =
      force * (kick ? 0.06 : 0.15) +
      dash * 0.225 +
      0.056 * run -
      hurt * 0.158 -
      0.092 * wind -
      0.08 * recoil;
    root.position.set(p.x, p.y || 0, 0);
    root.scale.x = p.dir;
    balance.rotation.z = ko * 1.51;
    balance.position.set(0.018 * beat - ko * 0.09, ko * 0.62, 0);
    const hipY = legs + bounce,
      shoulderY = hipY + 0.497;
    const facing = menu ? (p.showAngle ?? 0.28) : 0.847;
    const turn =
      facing +
      (hands[0] - hands[1]) * 0.602 -
      0.34 * kick +
      0.092 * sway -
      0.165 * wind;
    trunk.position.set(thrust, hipY + 0.305, 0);
    trunk.rotation.set(
      0.046 + run * 0.18 + dash * 0.23 + force * 0.12,
      turn,
      -thrust * 0.71 + 0.063 * beat,
    );
    const headY = hipY + 0.57 + h * 0.878 + (bird ? 0.034 : 0);
    head.position.set(
      thrust * 0.7 + 0.074 * beat * 0.29 + dash * 0.16 - hurt * 0.081,
      headY + 0.01 * beat - 0.084 * dash - 0.093 * guard,
      0.01,
    );
    head.rotation.set(
      0.049 +
        0.065 * beat +
        0.139 * guard +
        0.134 * wind -
        0.21 * hurt -
        (menu ? 0.05 : 0),
      facing + 0.082 * sin(time * 2.24 + id) + 0.062 * force,
      -0.042 * beat - 0.102 * force - 0.211 * dash + hurt * 0.243 + win * 0.11,
    );
    expressions(
      time,
      {
        hurt,
        guard,
        attack: max(force, wind * 0.82),
        winner: win,
        ko: ko > 0.44,
      },
      turn,
      0.08 * beat - 0.16 * run,
    );
    tail.position.set(-0.108, hipY + 0.064, -0.143);
    tail.rotation.set(
      0.14,
      menu ? 0.43 : 0.13 + 0.25 * sin(time * 4),
      -0.24 * beat + 0.27 * run,
    );
    ribbon.position.set(thrust - 0.113, shoulderY, -0.192);
    ribbon.rotation.z = 0.14 * sin(time * 6) + 0.19 - run * 0.34;
    for (let [i, { side: s, hand, shoe, arm, leg, size }] of limbs.entries()) {
      const strike = hands[i],
        fore = i === 1;
      const A = V(
        thrust + s * width * 0.864 * cos(turn),
        shoulderY + 0.037 * beat,
        -s * width * 0.85 * sin(turn),
      );
      const stance = menu
        ? 0.125 + 0.07 * beat
        : 0.376 + s * 0.173 + 0.116 * sway * s;
      let B = V(
        stance + thrust + 0.051 * beat,
        shoulderY + (menu ? -0.267 : 0.11) + 0.027 * beat,
        -s * (menu ? width + 0.055 : 0.365),
      );
      if (menu)
        B.set(
          s * (width + 0.104) + 0.055,
          0.888 + (fore ? -0.079 : 0.168) + beat * 0.041,
          fore ? 0.134 : 0.29,
        );
      B.lerp(V(0.63 + s * 0.075, 1.37 + s * 0.126, -s * 0.236), guard);
      B.lerp(V(-0.272 + s * 0.443, 0.999 + s * 0.258, -s * 0.326), air * 0.64);
      B.lerp(V(-0.22 + s * 0.43, shoulderY - 0.082, -s * 0.33), dash);
      B.lerp(V(-0.181 + s * 0.371, shoulderY + 0.09, -s * 0.521), hurt);
      B.lerp(
        V(0.102 + s * 0.46, shoulderY + 0.55 + beat * 0.104, -s * 0.273),
        win,
      );
      B.lerp(V(-0.144 + s * 0.327, shoulderY + 0.007, -s * 0.395), wind);
      if (panda || bird) B.lerp(V(s * 0.36 + 0.24, 1.84, s * 0.4), prep);
      if (fox || id === 4)
        B.lerp(V(-0.37 + s * 0.36, 0.73 + s * 0.065, -s * 0.345), prep * 0.75);
      if (tiger) B.lerp(V(0.25 + s * 0.53, 1.22 + s * 0.12, -s * 0.25), prep);
      if (ult && id === 6) B.lerp(V(0.53, 1.02 + s * 0.23, s * 0.245), prep);
      if (menu && bird) B.y += s * 0.163 * beat;
      if (menu && panda)
        B.lerp(V(0.29 + s * 0.127, 1.09 - s * 0.104, 0.436), 0.58);
      B.lerp(V(-0.114 + s * 0.338, 0.38, -s * 0.364), ko);
      B.lerp(
        V(
          extent(p) - size * 1.11,
          1.227 + (fore ? 0.069 : 0) + (ult ? 0.11 * sin(t * 1.73) : 0),
          -s * 0.135,
        ),
        strike,
      );
      if (!reset && strike < 0.995)
        B.lerp(hand.position, Math.exp(-frame * (strike > 0 ? 62 : 39)));
      hand.position.copy(B);
      hand.rotation.set(0.11, 0.12 * s, 0.45 - 0.51 * strike + 0.12 * beat);
      arm(A, B, V(-0.654, -1, -s * 0.516));
      const L = V(0.015 + s * width * 0.395, hipY + 0.056, -s * width * 0.45);
      let stepX = s * (0.321 + 0.258 * sway),
        lift = max(0, cos(stride) * s) * run * 0.213;
      let F = V(stepX, 0.155 + lift + hop, -s * (menu ? 0.267 : 0.197));
      F.lerp(V(s * 0.384, 0.478 + s * 0.113, -s * 0.17), air);
      F.lerp(V(s * 0.505, 0.178, -s * 0.217), dash);
      F.lerp(V(0.385 * s, 0.177, -s * 0.208), ko);
      if (fore) F.lerp(V(1.271, 1.126, 0.047), kick);
      if (!reset && kick < 0.995) F.lerp(shoe.position, Math.exp(-frame * 48));
      leg(L, F, V(1, 0.46, -s * 0.25));
      shoe.position.copy(F);
      shoe.rotation.set(
        0,
        -0.503 + (fore ? 0.214 : -0.161),
        -lift * 1.25 + air * s * 0.426 + (fore ? kick * 0.77 : 0),
      );
    }
  }
  return { root, head, pose, limbs };
}
