-- Revenue-only holds. No provider submission, wallet credit or subsidy fallback.
create table public.studio_reinvestment_control (
  singleton boolean primary key check(singleton),
  enabled boolean not null default false
);
insert into public.studio_reinvestment_control(singleton) values(true);
create table public.studio_reinvestment_holds (
  request_id uuid primary key,
  maximum_micro bigint not null check(maximum_micro>0),
  final_micro bigint check(final_micro between 0 and maximum_micro),
  created_at timestamptz not null default now()
);
alter table public.studio_reinvestment_holds enable row level security;
alter table public.studio_reinvestment_control enable row level security;
revoke all on public.studio_reinvestment_holds, public.studio_reinvestment_control
  from public,anon,authenticated,service_role;

-- Serialize settlement corrections and new holds, including at snapshot isolation.
-- Updating the guard row makes stale repeatable-read transactions retry.
create function public.studio_lock_reinvestment() returns boolean
language plpgsql set search_path=pg_catalog,pg_temp as $$
declare active boolean;
begin
  update public.studio_reinvestment_control set singleton=true where singleton
    returning enabled into strict active;
  return active;
end $$;
create function public.studio_lock_finance_revision() returns trigger
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
  perform public.studio_lock_reinvestment();
  return null;
end $$;
create trigger studio_finance_revision_guard before insert on public.studio_finance_entries
  for each statement execute function public.studio_lock_finance_revision();

create function public.studio_reserve_reinvestment(p_request uuid,p_maximum bigint) returns boolean
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare active boolean := public.studio_lock_reinvestment(); prior bigint; available numeric;
begin
  select maximum_micro into prior from public.studio_reinvestment_holds where request_id=p_request;
  if found then
    if prior is distinct from p_maximum then raise exception 'STUDIO_REINVESTMENT_CONFLICT'; end if;
    return false;
  end if;
  if not active then raise exception 'STUDIO_REINVESTMENT_PAUSED'; end if;
  select reinvestment_micro - (select coalesce(sum(coalesce(final_micro,maximum_micro)),0)
    from public.studio_reinvestment_holds) into strict available from public.studio_finance_summary;
  if p_maximum>available then raise exception 'STUDIO_REINVESTMENT_LIMIT'; end if;
  insert into public.studio_reinvestment_holds(request_id,maximum_micro) values(p_request,p_maximum);
  return true;
end $$;

-- Call only with a reconciled bill or a known pre-dispatch cancellation (zero).
-- Unknown outcomes keep the full hold. Historical spend continues to consume
-- the allocation, including after a restart or replay of the original request.
create function public.studio_finalize_reinvestment(p_request uuid,p_actual bigint) returns boolean
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare prior public.studio_reinvestment_holds;
begin
  perform public.studio_lock_reinvestment();
  select * into strict prior from public.studio_reinvestment_holds where request_id=p_request;
  if p_actual is null or p_actual<0 or p_actual>prior.maximum_micro then raise exception 'STUDIO_RECONCILE_AMOUNT'; end if;
  if prior.final_micro is not null then
    if prior.final_micro<>p_actual then raise exception 'STUDIO_REINVESTMENT_CONFLICT'; end if;
    return false;
  end if;
  update public.studio_reinvestment_holds set final_micro=p_actual where request_id=p_request;
  return true;
end $$;
revoke all on function public.studio_lock_reinvestment(), public.studio_lock_finance_revision(),
  public.studio_reserve_reinvestment(uuid,bigint), public.studio_finalize_reinvestment(uuid,bigint)
  from public,anon,authenticated,service_role;
grant execute on function public.studio_reserve_reinvestment(uuid,bigint),public.studio_finalize_reinvestment(uuid,bigint)
  to service_role;
