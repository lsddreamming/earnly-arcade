import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

const db = new PGlite();
const tables = ['profiles','player_saves','web_player_saves'];
const sql = (query,args) => db.query(query,args);

try {
  await db.exec(`
    create schema auth;
    create role authenticated;
    grant usage on schema auth to authenticated;
    create function auth.jwt() returns jsonb language sql stable as
      $$select current_setting('request.jwt.claims',true)::jsonb$$;
  `);
  for (const table of tables) {
    await db.exec(`
      create table public.${table}(id int primary key, owner text, payload text);
      insert into public.${table} values (1,'fixture-user','original'),(2,'other-owner','other');
      alter table public.${table} enable row level security;
      grant select, insert, update, delete on public.${table} to authenticated;
      create policy own_rows on public.${table} for all to authenticated
        using (owner = auth.jwt()->>'sub') with check (owner = auth.jwt()->>'sub');
    `);
  }
  const setClaims = claims => sql("select set_config('request.jwt.claims',$1,false)",[JSON.stringify(claims)]);
  const identity = { sub:'fixture-user' };
  await db.exec('set role authenticated');
  await setClaims({...identity,is_anonymous:true});
  for (const table of tables) {
    const before = await sql(`update public.${table} set payload='unprotected' where id=1 returning id`);
    assert.deepEqual(before.rows,[{id:1}],table);
  }

  await db.exec('reset role');
  const path = new URL('../supabase/migrations/20261130225443_restrict_arcade_guest_writes.sql',import.meta.url);
  await db.exec(await readFile(path,'utf8'));
  await db.exec('set role authenticated');
  for (const claims of [
    {...identity,is_anonymous:true,user_metadata:{is_anonymous:false}},
    identity,
    {...identity,is_anonymous:'false'}
  ]) {
    await setClaims(claims);
    for (const table of tables) {
      assert.deepEqual((await sql(`select id from public.${table}`)).rows,[{id:1}],table);
      await assert.rejects(sql(`insert into public.${table} values (3,'fixture-user','denied')`),/row-level security/);
      assert.deepEqual((await sql(`update public.${table} set payload='denied' returning id`)).rows,[],table);
      assert.deepEqual((await sql(`delete from public.${table} returning id`)).rows,[],table);
    }
  }
  await setClaims({...identity,is_anonymous:false});
  for (const table of tables) {
    assert.deepEqual((await sql(`update public.${table} set payload='updated' returning id`)).rows,[{id:1}],table);
    await assert.rejects(sql(`update public.${table} set owner='other-owner' where id=1`),/row-level security/);
    await sql(`insert into public.${table} values (3,'fixture-user','new')`);
    assert.deepEqual((await sql(`delete from public.${table} where id=3 returning id`)).rows,[{id:3}],table);
    assert.deepEqual((await sql(`select payload from public.${table}`)).rows,[{payload:'updated'}],table);
  }
} finally {
  await db.close();
}

console.log('PASS Arcade profile and save writes require a permanent account and still enforce row ownership');
