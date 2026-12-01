import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

const migrations = new URL('../supabase/migrations/', import.meta.url);
const path = (await readdir(migrations)).find(name => name.endsWith('_restrict_arcade_guest_rpcs.sql'));
assert.ok(path, 'Expected the Arcade RPC guest migration');
const migration = await readFile(new URL(path, migrations), 'utf8');
const operations = [
  {
    name:'claim_coin_reward',
    arguments:'text,text,text,integer,integer,text,text',
    call:"select claim_coin_reward('fixture','run','game',0,0,'','') as result",
    subject:'v_user_id',
    fingerprint:'cda0c3a135e05a1e1fec518ca13aa35a'
  },
  {
    name:'harbor_fire',
    arguments:'double precision,integer',
    call:'select harbor_fire(0,0) as result',
    subject:'u',
    fingerprint:'02ac056044d4df7edb59a6f0768d92ff',
    hasPriorGuestCheck:true
  },
  {
    name:'harbor_live',
    arguments:'double precision,double precision,double precision,boolean,boolean',
    call:'select harbor_live(0,0,0,false,false) as result',
    subject:'u',
    fingerprint:'1b5d1678706dec8ed78b4e8000779a75',
    hasPriorGuestCheck:true
  },
  {
    name:'harbor_mission',
    arguments:'text,integer,uuid,integer,double precision,double precision',
    call:"select harbor_mission('fixture',0,null,0,0,0) as result",
    subject:'u',
    fingerprint:'237c1f64a105e47dcc522ec9a23ff56f'
  },
  {
    name:'spend_game_continue',
    arguments:'text,text',
    call:"select spend_game_continue('fixture','game') as result",
    subject:'player_id',
    fingerprint:'10b8672f97582122cea303ce69bd9c28'
  }
];

const db = new PGlite();
const identity = {sub:'fixture-account',role:'authenticated'};
const setClaims = claims => db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify(claims)]);
const metadata = () => db.query(`
  select proname, proacl::text, proconfig, prosecdef, md5(prosrc) as fingerprint
  from pg_proc where proname = any($1)
  order by proname
`, [operations.map(({name}) => name)]);

try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create function auth.jwt() returns jsonb language sql stable as
      $$select current_setting('request.jwt.claims',true)::jsonb$$;
    create function auth.uid() returns text language sql stable as
      $$select auth.jwt()->>'sub'$$;
    create table public.fixture_effects (operation text, subject text);
  `);
  for (const {name, arguments:args, subject, hasPriorGuestCheck} of operations) {
    const priorGuestCheck = hasPriorGuestCheck ? " or coalesce((auth.jwt()->>'is_anonymous')::boolean,false)" : '';
    await db.exec(`
      create function public.${name}(${args}) returns jsonb
      language plpgsql security definer set search_path = public as $body$
      declare ${subject} text := auth.uid();
      begin
        if ${subject} is null${priorGuestCheck} then
          raise exception 'Sign in required';
        end if;
        insert into fixture_effects values ('${name}', ${subject});
        return jsonb_build_object('subject', ${subject});
      end;
      $body$;
      revoke all on function public.${name}(${args}) from public, anon;
      grant execute on function public.${name}(${args}) to authenticated, service_role;
    `);
  }
  const before = (await metadata()).rows;
  // The migration must reject unknown definitions before changing any function.
  await assert.rejects(db.exec(migration), /Review the current Arcade RPC/);
  assert.deepEqual((await metadata()).rows, before);
  let fixtureMigration = migration;
  for (const {name, fingerprint} of operations.slice(0,-1)) {
    fixtureMigration = fixtureMigration.replace(fingerprint, before.find(row => row.proname === name).fingerprint);
  }
  const last = operations.at(-1);
  await assert.rejects(db.exec(fixtureMigration), new RegExp('Review the current Arcade RPC.*' + last.name));
  assert.deepEqual((await metadata()).rows, before);
  fixtureMigration = fixtureMigration.replace(last.fingerprint, before.find(row => row.proname === last.name).fingerprint);
  await db.exec(fixtureMigration);
  const after = (await metadata()).rows;
  assert.deepEqual(after.map(({fingerprint,...row})=>row), before.map(({fingerprint,...row})=>row));
  assert.ok(after.every((row,i)=>row.fingerprint !== before[i].fingerprint));

  await db.exec('set role authenticated');
  for (const claims of [
    {...identity,is_anonymous:true,user_metadata:{is_anonymous:false}},
    identity,
    {...identity,is_anonymous:'false'},
    {...identity,is_anonymous:'unexpected'}
  ]) {
    await setClaims(claims);
    for (const {call} of operations) {
      await assert.rejects(db.query(call), error=>error.code === '42501');
    }
  }
  await setClaims({role:'authenticated',is_anonymous:false});
  for (const {call} of operations) await assert.rejects(db.query(call), /Sign in required/);
  await db.exec('reset role');
  assert.deepEqual((await db.query('select * from fixture_effects')).rows, []);

  await db.exec('set role authenticated');
  await setClaims({...identity,is_anonymous:false});
  for (const {call} of operations) {
    assert.deepEqual((await db.query(call)).rows,[{result:{subject:identity.sub}}]);
  }
  await db.exec('reset role; set role service_role');
  await setClaims({sub:'fixture-service-subject',role:'service_role'});
  for (const {call} of operations) {
    assert.deepEqual((await db.query(call)).rows,[{result:{subject:'fixture-service-subject'}}]);
  }
  await db.exec('reset role; set role anon');
  for (const {call} of operations) await assert.rejects(db.query(call), error=>error.code === '42501');
} finally {
  await db.close();
}

console.log('PASS Arcade RPC guest guards preserve verified permanent and service calls, grants and function settings.');
