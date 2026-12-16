import { spring } from "./motion.js";
import { clamp, ease } from "./sculpt.js";

// Stage coordinates. A special may bias the frame but cannot crop another fighter.
export function frameTarget(g, ratio, viewportHeight, reduced = false) {
  const vertical = ratio <= 1,
    many = g.p.length > 2;
  let left = Infinity,
    right = -Infinity,
    top = 0;
  for (const p of g.p) {
    if (p.hp === 0 && p.act === "ko" && many) continue;
    left = Math.min(left, p.x);
    right = Math.max(right, p.x);
    top = Math.max(top, p.y);
  }
  if (left > right) left = right = 0;
  const floor =
    (vertical ? 0.599 : viewportHeight <= 540 ? (many ? 0.745 : 0.72) : 0.792) +
    0.041 * clamp(top);
  const span = right - left;
  const safe = Math.max(
    // Leave the two rows of meters above the rear lane and its overlap tags.
    many && !vertical
      ? (3.48 + top * 0.97) / (floor - (viewportHeight <= 540 ? 0.245 : 0.205))
      : 0,
    (span + (vertical ? 2.3 : 2.86)) / ratio,
    (3.04 + top * 0.88) / (floor - (vertical ? 0.145 : 0.104)),
  );
  const base = Math.max(
    (span + (many ? (vertical ? 2.64 : 3.9) : vertical ? 2.55 : 3.52)) / ratio,
    safe,
    vertical ? 5.96 : many ? 4.55 : 4.72,
  );
  const special = g.p.find((p) => p.act === "super" && p.left > 34);
  let x = (left + right) / 2,
    height = base;
  if (special && !reduced) {
    const phase = 66 - special.left;
    const intent = ease(phase / 12) * (1 - ease((phase - 14) / 17));
    height = Math.max(safe, base * (1 - 0.083 * intent));
    const slack = Math.max(0, (height * ratio - span - 2.34) * 0.5);
    x += Math.max(-slack, Math.min(slack, (special.x - x) * 0.22 * intent));
  }
  const victory =
    g.phase === "round" && g.winner >= 0 && g.wait < 92 && !reduced;
  if (victory) {
    const champ = g.p.find((p) => p.team === g.winner && p.hp > 0);
    if (champ) {
      const amount = ease((92 - g.wait) / 44);
      x += (champ.x - x) * amount;
      height +=
        (Math.max(4, 3.7 / ratio, 3.06 / (floor - 0.128)) - height) * amount;
    }
  }
  return { x, height, floor, left, right, safe, victory };
}

export function cameraRig() {
  const follow = spring(),
    scale = spring(),
    ground = spring();
  let lastRatio,
    lastRound = -1,
    kick = 0,
    elapsed = 1;
  let view;
  return (g, ratio, H, dt, reset, hit, reduced) => {
    reset ||= lastRatio !== ratio || lastRound !== g.round || !view;
    if (!reset && dt === 0 && !(reduced && kick)) return view;
    lastRatio = ratio;
    lastRound = g.round;
    const target = frameTarget(g, ratio, H, reduced);
    const { left, right, safe, victory } = target;
    // A small dead zone prevents a planted stance from bobbing the background.
    const old = view?.aim ?? target.x;
    const d = target.x - old;
    const aim =
      reset || victory
        ? target.x
        : old + Math.sign(d) * Math.max(0, Math.abs(d) - 0.07);
    let focus = follow(aim, victory ? 12 : 24, dt, reset);
    let zoom = scale(
      target.height,
      target.height > (view?.zoom || 0) ? 29 : 13,
      dt,
      reset,
    );
    const floor = ground(target.floor, 23, dt, reset);
    // The interval ending on a new contact belongs to the previous pulse.
    // Charging it to the new one makes a dropped frame skip the actual accent.
    elapsed += dt;
    if (reset || reduced || victory) {
      kick = 0;
      elapsed = 1;
    }
    if (
      hit &&
      !reduced && !victory &&
      (elapsed > 0.095 || Math.abs(hit) > Math.abs(kick))
    ) {
      kick = Math.max(-0.038, Math.min(0.038, hit));
      elapsed = 0;
    }
    // A single short push and return. No wall-clock oscillator or shake on pauses.
    const u = clamp(elapsed / 0.145);
    const pulse = 6.75 * u * (1 - u) ** 2;
    let j = kick * pulse;
    if (!victory) {
      zoom = Math.max(zoom, (right - left + 1.97) / ratio, safe * 0.935);
      const limit = Math.max(0, (zoom * ratio - (right - left) - 1.97) * 0.5);
      const center = (left + right) / 2;
      focus = center + Math.max(-limit, Math.min(limit, focus - center));
      // The final projection also moves the center and trims both edges by
      // 0.31 * abs(j) * half. Pay for both out of spare framing, never a pet.
      const half = zoom * ratio * 0.5;
      const free = half - Math.max(right - focus, focus - left) - 0.94;
      const cap = Math.max(0, free / (1 + half * 0.31));
      j = Math.sign(j) * Math.min(Math.abs(j), cap);
    }
    return (view = { focus, zoom, floor, aim, j, punch: Math.abs(j) * 0.31 });
  };
}
