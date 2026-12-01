-- Regular Arcade only. Preserve the deployed bodies, privileges and settings of
-- these existing RPCs. Stop on schema drift before changing any definition.
do $migration$
declare
  entry record;
  target regprocedure;
  body text;
  definition text;
  anchor text;
  replacements text[] := array[]::text[];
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
       'cda0c3a135e05a1e1fec518ca13aa35a', 'v_user_id'),
      ('public.harbor_mission(text,integer,uuid,integer,double precision,double precision)',
       '237c1f64a105e47dcc522ec9a23ff56f', 'u'),
      ('public.spend_game_continue(text,text)',
       '10b8672f97582122cea303ce69bd9c28', 'player_id')
    ) as reviewed(signature, body_hash, subject)
  loop
    target := to_regprocedure(entry.signature);
    select p.prosrc, pg_get_functiondef(p.oid) into body, definition
      from pg_proc p join pg_language l on l.oid = p.prolang
      where p.oid = target and p.prosecdef and l.lanname = 'plpgsql';

    if md5(body) is distinct from entry.body_hash then
      raise exception 'Review the current Arcade RPC before adding the guest guard: %', entry.signature;
    end if;

    anchor := substring(body from
      '(?i)\mbegin\M\s+if\s+' || entry.subject || '\s+is\s+null\s+then\s+[^;]+;\s*end\s+if;');
    if anchor is null or cardinality(string_to_array(definition, anchor)) <> 2 then
      raise exception 'Could not locate the original Arcade sign-in check: %', entry.signature;
    end if;
    replacements := array_append(replacements, replace(definition, anchor, anchor || guard));
  end loop;

  foreach definition in array replacements loop
    execute definition;
  end loop;
end;
$migration$;
