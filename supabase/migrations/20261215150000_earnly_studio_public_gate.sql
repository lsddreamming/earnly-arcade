-- Public creation is an explicit second gate. Existing private pilots continue
-- to use `enabled`; a public account cannot spend credits until both switches
-- are on and the provider quote is current.
alter table public.studio_control
  add column public_enabled boolean not null default false;

create or replace function public.studio_open_account(p_user uuid) returns boolean
language plpgsql set search_path=public,pg_temp as $$
declare cfg public.studio_control;
begin
  select * into strict cfg from public.studio_control;
  if not cfg.enabled or not cfg.public_enabled or cfg.quote_expires is null
     or cfg.quote_expires <= now() then return false; end if;
  insert into public.studio_accounts(user_id) values(p_user) on conflict do nothing;
  return true;
end $$;
revoke all on function public.studio_open_account(uuid) from public,anon,authenticated;
grant execute on function public.studio_open_account(uuid) to service_role;

create or replace function public.studio_reserve(p_user uuid,p_request uuid,p_kind text,p_prompt text,p_ratio text,p_hash text default null,p_quote int default null)
returns uuid language plpgsql set search_path=public,pg_temp set timezone='UTC' as $$
declare cfg studio_control; existing studio_jobs; exposure int; charge int; new_id uuid;
begin
 select * into strict cfg from studio_control for update;
 select * into existing from studio_jobs where user_id=p_user and request_id=p_request;
 if found then
  if (existing.kind,existing.prompt,existing.ratio,existing.reference_hash) is distinct from (p_kind,p_prompt,p_ratio,p_hash) then raise exception 'REQUEST_CONFLICT'; end if;
  return existing.id;
 end if;
 if not cfg.enabled or cfg.quote_expires is null or cfg.quote_expires<=now() then raise exception 'STUDIO_PAUSED'; end if;
 if p_kind='image' then exposure:=4000;
 elsif p_kind='video' then exposure:=30000;
 elsif p_kind='animation' and p_hash ~ '^[a-f0-9]{64}$' then exposure:=160000;
 else raise exception 'UNKNOWN_MODEL'; end if;
 select credits into charge from studio_models where kind=p_kind and enabled for share;
 if not found then raise exception 'MODEL_PAUSED';end if;
 if p_quote is not null and charge<>p_quote then raise exception 'QUOTE_CHANGED';end if;
 if exists(select 1 from (select
   coalesce(sum(greatest(reserved_usd_micro,billed_usd_micro)),0)+exposure as lifetime,
   coalesce(sum(greatest(reserved_usd_micro,billed_usd_micro)) filter(where created_at>=date_trunc('day',now())),0)+exposure as daily,
   coalesce(sum(greatest(reserved_usd_micro,billed_usd_micro)) filter(where created_at>=date_trunc('month',now())),0)+exposure as monthly,
   count(*) filter(where created_at>=date_trunc('day',now())) as jobs,
   count(*) filter(where created_at>=date_trunc('day',now()) and user_id=p_user) as user_count,
   count(*) filter(where state in ('queued','review','submitted','uncertain','dispatching')) as active
   from studio_jobs) limits where lifetime>least(25000000,cfg.fal_limit) or daily>cfg.daily_limit or monthly>cfg.monthly_limit
   or jobs>=cfg.daily_jobs or user_count>=cfg.user_jobs or active>=cfg.concurrent_jobs) then raise exception 'STUDIO_LIMIT'; end if;
 update studio_accounts set credits=credits-charge
   where user_id=p_user and (pilot or cfg.public_enabled) and credits>=charge;
 if not found then raise exception 'PILOT_OR_CREDITS_REQUIRED'; end if;
 insert into studio_jobs(user_id,request_id,kind,prompt,ratio,credits,reserved_usd_micro,reference_hash)
 values(p_user,p_request,p_kind,p_prompt,p_ratio,charge,exposure,p_hash) returning id into new_id;
 return new_id;
end $$;

create or replace function public.studio_claim() returns setof public.studio_jobs
language plpgsql set search_path=public,pg_temp set timezone='UTC' as $$
declare cfg studio_control; job studio_jobs;
begin
 select * into strict cfg from studio_control for update;
 for job in select * from studio_jobs where state in ('review','queued') and created_at<date_trunc('day',now()) for update loop
  perform studio_fail(job.id);
 end loop;
 if not cfg.enabled or cfg.quote_expires is null or cfg.quote_expires<=now() then return; end if;
 return query update studio_jobs set state='dispatching' where id=(
  select j.id from studio_jobs j join studio_accounts a on a.user_id=j.user_id
  where j.state='queued' and (a.pilot or cfg.public_enabled)
  order by j.created_at limit 1 for update of j
 ) returning *;
end $$;

-- An ad ticket is still a finite, pre-funded promise. The callback can only
-- grant its one reward after Google's signature, unit, event and time pass.
create or replace function public.studio_ad_ticket(p_user uuid,p_unit text) returns jsonb
language plpgsql set search_path=public,pg_temp as $$
declare pool studio_ad_pool; ticket studio_ad_tickets; cfg studio_control;
begin
 select * into strict cfg from studio_control;
 select * into strict pool from studio_ad_pool for update;
 if not cfg.enabled or cfg.quote_expires is null or cfg.quote_expires<=now()
   or not pool.enabled or not exists(select 1 from studio_accounts
     where user_id=p_user and (pilot or cfg.public_enabled)) then raise exception 'ADS_PAUSED';end if;
 select * into ticket from studio_ad_tickets where user_id=p_user and transaction_id is null and created_at>now()-interval '10 minutes' and unit=p_unit order by created_at desc limit 1;
 if not found then
  if pool.remaining<pool.reward or (select count(*) from studio_ad_tickets where user_id=p_user and created_at>now()-interval '24 hours')>=3 then raise exception 'ADS_PAUSED';end if;
  update studio_ad_pool set remaining=remaining-pool.reward;
  insert into studio_ad_tickets(user_id,credits,unit) values(p_user,pool.reward,p_unit) returning * into ticket;
 end if;
 return jsonb_build_object('ticket',ticket.id,'credits',ticket.credits,'adUnit',ticket.unit);
end $$;
