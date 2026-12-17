import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import assert from 'node:assert/strict'

const owner = '00000000-0000-0000-0000-000000000001'
const other = '00000000-0000-0000-0000-000000000002'

test('fresh schema, annual ledger and user isolation', async t => {
  const db = new PGlite()
  t.after(() => db.close())
  // Only the Supabase auth interface is simulated. Postgres enforces the policies.
  await db.exec(`
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql as
      $$ select current_setting('request.jwt.claim.sub')::uuid $$;
    grant usage on schema auth to authenticated;
  `)
  await db.exec(await readFile('supabase_schema.sql', 'utf8'))
  await db.exec(`insert into auth.users(id) values ('${owner}'), ('${other}')`)
  const seed = await readFile('db/demo.sql', 'utf8')
  await db.exec(seed)
  await assert.rejects(db.exec(seed), /must be empty/)
  await db.exec(`set role authenticated; set request.jwt.claim.sub = '${owner}'`)
  const rows = async sql => (await db.query(sql)).rows
  assert.deepEqual(await rows(`select count(*)::int total, count(distinct date)::int days,
    min(date)::text first, max(date)::text last, count(*) filter(where type='credit')::int salaries
    from transactions`), [{total:2968, days:365, first:'2026-01-01', last:'2026-12-31', salaries:12}])
  assert.deepEqual(await rows('select count(*)::int n from budgets'), [{n:36}])
  await db.exec(`set request.jwt.claim.sub = '${other}'`)
  for (const table of ['transactions','payment_sources','budgets']) {
    assert.deepEqual(await rows('select * from ' + table), [])
  }
  assert.deepEqual(await rows('delete from budgets returning id'), [])
  const createBudget = `insert into budgets(user_id, category_id, amount, month)
    values ('${other}', 1, 123.45, '2026-01-01')`
  await db.exec(createBudget)
  await assert.rejects(db.exec(createBudget), /duplicate key/)
  assert.deepEqual(await rows('update budgets set amount=150 returning amount::int'), [{amount:150}])
  assert.deepEqual(await rows('delete from budgets returning category_id'), [{category_id:1}])
  assert.deepEqual(await rows("update transactions set amount=1 returning id"), [])
  await assert.rejects(db.exec(`insert into transactions(user_id,amount,type,date)
    values ('${owner}',1,'debit',current_date)`), /row-level security/)
  await assert.rejects(db.exec(`insert into transactions(user_id,amount,type,date,payment_source_id)
    values ('${other}',1,'debit',current_date,1)`), /foreign key/)
  await db.exec(`insert into transactions(user_id,amount,type,date)
    values ('${other}',100,'debit',current_date)`)
  assert.deepEqual(await rows('select amount::int from transactions'), [{amount:100}])
})
