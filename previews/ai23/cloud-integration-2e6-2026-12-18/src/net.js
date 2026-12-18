import { cloud } from "./peer.js";
import { predictor } from "./predict.js";
// Server grace is eight seconds. Leave a small deadline margin; never count attempts as elapsed time.
const RECONNECT_BUDGET_MS = 7800;
const HEARTBEAT_MS = 1000;
const LINK_SILENCE_MS = 3600;
const LATE_HEARTBEAT_MS = 1250;
const WATCHDOG_RECHECK_MS = 120;
export function connect(options, recv) {
  const config = window.PET_CONFIG,
    prediction = predictor();
  let closed = false,
    ws,
    token = "",
    resume = "",
    k = 0,
    tap = 0,
    seq = 0,
    playing = false,finished=false,
    last = performance.now(),
    method = "连接中",
    retry = 0,
    reconnectUntil = 0,
    opening,
    retryTimer,
    transport,
    pollTimer,
    heartbeat,
    watchdogProbe = null;
  const actions = [];
  const pendingPollTaps = new Map();
  function clearWatchdogProbe() {
    if (!watchdogProbe) return;
    clearTimeout(watchdogProbe.timer);
    watchdogProbe = null;
  }
  function armWatchdogProbe(probe) {
    clearTimeout(probe.timer);
    probe.timer = setTimeout(() => {
      if (watchdogProbe !== probe) return;
      watchdogProbe = null;
      if (!closed && ws === probe.socket && ws.readyState === 1 && playing && !finished &&
          last === probe.last && performance.now() - last > LINK_SILENCE_MS) ws.close();
    }, Math.max(0, probe.deadline - performance.now()));
  }
  function visibilityWatchdog() {
    // A transition must not extend the deadline or silently suppress real inactivity.
    if (watchdogProbe) armWatchdogProbe(watchdogProbe);
  }
  function accept(d) {
    if (closed) return;
    const resumed=!!reconnectUntil;
    last = performance.now();
    clearWatchdogProbe();
    if (d.resume) resume = d.resume;
    if (d.g) {
      playing = true;
      if (reconnectUntil) method = "WS";
      retry = reconnectUntil = 0;
      if (!prediction.accept(d, last)) return;
      finished=d.g.phase==="end";
      if(ws?.readyState===1 && actions.length && finished)send(actions.shift());
    }
    recv(d,resumed);
  }
  const fail = () => accept({ error: "联机服务未连接，请检查网站后端配置" });
  async function post(body) {
    // 保留分享链接的查询参数（sharecode）：平台网关对 /api/arena 与 /arena 同样校验。
    const r = await fetch("./api/arena" + location.search, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(6500),
    });
    return r.json();
  }
  const leave = () => {
    if (token) post({ token, leave: true }).catch(() => {});
  };
  async function poll() {
    if (closed) return;
    try {
      const req = token ? { token, k: k | tap, seq, ...actions.shift() } : options;
      tap = 0;
      pendingPollTaps.clear();
      const r = await post(req);
      if (!r.token && !r.error) throw Error();
      token = r.token;
      if (closed) {
        leave();
        return;
      }
      accept(r);
      if (!closed) pollTimer = setTimeout(poll, actions.length ? 0 : playing ? 24 : 480);
    } catch {
      fail();
    }
  }
  function send(data) {
    if (ws?.readyState === 1) ws.send(JSON.stringify(data));
  }
  function retryLink() {
    clearTimeout(retryTimer);
    retryTimer = null;
    if (closed) return;
    const now = performance.now();
    reconnectUntil ||= now + RECONNECT_BUDGET_MS;
    const remaining = reconnectUntil - now;
    if (remaining <= 0) {
      reconnectUntil = 0;
      fail();
      return;
    }
    method = "重连中";
    retryTimer = setTimeout(() => {
      retryTimer = null;
      if (performance.now() >= reconnectUntil) retryLink();
      else socket(true);
    }, Math.min(700, ++retry * 160, remaining));
  }
  function retryWhenOnline() {
    // Only replace a scheduled retry, never interrupt a socket handshaking.
    if (closed || !retryTimer || !reconnectUntil || performance.now() >= reconnectUntil) return;
    clearTimeout(retryTimer);
    retryTimer = null;
    socket(true);
  }
  function socket(recovering = false) {
    if (closed) return;
    clearWatchdogProbe();
    let opened = false;
    const backup = () => {
      clearWatchdogProbe();
      clearTimeout(opening);
      if (ws) {
        ws.onclose = ws.onopen = ws.onmessage = null;
        ws.close();
        ws = null;
      }
      if (closed) return;
      if (recovering || resume) {
        retryLink();
        return;
      }
      if (!opened && !config.ws && location.protocol !== "file:") {
        method = "HTTP";
        poll();
      } else fail();
    };
    try {
      if (!config.ws && location.protocol === "file:") throw Error();
      const url = new URL("./arena" + location.search, location.href);
      url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
      ws = new WebSocket(config.ws || url.href);
      ws.onopen = () => {
        clearTimeout(opening);
        opened = true;
        method = recovering ? "重连中" : "WS";
        last = performance.now();
        send(recovering ? { resume, k, seq } : { ...options, recover: true });
      };
      ws.onmessage = (m) => {
        try {
          accept(JSON.parse(m.data));
        } catch {
          fail();
        }
      };
      ws.onclose = backup;
      opening = setTimeout(backup, recovering ? Math.max(1, Math.min(1400, reconnectUntil - performance.now())) : 3300);
    } catch {
      opening = setTimeout(backup, 0);
    }
  }
  if (config.cloudEnv) {
    if (options.size === 2 || (options.play && options.play!=="classic")) {
      setTimeout(
        () => accept({ error: "当前静态通道仅支持经典单挑，请打开在线对战网站参加多人及娱乐玩法" }),
        0,
      );
    } else {
      method = "P2P";
      transport = cloud(config, options, accept);
    }
  } else {
    socket();
    globalThis.addEventListener?.("online", retryWhenOnline);
    globalThis.document?.addEventListener("visibilitychange", visibilityWatchdog);
    let previousHeartbeat = performance.now();
    heartbeat = setInterval(() => {
      const now = performance.now(), late = now - previousHeartbeat > LATE_HEARTBEAT_MS;
      previousHeartbeat = now;
      if (ws?.readyState !== 1) return;
      send({ k, seq });
      if (!playing || finished || now - last <= LINK_SILENCE_MS || watchdogProbe) return;
      if (!late) {
        ws.close();
        return;
      }
      // Yield to already queued inbound dispatch only on a delayed local timer.
      watchdogProbe = { socket: ws, last, deadline: now + WATCHDOG_RECHECK_MS, timer: null };
      armWatchdogProbe(watchdogProbe);
    }, HEARTBEAT_MS);
  }
  return {
    // HTTP polling can outlive a tap. Keep unsent edges by source, so that
    // cancelling one thumb cannot replay it or erase another intentional tap.
    discardPending(source) {
      if (method !== "HTTP") return;
      if (source === undefined) pendingPollTaps.clear();
      else if (!pendingPollTaps.delete(source)) return;
      tap = 0;
      for (const bits of pendingPollTaps.values()) tap |= bits;
    },
    keys(mask, source, contribution = 0) {
      if (closed) return;
      if (method === "HTTP") {
        tap |= mask & ~k;
        const pending = tap & contribution;
        if (source !== undefined && pending)
          pendingPollTaps.set(source, (pendingPollTaps.get(source) || 0) | pending);
      }
      if (k === mask) return;
      seq = prediction.push(mask, performance.now());
      k = mask;
      transport?.keys(k, seq);
      send({ k, seq });
    },
    view(g, now) {
      return prediction.view(g, now);
    },
    action(data) {
      if (closed) return;
      if (ws?.readyState === 1) send(data);
      else if(resume && data.rematch) actions.push(data);
      else if (token) actions.push(data);
    },
    get reconnecting() {
      return playing && retry > 0;
    },
    get status() {
      return (
        (playing && performance.now() - last > 790 ? "等待同步" : method) +
        (prediction.inputMs > 0 ? " · " + prediction.inputMs + " ms" : "")
      );
    },
    stop() {
      if (closed) return;
      closed = true;
      clearTimeout(opening);
      clearTimeout(retryTimer);
      clearTimeout(pollTimer);
      clearInterval(heartbeat);
      clearWatchdogProbe();
      globalThis.document?.removeEventListener("visibilitychange", visibilityWatchdog);
      globalThis.removeEventListener?.("online", retryWhenOnline);
      send({ leave: true });
      ws?.close();
      transport?.stop();
      leave();
    },
  };
}
