import test from 'node:test'
import assert from 'node:assert/strict'
import { spendingReport, trendMonths } from '../lib/analytics.ts'

test('January comparison excludes future and late December expenses but trend keeps full December', () => {
  const row = { amount: 0.15, merchant: 'Chai', categories: null, is_recurring: true }
  const entries = ['2025-12-10','2025-12-31','2026-01-01','2026-01-01','2026-01-11']
    .map(date => ({ ...row, date }))
  const report = spendingReport(entries, '2026-01', '2026-01-10')
  assert.deepEqual(trendMonths('2026-01'), ['2025-08','2025-09','2025-10','2025-11','2025-12','2026-01'])
  assert.equal(report.trend[4].amount, 30)
  assert.equal(report.prior, 15)
  assert.equal(report.spent, 30)
  assert.equal(report.daily[0], 30)
  assert.equal(report.categories[0].name, 'Uncategorized')
  assert.deepEqual(report.recurring, [{name:'Chai', amount:30}])
})

test('completed leap February compares against all of January and keeps previous-only categories', () => {
  const report = spendingReport([{date:'2024-01-31', categories:{name:'Food'}, amount:120}], '2024-02', '2024-02-29')
  assert.equal(report.daily.length, 29)
  assert.equal(report.prior, 12000)
  assert.equal(report.spent, 0)
  assert.deepEqual(report.categories, [{name:'Food', prior:12000, amount:0, merchants:[]}])
})
