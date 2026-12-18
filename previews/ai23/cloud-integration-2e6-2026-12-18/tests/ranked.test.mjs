import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { randomBytes } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { arena } from "../server.mjs";
import { resultReceipt, ticketInfo, rankedGroups } from "../src/ranked.mjs";

test("排位优先近分，逐步扩展并平衡双方总分", () => {
  const make = (rating, since = 0) => ({ rating, q: { since } });
  const a = make(1000),
    b = make(1180, 300),
    c = make(1030, 500);
  const queue = new Set([a, b, c]);
  assert.deepEqual(rankedGroups(queue, 1, 501), [[a, c]]);
  queue.add(make(1000, 900));
  assert.equal(rankedGroups(queue, 1, 10000).length, 0);
  assert.equal(rankedGroups(queue, 1, 10300).length, 1);
  const four = [1000, 1030, 1060, 1090].map((r) => make(r));
  const match = rankedGroups(new Set(four), 2, 0)[0];
  assert.equal(
    match[0].rating + match[1].rating,
    match[2].rating + match[3].rating,
  );
  assert.equal(new Set(match).size, 4);
  assert.equal(
    rankedGroups(new Set([make(0), make(2000)]), 1, 60000).length,
    1,
  );
});

test("本地 PostgreSQL 签发排位凭证，Node 校验及匹配，1v1 / 2v2 一场只记一次", async (t) => {
  const db = new PGlite({ extensions: { pgcrypto } });
  t.after(() => db.close());
  const key = randomBytes(32).toString("hex");
  await db.exec(`
    create role authenticated;
    create schema auth;
    create function auth.uid() returns text language sql as
      $$ select current_setting('test.uid', true) $$;
    create table players(owner_id text primary key, rating int not null default 1000,
      wins int default 0, losses int default 0);
    insert into players(owner_id) values ('甲'),('乙'),('丙'),('丁'),('戊');
  `);
  await db.exec(
    await readFile(new URL("../cloud/ranked.sql", import.meta.url), "utf8"),
  );
  await db.exec(await readFile(new URL("../cloud/career.sql",import.meta.url),"utf8"));
  await db.query("insert into arena_private.signing_key(secret) values ($1)", [
    key,
  ]);
  const login = (uid) =>
    db.query("select set_config('test.uid', $1, false)", [uid]);
  await db.exec("set role authenticated");
  await assert.rejects(
    db.query("select secret from arena_private.signing_key"),
    /permission denied/,
  );
  async function entry(uid) {
    await login(uid);
    return (await db.query("select arena_entry() as t")).rows[0].t;
  }
  const ticket = await entry("甲");
  assert.equal(ticketInfo(key, ticket, Date.now()).uid, "甲");
  assert.equal(ticketInfo(key, ticket, Date.now() + 61000), null);
  const altered = { ...ticket, body: ticket.body + " " };
  assert.equal(ticketInfo(key, altered, Date.now()), null);

  const server = arena({ rankKey: key, queueFillMs: 1 });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const post = async (data) =>
    (
      await fetch("http://127.0.0.1:" + server.address().port + "/api/arena", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(data),
      })
    ).json();
  const msg = {
    mode: "random",
    id: 2,
    map: 0,
    ranked: true,
    uid: "忽略客户端身份",
    rating: 2800,
  };
  assert.ok((await post({ ...msg, ticket: altered })).error);
  const hello = await post({ ...msg, id: 6, ticketCapable: true });
  assert.ok(hello.ticketRequired);
  assert.equal((await post({ token: hello.token, ticket })).queue.band, 100);
  assert.ok((await post({ ...msg, ticket })).error);
  assert.ok((await post({ ...msg, ticket: await entry("甲") })).error);
  const paired = await post({ ...msg, id: 7, ticket: await entry("丁") });
  assert.deepEqual(
    paired.peers.map((p) => p.uid),
    ["甲", "丁"],
  );
  assert.ok(!paired.receipt);

  const settle = async ({ body, mac }) =>
    (await db.query("select arena_settle($1,$2) as s", [body, mac])).rows[0].s;
  const team = resultReceipt(key, ["甲", "乙", "丙", "丁"], 0);
  await assert.rejects(settle({ ...team, body: team.body + " " }), /签名无效/);
  await login("戊");
  await assert.rejects(settle(team), /对局成员/);
  await login("甲");
  await assert.rejects(
    settle(resultReceipt(key, ["甲", "乙", "丙", "未建档"], 1)),
    /缺少玩家/,
  );
  await assert.rejects(
    settle(resultReceipt(key, ["甲", "乙", "乙", "丁"], 0)),
    /对局成员/,
  );
  // PGlite 单连接串行执行，模拟同一结算的多次到达和四人分别查询。
  const repeated = await Promise.all(
    Array.from({ length: 4 }, () => settle(team)),
  );
  for (const r of repeated) assert.deepEqual(r, { delta: 16, rating: 1016 });
  for (const uid of ["乙", "丙", "丁"]) {
    await login(uid);
    assert.equal((await settle(team)).delta, uid === "乙" ? 16 : -16);
  }
  // 让真实 Node 对局走完两回合，从终局快照取得同一张签名回执。
  const until = Date.now() + 45000;
  let single;
  while (!single && Date.now() < until) {
    const state = await post({ token: paired.token, k: 1 | 16 });
    const other = await post({ token: hello.token, k: 0 });
    if (state.receipt) {
      assert.equal(state.g.phase, "end");
      assert.deepEqual(state.g.score, [0, 2]);
      assert.deepEqual(state.receipt, other.receipt);
      single = state.receipt;
    } else await sleep(300);
  }
  assert.ok(single);
  await login("丁");
  assert.equal((await settle(single)).delta, 17);
  await login("甲");
  assert.equal((await settle(single)).delta, -17);
  const save=async(uid,rev,data)=>(await db.query("select arena_career($1,$2,$3) as state",[uid,rev,data?JSON.stringify(data):null])).rows[0].state;
  const data={xp:45,mastery:Array(8).fill(0)};
  const state=await save("甲",0,data);
  assert.equal(state.wrote,true);
  assert.equal(state.revision,1);
  assert.equal(state.seasons[0].games,2);
  assert.equal(state.seasons[0].peak,1016);
  assert.equal((await save("甲",0,data)).wrote,false);
  assert.equal((await save("甲",1,{...data,xp:90})).revision,2);
  assert.equal((await save("甲",1,data)).data.xp,90);
  await assert.rejects(save("乙",0,data),/account mismatch/);
  await login("乙");
  assert.equal((await save("乙",0,null)).data,null);
  await db.exec("reset role");
  const { rows } = await db.query(
    "select rating,wins,losses from players order by rating",
  );
  assert.deepEqual(
    rows.map((p) => p.rating),
    [984, 999, 1000, 1001, 1016],
  );
  assert.equal(
    rows.reduce((n, p) => n + p.wins + p.losses, 0),
    6,
  );
  assert.equal(
    (await db.query("select count(*)::int as n from arena_private.results"))
      .rows[0].n,
    2,
  );
});
