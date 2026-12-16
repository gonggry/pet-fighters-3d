import { match, K, step, bot, pets } from "../src/game.js";
// Each pair plays both directions, with identical seeded choices on both sides.
const seeds = Number(process.argv[2] || 12);
for (let level = 0; level < 3; level++) {
  let wins = 0, draws = 0, n = 0;
  const counts = pets.map(()=>0);
  for (let a=0;a<pets.length;a++) for (let b=0;b<pets.length;b++) if (a !== b)
    for (let pair=1;pair<=seeds;pair++) for (const side of [0,1]) {
      const g = match(side ? [b,a] : [a,b]), mem = {};
      let seed = pair * 129331 + a * 109 + b * 11;
      const rng = () => (seed = (Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
      while (g.phase !== "end" && g.tick < 30000) {
        const k=bot(g,level,mem,rng,1-side), h=(side?K.left:K.right)|K.hit;
        step(g,side?[k,h]:[h,k]);
      }
      if (g.phase !== "end") throw Error("超时");
      n++;
      if (g.winner===side) {wins++;counts[b]++}
      if (g.winner===-1) draws++;
    }
  console.log({level,n,wins,draws,against:counts});
}
