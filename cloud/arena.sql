-- Run once in the dedicated application database. No direct client table access.
create table if not exists public.pet_lobby (
 room text primary key, host uuid not null, guest uuid, queue boolean not null,
 offer text, answer text, touched timestamptz not null default now()
);
alter table public.pet_lobby enable row level security;
revoke all on public.pet_lobby from public, anon, authenticated;

create or replace function public.pet_signal(op text, ticket uuid, code text default '', payload text default '')
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare r public.pet_lobby%rowtype; keycode text;
begin
 if ticket is null or op is null or length(payload)>18000 then raise exception 'invalid signal'; end if;
 if op in ('create','random','join') then
  perform pg_advisory_xact_lock(712882);
  delete from public.pet_lobby where touched<now()-interval '40 seconds';
  if op='random' then
   select * into r from public.pet_lobby where queue and guest is null and host<>ticket and touched>now()-interval '10 seconds' order by touched limit 1 for update;
  elsif op='join' then
   select * into r from public.pet_lobby where room=code and not queue and guest is null and host<>ticket for update;
   if r.room is null then return '{"error":"房间不存在或已满"}'::jsonb;end if;
  end if;
  if r.room is null then
   loop
    keycode:=(100000+floor(random()*900000))::int::text;
    exit when not exists(select from public.pet_lobby where room=keycode);
   end loop;
   insert into public.pet_lobby(room,host,queue) values(keycode,ticket,op='random');
   return jsonb_build_object('room',keycode,'host',true);
  end if;
  update public.pet_lobby set guest=ticket,touched=now() where room=r.room;
  return jsonb_build_object('room',r.room,'host',false);
 end if;
 select * into r from public.pet_lobby where room=code and ticket in(host,guest) for update;
 if r.room is null then return '{"error":"房间已关闭"}'::jsonb;end if;
 if op='leave' then delete from public.pet_lobby where room=code;return '{}'::jsonb;end if;
 if op='send' then
  if ticket=r.host then update public.pet_lobby set offer=payload where room=code;
  else update public.pet_lobby set answer=payload where room=code;end if;
 end if;
 update public.pet_lobby set touched=now() where room=code;
 return jsonb_build_object('peer',r.guest is not null,'sdp',case when ticket=r.host then r.answer else r.offer end);
end $$;
revoke all on function public.pet_signal(text,uuid,text,text) from public;
grant execute on function public.pet_signal(text,uuid,text,text) to anon,authenticated;
