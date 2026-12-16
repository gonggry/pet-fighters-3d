import { cloud } from "./peer.js";
import { predictor } from "./predict.js";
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
    playing = false,
    last = performance.now(),
    method = "连接中",
    retry = 0,
    opening,
    retryTimer,
    transport,
    pollTimer,
    heartbeat;
  const actions = [];
  function accept(d) {
    if (closed) return;
    last = performance.now();
    if (d.resume) resume = d.resume;
    if (d.g) {
      playing = true;
      retry = 0;
      if (!prediction.accept(d, last)) return;
    }
    recv(d);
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
    if (closed) return;
    if (++retry > 6) {
      fail();
      return;
    }
    method = "重连中";
    retryTimer = setTimeout(() => socket(true), Math.min(1100, retry * 240));
  }
  function socket(recovering = false) {
    if (closed) return;
    let opened = false;
    const backup = () => {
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
        method = "WS";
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
      opening = setTimeout(backup, recovering ? 1400 : 3300);
    } catch {
      opening = setTimeout(backup, 0);
    }
  }
  if (config.cloudEnv) {
    if (options.size === 2) {
      setTimeout(
        () => accept({ error: "2v2 联机需要 Node 服务，当前静态 P2P 通道仅支持 1v1" }),
        0,
      );
    } else {
      method = "P2P";
      transport = cloud(config, options, accept);
    }
  } else {
    socket();
    heartbeat = setInterval(() => {
      if (ws?.readyState === 1) {
        send({ k, seq });
        if (playing && performance.now() - last > 5200) ws.close();
      }
    }, 1000);
  }
  return {
    keys(mask) {
      if (closed || k === mask) return;
      seq = prediction.push(mask, performance.now());
      tap |= mask & ~k;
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
      else if (token) actions.push(data);
    },
    get reconnecting() {
      return playing && retry > 0;
    },
    get status() {
      return (
        (playing && performance.now() - last > 790 ? "等待同步" : method) +
        (prediction.ms > 0 ? " · " + prediction.ms + " ms" : "")
      );
    },
    stop() {
      if (closed) return;
      closed = true;
      clearTimeout(opening);
      clearTimeout(retryTimer);
      clearTimeout(pollTimer);
      clearInterval(heartbeat);
      send({ leave: true });
      ws?.close();
      transport?.stop();
      leave();
    },
  };
}
