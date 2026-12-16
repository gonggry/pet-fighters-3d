import test from "node:test";
import { once, on } from "node:events";
import { WebSocket } from "ws";
import { arena } from "../server.mjs";
import assert from "node:assert/strict";
async function lab(t) {
  const server = arena();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "127.0.0.1:" + server.address().port;
  t.after(() => server.close());
  return {
    async socket() {
      const ws = new WebSocket("ws://" + base + "/arena");
      t.after(() => ws.terminate());
      // Keep a single reader. The final snapshot and leave notification can arrive together.
      const messages = on(ws, "message", {
        signal: AbortSignal.timeout(40000),
        close: ["close"],
      });
      t.after(() => messages.return());
      await once(ws, "open");
      return {
        send: (o) => ws.send(JSON.stringify(o)),
        close: () => ws.close(),
        async until(check = () => true) {
          for (let i = 0; i < 1150; i++) {
            const next = await messages.next();
            if (next.done)
              throw Error("socket closed while waiting for match state");
            const m = JSON.parse(next.value[0]);
            if (check(m)) return m;
          }
          throw Error("no event");
        },
      };
    },
    post: async (o) =>
      (
        await fetch("http://" + base + "/api/arena", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(o),
        })
      ).json(),
  };
}
test("两位 WebSocket 玩家进入好友房，拒绝第三人，双方收到同一战斗结果", async (t) => {
  const { socket } = await lab(t),
    a = await socket(),
    b = await socket(),
    c = await socket();
  a.send({ id: 3, map: 2, mode: "create" });
  const { room } = await a.until();
  assert.match(room, /^\d{6}$/);
  let join = { id: 4, map: 0, mode: "join", code: room };
  let first = a.until();
  b.send(join);
  const [one, two] = await Promise.all([first, b.until()]);
  assert.equal(one.i, 0);
  assert.equal(two.i, 1);
  assert.deepEqual(one.g, two.g);
  assert.equal(one.g.map, 2);
  c.send(join);
  assert((await c.until()).error);
  const fighting = await a.until((m) => m.g?.phase === "fight");
  assert(fighting);
  const hit = (m) => m.g?.p[1].hp < 100;
  a.send({ k: 64 });
  const [x, y] = await Promise.all([a.until(hit), b.until(hit)]);
  assert.deepEqual(x.g, y.g);
  b.close();
  assert.match((await a.until((m) => m.error)).error, /离开/);
});
test("HTTP 备用传输与 WebSocket 同池匹配、退出通知", async (t) => {
  const { socket, post } = await lab(t),
    a = await post({ mode: "random", id: 0, map: 1 }),
    b = await socket();
  assert(a.waiting);
  b.send({ mode: "random", id: 2, map: 0 });
  let r = await b.until();
  assert.equal(r.i, 1);
  assert.equal(r.g.map, 1);
  const s = await post({ token: a.token, k: 0 });
  assert.equal(s.i, 0);
  assert.equal(s.g.p[1].id, 2);
  assert.deepEqual(await post({ token: a.token, leave: true }), { ok: true });
  assert.match((await b.until((m) => m.error)).error, /离开/);
});
test("HTTP 两端加入同房、无效房号与越界角色", async (t) => {
  const { post } = await lab(t);
  assert((await post({ id: 8, map: 1, mode: "random" })).error);
  assert((await post({ id: 1, map: 1, mode: "join", code: "000000" })).error);
  const a = await post({ id: 5, map: 0, mode: "create" }),
    b = await post({ id: 3, map: 2, mode: "join", code: a.room });
  assert.deepEqual(
    b.g.p.map((p) => p.id),
    [5, 3],
  );
  assert.equal((await post({ token: a.token, k: 2 })).i, 0);
});
test("短线恢复接回原位，拒绝重复恢复；两端收到相同血量和两回合最终结果", async (t) => {
  const { socket } = await lab(t);
  const a = await socket(),
    b = await socket();
  a.send({ mode: "create", id: 7, map: 1, recover: true });
  const { room } = await a.until();
  const first = a.until();
  b.send({ mode: "join", id: 6, map: 0, code: room, recover: true });
  const [host, other] = await Promise.all([first, b.until()]);
  assert.ok(host.resume && other.resume && host.resume !== other.resume);
  a.close();
  await new Promise((r) => setTimeout(r, 100));
  const c = await socket();
  c.send({ resume: host.resume, k: 2 | 16, seq: 4 });
  const s = await c.until();
  assert.equal(s.i, 0);
  assert.equal(s.g.p[0].id, 7);
  assert.equal(s.ack, 4);
  assert.ok(s.g.tick > host.g.tick);
  const d = await socket();
  d.send({ resume: host.resume });
  assert.ok((await d.until()).error);
  d.close();
  const ping = setInterval(() => {
    b.send({ k: 0, seq: 0 });
    c.send({ k: 2 | 16, seq: 4 });
  }, 700);
  t.after(() => clearInterval(ping));
  c.send({ k: 1, seq: 3 });
  const outcome = (m) => m.g?.phase === "round";
  for (let round = 1; round <= 2; round++) {
    const check = (m) => outcome(m) && m.g.round === round;
    const [l, r] = await Promise.all([c.until(check), b.until(check)]);
    assert.deepEqual(l.g, r.g);
    assert.equal(l.ack, 4);
    assert.equal(l.g.p[1].hp, 0);
    assert.deepEqual(l.g.score, [round, 0]);
  }
  const end = (m) => m.g?.phase === "end";
  const [l, r] = await Promise.all([c.until(end), b.until(end)]);
  assert.deepEqual(l.g, r.g);
  assert.equal(l.g.winner, 0);
});
test("对局结束后双方投票原地再来一局，复用同一批玩家重开", async (t) => {
  const { socket } = await lab(t);
  const a = await socket(),
    b = await socket();
  a.send({ mode: "create", id: 7, map: 1, recover: true });
  const { room } = await a.until();
  const first = a.until();
  b.send({ mode: "join", id: 6, map: 1, code: room, recover: true });
  await Promise.all([first, b.until()]);
  // 持续移动+攻击推进到分出胜负（与既有测试相同的推进方式）。
  const ping = setInterval(() => {
    a.send({ k: 2 | 16, seq: 0 });
    b.send({ k: 0, seq: 0 });
  }, 700);
  t.after(() => clearInterval(ping));
  const end = (m) => m.g?.phase === "end";
  const [ea, eb] = await Promise.all([a.until(end), b.until(end)]);
  assert.ok(ea.canRematch && eb.canRematch);
  const ids = ea.g.p.map((p) => p.id);
  // 只有一方投票时不应重开：另一方收到的快照仍是同一局的结束态。
  a.send({ rematch: true });
  const waiting = await b.until((m) => m.g?.phase === "end");
  assert.equal(waiting.g.winner, ea.g.winner);
  // 另一方投票后重开：新对局回到非 end，玩家 id 与座位不变。
  b.send({ rematch: true });
  const restarted = await a.until((m) => m.g?.phase !== "end");
  const restartedB = await b.until((m) => m.g?.phase !== "end");
  assert.ok(["ready", "fight", "round"].includes(restarted.g.phase));
  assert.deepEqual(restarted.g.p.map((p) => p.id), ids);
  assert.deepEqual(restartedB.g.p.map((p) => p.id), ids);
  assert.deepEqual(restarted.g, restartedB.g);
});

test("自设房号双人合作，同步三席首领且双方同队",async t=>{
 const {socket}=await lab(t),a=await socket(),b=await socket();
 a.send({mode:"create",play:"boss",id:0,map:11,code:"483291",size:1});
 const {room}=await a.until();assert.equal(room,"483291");
 b.send({mode:"join",id:1,map:0,code:room});
 const [x,y]=await Promise.all([a.until(m=>m.g),b.until(m=>m.g)]);
 assert.deepEqual(x.g,y.g);assert.deepEqual(x.g.p.map(p=>p.team),[0,0,1]);assert.equal(x.g.p[2].hp,280);
});
