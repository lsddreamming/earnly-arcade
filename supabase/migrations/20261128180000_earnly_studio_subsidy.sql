-- The private pilot treats every provider reservation as owner-funded.
-- Its existing $25 lifetime exposure ceiling is stricter than $30 per rolling 30 days.
-- If the old setting exceeded approval, pause pending dispatches for reconciliation.
begin;
update public.studio_control
set enabled = false, daily_limit = 1000000
where daily_limit > 1000000;

alter table public.studio_control
  add constraint studio_owner_daily_subsidy_ceiling check (daily_limit <= 1000000);
commit;
