-- Regular Arcade Studio only. Record consent to a single destination without
-- reassigning jobs, credits, or ledger entries.
create table public.studio_guest_account_links (
  guest_user_id uuid primary key references auth.users(id) on delete cascade,
  account_user_id uuid references auth.users(id) on delete set null,
  linked_at timestamptz not null default now(),
  check (guest_user_id <> account_user_id)
);
alter table public.studio_guest_account_links enable row level security;
revoke all on public.studio_guest_account_links from public, anon, authenticated, service_role;
create index studio_guest_account_links_destination on public.studio_guest_account_links(account_user_id);

-- The caller must verify both access tokens and derive these identifiers from
-- their signed claims. The database rechecks ownership and session liveness.
create function public.studio_link_guest_account(
  p_guest uuid, p_guest_session uuid, p_account uuid, p_account_session uuid
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  linked_account uuid;
begin
  if p_guest is null or p_account is null or p_guest = p_account then
    raise exception 'STUDIO_LINK_SESSION_REQUIRED' using errcode = '42501';
  end if;

  perform 1 from auth.users u join auth.sessions s on s.user_id = u.id
  where u.id = p_guest and s.id = p_guest_session and u.is_anonymous is true
    and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
    and (s.not_after is null or s.not_after > now())
  for share of u, s;
  if not found then
    raise exception 'STUDIO_LINK_SESSION_REQUIRED' using errcode = '42501';
  end if;

  perform 1 from auth.users u join auth.sessions s on s.user_id = u.id
  where u.id = p_account and s.id = p_account_session and u.is_anonymous is false
    and u.email_confirmed_at is not null
    and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
    and (s.not_after is null or s.not_after > now())
  for share of u, s;
  if not found then
    raise exception 'STUDIO_LINK_SESSION_REQUIRED' using errcode = '42501';
  end if;

  perform 1 from public.studio_accounts
  where user_id in (p_guest, p_account) and pilot is true;
  if found then
    raise exception 'STUDIO_LINK_PILOT' using errcode = '42501';
  end if;

  insert into public.studio_guest_account_links (guest_user_id, account_user_id)
  values (p_guest, p_account)
  on conflict (guest_user_id) do nothing;
  if found then return true; end if;

  select account_user_id into linked_account
  from public.studio_guest_account_links where guest_user_id = p_guest;
  if linked_account is distinct from p_account then
    raise exception 'STUDIO_LINK_ALREADY_USED';
  end if;
  return false;
end;
$$;
revoke all on function public.studio_link_guest_account(uuid, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.studio_link_guest_account(uuid, uuid, uuid, uuid) to service_role;

-- Only the verified destination session can read ready guest images covered
-- by the original consent. Existing writes and the 30-day expiry still apply.
create function public.studio_linked_guest_images(p_account uuid, p_account_session uuid)
returns table (
  id uuid, title text, prompt text, ratio text, created_at timestamptz,
  expires_at timestamptz, private_path text
) language sql stable security definer set search_path = '' as $$
  select j.id, j.title, j.prompt, j.ratio, j.created_at,
    j.created_at + interval '30 days', j.private_path
  from auth.users destination
  join auth.sessions s on s.user_id = destination.id
  join public.studio_guest_account_links l on l.account_user_id = destination.id
  join auth.users guest on guest.id = l.guest_user_id
  join public.studio_jobs j on j.user_id = guest.id
  where destination.id = p_account and s.id = p_account_session
    and (s.not_after is null or s.not_after > now())
    and destination.is_anonymous is false and destination.email_confirmed_at is not null
    and destination.deleted_at is null
    and (destination.banned_until is null or destination.banned_until <= now())
    and guest.is_anonymous is true and guest.deleted_at is null
    and (guest.banned_until is null or guest.banned_until <= now())
    and not exists (
      select 1 from public.studio_accounts a
      where a.user_id in (destination.id, guest.id) and a.pilot is true
    )
    and j.kind = 'image' and j.state = 'ready' and not j.hidden
    and j.private_path is not null and j.created_at <= l.linked_at
    and j.created_at + interval '30 days' > now()
  order by j.created_at desc, j.id
  limit 100
$$;
revoke all on function public.studio_linked_guest_images(uuid, uuid) from public, anon, authenticated;
grant execute on function public.studio_linked_guest_images(uuid, uuid) to service_role;
