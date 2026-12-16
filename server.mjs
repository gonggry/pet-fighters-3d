import { createServer } from "node:http";
import { randomInt, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { WebSocketServer } from "ws";
import { match, step, pets } from "./src/game.js";
import { pathToFileURL } from "node:url";
const version = JSON.parse(
  readFileSync(new URL("version.json", import.meta.url)),
).version;
if (!existsSync(new URL("dist/index.html", import.meta.url)))
  await import("./build.mjs");
const home = readFileSync(new URL("dist/index.html", import.meta.url));
export function arena() {
  const rooms = new Map(),
    pool = new Set(),
    users = new Map(),
    active = new Set();
  function drop(u) {
    if (!users.delete(u.token)) return;
    rooms.delete(u.room);
    pool.delete(u);
    if (u.m) {
      active.delete(u.m);
      let other = u.m.players[1 - u.i];
      other.m = null;
      if (u.m.game.phase !== "end") other.send({ error: "对手已离开对局" });
      u.m = null;
    }
  }
  function handle(u, msg) {
    u.last = Date.now();
    if (!msg || typeof msg !== "object") return;
    if (msg.leave) {
      drop(u);
      return;
    }
    if (u.m) {
      if (Number.isInteger(msg.k) && msg.k >= 0 && msg.k < 512) {
        if (Number.isSafeInteger(msg.seq) && msg.seq >= 0) {
          if (msg.seq < u.ack) return;
          u.ack = msg.seq;
        }
        u.tap |= msg.k & ~u.keys;
        u.keys = msg.k;
      }
      return;
    }
    if (u.busy) return;
    u.busy = true;
    if (
      !Number.isInteger(msg.id) ||
      msg.id < 0 ||
      msg.id >= pets.length ||
      ![0, 1, 2].includes(msg.map)
    )
      return u.send({ error: "角色或场地无效" });
    u.canResume = !!u.ws && msg.recover === true;
    u.id = msg.id;
    u.map = msg.map;
    // 玩家本地身份（昵称+头像），用于联机时互相识别。严格校验，防止注入与超长。
    u.name =
      typeof msg.name === "string"
        ? msg.name.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 12) ||
          "玩家"
        : "玩家";
    u.avatar = Number.isInteger(msg.avatar) && msg.avatar >= 0 && msg.avatar < 8
      ? msg.avatar
      : 0;
    u.uid = typeof msg.uid === "string" ? msg.uid.slice(0, 64) : "";
    let host;
    if (msg.mode === "create") {
      do {
        u.room = String(randomInt(100000, 1000000));
      } while (rooms.has(u.room));
      rooms.set(u.room, u);
      u.send({ room: u.room, host: identity(u) });
      return;
    } else if (msg.mode === "join") {
      host = rooms.get(String(msg.code));
      if (!host) return u.send({ error: "房间不存在或已满" });
      rooms.delete(host.room);
      host.room = null;
    } else if (msg.mode === "random") {
      host = pool.values().next().value;
      if (!host) {
        pool.add(u);
        u.send({ waiting: true });
        return;
      }
      pool.delete(host);
    } else return u.send({ error: "无效模式" });
    const m = { players: [host, u], game: match([host.id, u.id], host.map) };
    active.add(m);
    m.players.forEach((p, i) => {
      p.m = m;
      p.i = i;
      p.send(snapshot(p));
    });
  }
  function identity(p) {
    return { name: p.name, avatar: p.avatar, uid: p.uid || "" };
  }
  function snapshot(p) {
    return {
      g: p.m.game,
      i: p.i,
      ack: p.ack,
      peers: p.m.players.map(identity),
      ...(p.canResume ? { resume: p.token } : {}),
    };
  }
  function user(send) {
    const u = {
      last: Date.now(),
      token: randomUUID(),
      send:
        send ||
        ((msg) => {
          u.msg = msg;
        }),
      ack: 0,
      keys: 0,
      tap: 0,
      name: "玩家",
      avatar: 0,
      uid: "",
    };
    users.set(u.token, u);
    return u;
  }
  const server = createServer(async (req, res) => {
    const json = (obj, status = 200) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(obj));
    };
    const path = req.url.split("?")[0];
    if (path === "/api/health") return json({ ok: true, version });
    if (req.method === "POST" && path === "/api/arena") {
      try {
        if (!req.headers["content-type"]?.startsWith("application/json"))
          return json({}, 415);
        let raw = "";
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 2048) return json({}, 413);
        }
        const data = JSON.parse(raw);
        if (!data.token && users.size >= 500)
          return json({ error: "房间繁忙，请稍后重试" }, 429);
        const u = data.token ? users.get(data.token) : user();
        if (!u || u.ws) return json({ error: "会话已失效，请重新连接" }, 404);
        if (data.leave) {
          drop(u);
          return json({ ok: true });
        }
        handle(u, data);
        return json({ ...u.msg, token: u.token });
      } catch {
        return json({}, 400);
      }
    }
    if (path === "/" || path === "/index.html") {
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
      });
      return res.end(home);
    }
    json({}, 404);
  });
  const wss = new WebSocketServer({ server, path: "/arena", maxPayload: 2048 });
  wss.on("connection", (ws) => {
    if (users.size >= 500) return ws.close();
    function send(v) {
      if (ws.readyState === 1 && ws.bufferedAmount < 65536)
        ws.send(JSON.stringify(v));
    }
    let u = user(send),
      first = true,
      windowStart = Date.now(),
      hits = 0;
    u.ws = ws;
    ws.on("error", () => ws.terminate());
    ws.on("message", (data) => {
      try {
        if (Date.now() - windowStart >= 1000) {
          hits = 0;
          windowStart = Date.now();
        }
        if (++hits > 230) {
          ws.close(1008);
          return;
        }
        const msg = JSON.parse(data);
        if (first && msg?.resume) {
          first = false;
          const player = users.get(msg.resume);
          if (
            !player?.canResume ||
            !player.m ||
            !player.until ||
            player.until < Date.now()
          ) {
            send({ error: "未能恢复对局，请重新组局" });
            return;
          }
          drop(u);
          u = player;
          u.send = send;
          u.ws = ws;
          u.until = 0;
          u.last = Date.now();
          handle(u, msg);
          send(snapshot(u));
          return;
        }
        first = false;
        if (!users.has(u.token)) return;
        handle(u, msg);
      } catch {
        ws.close(1003);
      }
    });
    ws.on("close", () => {
      if (u.ws !== ws) return;
      if (
        u.canResume &&
        u.m &&
        u.m.game.phase !== "end" &&
        users.has(u.token)
      ) {
        u.until = Date.now() + 8000;
        u.keys = u.tap = 0;
      } else drop(u);
    });
  });
  let prev = performance.now(),
    acc = 0;
  const loop = setInterval(() => {
    let now = performance.now();
    acc += Math.min(200, now - prev);
    prev = now;
    // 预算保护：单次循环最多模拟 4 步，避免落后时 while 追赶拖死事件循环（卡顿螺旋）。
    let steps = 0;
    while (acc >= 1000 / 60 && steps < 4) {
      acc -= 1000 / 60;
      steps++;
      for (let m of active) {
        step(
          m.game,
          m.players.map((p) => {
            let k = p.keys | p.tap;
            p.tap = 0;
            return k;
          }),
        );
        // 广播降到 ~20Hz（每 3 步），显著减少多对局时的序列化与发送开销。
        if (m.game.tick % 3 === 0 || m.game.phase === "end")
          m.players.forEach((p) => p.send(snapshot(p)));
        if (m.game.phase === "end") active.delete(m);
      }
    }
    if (acc > 250) acc = 0;
  }, 8);
  const gc = setInterval(() => {
    for (let u of users.values())
      if ((u.until && u.until <= Date.now()) || Date.now() - u.last > 18000) {
        drop(u);
        u.ws?.terminate();
      }
  }, 1000);
  server.on("close", () => {
    clearInterval(loop);
    clearInterval(gc);
    wss.close();
  });
  return server;
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const port = Number(process.env.PORT || 5173);
  arena().listen(port, process.env.HOST || "0.0.0.0", () =>
    console.log("Pet Fighters", version, "http://localhost:" + port),
  );
}
