import { cloud } from "./peer.js";
export function connect(options, recv) {
  const config = window.PET_CONFIG;
  if (config.cloudEnv) return cloud(config, options, recv);
  let ws,
    closed = false,
    opened = false,
    token = "",
    k = 0,
    tap = 0,
    playing = false,
    last = Date.now();
  const accept = (d) => {
    if (closed) return;
    last = Date.now();
    playing ||= !!d.g;
    recv(d);
  };
  const fail = () => accept({ error: "联机服务未连接，请检查网站后端配置" });
  async function post(body) {
    const r = await fetch("./api/arena", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(6500),
    });
    return r.json();
  }
  async function poll() {
    try {
      let req = token ? { token, k: k | tap } : options;
      tap = 0;
      const r = await post(req);
      if (!r.token && !r.error) throw Error();
      token = r.token;
      if (closed) {
        leave();
        return;
      }
      accept(r);
      if (!closed) setTimeout(poll, playing ? 32 : 600);
    } catch {
      fail();
    }
  }
  const leave = () => {
    if (token) post({ token, leave: true }).catch(() => {});
  };
  function send(data) {
    if (ws?.readyState === 1) ws.send(JSON.stringify(data));
  }
  const heartbeat = setInterval(() => {
    if (ws?.readyState === 1) {
      send({ k });
      if (playing && Date.now() - last > 9000) fail();
    }
  }, 1500);
  function backup() {
    if (closed || opened) return;
    if (ws) {
      ws.onclose = ws.onopen = null;
      ws.close();
      ws = null;
    }
    if (!config.ws) poll();
    else fail();
  }
  try {
    if (!config.ws && location.protocol === "file:") throw Error();
    const url = new URL("./arena", location.href);
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    ws = new WebSocket(config.ws || url.href);
    ws.onopen = () => {
      opened = true;
      send(options);
    };
    ws.onmessage = (m) => accept(JSON.parse(m.data));
    ws.onclose = () => (opened ? fail() : backup());
    setTimeout(backup, 3600);
  } catch {
    setTimeout(fail, 0);
  }
  return {
    keys(mask) {
      tap |= mask & ~k;
      k = mask;
      send({ k });
    },
    stop() {
      closed = true;
      clearInterval(heartbeat);
      ws?.close();
      leave();
    },
  };
}
