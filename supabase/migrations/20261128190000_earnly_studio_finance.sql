-- Read-only funding projection. No dispatch or wallet receives these amounts.
-- Each source adapter must use one stable economic item ID across its revisions,
-- and report gross USD receipts with separate, non-overlapping deductions.
create table public.studio_finance_entries (
  source text not null check(length(trim(source)) between 1 and 80),
  item text not null check(length(trim(item)) between 1 and 200),
  revision bigint not null check(revision > 0),
  category text not null check(category in
    ('ads','subscriptions','packs','fees','refunds','hosting','storage','bandwidth',
     'database','provider','generation_commitment','credit_obligation','operating_reserve')),
  stage text not null check(stage in ('estimated','confirmed','settled')),
  amount_micro bigint not null check(amount_micro >= 0),
  recorded_at timestamptz not null default now(),
  primary key (source,item,revision)
);
alter table public.studio_finance_entries enable row level security;
revoke all on public.studio_finance_entries from public,anon,authenticated,service_role;

-- Replay-safe, append-only revisions. Out-of-order delivery cannot regress the
-- projection. Categories belong to the stable item and cannot be reclassified.
create function public.studio_record_finance(p_source text,p_item text,p_revision bigint,
  p_category text,p_stage text,p_amount bigint) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare prior public.studio_finance_entries;
begin
  perform pg_advisory_xact_lock(hashtextextended(jsonb_build_array(p_source,p_item)::text,0));
  select * into prior from public.studio_finance_entries where source=p_source and item=p_item
    order by revision desc limit 1;
  if found and prior.category is distinct from p_category then raise exception 'FINANCE_CATEGORY_CONFLICT'; end if;
  insert into public.studio_finance_entries(source,item,revision,category,stage,amount_micro)
    values (p_source,p_item,p_revision,p_category,p_stage,p_amount) on conflict do nothing;
  if found then return true; end if;
  if not exists(select from public.studio_finance_entries where source=p_source and item=p_item
    and revision=p_revision and stage=p_stage and amount_micro=p_amount) then
    raise exception 'FINANCE_REVISION_CONFLICT';
  end if;
  return false;
end $$;
revoke all on function public.studio_record_finance(text,text,bigint,text,text,bigint) from public,anon,authenticated;
grant execute on function public.studio_record_finance(text,text,bigint,text,text,bigint) to service_role;

-- A single database snapshot produces both shares. Round down reinvestment to
-- whole microdollars. Keep a deficit visible and allocate zero while underwater.
create view public.studio_finance_summary as
with latest as (
  select distinct on (source,item) stage,amount_micro,category in ('ads','subscriptions','packs') as revenue
  from public.studio_finance_entries order by source,item,revision desc
), totals as (
  select coalesce(sum(amount_micro) filter(where revenue and stage='estimated'),0) estimated_micro,
    coalesce(sum(amount_micro) filter(where revenue and stage='confirmed'),0) confirmed_micro,
    coalesce(sum(amount_micro) filter(where revenue and stage='settled'),0) settled_micro,
    coalesce(sum(amount_micro) filter(where not revenue),0) deductions_micro
  from latest
), net as (
  select *,settled_micro-deductions_micro as net_micro from totals
), allocation as (
  select *,floor(greatest(net_micro,0)*0.70) reinvestment_micro from net
)
select *,greatest(net_micro,0)-reinvestment_micro retained_micro from allocation;
revoke all on public.studio_finance_summary from public,anon,authenticated,service_role;
grant select on public.studio_finance_summary to service_role;
