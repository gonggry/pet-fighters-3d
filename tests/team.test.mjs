import test from "node:test";
import { once, on } from "node:events";
import assert from "node:assert/strict";
import { WebSocket } from "ws";
import { arena } from "../server.mjs";
import { match, step, bot, K, teamOf } from "../src/game.js";
import { predictor } from "../src/predict.js";

const fight = (ids) => {
  const g = match(ids);
  g.phase = "fight";
  g.wait = 0;
  return g;
};
const tick = (g, n, keys) => {
  for (let i = 0; i < n; i++) step(g, keys);
};

test("2v2 两队各两人同场，队友不受伤，普攻只打最近的敌人", () => {
  const g = fight([2, 3, 4, 5]);
  assert.deepEqual(g.p.map((p) => p.team), [0, 0, 1, 1]);
  assert.deepEqual(g.score, [0, 0]);
  Object.assign(g.p[0], { x: -1, dir: 1 });
  Object.assign(g.p[1], { x: 0.1, dir: 1 });
  Object.assign(g.p[2], { x: 4.5, dir: -1 });
  Object.assign(g.p[3], { x: 5, dir: -1 });
  tick(g, 20, [K.hit, 0, 0, 0]);
  assert.equal(g.p[1].hp, 100, "队友被误伤");
  assert.equal(g.p[2].hp, 100);
  const h = fight([2, 3, 4, 5]);
  Object.assign(h.p[0], { x: -2, dir: 1 });
  Object.assign(h.p[1], { x: -4, dir: 1 });
  Object.assign(h.p[2], { x: 0, dir: -1 });
  Object.assign(h.p[3], { x: 4, dir: -1 });
  tick(h, 20, [K.hit, 0, 0, 0]);
  assert.equal(h.p[2].hp < 100, true);
  assert.equal(h.p[3].hp, 100);
  assert.equal(h.p[1].hp, 100);
});

test("范围必杀同时命中两名敌人，队友仍不受伤", () => {
  const g = fight([2, 3, 4, 5]);
  Object.assign(g.p[0], { x: 0, dir: 1, sp: 100 });
  Object.assign(g.p[1], { x: -4, dir: 1 });
  Object.assign(g.p[2], { x: 1.5, dir: -1 });
  Object.assign(g.p[3], { x: 2.5, dir: -1 });
  tick(g, 100, [K.super, 0, 0, 0]);
  assert(g.p[2].hp < 100 && g.p[3].hp < 100);
  assert.equal(g.p[2].hp, g.p[3].hp);
  assert.equal(g.p[1].hp, 100);
});

test("2v2 回合按队伍判定：一队全倒或时间到按队伍总血量，先拿两分结束", () => {
  const g = fight([0, 1, 2, 3]);
  g.clock = 1;
  g.p[0].hp = 80;
  g.p[1].hp = 30;
  g.p[2].hp = 100;
  g.p[3].hp = 40;
  tick(g, 1, [0, 0, 0, 0]);
  assert.equal(g.winner, 1);
  assert.deepEqual(g.score, [0, 1]);
  assert.equal(g.phase, "round");
  assert.deepEqual(g.p.map((p) => p.act), ["ko", "ko", "win", "win"]);
  tick(g, 270, [0, 0, 0, 0]);
  assert.equal(g.round, 2);
  assert.equal(g.phase, "fight");
  assert.equal(g.p.length, 4);
  assert.deepEqual(g.p.map((p) => p.team), [0, 0, 1, 1]);
  assert.deepEqual(g.p.map((p) => p.hp), [100, 100, 100, 100]);
  // 第二回合：把一队两人都击倒，直接拿下该回合
  g.p[2].hp = 0;
  g.p[3].hp = 0;
  tick(g, 1, [0, 0, 0, 0]);
  assert.equal(g.winner, 0);
  assert.deepEqual(g.score, [1, 1]);
  tick(g, 270, [0, 0, 0, 0]);
  assert.equal(g.round, 3);
  assert.equal(g.phase, "fight");
  // 第三回合再赢下，先拿两分结束整场
  g.p[2].hp = 0;
  g.p[3].hp = 0;
  tick(g, 1, [0, 0, 0, 0]);
  assert.equal(g.winner, 0);
  assert.deepEqual(g.score, [2, 1]);
  tick(g, 140, [0, 0, 0, 0]);
  assert.equal(g.phase, "end");
  assert.equal(g.winner, 0);
});

test("2v2 三档电脑各自控制己方角色能把比赛推进并结算", () => {
  for (let level = 0; level < 3; level++) {
    const g = match([0, 1, 2, 3]),
      mem = [{}, {}, {}, {}];
    let s = 29;
    const rng = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 30000 && g.phase !== "end"; i++) {
      step(
        g,
        g.p.map((_, k) => bot(g, level, mem[k], rng, k)),
      );
      assert(g.p.every((p) => p.hp >= 0 && p.hp <= 100 && Math.abs(p.x) <= 5.651));
    }
    assert.equal(g.phase, "end");
    assert(g.score[g.winner] === 2 && g.score[1 - g.winner] < 2);
    assert(g.p.every((p) => p.team === 0 || p.team === 1));
  }
});

