-- Only new reservations are routed. Existing jobs keep their review decisions.
create function public.studio_route_image_prompt() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  starter text;
begin
  if new.kind <> 'image' or new.state <> 'review' or new.reference_hash is not null then
    return new;
  end if;

  -- Strip only the optional style prefix produced by the Studio composer.
  starter := regexp_replace(new.prompt, '^(Cinematic|Cartoon|Comedy|Fantasy) style\. ', '');
  if starter in (
    'A driverless toy racer glides around an empty neon arcade. The camera follows its reflection in the polished floor.',
    'Spuddy flips a pancake in a tiny diner. It sails through the skylight and a sleepy moon takes a bite.',
    'A potato superhero opens a violet portal in a mushroom forest. Tiny floating lanterns follow him through.'
  ) or exists (
    select 1 from public.studio_jobs previous
    where previous.user_id = new.user_id and previous.kind = 'image'
      and previous.state = 'ready' and not previous.hidden
      and previous.prompt = new.prompt and previous.reference_hash is null
      and previous.consent_version = new.consent_version
  ) then
    new.state := 'queued';
  end if;
  return new;
end $$;

revoke all on function public.studio_route_image_prompt() from public, anon, authenticated;
create trigger studio_route_image_prompt before insert on public.studio_jobs
for each row execute function public.studio_route_image_prompt();
