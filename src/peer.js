import { match, step, pets, validStage } from "./game.js";
// CloudBase coordinates pairing only. Player one runs the simulation over an ordered data channel.
export function cloud(config, options, recv) {
  const ticket = crypto.randomUUID(),
    sleep = (n) => new Promise((r) => setTimeout(r, n));
  const url =
    "https://" +
    config.cloudEnv +
    ".api.tcloudbasegateway.com/v1/rdb/rest/rpc/pet_signal";
  let code = "",
    host = false,
    closed = false,
    pc,
    dc,
    loop,
    keys = 0,
    tap = 0,
    remote = 0,
    remoteTap = 0,
    remoteSeq = 0,
    localSeq = 0,
    game,
    last = 0,
    timer;
  async function rpc(op, payload = "") {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + config.publishableKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        op,
        ticket,
        code: code || options.code || "",
        payload,
      }),
      signal: AbortSignal.timeout(7500),
    });
    if (!res.ok) throw Error();
    const result = await res.json();
    if (result.error) throw Error(result.error);
    return result;
  }
  function send(d) {
    if (dc?.readyState === "open" && dc.bufferedAmount < 64000)
      dc.send(JSON.stringify(d));
  }
  function fail(reason) {
    if (!closed) recv({ error: reason });
  }
  function bind(channel) {
    dc = channel;
    dc.onclose = () => fail("对方已断开连接");
    dc.onopen = () => {
      last = performance.now();
      clearTimeout(timer);
      if (!host) send({ id: options.id });
      else rpc("leave").catch(() => {});
      let prev = last,
        acc = 0,
        beat = 0;
      loop = setInterval(() => {
        let now = performance.now();
        if (now - last > 12000) {
          fail("对方连接超时");
          return;
        }
        if (!host) {
          if (now - beat > 700) {
            send({ k: keys });
            beat = now;
          }
          return;
        }
        if (!game) return;
        acc += Math.min(160, now - prev);
        prev = now;
        while (acc >= 1000 / 60 && !closed) {
          step(game, [keys | tap, remote | remoteTap]);
          acc -= 1000 / 60;
          tap = remoteTap = 0;
          if (game.tick % 2 === 0 || game.phase === "end")
            send({ g: game, ack: remoteSeq });
          recv({ g: game, i: 0, ack: localSeq });
        }
      }, 10);
    };
    dc.onmessage = (e) => {
      if (typeof e.data !== "string" || e.data.length > 16000) return;
      last = performance.now();
      try {
        let m = JSON.parse(e.data);
        if (host) {
          if (!game && Number.isInteger(m.id) && petsValid(m.id))
            game = match([options.id, m.id], options.map);
          if (Number.isInteger(m.k)) {
            if (Number.isInteger(m.seq)) remoteSeq = m.seq;
            remoteTap |= m.k & 511 & ~remote;
            remote = m.k & 511;
          }
        } else if (
          m.g?.p?.length === 2 &&
          m.g.p.every((p) => petsValid(p.id)) &&
          validStage(m.g.map)
        )
          recv({ g: m.g, i: 1, ack: m.ack });
      } catch {
        fail("对战数据异常");
      }
    };
  }
  function petsValid(i) {
    return Number.isInteger(i) && i >= 0 && i < pets.length;
  }
  async function offer() {
    const prepared = host ? await pc.createOffer() : await pc.createAnswer();
    await pc.setLocalDescription(prepared);
    for (
      let n = 0;
      n < 45 && pc.iceGatheringState !== "complete" && !closed;
      n++
    )
      await sleep(100);
    if (!closed) await rpc("send", pc.localDescription.sdp);
  }
  async function run() {
    const info = await rpc(options.mode);
    code = info.room;
    host = info.host;
    if (closed) {
      rpc("leave").catch(() => {});
      return;
    }
    recv(
      host && options.mode === "create" ? { room: code } : { waiting: true },
    );
    let started = false;
    while (!closed) {
      const data = await rpc("read");
      if (closed) return;
      if (data.peer && !started) {
        started = true;
        pc = new RTCPeerConnection({ iceServers: config.iceServers });
        timer = setTimeout(
          () => fail("无法直连，请换网络或使用服务器模式"),
          24000,
        );
        if (host) {
          bind(pc.createDataChannel("arena"));
          await offer();
        } else pc.ondatachannel = (e) => bind(e.channel);
      }
      if (data.sdp) {
        await pc.setRemoteDescription({
          type: host ? "answer" : "offer",
          sdp: data.sdp,
        });
        if (!host) await offer();
        return;
      }
      await sleep(started ? 450 : 1500);
    }
  }
  run().catch((e) =>
    fail(/^房间/.test(e.message) ? e.message : "云服务连接失败，请检查配置"),
  );
  return {
    keys(k, seq) {
      localSeq = seq;
      tap |= k & ~keys;
      keys = k;
      if (!host) send({ k, seq });
    },
    stop() {
      closed = true;
      clearInterval(loop);
      clearTimeout(timer);
      if (dc?.readyState !== "open" && code) rpc("leave").catch(() => {});
      dc?.close();
      pc?.close();
    },
  };
}
