-- Guest Studio sessions share the authenticated database role with Arcade accounts.
-- Keep the existing ownership rules and require a permanent session for these writes.

create policy profiles_permanent_insert
  on public.profiles as restrictive for insert to authenticated
  with check ((select auth.jwt()->'is_anonymous') = 'false'::jsonb);

create policy profiles_permanent_update
  on public.profiles as restrictive for update to authenticated
  using ((select auth.jwt()->'is_anonymous') = 'false'::jsonb)
  with check ((select auth.jwt()->'is_anonymous') = 'false'::jsonb);

create policy profiles_permanent_delete
  on public.profiles as restrictive for delete to authenticated
  using ((select auth.jwt()->'is_anonymous') = 'false'::jsonb);

create policy player_saves_permanent_insert
  on public.player_saves as restrictive for insert to authenticated
  with check ((select auth.jwt()->'is_anonymous') = 'false'::jsonb);

create policy player_saves_permanent_update
  on public.player_saves as restrictive for update to authenticated
  using ((select auth.jwt()->'is_anonymous') = 'false'::jsonb)
  with check ((select auth.jwt()->'is_anonymous') = 'false'::jsonb);

create policy player_saves_permanent_delete
  on public.player_saves as restrictive for delete to authenticated
  using ((select auth.jwt()->'is_anonymous') = 'false'::jsonb);

create policy web_player_saves_permanent_insert
  on public.web_player_saves as restrictive for insert to authenticated
  with check ((select auth.jwt()->'is_anonymous') = 'false'::jsonb);

create policy web_player_saves_permanent_update
  on public.web_player_saves as restrictive for update to authenticated
  using ((select auth.jwt()->'is_anonymous') = 'false'::jsonb)
  with check ((select auth.jwt()->'is_anonymous') = 'false'::jsonb);

create policy web_player_saves_permanent_delete
  on public.web_player_saves as restrictive for delete to authenticated
  using ((select auth.jwt()->'is_anonymous') = 'false'::jsonb);
