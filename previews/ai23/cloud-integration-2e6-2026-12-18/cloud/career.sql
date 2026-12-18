-- Optional migration, after ranked.sql. Local tests only until explicitly deployed.
begin;
create table if not exists arena_private.careers (
 owner_id text primary key, revision bigint not null, data jsonb not null
);
revoke all on arena_private.careers from public,authenticated;
-- Rankings never consume client progression. CAS avoids silent cross-device overwrites.
create or replace function public.arena_career(p_owner text,p_revision bigint,p_data jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare
 uid text:=auth.uid();
 state arena_private.careers;
 seasons jsonb;
 wrote boolean:=false;
begin
 if uid is null or uid is distinct from p_owner then raise exception 'account mismatch';end if;
 if p_data is not null then
   if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>65536
      or jsonb_array_length(p_data->'mastery') is distinct from 8
      or jsonb_typeof(p_data->'xp') is distinct from 'number'
      then raise exception 'invalid save';end if;
   if p_revision=0 then
     insert into arena_private.careers values(uid,1,p_data) on conflict do nothing;
   else
     update arena_private.careers set revision=revision+1,data=p_data
       where owner_id=uid and revision=p_revision;
   end if;
   wrote:=found;
 end if;
 select * into state from arena_private.careers where owner_id=uid;
 select coalesce(jsonb_agg(to_jsonb(s) order by s.season desc),'[]') into seasons from (
   select to_char(settled_at at time zone 'Asia/Shanghai','YYYY-"Q"Q') season,
    count(*) games,
    max((scores->uid->>'rating')::int) peak
   from arena_private.results where scores ? uid group by 1
 ) s;
 return jsonb_build_object('revision',coalesce(state.revision,0),'data',state.data,'wrote',wrote,'seasons',seasons);
end $$;
revoke all on function public.arena_career(text,bigint,jsonb) from public;
grant execute on function public.arena_career(text,bigint,jsonb) to authenticated;
commit;
