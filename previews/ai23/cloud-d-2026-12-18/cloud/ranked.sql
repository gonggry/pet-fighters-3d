-- 可选签名排位。先在隔离环境验证，切换权限和密钥的步骤见 docs/RUNBOOK.md。
-- 预期 players.owner_id 为唯一 text，auth.uid() 返回 text，pgcrypto 在 public。
begin;
create extension if not exists pgcrypto with schema public;
create schema if not exists arena_private;
revoke all on schema arena_private from public, authenticated;
create table if not exists arena_private.signing_key (
  singleton boolean primary key default true check (singleton),
  secret text not null check (octet_length(secret) >= 32)
);
create table if not exists arena_private.results (
  id uuid primary key,
  scores jsonb not null,
  settled_at timestamptz not null default now()
);
revoke all on all tables in schema arena_private from public, authenticated;

create or replace function arena_private.mac(payload text)
returns text language sql stable set search_path = pg_catalog as $$
  select encode(public.hmac(convert_to(payload, 'UTF8'), convert_to(secret, 'UTF8'), 'sha256'), 'hex')
  from arena_private.signing_key where singleton
$$;
revoke all on function arena_private.mac(text) from public, authenticated;

create or replace function public.arena_entry()
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  body text;
  sig text;
begin
  select jsonb_build_object('uid', owner_id, 'rating', rating,
    'exp', floor(extract(epoch from clock_timestamp()) * 1000) + 60000,
    'nonce', gen_random_uuid())::text into body
  from public.players where owner_id = auth.uid();
  if body is null then raise exception '请先登录并建立档案'; end if;
  sig := arena_private.mac('entry:' || body);
  if sig is null then raise exception '尚未配置排位'; end if;
  return jsonb_build_object('body', body, 'mac', sig);
end $$;

-- 任意参赛者均可提交同一份结果。先锁定唯一对局，再按固定顺序锁住成员。
-- 全部增减分基于同一份赛前积分，失败时整笔回滚，重试返回本人首次结果。
create or replace function public.arena_settle(p_body text, p_mac text)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  caller text := auth.uid();
  receipt jsonb;
  match_id uuid;
  ids text[];
  pts int[];
  n int;
  winner int;
  team int;
  opp numeric;
  gain int;
  scores_by_uid jsonb := '{}'::jsonb;
begin
  if caller is null or p_body is null or p_mac is null or
     p_mac is distinct from arena_private.mac('result:' || p_body)
    then raise exception '排位签名无效'; end if;
  receipt := p_body::jsonb;
  match_id := (receipt->>'id')::uuid;
  winner := (receipt->>'winner')::int;
  ids := array(select jsonb_array_elements_text(receipt->'players'));
  n := cardinality(ids);
  if n not in (2,4) or winner is null or winner not in (0,1) or
     array_position(ids, caller) is null or (select count(distinct x) from unnest(ids) x) <> n
    then raise exception '对局成员或结果无效'; end if;

  insert into arena_private.results(id, scores) values (match_id, '{}')
  on conflict (id) do nothing;
  if not found then
    select scores into scores_by_uid from arena_private.results where id = match_id;
    return scores_by_uid->caller;
  end if;

  perform owner_id from public.players where owner_id = any(ids) order by owner_id for update;
  select array_agg(p.rating order by x.pos) into pts
    from unnest(ids) with ordinality as x(uid, pos)
    join public.players p on p.owner_id = x.uid;
  if cardinality(pts) is distinct from n or array_position(pts, null) is not null
    then raise exception '缺少玩家档案'; end if;

  for i in 1..n loop
    team := (i - 1) / (n / 2);
    select avg(v) into opp from unnest(pts) with ordinality as x(v, pos)
      where (x.pos - 1) / (n / 2) <> team;
    gain := round(32 * ((team = winner)::int -
      1.0 / (1.0 + power(10.0, (opp - pts[i]) / 400.0))));
    gain := greatest(-pts[i], gain);
    update public.players set rating = pts[i] + gain,
      wins = wins + (team = winner)::int, losses = losses + (team <> winner)::int
      where owner_id = ids[i];
    scores_by_uid := scores_by_uid || jsonb_build_object(ids[i],
      jsonb_build_object('delta', gain, 'rating', pts[i] + gain));
  end loop;
  update arena_private.results set scores = scores_by_uid where id = match_id;
  return scores_by_uid->caller;
end $$;

revoke all on function public.arena_entry() from public;
revoke all on function public.arena_settle(text, text) from public;
grant execute on function public.arena_entry(), public.arena_settle(text, text) to authenticated;
commit;
