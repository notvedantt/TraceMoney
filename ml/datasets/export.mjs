// Build only from the two versioned, synthetic fixtures. No Supabase connection.
import { PGlite } from '@electric-sql/pglite'
import { readFile, writeFile } from 'node:fs/promises'

const output = {}
for (const file of ['mock_data.sql', 'db/demo.sql']) {
  const db = new PGlite()
  try {
    await db.exec(`
      create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key, raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql as $$ select null::uuid $$;
    `)
    await db.exec(await readFile('supabase_schema.sql', 'utf8'))
    const seed = await readFile(file, 'utf8')
    const id = seed.match(/(?:uid|demo_user) uuid := '([0-9a-f-]{36})'/i)?.[1]
    if (!id) throw Error('Missing fixture owner')
    await db.query('insert into auth.users (id) values ($1)', [id])
    await db.exec(seed)
    const { rows } = await db.query(`
      select merchant, c.name as category, count(*)::int as frequency
      from transactions t join categories c on t.category_id = c.id
      group by merchant, c.name order by merchant collate "C", c.name`)
    output[file] = rows
  } finally {
    await db.close()
  }
}
await writeFile('ml/datasets/fixtures.json', JSON.stringify(output, null, 2) + '\n')
