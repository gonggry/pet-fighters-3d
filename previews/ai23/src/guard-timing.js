import {K} from "./game.js";

// A presentation-only aid. It never makes a guard decision, writes a stat or
// alters input. The simulator's existing projectile impact is still final.
export function guardTimingAllowed(g){
 return !!g?.drill?.pace && !g.trial && !g.hazard && !g.drill.block &&
   !("returnFire" in g.drill) && g.p.length===2 && g.phase==="fight";
}
const marks=Object.freeze({
 watch:[null,"先看飞弹","watch"],
 approach:[null,"飞弹接近，准备","approach"],
 press:["guard","现在按防御","press"],
 held:[null,"松开防御，等下一发","release"],
 letgo:[null,"松开防御，等接近","release"],
 commit:[null,"防御已按，等判定","await"],
 stand:[null,"站稳再练防御","stand"],
 recover:[null,"稍等防御恢复","stand"],
});

// Vanilla local engine guards an impact when abs(x - shot.x) < 0.9. Do not
// extrapolate movement/hurt/cooldown states or promise a perfect result.
function framesToContact(hero,shot){
 const speed=Math.abs(shot.v), signedGap=(hero.x-shot.x)*Math.sign(shot.v);
 if(!(speed>0 && signedGap>0) || Math.abs(hero.y+1-shot.y)>=1.13) return Infinity;
 const n=Math.max(1,Math.floor((signedGap-.9)/speed)+1);
 return Math.abs(signedGap-n*speed)<.9 ? n : Infinity;
}
export function guardTimingCue(g){
 if(!guardTimingAllowed(g))return null;
 const hero=g.p[0], held=!!(hero.prev&K.guard);
 if (g.freeze) return held ? marks.held : marks.watch;
 if (hero.y || hero.run || Math.abs(hero.vx)>.012) return marks.stand;
 if (hero.left || hero.guardLock || hero.inv>1 || hero.shield<=1) return marks.recover;
 let t=Infinity;
 for (const shot of g.shots) if(shot.i===1) t=Math.min(t,framesToContact(hero,shot));
 // next simulated update, not wall-clock time or render FPS
 const window=hero.id===1?6:4;
 if(held){
   if(hero.precise>0 && t<=hero.precise) return marks.commit;
   return t>window && t<=22 ? marks.letgo : marks.held;
 }
 if(t<=window)return marks.press;
 if(t<=20)return marks.approach;
 return marks.watch;
}