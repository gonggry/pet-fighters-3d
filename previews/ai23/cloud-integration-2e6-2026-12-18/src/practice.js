// Free practice only. Timing and results live on the match, so replays and
// interpolation snapshots never share a clock or award points to one another.
const names = ["关", "定拍", "变拍"];
const intervals = [null, [180], [144, 222, 165, 192, 150, 240]];

export function paceLabel(g) {
  return names[g.drill?.pace || 0];
}

export function cyclePace(g) {
  setPace(g, ((g.drill?.pace || 0) + 1) % names.length);
}

export function setPace(g, pace) {
  const d = g.drill;
  // Lessons explicitly define returnFire, even when it is false.
  if (!d || g.trial || "returnFire" in d || ![0, 1, 2].includes(pace)) return;
  if (d.pace) {
    // Stop a pending cast as well as shots already in flight. Never erase the
    // player's own projectiles, or cancel a reaction to one of their attacks.
    const dummy = g.p[1];
    g.shots = g.shots.filter(s => s.i !== 1);
    if (dummy.act === "one") {
      dummy.act = "idle";
      dummy.left = dummy.len = 0;
    }
    dummy.cd[1] = 0;
    dummy.prev = 0;
    g.p[0].hp = 100;
    delete d.pace;
    delete d.volley;
  }
  if (!pace) return;
  d.block = false;
  d.pace = pace;
  d.volley = {
    due: g.tick + 60, index: 0,
    perfect: 0, blocked: 0, hurt: 0,
  };
}

export function practiceScore(g) {
  const v = g.drill?.volley;
  return v ? "精准 " + v.perfect + " · 格挡 " + v.blocked + " · 受击 " + v.hurt : "";
}

export function practiceInput(g, K) {
  const d = g.drill, v = d.volley;
  const [hero, dummy] = g.p;
  // A due shot waits for recovery and real cooldown; no buffered casts to leak
  // out of this mode. Freeze frames can delay a beat, never swallow one.
  if (dummy.left || dummy.y) return 0;
  if (g.tick >= v.due && !dummy.cd[1]) {
    const pattern = intervals[d.pace];
    v.due = g.tick + pattern[v.index];
    v.index = (v.index + 1) % pattern.length;
    return K.one;
  }
  // Open enough space to read the projectile without teleporting either pet.
  const gap = dummy.x - hero.x;
  return Math.abs(gap) < 5 ? (gap < 0 ? K.left : K.right) : 0;
}

export function scorePractice(g) {
  const v = g.drill.volley;
  // Use the actual resolved impact, not the guard input. A broken shield is
  // damage, while a jump, dash through, or reflected shot is not a block.
  for (let i = g.fx.length - 1; i >= 0 && g.fx[i].tick === g.tick; i--) {
    const e = g.fx[i];
    if (e.i !== 1 || e.t !== 0) continue;
    if (e.kind === "block") {
      if (g.p[0].perfectAt === g.tick) v.perfect++;
      else v.blocked++;
    } else if (e.kind === "hit" || e.kind === "break") v.hurt++;
  }
}
