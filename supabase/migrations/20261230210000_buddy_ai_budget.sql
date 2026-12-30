-- Earnly Buddy: a hard daily and monthly spending cap, separate from World residents.
-- Only totals are kept. A per-player daily count is removed when the day ends. No chat is ever stored.
create table if not exists earnly_world.buddy_budget (
 bucket text primary key,
 spent_usd numeric(12,6) not null default 0 check(spent_usd>=0),
 requests integer not null default 0 check(requests>=0)
);
alter table earnly_world.buddy_budget enable row level security;
revoke all on earnly_world.buddy_budget from public,anon,authenticated;
grant select,insert,update,delete on earnly_world.buddy_budget to service_role;

-- Reserves the most one reply can cost ($0.0013) before the paid call is made.
create or replace function public.buddy_reserve(p_actor uuid,p_daily numeric,p_monthly numeric)
returns text language plpgsql security invoker set search_path='' as $$
declare
 n timestamp:=now() at time zone 'UTC';
 d text:='day:'||to_char(n,'YYYY-MM-DD');
 m text:='month:'||to_char(n,'YYYY-MM');
 minute_key text:='minute:'||to_char(n,'YYYY-MM-DD-HH24-MI');
 u text:='player:'||to_char(n,'YYYY-MM-DD')||':'||p_actor::text;
begin
 if p_daily is null or p_monthly is null or p_daily<=0 or p_monthly<=0 or p_daily>1 or p_monthly>30 then return 'off';end if;
 perform pg_advisory_xact_lock(370,2);
 insert into earnly_world.buddy_budget(bucket) select b from unnest(array[d,m,minute_key,u]) b where b is not null on conflict do nothing;
 if (select requests>=60 from earnly_world.buddy_budget where bucket=minute_key) then return 'busy';end if;
 if u is not null and (select requests>=120 from earnly_world.buddy_budget where bucket=u) then return 'player_limit';end if;
 if (select spent_usd+0.0013>p_daily from earnly_world.buddy_budget where bucket=d)
 or (select spent_usd+0.0013>p_monthly from earnly_world.buddy_budget where bucket=m) then return 'resting';end if;
 update earnly_world.buddy_budget set requests=requests+1,spent_usd=spent_usd+0.0013 where bucket in(d,m);
 update earnly_world.buddy_budget set requests=requests+1 where bucket=minute_key or bucket=u;
 delete from earnly_world.buddy_budget where bucket like 'minute:%' and bucket<>minute_key;
 delete from earnly_world.buddy_budget where bucket like 'player:%' and bucket not like 'player:'||to_char(n,'YYYY-MM-DD')||':%';
 return 'ok';
end $$;

-- Swaps the reservation for the real cost, reported by the server after a finished reply.
create or replace function public.buddy_settle(p_day text,p_actual numeric)
returns void language sql security invoker set search_path='' as $$
 update earnly_world.buddy_budget set spent_usd=greatest(0,spent_usd-0.0013+least(0.0013,greatest(0,p_actual)))
 where p_actual is not null and p_day ~ '^\d{4}-\d\d-\d\d$' and bucket in('day:'||p_day,'month:'||left(p_day,7));
$$;
revoke all on function public.buddy_reserve(uuid,numeric,numeric) from public,anon,authenticated;
revoke all on function public.buddy_settle(text,numeric) from public,anon,authenticated;
grant execute on function public.buddy_reserve(uuid,numeric,numeric) to service_role;
grant execute on function public.buddy_settle(text,numeric) to service_role;
