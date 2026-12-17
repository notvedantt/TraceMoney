import test from 'node:test'
import assert from 'node:assert/strict'
import { categoryBreakdown, savings, spendingTip, shiftMonth } from '../lib/dashboard.ts'

test('category chart accounts for uncategorized spending and every small category', () => {
  const entries = Array.from({length: 7}, (_, i) => ({
    type: 'debit', category_id: i, amount: 0.01, categories: {name: String(i)}
  }))
  const groups = categoryBreakdown([...entries,
    {type:'credit', amount:999}, {type:'debit', amount:1, category_id:null}])
  assert.equal(groups.length, 6)
  assert.equal(groups[0].name, 'Uncategorized')
  assert.equal(groups.at(-1).amount, 3)
  assert.equal(groups.reduce((n, group) => n + group.amount, 0), 107)
})

test('month navigation and savings handle year changes, missing income and deficits', () => {
  assert.equal(shiftMonth('2026-01', -1), '2025-12')
  assert.equal(shiftMonth('2025-12', 1), '2026-01')
  assert.deepEqual(savings(0, 123), {net:-123, rate:null})
  assert.deepEqual(savings(100, 125), {net:-25, rate:-25})
})

test('dashboard prioritizes exact overspends and offers useful empty states', () => {
  const limits = [{name:'Food', remaining:-1, percentage:100}, {name:'Travel',remaining:0,percentage:100}]
  assert.match(spendingTip(limits, 500, 100).detail, /Food is ₹0.01 over/)
  assert.equal(spendingTip(limits.slice(1), 500, 600).title, 'Budget reached')
  assert.equal(spendingTip([], 0, 0).route, 'transactions')
  assert.equal(spendingTip([], 500, 100).route, 'analytics')
})

test('Indian currency uses paise precision for fractional amounts', async () => {
  const { money } = await import('../lib/money.ts')
  assert.equal(money(2450), '₹24.50')
  assert.equal(money(12345600), '₹1,23,456')
})
