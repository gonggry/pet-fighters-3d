import { K } from "./game.js";
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export function fitPads(room, h, vertical, desired) {
  const def = vertical
    ? Math.min(room * 0.151, h * 0.094, 88)
    : Math.min(room * 0.087, h * 0.15, 91);
  const ceiling = Math.min(
    (room - (vertical ? 20 : 46)) / 6.02,
    h * (vertical ? 0.108 : 0.179),
    112,
  );
  return Math.min(ceiling, Math.max(40, Math.round(def * desired)));
}
export function layoutPads(c, cfg, pause) {
  const pads = c.querySelectorAll(".pad");
  if (!pads.length || !c.clientWidth) return;
  const touch = matchMedia("(pointer:coarse), (max-width:960px)").matches;
  const vertical = innerWidth <= innerHeight;
  const room = c.clientWidth;
  if (touch)
    c.style.setProperty(
      "--key",
      fitPads(room, innerHeight, vertical, cfg.scale) + "px",
    );
  else c.style.removeProperty("--key");
  c.style.setProperty("--padScale", touch ? 1 : Math.min(1.19, cfg.scale));
  const rect = c.getBoundingClientRect();
  const gap = Math.max(
    0,
    room - pads[0].offsetWidth - pads[1].offsetWidth - 16,
  );
  const safe = pause.getBoundingClientRect();
  for (const [i, pad] of Array.from(pads).entries()) {
    const x = i ? cfg.rightX : cfg.leftX;
    const y = i ? cfg.rightY : cfg.leftY;
    const capY = Math.max(
      0,
      rect.top - innerHeight * (vertical ? 0.605 : 0.526),
    );
    const dy = clamp(
      y,
      vertical
        ? Math.max(rect.bottom - safe.top + 5, rect.bottom - innerHeight + 7)
        : rect.bottom - innerHeight + 7,
      capY,
    );
    const before =
      vertical && rect.bottom - dy < safe.top - 2
        ? gap * 0.5
        : Math.min(
            gap * 0.5,
            room / 2 - pad.offsetWidth - safe.width * 0.5 - 6,
          );
    const dx = clamp(
      x,
      -Math.max(0, (i ? innerWidth - rect.right : rect.left) - 7),
      Math.max(0, before),
    );
    pad.style.transform = "translate(" + (i ? -dx : dx) + "px," + -dy + "px)";
  }
}
// A small hysteresis band keeps a thumb hovering near a boundary from chattering.
export function slide(origin, current, x, y, r, r2) {
  // Custom layouts can put the right action on the physical left.
  // Use physical edges for the deadband and action labels for the result.
  const swapped = r.left + r.right > r2.left + r2.right;
  const first = swapped ? r2 : r, last = swapped ? r : r2;
  const mid = (first.right + last.left) * 0.5;
  if (
    x > last.right + last.width * 0.72 ||
    y > r.bottom + 22 ||
    y < r.top - r.height * 2.22
  )
    return 0;
  if (Math.abs(x - mid) > r.width * 0.066)
    origin.d = (x < mid) !== swapped ? K.left : K.right;
  const jump = origin.y - y > r.height * (current & K.jump ? 0.41 : 0.71);
  return origin.d | (jump ? K.jump : 0);
}