test("四人快照下预测器为三个远端角色插值且不改写权威快照", () => {
  const g = match([0, 1, 2, 3]);
  g.phase = "fight";
  g.wait = 0;
  step(g, [0, K.left, 0, K.right]);
  const net = predictor();
  net.accept({ g, i: 0, ack: 0 }, 0);
  const old = structuredClone(g);
  const xs = (t) => net.view(g, t).p.map((p) => p.x);
  const a = xs(17),
    b = xs(34);
  assert(b[1] < a[1] && b[2] >= a[2] && b[3] > a[3]);
  assert.deepEqual(g, old);
  assert.equal(teamOf(g, 3), 1);
});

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
          for (let i = 0; i < 1200; i++) {
            const next = await messages.next();
            if (next.done) throw Error("socket closed while waiting");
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

test("2v2 好友房：四人分两队自动开局，收到同一份四人状态，成员离开通知全场", async (t) => {
  const { socket } = await lab(t);
  const a = await socket(),
    b = await socket(),
    c = await socket(),
    d = await socket();
  const hello = (name, id, tag, sz = 2) => ({
    mode: "create",
    size: sz,
    id,
    map: 1,
    name,
    avatar: id,
    tag,
    recover: true,
  });
  a.send(hello("甲", 3, "AAAA"));
  const first = await a.until((m) => m.lobby);
  const code = first.lobby.code;
  assert.match(code, /^\d{6}$/);
  assert.equal(first.lobby.seats.length, 4);
  assert.equal(first.lobby.seats[0].name, "甲");
  assert.equal(first.lobby.you, 0);
  assert.equal(first.lobby.seats[0].tag, "AAAA");
  b.send({ ...hello("乙", 4, "BBBB"), mode: "join", code });
  const joined = await a.until((m) => m.lobby?.seats[1]);
  assert.equal(joined.lobby.seats[1].name, "乙");
  await b.until((m) => m.lobby?.seats[1]);
  c.send({ ...hello("丙", 5, "CCCC"), mode: "join", code });
  await a.until((m) => m.lobby?.seats[2]);
  await c.until((m) => m.lobby?.seats[2]);
  const wait = [a, b, c, d].map((s) => s.until((m) => m.g));
  d.send({ ...hello("丁", 6, "DDDD"), mode: "join", code });
  const states = await Promise.all(wait);
  assert.deepEqual(states.map((s) => s.i).sort(), [0, 1, 2, 3]);
  for (const s of states) {
    assert.equal(s.g.p.length, 4);
    assert.equal(s.peers.length, 4);
    assert.deepEqual(
      s.peers.map((p) => p.name),
      ["甲", "乙", "丙", "丁"],
    );
    assert.deepEqual(s.peers.map((p) => p.tag), ["AAAA", "BBBB", "CCCC", "DDDD"]);
    assert.deepEqual(s.g.p.map((p) => p.team), [0, 0, 1, 1]);
  }
  const mid = await a.until((m) => m.g?.tick > 3);
  assert.equal(mid.i, 0);
  a.send({ leave: true });
  const left = await b.until((m) => m.error);
  assert.match(left.error, /离开/);
});

test("2v2 好友房不足四人时房主可用电脑补位开局，开局后拒绝新加入", async (t) => {
  const { socket } = await lab(t);
  const a = await socket(),
    b = await socket(),
    c = await socket();
  a.send({ mode: "create", size: 2, id: 0, map: 2, name: "房主", avatar: 0, tag: "HOST" });
  const code = (await a.until((m) => m.lobby)).lobby.code;
  b.send({ mode: "join", size: 2, id: 1, map: 0, code, name: "队友", avatar: 1, tag: "MATE" });
  await a.until((m) => m.lobby?.seats[1]);
  await b.until((m) => m.lobby?.seats[1]);
  const ga = a.until((m) => m.g),
    gb = b.until((m) => m.g);
  a.send({ start: true });
  const [sa, sb] = await Promise.all([ga, gb]);
  assert.equal(sa.g.map, 2);
  assert.equal(sa.g.p.length, 4);
  assert.deepEqual(
    sa.peers.map((p) => !!p.bot),
    [false, false, true, true],
  );
  assert.equal(sa.peers[0].name, "房主");
  assert.equal(sb.peers[1].name, "队友");
  assert.equal(new Set(sa.g.p.map((p) => p.id)).size >= 2, true);
  c.send({ mode: "join", size: 2, id: 2, map: 0, code, name: "迟到", avatar: 2 });
  assert.match((await c.until((m) => m.error)).error, /不存在|已满/);
});

test("2v2 随机匹配集齐四人才开局，地图取先入队者，排位与普通队列隔离", async (t) => {
  const { socket } = await lab(t);
  const a = await socket(),
    b = await socket(),
    c = await socket(),
    d = await socket();
  a.send({ mode: "random", size: 2, id: 0, map: 2, name: "一", avatar: 0 });
  assert((await a.until()).waiting);
  b.send({ mode: "random", size: 2, id: 1, map: 0, name: "二", avatar: 1 });
  assert((await b.until()).waiting);
  c.send({ mode: "random", size: 2, id: 2, map: 0, name: "三", avatar: 2 });
  assert((await c.until()).waiting);
  const wait = [a, b, c, d].map((s) => s.until((m) => m.g));
  d.send({ mode: "random", size: 2, id: 3, map: 0, name: "四", avatar: 3 });
  const states = await Promise.all(wait);
  assert.equal(states[0].g.map, 2);
  assert.equal(states[0].g.p.length, 4);
  assert.deepEqual(states.map((s) => s.i).sort(), [0, 1, 2, 3]);
  assert.deepEqual(states[0].peers.map((p) => p.name), ["一", "二", "三", "四"]);
  // 排位 1v1 只与其他排位玩家配对
  const e = await socket(),
    f = await socket(),
    g = await socket();
  e.send({ mode: "random", size: 1, id: 0, map: 0 });
  assert((await e.until()).waiting);
  f.send({ mode: "random", size: 1, id: 1, map: 0, ranked: true });
  assert((await f.until()).waiting, "排位不应与普通队列配对");
  const wf = f.until((m) => m.g),
    wg = g.until((m) => m.g);
  g.send({ mode: "random", size: 1, id: 2, map: 0, ranked: true });
  const [sf, sg] = await Promise.all([wf, wg]);
  assert.equal(sf.g.p.length, 2);
  assert.equal(sf.peers[1].name, "玩家");
  assert.equal(sg.g.p.length, 2);
});

test("新版四人房等房主开局，双方同意才换队，断线恢复保留换队结果", async t => {
  const { socket } = await lab(t);
  const players = await Promise.all([socket(),socket(),socket(),socket()]);
  const [a,b,c,d] = players;
  const opts = {id:0,map:1,size:2,recover:true,arrange:true};
  a.send({...opts, mode:"create"});
  const {room} = await a.until();
  a.send({start:true});
  assert.equal((await a.until()).lobby.you, 0);
  for (const [i,p] of players.entries()) if (i) {
    p.send({...opts,id:i,name:"P"+i,mode:"join",code:room});
    await p.until(m => m.lobby);
  }
  await a.until(m => m.lobby?.seats.every(Boolean));
  a.send({moveTo:2});
  const request = (await c.until(m => m.lobby?.swap)).lobby.swap;
  b.send({requestId:request.id, reply:true});
  assert.equal((await a.until(m => m.lobby?.swap)).lobby.you, 0);
  c.send({requestId:request.id,reply:false});
  await a.until(m => m.lobby && !m.lobby.swap);
  c.send({moveTo:0});
  const redo = (await a.until(m => m.lobby?.swap)).lobby.swap;
  a.send({requestId:redo.id,reply:true});
  const moved = (await a.until(m => m.lobby?.you === 2)).lobby;
  assert.equal(moved.hostSeat,2);
  assert.equal(moved.seats[0].name,"P2");
  await c.until(m => m.lobby?.you === 0);
  c.send({start:true});
  assert.ok((await c.until(m => m.lobby?.you === 0 || m.g)).lobby);
  a.send({start:true});
  const states = await Promise.all(players.map(p => p.until(m => m.g)));
  assert.deepEqual(states.map(m => m.i),[2,1,0,3]);
  a.close();
  const missing = await d.until(m => m.offline);
  assert.equal(missing.offline[0].seat,2);
  assert.ok(missing.offline[0].seconds > 0 && missing.offline[0].seconds <= 8);
  const back = await socket();
  back.send({resume:states[0].resume});
  assert.equal((await back.until(m => m.g)).i,2);
  await d.until(m => m.g && !m.offline);
});

test("HTTP 房间空位换队、取消申请及退出清理后仍能补位开局", async t => {
  const {post} = await lab(t);
  const a = await post({mode:"create",id:1,map:0,size:2,arrange:true});
  const b = await post({mode:"join",code:a.room,id:2,map:0,size:2});
  assert.equal((await post({token:b.token,moveTo:3})).lobby.you,3);
  assert.equal((await post({token:b.token,moveTo:8})).lobby.you,3);
  const s = (await post({token:b.token,moveTo:0})).lobby.swap;
  assert.equal((await post({token:b.token,reply:false,requestId:s.id})).lobby.swap,null);
  await post({token:b.token,moveTo:0});
  await post({token:b.token,leave:true});
  assert.equal((await post({token:a.token})).lobby.swap,null);
  const c = await post({mode:"join",code:a.room,id:3,map:1,size:2});
  await post({token:c.token,moveTo:2});
  const {peers} = await post({token:a.token,start:true});
  assert.deepEqual(peers.map(p=>p.bot),[false,true,false,true]);
});
