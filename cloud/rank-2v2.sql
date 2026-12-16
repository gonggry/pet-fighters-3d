-- 2v2 排位结算：与对方队伍平均分计算同一套 ELO，1v1 与 2v2 共用 players.rating。
-- 在绑定该应用的云数据库（PostgreSQL）执行一次；客户端通过 cloud.database.rpc("settle_team", ...) 调用。
-- 只允许已登录用户（authenticated）结算自己的积分，对手 uid 来自对局中的另外两名已登录玩家。
-- 注意：本应用的 players.owner_id 与 auth.uid() 都是 text，参数用 text[] 与之匹配。
create or replace function public.settle_team(
  p_opponents text[],
  p_score numeric
)
returns table (delta integer, rating integer)
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  me public.players%rowtype;
  opp_avg numeric;
  expected numeric;
  changed integer;
  next_rating integer;
  k constant integer := 32;
begin
  if auth.uid() is null then
    raise exception '请先登录账号';
  end if;
  if p_score is null or p_score not in (0, 0.5, 1) then
    raise exception '无效的结算比分';
  end if;
  if p_opponents is null or coalesce(array_length(p_opponents, 1), 0) <> 2 then
    raise exception '2v2 结算需要两名对手';
  end if;

  select * into me
  from public.players
  where owner_id = auth.uid()
  for update;
  if not found then
    raise exception '玩家档案不存在，请重新登录';
  end if;

  select avg(p.rating)::numeric into opp_avg
  from public.players p
  where p.owner_id = any(p_opponents)
    and p.owner_id <> auth.uid();
  if opp_avg is null then
    raise exception '对手档案不存在';
  end if;

  expected := 1.0 / (1.0 + power(10.0, (opp_avg - me.rating) / 400.0));
  changed := round(k * (p_score - expected));
  next_rating := greatest(0, me.rating + changed);
  changed := next_rating - me.rating;

  update public.players
  set rating = next_rating,
      wins = wins + case when p_score = 1 then 1 else 0 end,
      losses = losses + case when p_score = 0 then 1 else 0 end
  where owner_id = auth.uid();

  return query select changed, next_rating;
end;
$$;

revoke all on function public.settle_team(text[], numeric) from public;
grant execute on function public.settle_team(text[], numeric) to authenticated;
