-- Commitments are charged to their authorization date. Non-generation callers
-- must reserve the maximum total USD exposure before ordering any service.
-- No automatic billing or external services are enabled by this migration.
create table public.studio_owner_expenses (
  receipt text primary key check (length(trim(receipt)) between 1 and 200),
  category text not null check(category in ('hosting','storage','bandwidth','database','other')),
  maximum_micro integer not null check(maximum_micro between 1 and 1000000),
  authorized_at timestamptz not null
);
create index studio_owner_expenses_time on public.studio_owner_expenses(authorized_at);
alter table public.studio_owner_expenses enable row level security;
revoke all on public.studio_owner_expenses from public,anon,authenticated,service_role;

-- Both admission paths update the same singleton. A stale repeatable-read
-- transaction must restart rather than authorize against an obsolete snapshot.
create function public.studio_lock_owner_budget() returns timestamptz
language plpgsql set search_path=pg_catalog,pg_temp as $$
begin
  update public.studio_control set singleton=true where singleton;
  if not found then raise exception 'STUDIO_CONTROL_MISSING'; end if;
  return clock_timestamp();
end $$;
create function public.studio_check_owner_budget(at_time timestamptz, additional bigint) returns void
language plpgsql set search_path=pg_catalog,pg_temp set timezone='UTC' as $$
declare daily numeric; rolling numeric;
begin
  select coalesce(sum(amount) filter(where booked>=date_trunc('day',at_time)),0),
         coalesce(sum(amount),0) into daily,rolling from (
    select created_at as booked,greatest(reserved_usd_micro,billed_usd_micro) as amount
    from public.studio_jobs where created_at >= at_time - interval '30 days'
    union all
    select authorized_at,maximum_micro from public.studio_owner_expenses
    where authorized_at >= at_time - interval '30 days'
  ) exposure;
  if daily+additional>1000000 or rolling+additional>30000000 then
    raise exception 'STUDIO_OWNER_BUDGET_LIMIT';
  end if;
end $$;

create function public.studio_guard_owner_job() returns trigger
language plpgsql security definer set search_path=pg_catalog,pg_temp set timezone='UTC' as $$
declare booked timestamptz := public.studio_lock_owner_budget();
begin
  -- Existing pilot reservation checks are scoped to the transaction's UTC day.
  if date_trunc('day',now())<>date_trunc('day',booked) then raise exception 'STUDIO_REQUOTE'; end if;
  new.created_at := booked;
  perform public.studio_check_owner_budget(booked,greatest(new.reserved_usd_micro,new.billed_usd_micro));
  return new;
end $$;
create trigger studio_owner_job_admission before insert on public.studio_jobs
for each row execute function public.studio_guard_owner_job();

create function public.studio_reserve_owner_expense(p_receipt text,p_category text,p_maximum integer)
returns boolean language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare booked timestamptz := public.studio_lock_owner_budget(); prior public.studio_owner_expenses;
begin
  select * into prior from public.studio_owner_expenses where receipt=p_receipt;
  if found then
    if (prior.category,prior.maximum_micro) is distinct from (p_category,p_maximum) then
      raise exception 'STUDIO_OWNER_RECEIPT_CONFLICT';
    end if;
    return false;
  end if;
  perform public.studio_check_owner_budget(booked,p_maximum);
  insert into public.studio_owner_expenses values(p_receipt,p_category,p_maximum,booked);
  return true;
end $$;
revoke all on function public.studio_lock_owner_budget(),public.studio_check_owner_budget(timestamptz,bigint),
  public.studio_guard_owner_job(),public.studio_reserve_owner_expense(text,text,integer)
  from public,anon,authenticated,service_role;
grant execute on function public.studio_reserve_owner_expense(text,text,integer) to service_role;
