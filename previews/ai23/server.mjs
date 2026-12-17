import { createServer } from "node:http";
import { createHash, randomInt, randomUUID } from "node:crypto";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { gzipSync, brotliCompressSync, constants as zlib } from "node:zlib";
import { WebSocketServer } from "ws";
import { match, step, bot, pets, validStage, validMode } from "./src/game.js";
import { ticketInfo, resultReceipt, rankedGroups, band } from "./src/ranked.mjs";
import { fileURLToPath } from "node:url";
const version = JSON.parse(
  readFileSync(new URL("version.json", import.meta.url)),
).version;
if (!existsSync(new URL("dist/index.html", import.meta.url)))
  await import("./build.mjs");
// The same self-contained build is the offline deliverable. Split textures once on boot.
export function webBundle(html) {
  const assets = new Map();
  let online = html.toString("utf8").replace(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/g, (_,data) => {
    const buf = Buffer.from(data,"base64");
    const id = createHash("sha256").update(buf).digest("hex").slice(0,20);
    const path = "/assets/" + id + ".webp";
    assets.set(path,buf);
    return "."+path;
  });
  // Only the new explicit marker opts in. Old portable pages retain inline bytes.
  let observer = null;
  const marker = /<script type="application\/octet-stream" id="luluObsModel" data-http-split="observer-v1">([A-Za-z0-9+/=]+)<\/script>/g;
  const optionalModels = [...online.matchAll(marker)];
  if (optionalModels.length === 1) {
    const model = optionalModels[0], bytes = Buffer.from(model[1],"base64");
    const sha = createHash("sha256").update(bytes).digest("hex");
    if (bytes.length === 1333877 && sha === "c010a551d9747c9ab58a9640cf3c4136ab0c06f46b6dfb36c851914cffdac109") {
      const path = "/assets/lulu-observer-" + sha + ".glb.gz";
      observer = {path, bytes, sha};
      online = online.replace(model[0], () => '<script type="application/octet-stream" id="luluObsModel" data-observer-src=".' + path +
        '" data-observer-sha="' + sha + '" data-observer-bytes="' + bytes.length + '"></script>');
    }
  }
  const optional=new Map();
  const rabbit={"runtime":{"inline":"<script type=\"application/octet-stream\" id=\"rabbitRuntime\" data-bytes=\"427044\" data-sha=\"0b5274181952db3258071fce7e179db668410bdc1954ce80141282ad8db29fa6\" data-http-split=\"rongyue-v1\">","split":"<script type=\"application/octet-stream\" id=\"rabbitRuntime\" data-bytes=\"427044\" data-sha=\"0b5274181952db3258071fce7e179db668410bdc1954ce80141282ad8db29fa6\" data-src=\"./assets/rongyue-runtime-0b5274181952db3258071fce7e179db668410bdc1954ce80141282ad8db29fa6.js\"></script>","suffix":"</script>","path":"/assets/rongyue-runtime-0b5274181952db3258071fce7e179db668410bdc1954ce80141282ad8db29fa6.js","sha":"0b5274181952db3258071fce7e179db668410bdc1954ce80141282ad8db29fa6","bytes":427044,"ext":"js"},"mesh":{"inline":"<script type=\"application/octet-stream\" id=\"rabbitModel\" data-bytes=\"2038598\" data-sha=\"2efb779bf1fd5f08cc9a46e99939b38d3760ce1f87cbf157a7aa907c48eb8fd1\" data-http-split=\"rongyue-v1\">","split":"<script type=\"application/octet-stream\" id=\"rabbitModel\" data-bytes=\"2038598\" data-sha=\"2efb779bf1fd5f08cc9a46e99939b38d3760ce1f87cbf157a7aa907c48eb8fd1\" data-src=\"./assets/rongyue-mesh-2efb779bf1fd5f08cc9a46e99939b38d3760ce1f87cbf157a7aa907c48eb8fd1.glb.gz\"></script>","suffix":"</script>","path":"/assets/rongyue-mesh-2efb779bf1fd5f08cc9a46e99939b38d3760ce1f87cbf157a7aa907c48eb8fd1.glb.gz","sha":"2efb779bf1fd5f08cc9a46e99939b38d3760ce1f87cbf157a7aa907c48eb8fd1","bytes":2038598,"ext":"glb.gz"}};
  const staged=[];
  for(const entry of Object.values(rabbit)){
    const start=online.indexOf(entry.inline),end=start<0?-1:online.indexOf(entry.suffix,start+entry.inline.length);
    if(start<0||end<0||online.indexOf(entry.inline,start+1)>=0)continue;
    const data=online.slice(start+entry.inline.length,end);
    if(data.length!==Math.ceil(entry.bytes/3)*4||!/^[A-Za-z0-9+/=]+$/.test(data))continue;
    const b=Buffer.from(data,"base64");
    if(b.length!==entry.bytes||createHash("sha256").update(b).digest("hex")!==entry.sha)continue;
    staged.push({entry,b,text:online.slice(start,end+entry.suffix.length)});
  }
  if(staged.length!==2&&/<script[^>]+id="rabbit(?:Runtime|Model)"/.test(online)){
    // Never emit contaminated optional base64 in the default document.
    online=online.replace(/<script[^>]+id="rabbit(?:Runtime|Model)"[^>]*>[^<]*<\/script>/g,"");
  }
  if(staged.length===2)for(const {entry,b,text} of staged){
    optional.set(entry.path,{bytes:b,sha:entry.sha});online=online.replace(text,()=>entry.split);
  }
  return {home:Buffer.from(online),assets,observer,optional};
}
const { home, assets, observer, optional } = webBundle(readFileSync(new URL("dist/index.html", import.meta.url)));
const homeHash = createHash("sha1").update(home).digest("hex").slice(0, 16);
// 压缩结果进程内只算一次；br(q5) 对已内联 base64 贴图的页面仍有收益且首包可省数百 KB。
let encodedHome;
function encodeHome() {
  if (!encodedHome)
    encodedHome = {
      identity: home,
      br: brotliCompressSync(home, {
        params: { [zlib.BROTLI_PARAM_QUALITY]: 5 },
      }),
      gzip: gzipSync(home, { level: 6 }),
    };
  return encodedHome;
}
const LOG_LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 99 };
export function jsonLogger(level = "info", sink = console) {
  const min = LOG_LEVELS[level] ?? LOG_LEVELS.info;
  const method = { debug: "log", info: "log", warn: "warn", error: "error" };
  return (entry) => {
    if ((LOG_LEVELS[entry.level] ?? LOG_LEVELS.info) < min) return;
    sink[method[entry.level] || "log"](JSON.stringify(entry));
  };
}
export function arena(options = {}) {
  const logger =
    typeof options.logger === "function"
      ? options.logger
      : options.logger
        ? jsonLogger(options.logger.level, options.logger.sink)
        : null;
  // 休闲队列超过该毫秒数仍凑不齐真人时由电脑补位；排位队列永不由电脑补位。0 表示关闭。
  const queueFillMs = Math.max(
    0,
    options.queueFillMs ??
      (Number(process.env.ARENA_QUEUE_FILL_MS ?? 20000) || 0),
  );
  const statsKey = options.statsKey ?? process.env.ARENA_STATS_KEY ?? "";
  const rankKey = options.rankKey ?? process.env.ARENA_RANK_SECRET ?? "";
  if (rankKey && Buffer.byteLength(rankKey) < 32) throw Error("排位签名密钥过短");
  const spent = new Map();
  const gcMs = Math.max(20, options.gcMs ?? 1000);
  const started = Date.now();
  const stats = {
    wsOpened: 0,
    wsClosed: 0,
    wsRejected: 0,
    messagesIn: 0,
    messagesInvalid: 0,
    rateLimited: 0,
    httpArena: 0,
    httpErrors: 0,
    matchesStarted: 0,
    matchesEnded: 0,
    queueFilled: 0,
    queueBots: 0,
    reconnects: 0,
    reconnectFailures: 0,
    snapshots: 0,
    snapshotBytes: 0,
    snapshotsSkipped: 0,
    htmlServed: 0,
    htmlBytes: 0,
    ticks: 0,
    loop: { maxLagMs: 0, lastLagMs: 0, slowLoops: 0 },
  };
  let lastSkipLog = 0,
    lastSlowLog = 0,
    lastHeartbeat = Date.now();
  function log(level, event, fields) {
    if (logger)
      logger({ ts: new Date().toISOString(), level, event, ...fields });
  }
  function statsSnapshot() {
    return {
      version,
      uptimeSec: +((Date.now() - started) / 1000).toFixed(1),
      ...stats,
      loop: {
        maxLagMs: +stats.loop.maxLagMs.toFixed(1),
        lastLagMs: +stats.loop.lastLagMs.toFixed(1),
        slowLoops: stats.loop.slowLoops,
      },
      gauges: {
        users: users.size,
        rooms: rooms.size,
        matches: active.size,
        queues: {
          "1v1": pool.size,
          "1v1-ranked": poolRank.size,
          "2v2": pool2.length,
          "2v2-ranked": poolRank2.size,
        },
      },
      html: {
        hash: homeHash,
        rawBytes: home.length,
        gzipBytes: encodeHome().gzip.length,
        brBytes: encodeHome().br.length,
      },
      config: { queueFillMs, statsProtected: !!statsKey },
    };
  }
  const rooms = new Map(),
    pool = new Set(),
    pool2 = [],
    poolRank = new Set(),
    poolRank2 = new Set(),
    users = new Map(),
    active = new Set();
  function queuePayload(u, waitedMs = 0) {
    const q = u.q;
    const since = !q.ranked && q.size === 2 ? pool2[0].q.since : q.since;
    const fillMs = q.ranked ? 0 : queueFillMs;
    return {
      queue: {
        size: q.size,
        ranked: q.ranked,
        waitedMs: Math.max(0, waitedMs),
        fillMs,
        remainingMs: Math.max(0, fillMs - waitedMs - (q.since - since)),
        count: q.size === 2 ? (q.ranked ? Math.min(4, poolRank2.size) : pool2.length) : 1,
        ...(q.ranked && rankKey ? { band: band(waitedMs) } : {}),
      },
    };
  }
  function waitPayload(u) {
    return { waiting: true, ...queuePayload(u) };
  }
  function pairRanked(queue, size, now) {
    for (const group of rankedGroups(queue, size, now))
      startMatch(group, group[0].map);
  }
  // 队列中每秒的心跳与超时补位，由 gc 定时器调用。
  function processQueues() {
    const now = Date.now();
    for (const u of [...pool]) {
      if (!u.q) continue;
      const waited = now - u.q.since;
      if (!queueFillMs || waited < queueFillMs) {
        u.send(queuePayload(u, waited));
        continue;
      }
      pool.delete(u);
      u.q = null;
      const mate = botSeat(
        (u.id + 1 + randomInt(0, pets.length - 1)) % pets.length,
        1,
      );
      mate.level = 1;
      startMatch([u, mate], u.map);
      stats.queueFilled++;
      stats.queueBots++;
      log("info", "queue_bot_fill", {
        size: 1,
        humans: 1,
        bots: 1,
        waitedMs: waited,
      });
    }
    if (pool2.length) {
      const first = pool2[0];
      if (first?.q) {
        const waited = now - first.q.since;
        if (!queueFillMs || waited < queueFillMs) {
          for (const u of pool2) if (u.q) u.send(queuePayload(u, now - u.q.since));
        } else {
          // 2v2 休闲超时：已排队的真人全部入局，空位按队伍均衡补电脑。
          const humans = pool2.splice(0, 4).filter((p) => p && p.q);
          const waitedMs = waited;
          humans.forEach((p) => (p.q = null));
          const slots = [0, 2, 1, 3],
            seats = Array(4).fill(null);
          humans.forEach((p, i) => (seats[slots[i]] = p));
          const used = new Set(humans.map((p) => p.id));
          seats.forEach((p, seat) => {
            if (p) return;
            seats[seat] = botSeat(reservePet(used), seat);
          });
          startMatch(seats, humans[0].map);
          stats.queueFilled++;
          stats.queueBots += 4 - humans.length;
          log("info", "queue_bot_fill", {
            size: 2,
            humans: humans.length,
            bots: 4 - humans.length,
            waitedMs,
          });
        }
      }
    }
    if (rankKey) {
      for (const [mac, exp] of spent) if (now >= exp) spent.delete(mac);
      pairRanked(poolRank, 1, now);
      pairRanked(poolRank2, 2, now);
    }
    for (const u of poolRank) if (u.q) u.send(queuePayload(u, now - u.q.since));
    for (const u of poolRank2) if (u.q) u.send(queuePayload(u, now - u.q.since));
  }
  function broadcastLobby(r, only = null) {
    for (const p of r.seats) if (p && (!only || p === only))
      p.send({
        lobby: {
          code: r.code,
          size: r.size,
          map: r.map,
          you: p.seat,
          hostSeat: r.host.seat,play:r.host.play,
          arrange: r.arrange,
          swap: r.swap || null,
          seats: r.seats.map((s, seat) =>
            s
              ? {
                  ...identity(s),
                  seat,
                  pet: s.id,
                  ready: true,
                }
              : null,
          ),
        },
        room: r.code,
      });
  }
  // 空位可以直接加入。交换已占用的席位必须由对方同意，不能代替他人换队。
  function moveSeat(r, from, to) {
    const a = r.seats[from], b = r.seats[to];
    r.seats[to] = a;
    r.seats[from] = b;
    a.seat = to;
    if (b) b.seat = from;
  }
  function arrangeLobby(r, u, msg) {
    const { moveTo, reply, requestId } = msg;
    if (reply !== undefined) {
      const s = r.swap;
      if (s && s.id === requestId &&
          (u.seat === s.to || (u.seat === s.from && reply === false))) {
        if (reply === true && Date.now() < r.swapUntil) moveSeat(r, s.from, s.to);
        r.swap = null;
      }
    } else if (!r.swap && Number.isInteger(moveTo) && moveTo >= 0 && moveTo < 4 &&
               (moveTo < 2) !== (u.seat < 2)) {
      if (r.seats[moveTo]) {
        r.swap = { id: randomUUID(), from: u.seat, to: moveTo };
        r.swapUntil = Date.now() + 15000;
      } else moveSeat(r, u.seat, moveTo);
    }
    broadcastLobby(r);
  }
  function reservePet(used) {
    const options = pets.map((_,id) => id).filter(id => !used.has(id));
    const id = options[randomInt(options.length)];
    used.add(id);
    return id;
  }
  function botSeat(id, seat) {
    return {
      bot: true,
      id,
      seat,
      name: "电脑",
      tag: "",
      avatar: id,
      uid: "",
      ack: 0,
      keys: 0,
      tap: 0,
      mem: {},
      level: 1,
    };
  }
  function startMatch(seats, map) {
    if(seats.length===2 && seats[0].play==="boss" && !seats[0].quick)
      seats = [...seats,botSeat(7,2)];
    seats.forEach((p, i) => {
      p.seat = i;
      p.room = null;
      p.ack = 0;
      p.keys = p.tap = 0;
      p.q = null;
      p.rematch = false;
      p.sentAck = 0;
      if (p.bot) p.send = () => {};
    });
    const host = seats.find((p) => !p.bot) || seats[0];
    const play = host?.ranked ? "classic" : (host?.play==="boss" || validMode(host?.play) ? host.play : "classic");
    const hazard = play !== "classic" && host?.hazard === true;
    const m = { players: seats, map, game: match(seats.map((p) => p.id), map, { mode: play, hazard }) };
    if (seats.every(p => p.bot || p.cinematic)) m.game.wait = seats.every(p => p.bot || p.requeue) ? 168 : 240;
    active.add(m);
    stats.matchesStarted++;
    log("info", "match_start", {
      seats: seats.length,
      bots: seats.filter((p) => p.bot).length,
      map,
    });
    seats.forEach((p, i) => {
      p.m = m;
      p.i = i;
      if (!p.bot) p.send(snapshot(p));
    });
    return m;
  }
  function startLobby(r) {
    if (r.started) return;
    r.started = true;
    rooms.delete(r.code);
    const used = new Set(r.seats.filter(Boolean).map((p) => p.id));
    r.seats = r.seats.map((p, seat) => {
      if (p) return p;
      return botSeat(reservePet(used), seat);
    });
    for(const seat of r.seats){seat.play=r.host.play;seat.hazard=r.host.hazard;}
    startMatch(r.seats, r.map);
  }
  function drop(u) {
    if (!users.delete(u.token)) return;
    if (u.room) {
      const r = rooms.get(u.room);
      if (r && r.seats) {
        if (r.host === u) {
          for (const p of r.seats)
            if (p && p !== u) {
              p.room = null;
              p.send({ error: "房主已离开房间" });
            }
          rooms.delete(r.code);
        } else {
          r.seats[u.seat] = null;
          if (r.swap && [r.swap.from, r.swap.to].includes(u.seat)) r.swap = null;
          broadcastLobby(r);
        }
      } else if (r === u) rooms.delete(u.room);
      u.room = null;
    }
    pool.delete(u);
    poolRank.delete(u);
    poolRank2.delete(u);
    if (u.q) u.q = null;
    const queued = pool2.indexOf(u);
    if (queued >= 0) pool2.splice(queued, 1);
    if (u.m) {
      const m = u.m;
      if (u.cinematic && (u.quick || m.players.length >= 3) && m.game.phase !== "end" && active.has(m)) {
        const others = m.players.filter(p => p !== u && !p.bot);
        if (others.length && m.players.length >= 3 && !u.ranked) {
          const replacement = botSeat(m.game.p[u.i].id, u.i);
          replacement.play = m.game.mode;
          replacement.hazard = !!m.game.hazard;
          replacement.send = () => {};
          m.players[u.i] = replacement;
          u.m = null;
          return;
        }
        if (others.length) {
          const g = m.game;
          g.winner = 1 - g.p[u.i].team;
          g.forfeit = true;
          g.score[g.winner] = 2;
          g.phase = "end";
          // Deliver the final snapshot before releasing the match.
          if (m.players.every(p => p.verified))
            m.receipt = resultReceipt(rankKey, m.players.map(p=>p.uid), g.winner);
          for (const p of others) p.send(snapshot(p));
          stats.matchesEnded++;
        }
      }
      active.delete(m);
      const two = m.players.length === 2;
      for (const p of m.players) {
        if (p === u || p.bot) continue;
        p.m = null;
        if (m.game.phase !== "end")
          p.send({ error: two ? "对手已离开对局" : "有玩家离开对局" });
        else if (!p.quick && !p.ranked) p.send({ roomClosed: true });
      }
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
      // 原地再来一局：仅对局结束后有效，所有真人玩家都投票才重开同一批座位。
      if (msg.rematch === true && !u.quick && !u.ranked && u.m.game.phase === "end") {
        const m = u.m;
        u.rematch = true;
        const humans = m.players.filter((p) => !p.bot && users.has(p.token));
        if (humans.length && humans.every((p) => p.rematch)) {
          const seats = m.players;
          const map = m.map;
          startMatch(seats, map);
        } else {
          // 广播投票进度，让已投票与未投票的玩家都能看到状态。
          for (const p of humans) p.send(snapshot(p));
        }
        return;
      }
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
    // 2v2 lobby control messages arrive after the seat was created.
    if (u.room) {
      const r = rooms.get(u.room);
      if (r?.seats) {
        if (r.host.play!=="brawl" && r.arrange && (msg.moveTo !== undefined || msg.reply !== undefined))
          return arrangeLobby(r, u, msg);
        if (msg.start) {
          if (r.host !== u || r.swap || (r.arrange && r.seats.filter(Boolean).length < 2))
            return broadcastLobby(r, u);
          if (r.started) return;
          startLobby(r);
          return;
        }
        return;
      }
    }
    if (u.entry) {
      if (!msg.ticket) return;
      msg = { ...u.entry, ticket: msg.ticket };
      u.entry = null;
    }
    if (u.busy) return;
    u.busy = true;
    if (
      !Number.isInteger(msg.id) ||
      msg.id < 0 ||
      msg.id >= pets.length ||
      !validStage(msg.map)
    )
      return u.send({ error: "角色或场地无效" });
    u.quick = msg.mode === "random";
    u.ranked = u.quick && msg.ranked === true;
    // ai11 娱乐玩法：仅好友房/本地可用；排位强制经典。
    u.play = u.quick || u.ranked ? "classic" : (validMode(msg.play) && msg.play !== "classic" ? msg.play : "classic");
    if(msg.mode==="create" && msg.size!==2 && msg.play==="boss") u.play="boss";
    if(u.play==="brawl" && msg.size!==2) u.play="classic";
    u.hazard = u.play !== "classic" && msg.hazard === true;
    u.cinematic = msg.cinematic === true;
    u.requeue = msg.requeue === true;
    u.canResume = !!u.ws && msg.recover === true;
    u.id = msg.id;
    u.map = msg.map;
    // 玩家本地身份（昵称+头像+短码），用于联机时互相识别。严格校验，防止注入与超长。
    u.name =
      typeof msg.name === "string"
        ? msg.name.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 12) ||
          "玩家"
        : "玩家";
    u.avatar =
      Number.isInteger(msg.avatar) && msg.avatar >= 0 && msg.avatar < 8
        ? msg.avatar
        : 0;
    u.tag =
      typeof msg.tag === "string"
        ? msg.tag.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)
        : "";
    u.uid = typeof msg.uid === "string" ? msg.uid.slice(0, 64) : "";
    const size = msg.size === 2 ? 2 : 1,
      ranked = msg.ranked === true;
    let host;
    if (msg.mode === "create") {
      // 允许房主自设 6 位房号；留空则随机。自设号与邀请链接/二维码统一。
      const custom = String(msg.code ?? "").trim();
      let code;
      if (custom) {
        if (!/^\d{6}$/.test(custom)) {
          u.send({ error: "房间号需为 6 位数字" });
          return;
        }
        if (rooms.has(custom)) {
          u.send({ error: "该房间号已被占用，请换一个" });
          return;
        }
        code = custom;
      } else {
        do {
          code = String(randomInt(100000, 1000000));
        } while (rooms.has(code));
      }
      if (size === 2) {
        const lobby = {
          code,
          size: 2,
          map: u.map,
          host: u,
          arrange: msg.arrange === true,
          seats: [u, null, null, null],
          started: false,
        };
        u.room = code;
        u.seat = 0;
        rooms.set(code, lobby);
        broadcastLobby(lobby);
        return;
      }
      u.room = code;
      u.seat = 0;
      rooms.set(code, u);
      u.send({ room: code, host: identity(u) });
      return;
    } else if (msg.mode === "join") {
      const found = rooms.get(String(msg.code));
      if (!found) return u.send({ error: "房间不存在或已满" });
      if (found.seats) {
        if (found.started) return u.send({ error: "房间已开始对战" });
        const seat = found.seats.findIndex((p) => !p);
        if (seat < 0) return u.send({ error: "房间不存在或已满" });
        found.seats[seat] = u;
        u.room = found.code;
        u.seat = seat;
        if (!found.arrange && found.seats.every(Boolean)) startLobby(found);
        else broadcastLobby(found);
        return;
      }
      host = found;
      rooms.delete(host.room);
      host.room = null;
    } else if (msg.mode === "random") {
      if (ranked && rankKey) {
        if (!msg.ticket && msg.ticketCapable) {
          u.entry = msg;
          u.busy = false;
          return u.send({ ticketRequired: true });
        }
        const now = Date.now(), info = ticketInfo(rankKey, msg.ticket, now);
        if (!info || spent.has(msg.ticket.mac))
          return u.send({ error: "排位凭证无效，请刷新页面后重新匹配" });
        if ([...users.values()].some(p => p.verified && p.uid === info.uid &&
            (p.q || (p.m && p.m.game.phase !== "end"))))
          return u.send({ error: "该账号正在排位中" });
        spent.set(msg.ticket.mac, info.exp);
        u.uid = info.uid;
        u.rating = info.rating;
        u.verified = true;
      }
      if (ranked) {
        // 兼容未启用签名的环境，等分候选人按入队顺序配对。
        u.rating ??= 0;
        const now = Date.now();
        u.q = { size, ranked, since: now };
        const queue = size === 2 ? poolRank2 : poolRank;
        queue.add(u);
        pairRanked(queue, size, now);
        if (u.q) u.send(waitPayload(u));
        return;
      }
      if (size === 2) {
        if (pool2.length >= 3) {
          const seats = [...pool2.splice(0, 3), u];
          startMatch(seats, seats[0].map);
        } else {
          u.q = { size: 2, ranked, since: Date.now() };
          pool2.push(u);
          u.send(waitPayload(u));
        }
        return;
      }
      host = pool.values().next().value;
      if (!host) {
        u.q = { size: 1, ranked, since: Date.now() };
        pool.add(u);
        u.send(waitPayload(u));
        return;
      }
      pool.delete(host);
    } else return u.send({ error: "无效模式" });
    startMatch([host, u], host.map);
  }
  function identity(p) {
    return {
      name: p.name,
      avatar: p.avatar,
      uid: p.uid || "",
      tag: p.tag || "",
      bot: !!p.bot,
      ...(p.verified ? { rating: p.rating } : {}),
    };
  }
  function snapshot(p) {
    const offline = p.m.players.flatMap((player, i) =>
      player.until ? [{ seat: i, seconds: Math.max(0, Math.ceil((player.until - Date.now()) / 1000)) }] : [],
    );
    return {
      g: p.m.game,
      i: p.i,
      ack: p.ack,
      peers: p.m.players.map(identity),
      play: p.m.game.mode || "classic",
      ...(p.m.game.hazard ? { hazard: p.m.game.hazard } : {}),
      ...(p.m.game.phase === "end" ? { canRematch: true } : {}),
      ...(p.rematch ? { rematchReady: true } : {}),
      ...(offline.length ? { offline } : {}),
      ...(p.m.receipt ? { receipt: p.m.receipt } : {}),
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
      tag: "",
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
    if (["GET","HEAD"].includes(req.method) && assets.has(path)) {
      const asset = assets.get(path);
      res.writeHead(200, {
        "Content-Type":"image/webp",
        "Content-Length":asset.length,
        "Cache-Control":"public, max-age=31536000, immutable",
      });
      return res.end(req.method === "HEAD" ? undefined : asset);
    }
    if(optional.has(path)&&(req.method==="GET"||req.method==="HEAD")){
      const o=optional.get(path),etag='"sha256-'+o.sha+'"';
      const headers={"Content-Type":"application/octet-stream","Cache-Control":"public, max-age=31536000, immutable",
        "X-Content-Type-Options":"nosniff",ETag:etag};
      if(req.headers["if-none-match"]===etag){res.writeHead(304,headers);return res.end();}
      res.writeHead(200,{...headers,"Content-Length":o.bytes.length});return res.end(req.method==="HEAD"?undefined:o.bytes);
    }
    if (observer?.path === path && (req.method === "GET" || req.method === "HEAD")) {
      const etag = '"sha256-' + observer.sha + '"';
      const headers = {
        "Content-Type":"application/octet-stream",
        "Cache-Control":"public, max-age=31536000, immutable",
        "X-Content-Type-Options":"nosniff",
        ETag:etag,
      };
      if (req.headers["if-none-match"] === etag) {res.writeHead(304,headers);return res.end();}
      res.writeHead(200,{...headers,"Content-Length":observer.bytes.length});
      return res.end(req.method === "HEAD" ? undefined : observer.bytes);
    }
    if (path === "/api/health") return json({ ok: true, version });
    if (path === "/api/stats") {
      const given =
        req.headers["x-stats-key"] ||
        new URL(req.url, "http://local").searchParams.get("key") ||
        "";
      // 未配置 ARENA_STATS_KEY 时该端点等同不存在，避免默认暴露运行数据。
      if (!statsKey || given !== statsKey) return json({}, 404);
      return json(statsSnapshot());
    }
    if (req.method === "POST" && path === "/api/arena") {
      stats.httpArena++;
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
        return json({ ...(u.msg || {}), token: u.token });
      } catch {
        stats.httpErrors++;
        return json({}, 400);
      }
    }
    if ((req.method === "GET" || req.method === "HEAD") && (path === "/" || path === "/index.html")) {
      const enc = encodeHome(),
        ae = String(req.headers["accept-encoding"] || "");
      let coding = "";
      if (/\bbr\b/.test(ae) && !/\bbr\s*;\s*q=0/.test(ae)) coding = "br";
      else if (/\bgzip\b/.test(ae) && !/\bgzip\s*;\s*q=0/.test(ae)) coding = "gzip";
      const etag = `"${homeHash}-${coding || "raw"}"`,
        headers = {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=0, must-revalidate",
          Vary: "Accept-Encoding",
          ETag: etag,
        };
      if (req.headers["if-none-match"] === etag) {
        res.writeHead(304, headers);
        return res.end();
      }
      const body = coding === "br" ? enc.br : coding === "gzip" ? enc.gzip : enc.identity;
      if (coding) headers["Content-Encoding"] = coding;
      headers["Content-Length"] = body.length;
      stats.htmlServed++;
      stats.htmlBytes += body.length;
      res.writeHead(200, headers);
      return res.end(req.method === "HEAD" ? undefined : body);
    }
    json({}, 404);
  });
  const wss = new WebSocketServer({ server, path: "/arena", maxPayload: 2048 });
  wss.on("connection", (ws) => {
    if (users.size >= 500) {
      stats.wsRejected++;
      log("warn", "ws_rejected", { reason: "capacity", users: users.size });
      return ws.close();
    }
    stats.wsOpened++;
    function send(v) {
      if (ws.readyState === 1 && ws.bufferedAmount < 65536) {
        const text = JSON.stringify(v);
        ws.send(text);
        if (v.g) {
          stats.snapshots++;
          stats.snapshotBytes += text.length;
        }
        return true;
      }
      if (v.g) {
        stats.snapshotsSkipped++;
        if (Date.now() - lastSkipLog > 5000) {
          lastSkipLog = Date.now();
          log("warn", "snapshot_skipped", { total: stats.snapshotsSkipped });
        }
      }
      return false;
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
          stats.rateLimited++;
          log("warn", "rate_limited", {});
          ws.close(1008);
          return;
        }
        stats.messagesIn++;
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
            stats.reconnectFailures++;
            log("info", "reconnect_failed", {});
            send({ error: "未能恢复对局，请重新组局" });
            return;
          }
          drop(u);
          u = player;
          u.send = send;
          u.ws = ws;
          u.until = 0;
          u.last = Date.now();
          stats.reconnects++;
          log("info", "reconnect_ok", {});
          handle(u, msg);
          send(snapshot(u));
          return;
        }
        first = false;
        if (!users.has(u.token)) return;
        handle(u, msg);
      } catch {
        stats.messagesInvalid++;
        ws.close(1003);
      }
    });
    ws.on("close", () => {
      if (u.ws === ws) stats.wsClosed++;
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
    let now = performance.now(),
      gap = now - prev;
    acc += Math.min(200, gap);
    prev = now;
    // 计划 8ms 一次的模拟循环实际晚了多少：持续走高说明事件循环被阻塞。
    const lag = Math.max(0, gap - 8);
    stats.loop.lastLagMs = lag;
    if (lag > stats.loop.maxLagMs) stats.loop.maxLagMs = lag;
    if (gap > 50) {
      stats.loop.slowLoops++;
      if (Date.now() - lastSlowLog > 5000) {
        lastSlowLog = Date.now();
        log("warn", "slow_loop", {
          gapMs: +gap.toFixed(1),
          active: active.size,
          total: stats.loop.slowLoops,
        });
      }
    }
    // 预算保护：单次循环最多模拟 4 步，避免落后时 while 追赶拖死事件循环（卡顿螺旋）。
    let steps = 0;
    while (acc >= 1000 / 60 && steps < 4) {
      acc -= 1000 / 60;
      steps++;
      stats.ticks += active.size;
      for (let m of active) {
        step(
          m.game,
          m.players.map((p, i) => {
            if (p.bot) return bot(m.game, p.level, p.mem, Math.random, i);
            let k = p.keys | p.tap;
            p.tap = 0;
            return k;
          }),
        );
        if (m.game.phase === "end" && m.game.winner >= 0 && m.players.every(p => p.verified))
          m.receipt = resultReceipt(rankKey, m.players.map(p => p.uid), m.game.winner);
        // Keep peers on identical snapshots, including the first KO frame.
        // Reuse idle time for an early confirmation, never exceed 30 Hz sustained.
        const gap = m.game.tick - (m.sentTick || 0);
        m.credit = Math.min(3, (m.credit ?? 2) + 1);
        if (gap >= 3 || (m.credit >= 2 && m.players.some(p => !p.bot && p.ack > p.sentAck)) ||
            m.game.phase === "end") {
          m.credit -= 2;
          m.sentTick = m.game.tick;
          for (const p of m.players) {
            if (p.bot) continue;
            p.sentAck = p.ack;
            p.send(snapshot(p));
          }
        }
        if (m.game.phase === "end") {
          active.delete(m);
          stats.matchesEnded++;
          log("info", "match_end", {
            seats: m.players.length,
            score: m.game.score,
            winner: m.game.winner,
            ticks: m.game.tick,
          });
        }
      }
    }
    if (acc > 250) acc = 0;
  }, 8);
  const gc = setInterval(() => {
    for (const room of rooms.values()) {
      if (room.swap && room.swapUntil <= Date.now()) {
        room.swap = null;
        broadcastLobby(room);
      }
    }
    for (let u of users.values())
      if ((u.until && u.until <= Date.now()) || Date.now() - u.last > 18000) {
        drop(u);
        u.ws?.terminate();
      }
    processQueues();
    if (Date.now() - lastHeartbeat >= 60000) {
      lastHeartbeat = Date.now();
      const s = statsSnapshot();
      log("info", "heartbeat", {
        uptimeSec: s.uptimeSec,
        gauges: s.gauges,
        snapshots: s.snapshots,
        snapshotBytes: s.snapshotBytes,
        matchesStarted: s.matchesStarted,
        matchesEnded: s.matchesEnded,
        queueFilled: s.queueFilled,
        reconnects: s.reconnects,
        loop: s.loop,
      });
    }
  }, gcMs);
  server.on("close", () => {
    clearInterval(loop);
    clearInterval(gc);
    wss.close();
  });
  server.arenaStats = statsSnapshot;
  return server;
}
// 作为服务入口启动：直接执行 server.mjs，或在注入 PORT 的托管环境（npm start）中启动。
// 被测试 import 时不应监听端口。
let isEntry = false;
try {
  isEntry =
    !!process.argv[1] &&
    realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
} catch {}
if (isEntry || process.env.PORT) {
  const port = Number(process.env.PORT || 3000);
  const log = jsonLogger(process.env.LOG_LEVEL || "info");
  const server = arena({ logger: log });
  server.on("error", (err) => {
    console.error("Pet Fighters failed to start on port", port, "-", err.message);
    log?.({
      ts: new Date().toISOString(),
      level: "error",
      event: "listen_failed",
      port,
      message: err.message,
    });
    process.exit(1);
  });
  server.listen(port, "0.0.0.0", () => {
    console.log("Pet Fighters", version, "listening on http://0.0.0.0:" + port);
    const enc = encodeHome();
    log?.({
      ts: new Date().toISOString(),
      level: "info",
      event: "listening",
      port,
      version,
      html: { rawBytes: home.length, gzipBytes: enc.gzip.length, brBytes: enc.br.length },
    });
  });
}
