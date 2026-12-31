-- Spud's Kitchen energy, bought with Arcade Coins. Prices live here, never in the page.
create or replace function public.spend_kitchen_energy(p_event_id text, p_pack text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  player_id uuid := auth.uid();
  price integer; energy integer;
  receipt public.coin_spends%rowtype;
  wallet public.coin_wallets%rowtype;
begin
  if player_id is null then raise exception 'Sign in to spend Arcade Coins' using errcode = '28000'; end if;
  if p_event_id is null or length(p_event_id) < 12 or length(p_event_id) > 120 or p_event_id !~ '^[a-zA-Z0-9_-]+$' then
    raise exception 'Invalid energy request' using errcode = '22023';
  end if;
  select v.price, v.energy into price, energy from (values ('full', 150, 100), ('big', 500, 400)) as v(pack, price, energy) where v.pack = p_pack;
  if price is null then raise exception 'Invalid energy request' using errcode = '22023'; end if;
  -- One purchase at a time per player, and a repeated request returns its first receipt.
  select * into wallet from public.coin_wallets where user_id = player_id for update;
  if not found then raise exception 'Coin wallet unavailable' using errcode = 'P0001'; end if;
  select * into receipt from public.coin_spends where user_id = player_id and client_event_id = p_event_id;
  if found then
    if receipt.game <> 'spudsKitchen' or receipt.amount <> price then raise exception 'Energy request already used' using errcode = '22023'; end if;
    return jsonb_build_object('charged', false, 'energy', energy, 'amount', price, 'wallet', jsonb_build_object('balance', wallet.balance, 'lifetime_earned', wallet.lifetime_earned));
  end if;
  if wallet.balance < price then raise exception 'Not enough Arcade Coins' using errcode = 'P0001'; end if;
  update public.coin_wallets set balance = balance - price, updated_at = now() where user_id = player_id returning * into wallet;
  insert into public.coin_spends (user_id, client_event_id, game, amount) values (player_id, p_event_id, 'spudsKitchen', price);
  return jsonb_build_object('charged', true, 'energy', energy, 'amount', price, 'wallet', jsonb_build_object('balance', wallet.balance, 'lifetime_earned', wallet.lifetime_earned));
end $$;
revoke all on function public.spend_kitchen_energy(text, text) from public, anon;
grant execute on function public.spend_kitchen_energy(text, text) to authenticated;
