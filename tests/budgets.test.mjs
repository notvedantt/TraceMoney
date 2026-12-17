import test from 'node:test'
import assert from 'node:assert/strict'
import { validMonth, period, monthlyTotals, progress, budgetFields } from '../lib/budgets.ts'

test('monthly windows include leap day, stop today and exclude future months', () => {
  assert.equal(validMonth('2026-13'), false)
  assert.equal(validMonth(['2026-10']), false)
  assert.deepEqual(period('2024-02', '2026-01-15'), { start: '2024-02-01', through: '2024-02-29' })
  assert.equal(period('2026-01', '2026-01-15').through, '2026-01-15')
  const future = period('2027-01', '2026-12-31')
  assert.ok(future.start > future.through)
})

test('credits and uncategorized debits do not consume category limits', () => {
  const totals = monthlyTotals([
    { type: 'debit', category_id: 1, amount: 0.1 },
    { type: 'debit', category_id: 1, amount: 0.2 },
    { type: 'credit', category_id: 1, amount: 20 },
    { type: 'debit', category_id: null, amount: 1 }
  ])
  assert.deepEqual(totals, { expenses: 130, income: 2000, byCategory: {1:30} })
  assert.equal(progress(0.3, 30).isOver, false)
  assert.equal(progress(1000, 100001).isOver, true)
  assert.equal(progress(1000, 99999).percentage, 99)
})

test('validate category and monthly limit before writing', () => {
  const form = new FormData()
  form.set('category', '2')
  for (const value of ['0','-2','0.001','10000000000','1e4']) {
    form.set('amount', value)
    assert.equal(budgetFields(form), null)
  }
  form.set('amount', '120.05')
  assert.deepEqual(budgetFields(form), { category_id: 2, amount: '120.05' })
  form.set('category', '0')
  assert.equal(budgetFields(form), null)
})
