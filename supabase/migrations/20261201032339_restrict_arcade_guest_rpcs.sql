-- Regular Arcade only. Preserve the deployed bodies, privileges and settings of
-- these existing RPCs. Stop on schema drift before changing any definition.
do $migration$
declare
  entry record;
  target regprocedure;
  body text;
  definition text;
  anchor text;
  reviewed_check text;
  replacements text[] := array[]::text[];
  old_guest_check constant text := ' or coalesce((auth.jwt()->>''is_anonymous'')::boolean,false)';
  guard constant text := $guard$

  if auth.jwt()->>'role' is distinct from 'service_role'
     and auth.jwt()->'is_anonymous' is distinct from 'false'::jsonb then
    raise exception 'A permanent Earnly account is required' using errcode = '42501';
  end if;
$guard$;
begin
  for entry in
    select * from (values
      ('public.claim_coin_reward(text,text,text,integer,integer,text,text)',
       'cda0c3a135e05a1e1fec518ca13aa35a', 'v_user_id', false),
      ('public.harbor_fire(double precision,integer)',
       '02ac056044d4df7edb59a6f0768d92ff', 'u', true),
      ('public.harbor_live(double precision,double precision,double precision,boolean,boolean)',
       '1b5d1678706dec8ed78b4e8000779a75', 'u', true),
      ('public.harbor_mission(text,integer,uuid,integer,double precision,double precision)',
       '237c1f64a105e47dcc522ec9a23ff56f', 'u', false),
      ('public.spend_game_continue(text,text)',
       '10b8672f97582122cea303ce69bd9c28', 'player_id', false)
    ) as reviewed(signature, body_hash, subject, replace_guest_check)
  loop
    target := to_regprocedure(entry.signature);
    select p.prosrc, pg_get_functiondef(p.oid) into body, definition
      from pg_proc p join pg_language l on l.oid = p.prolang
      where p.oid = target and p.prosecdef and l.lanname = 'plpgsql';

    if md5(body) is distinct from entry.body_hash then
      raise exception 'Review the current Arcade RPC before adding the guest guard: %', entry.signature;
    end if;

    anchor := substring(body from
      '(?i)\mbegin\M\s+if\s+' || entry.subject || '\s+is\s+null(?:\s+or\s+[^;]+?)?\s+then\s+[^;]+;\s*end\s+if;');
    if anchor is null or cardinality(string_to_array(definition, anchor)) <> 2 then
      raise exception 'Could not locate the original Arcade sign-in check: %', entry.signature;
    end if;
    reviewed_check := anchor;
    if entry.replace_guest_check then
      if cardinality(string_to_array(anchor, old_guest_check)) <> 2 then
        raise exception 'Could not locate the prior Arcade guest check: %', entry.signature;
      end if;
      reviewed_check := replace(anchor, old_guest_check, '');
    end if;
    replacements := array_append(replacements, replace(definition, anchor, reviewed_check || guard));
  end loop;

  foreach definition in array replacements loop
    execute definition;
  end loop;
end;
$migration$;
