import { K } from "./game.js";

const actions = Object.keys(K);

// A drill-local observer, never part of a replay, saved profile or net snapshot.
// Read move()'s received mask, not browser events: aliases and hit-stop are
// already resolved, and pressing a cooling skill is NOT evidence of a hit.
export function practiceHistory() {
  return { tick: -1, held: 0, inputs: [], punch: null, result: null };
}

function ready(drill) {
  if (drill.pace) return ["ready", "接飞弹", "飞弹近身时按防御"];
  if (drill.block) return ["ready", "破防练习", "连打消耗绿色护盾"];
  return ["ready", "试一招", "靠近后按住普攻"];
}

export function readPractice(s, g) {
  if (!g.drill || g.trial || "returnFire" in g.drill || s.tick === g.tick) return false;
  s.tick = g.tick;
  const [hero] = g.p, { block, pace = 0 } = g.drill;
  const edge = hero.prev & ~s.held;
  s.held = hero.prev;
  if (edge) {
    for (const move of actions)
      if (edge & K[move]) s.inputs.push({ move, tick: g.tick });
    if (s.inputs.length > 6) s.inputs.splice(0, s.inputs.length - 6);
  }
  const old = s.result;
  if (s.block !== block || s.pace !== pace) {
    s.block = block;
    s.pace = pace;
    s.result = ready(g.drill);
  }
  // A held basic can start another swing without a new input edge. Only call
  // a clean recovery or a new punch a miss; don't guess on interruptions,
  // cancelled attacks, specials with several active windows or flying shots.
  if (s.punch && (hero.act !== "hit" || hero.last !== s.punch.start)) {
    if (!s.punch.contact && ["idle", "run", "hit"].includes(hero.act))
      s.result = ["miss", "普攻挥空", "靠近再出拳"];
    s.punch = null;
  }
  if (!s.punch && hero.act === "hit" && hero.last === g.tick)
    s.punch = { start: hero.last, contact: false };

  // Shots resolve after melee. On a simultaneous frame only the final
  // outgoing contact can be that projectile, not a second punch.
  let shot = g.drill.shotHit === g.tick, incoming, outgoing;
  for (let i = g.fx.length - 1; i >= 0 && g.fx[i].tick === g.tick; i--) {
    const e = g.fx[i];
    if (e.i === 1 && e.t === 0) incoming ??= e;
    if (e.i !== 0 || e.t !== 1 || !["hit", "break", "block"].includes(e.kind)) continue;
    if (s.punch && !shot) s.punch.contact = true;
    if (!outgoing) {
      outgoing = e;
      if (e.kind === "block") s.result = ["block", "被格挡", "连打消耗绿色护盾"];
      else if (e.kind === "break") s.result = ["break", "破防 " + e.n, "趁现在接普攻"];
      else s.result = ["hit", "命中 " + e.n,
        shot ? "靠近后接普攻" : hero.combo > 1 ? "试试接专属技" : "再按普攻练连击"];
    }
    shot = false;
  }
  if (pace) {
    if (incoming?.kind === "block")
      s.result = hero.perfectAt === g.tick
        ? ["parry", "精准格挡", "松开等下一发"]
        : ["guard", "格挡", "先松开，近身时再按"];
    else if (incoming?.kind === "hit" || incoming?.kind === "break")
      s.result = ["hurt", "受击", "飞弹近身时按防御"];
  }
  return !!edge || old !== s.result;
}
