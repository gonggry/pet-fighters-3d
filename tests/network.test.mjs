import test from "node:test";
import { once } from "node:events";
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
      await once(ws, "open");
      return {
        send: (o) => ws.send(JSON.stringify(o)),
        close: () => ws.close(),
        async until(check = () => true) {
          for (let i = 0; i < 180; i++) {
            const [s] = await once(ws, "message", {
              signal: AbortSignal.timeout(5000),
            });
            let m = JSON.parse(s);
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
  const end = b.until((m) => m.error);
  await post({ token: a.token, leave: true });
  assert((await end).error);
});
test("HTTP 两端加入同房、无效房号与越界角色", async (t) => {
  const { post } = await lab(t);
  assert((await post({ id: 7, map: 1, mode: "random" })).error);
  assert((await post({ id: 1, map: 1, mode: "join", code: "000000" })).error);
  const a = await post({ id: 5, map: 0, mode: "create" }),
    b = await post({ id: 3, map: 2, mode: "join", code: a.room });
  assert.deepEqual(
    b.g.p.map((p) => p.id),
    [5, 3],
  );
  assert.equal((await post({ token: a.token, k: 2 })).i, 0);
});
