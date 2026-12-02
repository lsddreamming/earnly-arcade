-- Share the reinvestment ledger and lock so ads and general reinvestment
-- cannot promise the same funds. Only settled Studio ad receipts count here.
alter table public.studio_reinvestment_holds
  add column ad_creation_kind text check (ad_creation_kind in ('image', 'video'));

create function public.studio_reserve_ad_funding(
  p_request uuid, p_kind text, p_maximum bigint
) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare
  active boolean;
  prior public.studio_reinvestment_holds;
  available numeric;
begin
  if p_request is null or p_kind is null or p_kind not in ('image', 'video')
    or p_maximum is null or p_maximum <= 0 then
    raise exception 'STUDIO_AD_FUNDING_INVALID';
  end if;

  active := public.studio_lock_reinvestment();
  if not active then raise exception 'STUDIO_REINVESTMENT_PAUSED'; end if;
  select * into prior from public.studio_reinvestment_holds where request_id = p_request;
  if found then
    if (prior.ad_creation_kind, prior.maximum_micro) is distinct from (p_kind, p_maximum)
      or prior.final_micro is not null then
      raise exception 'STUDIO_AD_FUNDING_CONFLICT';
    end if;
    return false;
  end if;

  -- Conservatively charge all Studio deductions and existing holds against
  -- this budget. General holds do not identify their revenue source.
  with latest as (
    select distinct on (source, item) source, category, stage, amount_micro
    from public.studio_finance_entries
    order by source, item, revision desc
  )
  select floor(greatest(
    coalesce(sum(amount_micro) filter (
      where source = 'admob-studio' and category = 'ads' and stage = 'settled'
    ), 0) - summary.deductions_micro, 0) * 0.70)
    - (select coalesce(sum(coalesce(final_micro, maximum_micro)), 0)
       from public.studio_reinvestment_holds)
  into strict available
  from public.studio_finance_summary summary
  left join latest on true
  group by summary.deductions_micro;

  if p_maximum > available then raise exception 'STUDIO_AD_FUNDING_LIMIT'; end if;
  insert into public.studio_reinvestment_holds(request_id, maximum_micro, ad_creation_kind)
    values (p_request, p_maximum, p_kind);
  return true;
end $$;

revoke all on function public.studio_reserve_ad_funding(uuid, text, bigint)
  from public, anon, authenticated, service_role;
grant execute on function public.studio_reserve_ad_funding(uuid, text, bigint)
  to service_role;

-- A request must be replayed through its original funding path.
create or replace function public.studio_reserve_reinvestment(p_request uuid,p_maximum bigint) returns boolean
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare active boolean := public.studio_lock_reinvestment(); prior public.studio_reinvestment_holds; available numeric;
begin
  select * into prior from public.studio_reinvestment_holds where request_id=p_request;
  if found then
    if prior.ad_creation_kind is not null or prior.maximum_micro is distinct from p_maximum then
      raise exception 'STUDIO_REINVESTMENT_CONFLICT';
    end if;
    return false;
  end if;
  if not active then raise exception 'STUDIO_REINVESTMENT_PAUSED'; end if;
  select reinvestment_micro - (select coalesce(sum(coalesce(final_micro,maximum_micro)),0)
    from public.studio_reinvestment_holds) into strict available from public.studio_finance_summary;
  if p_maximum>available then raise exception 'STUDIO_REINVESTMENT_LIMIT'; end if;
  insert into public.studio_reinvestment_holds(request_id,maximum_micro) values(p_request,p_maximum);
  return true;
end $$;
