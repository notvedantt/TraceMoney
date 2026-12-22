import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'
import { spendingReport } from '../lib/analytics.ts'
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
  await t.test('category upgrade adds four choices once and preserves existing IDs', async () => {
    const migration = await readFile('db/expand_categories.sql', 'utf8')
    const all = await db.query('select name, icon, color from categories order by name')
    assert.equal(all.rows.length, 16)
    await db.exec('delete from categories where id > 12')
    const legacy = await db.query('select id, name from categories order by id')
    await db.exec(migration)
    await db.exec(migration)
    assert.deepEqual((await db.query('select name, icon, color from categories order by name')).rows, all.rows)
    assert.deepEqual((await db.query('select id, name from categories where id <= 12 order by id')).rows, legacy.rows)
  })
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
  assert.deepEqual(await rows(`select count(*)::int n from transactions t join categories c on t.category_id=c.id
    where merchant='Salary' and c.name='Income / Allowance'`), [{n:12}])
  await t.test('analytics agrees with SQL on the full demo year', async () => {
    const expenses = await rows(`select date::text, amount::float, merchant, is_recurring,
      json_build_object('name', c.name) categories from transactions t
      join categories c on c.id=t.category_id where type='debit'`)
    const report = spendingReport(expenses, '2026-12', '2026-12-31')
    const monthly = await rows(`select to_char(date,'YYYY-MM') as month, (sum(amount)*100)::int amount
      from transactions where type='debit' and date >= '2026-07-01' group by 1 order by 1`)
    assert.deepEqual(report.trend, monthly)
    assert.equal(report.prior, monthly[4].amount)
    assert.equal(report.daily.reduce((sum, n) => sum+n, 0), monthly[5].amount)
    const categories = await rows(`select c.name, (sum(t.amount)*100)::int amount from transactions t
      join categories c on c.id=t.category_id where type='debit' and date >= '2026-12-01'
      group by c.name order by amount desc, c.name`)
    assert.deepEqual(report.categories.map(({name,amount}) => ({name,amount})), categories)
    assert.equal(report.recurring.reduce((sum, r) => sum+r.amount, 0), 1889800)
  })
  await db.exec(`set request.jwt.claim.sub = '${other}'`)
  await t.test('profile changes only affect the authenticated user', async () => {
    assert.deepEqual(await rows(`update profiles set full_name='Wrong user' where id='${owner}' returning id`), [])
    assert.deepEqual(await rows("update profiles set full_name='Demo' returning id"), [{id:other}])
    assert.deepEqual(await rows('select id, full_name from profiles'), [{id:other, full_name:'Demo'}])
  })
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
  await t.test('one invalid source rolls back the complete multi-row import', async () => {
    await assert.rejects(db.exec(`insert into transactions(user_id,amount,type,date,payment_source_id)
      values ('${other}', 20.50, 'debit', current_date, null),
             ('${other}', 10, 'credit', current_date, 1)`), /foreign key/)
    assert.deepEqual(await rows('select * from transactions'), [])
  })
  await db.exec(`insert into transactions(user_id,amount,type,date)
    values ('${other}',100,'debit',current_date)`)
  assert.deepEqual(await rows('select amount::int from transactions'), [{amount:100}])
})
