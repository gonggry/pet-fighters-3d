import { step } from "./game.js";
// Only extrapolate presentation. The most recent authoritative snapshot owns damage,
// the round clock, projectiles, sound and FX. The simulation never receives predicted state.
const ms = 1000 / 60;
export function predictor() {
  let ack = 0,
    seq = 0,
    history = [],
    lag = 0,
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
      if (s.g.tick < tick) return false;
      tick = s.g.tick;
      lastTime = now;
      index = s.i;
      enabled = Number.isInteger(s.ack);
      if (enabled && s.ack > ack) {
        const item = history.find((x) => x.seq === s.ack);
        if (item && now - item.now < 600) {
          const measured = Math.min(160, Math.max(0, now - item.now - 16));
          lag = lag ? lag * 0.72 + measured * 0.28 : measured;
        }
        ack = s.ack;
        history = history.filter((x) => x.seq > ack);
      }
      return true;
    },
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
      let count = Math.min(11, Math.round((lag + elapsed) / ms));
      if (history.length)
        count = Math.max(
          count,
          Math.min(11, 1 + Math.floor((now - history[0].now) / ms)),
        );
      if (count < 1) return state;
      const frame = structuredClone(state);
      const keys = frame.p.map((p) => p.prev);
      // Two intervening positions between 20 Hz broadcasts. Never carry
      // a predicted collision or decision into the authoritative opponent.
      const opponent = state.p[1 - index];
      const path = [opponent];
      let j = 0;
      for (let i = 0; i < count; i++) {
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
        const other = frame.p[1 - index];
        if (
          i < 2 &&
          path.length === i + 1 &&
          other.act === opponent.act &&
          other.dir === opponent.dir &&
          other.hp === opponent.hp &&
          other.chain === opponent.chain
        )
          path.push({ ...other });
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
      if (path.length > 1 && elapsed > 0) {
        const u = Math.min(path.length - 1, elapsed / ms);
        const lo = path[Math.floor(u)],
          hi = path[Math.ceil(u)];
        const pawn = (p[1 - index] = { ...opponent });
        for (const k of ["x", "y", "stride", "left", "gait"]) {
          if (Number.isFinite(lo[k]) && Number.isFinite(hi[k]))
            pawn[k] = lo[k] + (u % 1) * (hi[k] - lo[k]);
        }
      }
      return { ...state, p };
    },
  };
}
