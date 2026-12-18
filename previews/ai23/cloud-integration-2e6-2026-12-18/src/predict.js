import { step } from "./game.js";
// Only extrapolate presentation. The most recent authoritative snapshot owns damage,
// the round clock, projectiles, sound and FX. The simulation never receives predicted state.
const ms = 1000 / 60;
const poseKeys = ["x", "y", "stride", "gait", "left"];
function samplePose(p, lo, hi, fraction, local = false) {
  if (hi.id!==lo.id || hi.dir !== lo.dir || hi.act !== lo.act || hi.chain !== lo.chain) return p;
  const out = { ...p };
  for (const key of poseKeys) {
    // Offline animation already gets the fractional clock as a separate parameter.
    if (local && key === "left") continue;
    if (Number.isFinite(lo[key]) && Number.isFinite(hi[key]))
      out[key] = lo[key] + fraction * (hi[key] - lo[key]);
  }
  return out;
}
// Sample one more simulation step with held input. Limit the result to continuous
// coordinates. No extra contacts, spawns, meter or action edges reach the game.
export function localSampler() {
  let source, tick, next;
  return (g, sub) => {
    if (!g || !sub || g.freeze || g.phase !== "fight") return g;
    if (source !== g || tick !== g.tick) {
      source = g;
      tick = g.tick;
      next = structuredClone({ ...g, fx: [] });
      step(
        next,
        g.p.map((p) => p.prev),
      );
    }
    if (next.phase !== g.phase) return g;
    const p = g.p.map((v, i) => samplePose(v, v, next.p[i], sub, true));
    return { ...g, p };
  };
}
export function predictor() {
  let ended=false, ack = 0,
    seq = 0,
    history = [],
    lag = 0,
    roundTrip = 0,
    lastTime = 0,
    tick = -1,
    index = 0,
    enabled = false;
  return {
    push(mask, now) {
      history.push({ seq: ++seq, mask, now });
      if (history.length > 56) history.shift();
      return seq;
    },
    accept(s, now) {
      if (!s.g) return true;
      // A new match in the same room resets both the clock and the server's ack.
      if(ended && s.g.phase==="ready" && s.g.round===1){
        ack=0;tick=-1;history=[];lag=0;roundTrip=0;ended=false;
      }
      if (s.g.tick < tick) return false;
      ended=s.g.phase==="end";
      tick = s.g.tick;
      lastTime = now;
      index = s.i;
      enabled = Number.isInteger(s.ack);
      if (enabled && s.ack > ack) {
        const item = history.find((x) => x.seq === s.ack);
        if (item && now - item.now < 600) {
          roundTrip = roundTrip ? roundTrip*.72+(now-item.now)*.28 : now-item.now;
          const measured = Math.min(160, Math.max(0, now - item.now - 16));
          lag = lag ? lag * 0.72 + measured * 0.28 : measured;
        }
        ack = s.ack;
        history = history.filter((x) => x.seq > ack);
      }
      return true;
    },
    get inputMs() { return Math.round(roundTrip); },
    get ms() {
      return Math.round(lag);
    },
    view(state, now) {
      if (
        !enabled ||
        state.phase !== "fight" ||
        state.freeze ||
        now - lastTime > 235
      )
        return state;
      const elapsed = now - lastTime;
      let ticks = Math.min(11, (lag + elapsed) / ms);
      if (history.length)
        ticks = Math.max(ticks, Math.min(11, 1 + (now - history[0].now) / ms));
      const count = Math.ceil(ticks);
      if (count < 1) return state;
      const frame = structuredClone({ ...state, fx: [] });
      const keys = frame.p.map((p) => p.prev);
      // Two intervening positions between 20 Hz broadcasts. Never carry
      // a predicted collision or decision into an authoritative opponent.
      const path = state.p.map((p, i) => (i === index ? null : [p]));
      let j = 0,
        before;
      for (let i = 0; i < count; i++) {
        if (i === count - 1 && ticks < count) before = { ...frame.p[index] };
        let edges = 0;
        while (
          j < history.length &&
          history[j].now <= now - (count - i - 1) * ms + 1
        ) {
          const next = history[j++].mask;
          edges |= next & ~keys[index];
          keys[index] = next;
        }
        const input = keys.slice();
        input[index] |= edges;
        step(frame, input);
        if (frame.phase !== state.phase || frame.freeze) break;
        if (i < 2) {
          for (let k = 0; k < frame.p.length; k++) {
            if (k === index) continue;
            const other = frame.p[k],
              orig = state.p[k];
            if (
              path[k].length === i + 1 &&
              other.act === orig.act &&
              other.dir === orig.dir &&
              other.hp === orig.hp &&
              other.chain === orig.chain
            )
              path[k].push({ ...other });
          }
        }
      }
      const predicted = frame.p[index],
        original = state.p[index];
      if (
        predicted.act === "ko" ||
        predicted.act === "win" ||
        predicted.hp !== original.hp
      )
        return state;
      const p = state.p.slice();
      p[index] = {
        ...predicted,
        hp: original.hp,
        sp: original.sp,
        shield: original.shield,
      };
      if (before && !frame.freeze)
        p[index] = samplePose(p[index], before, p[index], ticks % 1);
      if (elapsed > 0) {
        for (let k = 0; k < p.length; k++) {
          if (k === index || !path[k] || path[k].length < 2) continue;
          const u = Math.min(path[k].length - 1, elapsed / ms),
            fraction = u % 1,
            lo = path[k][Math.floor(u)],
            hi = path[k][Math.ceil(u)];
          if (!lo || !hi) continue;
          p[k] = samplePose(state.p[k], lo, hi, fraction);
        }
      }
      const travel = Math.min(2, Math.max(0, elapsed / ms));
      const shots = state.shots.map((s) => ({ ...s, x: s.x + s.v * travel }));
      return { ...state, p, shots };
    },
  };
}
