
const clear = Object.freeze({ pending: false, note: "" });
const waiting = Object.freeze({ pending: true, note: "等待同步 · 对局仍在继续" });
const recovering = Object.freeze({ pending: true, note: "正在重连 · 对局仍在继续" });
const unresolved = Object.freeze({ pending: true, note: "连接中断 · 对局结果待确认" });

// This is only a description of the last observed snapshot. Never advance,
// pause or synthesize time here. After a long gap or the earliest possible
// clock expiry, avoid claiming we still know the result or phase.
export function matchLinkNotice({ active, onlineMatch, done, terminal, phase, status, reconnecting, ageMs, remainingTicks }) {
  if (!active || !onlineMatch || done || terminal || phase !== "fight" || !Number.isFinite(ageMs)) return clear;
  const missedSnapshot = ageMs >= 790 && /^等待同步(?:$| · )/.test(status);
  if (!reconnecting && !missedSnapshot) return clear;
  if (ageMs >= 6500 || ageMs >= Math.max(0, remainingTicks) * (1000 / 60)) return unresolved;
  return reconnecting ? recovering : waiting;
}

// Keep the live region mounted and change its text only on a meaningful
// transition. Decorative timer badge/visible message are not a second live region.
export function paintLinkNotice({ timer, badge, hint, live }, view, peerText = "") {
  const text = view.note || peerText;
  if (timer.hasAttribute("data-sync-pending") !== view.pending)
    timer.toggleAttribute("data-sync-pending", view.pending);
  if (badge.hidden === view.pending) badge.hidden = !view.pending;
  if (hint.textContent !== text) hint.textContent = text;
  if (hint.hidden === !!text) hint.hidden = !text;
  const spoken = text.replace(/ · \d+ 秒/g, "");
  if (live.textContent !== spoken) live.textContent = spoken;
}

