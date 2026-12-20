// Presenter only. The role gate owns requests, retries, readiness and launch.
// No event handlers, timers, fetches, storage, model switching or game state.
const active = new WeakMap();
const preparation = new Set(["initial", "clear"]);
const text = (node, next) => { if (node.textContent !== next) node.textContent = next; };
const busy = (node, value) => { if (value == null) node.removeAttribute("aria-busy"); else if (node.getAttribute("aria-busy") !== value) node.setAttribute("aria-busy", value); };

function restore(nodes, last) {
  if (!last) return;
  const { start, note, overlay } = nodes;
  // A pause, defeat, clear or host state can already have rewritten the panel.
  if (start.textContent === last.shown.button) text(start, last.base.button);
  if (note.textContent === last.shown.note) text(note, last.base.note);
  if (start.disabled === last.shown.disabled) start.disabled = last.base.disabled;
  if (start.getAttribute("aria-busy") === last.shown.busy) busy(start, last.base.busy);
  if (overlay.dataset.roleGate === last.shown.phase) delete overlay.dataset.roleGate;
  active.delete(overlay);
}

export function renderLoadGate({ view, mode, nodes, roleNames }) {
  const { start, overlay, note, hero } = nodes;
  let last = active.get(overlay);
  if (!preparation.has(mode)) { restore(nodes, last); return { handled: false }; }
  // Gate discards stale completion IDs. A late notification for a previously
  // selected hero must not remove the current hero's actionable error.
  if (view && view.roleId != null && Number(hero.value) !== view.roleId)
    return { handled: false, ignored: "stale-role" };
  if (!view || (view.phase !== "loading" && view.phase !== "error")) {
    restore(nodes, last);
    return { handled: false };
  }
  if (last && (last.mode !== mode || last.roleId !== view.roleId)) {
    restore(nodes, last); last = null;
  }
  // Preserve original start/clear instructions; do not clone other panels' text.
  if (!last) {
    last = { mode, roleId: view.roleId, base: { button: start.textContent, note: note.textContent,
      disabled: start.disabled, busy: start.getAttribute("aria-busy") }, shown: {} };
    active.set(overlay, last);
  } else {
    // Existing panel redraws remain authoritative for the underlying button/note.
    if (start.textContent !== last.shown.button) last.base.button = start.textContent;
    if (note.textContent !== last.shown.note) last.base.note = note.textContent;
  }
  const name = roleNames?.[view.roleId] || "所选角色";
  const error = view.phase === "error", queued = !error && view.pendingStart === true;
  const button = error ? "重试加载" : queued ? "等待就绪" : "就绪后进入";
  const message = error ? name+"未能加载，关卡还没开始。可以重试、换角色或回原版。"
    : queued ? name+"就绪后会自动进入，当前不计时。" : "正在加载"+name+"，关卡还没开始。";
  const disabled = last.base.disabled || queued, busyValue = queued ? "true" : null;
  const shown = { button, note: message, phase: view.phase, disabled, busy: busyValue };
  last.shown = shown;
  if (overlay.dataset.roleGate !== view.phase) overlay.dataset.roleGate = view.phase;
  text(note, message); text(start, button); start.disabled = disabled; busy(start, busyValue);
  // Existing #start dispatch reads gate.snapshot(); these intents are descriptive.
  return { handled: true, action: error ? "retry" : queued ? "none" : "requestStart" };
}
