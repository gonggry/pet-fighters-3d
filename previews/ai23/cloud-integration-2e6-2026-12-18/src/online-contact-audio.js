// Authoritative server snapshots own online contact audio, independently of
// paint cadence. A render stall should not swallow a freshly received contact.
export const contactMaxAge = 18;
const contactKinds = new Set(["block", "hit"]);
export const isOnlineContact = e => contactKinds.has(e.kind);

export function onlineContactAudio(play) {
  let tick = -1, serial = -1, phase, visibility;
  return (g, { audible = true, resumed = false, visibilityEpoch = 0 } = {}) => {
    if (!Number.isSafeInteger(g?.tick) || g.tick < 0 ||
        !Number.isSafeInteger(g.serial) || g.serial < 0 || !Array.isArray(g.fx)) return;
    const rematch = phase === "end" && g.phase === "ready" && g.round === 1;
    if (!rematch && (g.tick < tick || g.serial < serial)) return;

    const previous = serial;
    const ready = tick >= 0 && !rematch && !resumed && visibilityEpoch === visibility;
    tick = g.tick;
    serial = g.serial;
    phase = g.phase;
    visibility = visibilityEpoch;

    // Advance the cursor even while muted, loading, hidden or reconnecting.
    // Visuals, casts, movement and non-contact sounds keep their original timing.
    if (!ready || !audible || serial === previous || (phase !== "fight" && phase !== "round")) return;
    let consumed = previous;
    for (const e of g.fx) {
      if (!Number.isSafeInteger(e?.key) || e.key <= consumed || e.key > serial) continue;
      consumed = e.key; // The engine's FX queue is ascending by serial.
      if (!isOnlineContact(e) || !Number.isSafeInteger(e.tick) || e.tick > tick ||
          tick - e.tick > contactMaxAge || !Number.isFinite(e.n) || e.n < 0) continue;
      play(e.kind === "block" && e.n === 0 ? "fightParry" : e.kind, e.n, g.p?.[e.i]?.id);
    }
  };
}
