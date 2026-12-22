import test from 'node:test'
import assert from 'node:assert/strict'
import { counts, matchKey, prepareBatch } from '../lib/import-batch.ts'
import { previousCategory } from '../lib/ledger.ts'

const row = {
  id: crypto.randomUUID(), merchant: 'Coffee Shop', amount: '80.50', type: 'debit',
  date: '2026-05-21', category: '1', source: '', suggested: true, existing: 0
}

test('duplicate checks normalize whitespace, case and rupees while preserving direction and day', () => {
  const saved = { ...row, merchant:' COFFEE  shop ', amount:80.5, category_id:1, ai_categorised:false }
  const known = counts([saved, row])
  assert.equal(known.get(matchKey(row)), 2)
  assert.equal(prepareBatch([row], 'owner', known), 'changed')
  assert.equal(prepareBatch([{ ...row, existing:2 }], 'owner', known).length, 1)
  for (const fields of [{type:'credit'}, {date:'2026-05-22'}, {amount:'80.51'}]) {
    assert.equal(known.has(matchKey({...row, ...fields})), false)
  }
  const {id, ...history} = saved
  assert.equal(previousCategory([history], saved.merchant, 'debit'), 1)
})

test('server rebuilds entries from allowed fields and session identity', () => {
  const [entry] = prepareBatch([{...row, user_id:'forged', raw_description:'private', note:'private'}], 'owner', new Map())
  assert.deepEqual(entry, { id:row.id, user_id:'owner', category_id:1, merchant:row.merchant,
    amount:row.amount, date:row.date, type:row.type, is_recurring:false, payment_source_id:null,
    ai_categorised:true, note:null, transaction_at:null })
})

test('batch checks reject invalid rows, oversized batches and repeated draft IDs', () => {
  for (const bad of [null, {}, [], [row,row], [row, null], Array(1001).fill(row),
    ...[{amount:'12.999'}, {merchant:[]}, {id:'invalid'}, {type:'dr'}, {date:'2026-02-29'}, {source:'-1'}]
      .map(fields => [row,{...row, id:crypto.randomUUID(), ...fields}])]) {
    assert.equal(prepareBatch(bad, 'owner', new Map()), null)
  }
})

test('a year of timestamped rows retains IST and validates time independently of the browser', () => {
  const rows = Array.from({length:1000},() => ({...row,id:crypto.randomUUID(),time:'00:20:01'}))
  const batch = prepareBatch(rows, 'owner', new Map())
  assert.equal(batch.length, 1000)
  assert.equal(batch[0].transaction_at, row.date+'T00:20:01+05:30')
  for (const time of ['24:00:00','12:60:00','12:00:00Z',1234,null]) {
    assert.equal(prepareBatch([{...row,time}], 'owner', new Map()), null)
  }
})
