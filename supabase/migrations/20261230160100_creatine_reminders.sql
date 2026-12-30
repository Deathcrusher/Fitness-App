create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create table public.ff_push_config(id int primary key check(id=1), secret text default gen_random_uuid()::text not null, keys jsonb);
insert into public.ff_push_config(id) values(1);
create table public.ff_creatine_days(uid uuid references public.fitflow_allowed_users(user_id) on delete cascade, day date, primary key(uid,day));
create table public.ff_creatine_push(endpoint text primary key check(length(endpoint)<2000), uid uuid not null references public.fitflow_allowed_users(user_id) on delete cascade, sent text);
alter table public.ff_push_config enable row level security;
alter table public.ff_creatine_days enable row level security;
alter table public.ff_creatine_push enable row level security;
revoke all on public.ff_push_config,public.ff_creatine_days,public.ff_creatine_push from public,anon,authenticated;
grant select,update on public.ff_push_config to service_role;
grant select,update,delete on public.ff_creatine_push to service_role;
grant select on public.ff_creatine_days to service_role;
create function public.ff_creatine(action text default 'read', device text default '', expected_day date default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); d date:=(now() at time zone 'Europe/Vienna')::date;
begin
if not exists(select from public.fitflow_allowed_users where user_id=u) then raise exception 'Denied'; end if;
if action in ('take','undo') and expected_day is distinct from d then raise exception 'Day changed'; end if;
case action
when 'take' then insert into public.ff_creatine_days values(u,d) on conflict do nothing;
when 'undo' then delete from public.ff_creatine_days where uid=u and day=d;
when 'enable' then
 if device !~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/[a-zA-Z0-9_:/=.?&%-]+$' then raise exception 'Unknown push service'; end if;
 insert into public.ff_creatine_push(endpoint,uid) values(device,u) on conflict do nothing;
when 'disable' then delete from public.ff_creatine_push where uid=u and endpoint=device;
when 'read' then null;
else raise exception 'Unknown action';
end case;
return jsonb_build_object('day',d,'taken',exists(select from public.ff_creatine_days where uid=u and day=d),'enabled',exists(select from public.ff_creatine_push where uid=u and endpoint=device),'key',(select keys->>'publicKey' from public.ff_push_config where id=1));
end $$;
revoke all on function public.ff_creatine(text,text,date) from public,anon;
grant execute on function public.ff_creatine(text,text,date) to authenticated;