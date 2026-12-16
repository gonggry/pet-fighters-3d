import { extent, reach, K } from "./game.js";

// Suggest the next input, never predict whether it will land. The drill observer
// is the sole authority for outcomes and does not store this presentation state.
const firstPunch = extent({chain:1});
const decisions = Object.freeze({
  left:["left","向左靠近"], right:["right","向右靠近"],
  followLeft:["left","向左跟进"], followRight:["right","向右跟进"],
  hit:["hit","按住普攻"], chain:["hit","再按普攻练连击"],
  break:["hit","趁现在接普攻"], block:["hit","连打削减护盾"],
  special:["two","试试接专属技"], release:["guard","松开防御再按"],
  wait:["guard","松开等下一发"], guard:["guard","飞弹近身按防御"],
  ground:[null,"落地后再出拳"],
});
export function practiceCue(g,result) {
  if (!g?.drill || g.trial || "returnFire" in g.drill || !result) return null;
  const [hero,foe] = g.p, [kind] = result;
  if (g.drill.pace) {
    if (hero.prev & K.guard) {
      if (kind==="parry") return decisions.wait;
      if (kind==="guard"||kind==="hurt") return decisions.release;
    }
    return decisions.guard;
  }
  if (hero.y>0) return decisions.ground;
  if (kind==="hit" && hero.combo>1 && !hero.cd[2]) return decisions.special;
  const gap=foe.x-hero.x;
  // Use a conservative first-hit distance, not a magical "guaranteed hit" cue.
  if (Math.abs(gap) > firstPunch + reach[foe.id] - .06) {
    if (kind==="hit") return gap<0 ? decisions.followLeft : decisions.followRight;
    return gap<0 ? decisions.left : decisions.right;
  }
  if (kind==="break") return decisions.break;
  if (g.drill.block || kind==="block") return decisions.block;
  return kind==="hit" ? decisions.chain : decisions.hit;
}
