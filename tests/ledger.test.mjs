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
