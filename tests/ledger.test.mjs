import test from 'node:test'
import assert from 'node:assert/strict'
import { parseEntry, exportRows } from '../lib/ledger.ts'

function entry(fields = {}) {
  const form = new FormData()
  for (const [key, value] of Object.entries({
    merchant: '  Metro ', amount: '25.50', date: '2026-01-02', type: 'debit', ...fields
  })) form.set(key, value)
  return parseEntry(form)
}

test('manual entry preserves paise, trims text and ignores client ownership', () => {
  assert.deepEqual(entry({ user_id: 'forged', category: '2', recurring: 'on' }), {
    merchant: 'Metro', amount: '25.50', type: 'debit', date: '2026-01-02',
    category_id: 2, payment_source_id: null, note: null, is_recurring: true
  })
})

test('invalid dates, amounts and identifiers are rejected', () => {
  for (const amount of ['0', '-1', '1e2', '0.001', '10000000000']) assert.equal(entry({amount}), null)
  for (const data of [{date:'2026-02-29'}, {type:'transfer'}, {merchant:' '}, {source:'-1'}, {category:'0'}])
    assert.equal(entry(data), null)
})

test('export escapes delimiters, quotes, line breaks and spreadsheet formulas', () => {
  const csv = exportRows([{...entry(), amount: 25.5, merchant:'Shop, "A"', note:' =1+1\ntext'}])
  assert.equal(csv.split('\r\n')[1], `2026-01-02,"Shop, ""A""",debit,25.50,"","","' =1+1\ntext"`)
})

test('merchant feedback ignores automatic, conflicting, unrelated and current entries', async () => {
  const { previousCategory } = await import('../lib/ledger.ts')
  const manual = { id: 'a', merchant: 'Café', category_id: 2, ai_categorised: false, type: 'debit' }
  const auto = { ...manual, id: 'b', category_id: 3, ai_categorised: true }
  assert.equal(previousCategory([manual, auto], ' CAFÉ ', 'debit'), 2)
  assert.equal(previousCategory([manual, auto], 'Café', 'debit', 'a'), null)
  assert.equal(previousCategory([manual], 'Café', 'credit'), null)
  assert.equal(previousCategory([manual], 'Café East', 'debit'), null)
  assert.equal(previousCategory([manual, { ...auto, ai_categorised: false }], 'Café', 'debit'), null)
})
