import test from 'node:test'
import assert from 'node:assert/strict'
import { localDecision } from '../lib/shop-category.ts'
import { parseStatement } from '../lib/imports.ts'

test('a specific purchase overrides general store history, while manual feedback beats a generic name', () => {
  const decide = note => localDecision('Campus General Store','debit',note,'Shopping')
  assert.deepEqual(decide('atta and milk'), {category:'Groceries',source:'note'})
  assert.equal(decide('new shirt').category,'Shopping')
  assert.equal(decide('college canteen').category,'Food & Dining')
  assert.equal(decide('Payment').source,'history')
  assert.equal(decide('milk and shoes').category,null)
  assert.equal(decide('not milk').category,null)
})

test('merchant cues are bounded and uncertain names, credits and conflicting signals do not default to retail', () => {
  for (const [merchant,category] of [['Soni Kirana','Groceries'],['Ram General Stores','Shopping'],
      ['Corner Garments','Shopping'],['Central Canteen','Food & Dining'],['Nagar Chemist','Health']]) {
    assert.equal(localDecision(merchant,'debit','').category,category)
    assert.equal(localDecision(merchant,'credit','coffee').category,null)
  }
  assert.equal(localDecision('Person','credit','','Transfers').source,'history')
  assert.equal(localDecision('Shopesh','debit','Milkshake'),null)
  assert.equal(localDecision('Mixed Grocery and Textiles','debit','').source,'review')
})

test('extracts optional notes separately from merchant names and excludes payment identifiers', () => {
  const header = 'Date,Merchant,Type,Amount,Note\n'
  assert.equal(parseStatement(header+'14/05/25,Corner Shop,debit,50,milk')[0].paymentNote,'milk')
  const kotak = 'Sl. No.,Transaction Date,Value Date,Description,Chq /Ref No.,Amount,Dr / Cr,Balance,Dr / Cr\n'
  const read = note => parseStatement(kotak+'1,02-01-2025 15:30:00,02-01-2025,UPI/Corner/123456789012/'+note+',,50,DR,800,CR')[0]
  assert.equal(read('tea stall').paymentNote,'tea stall')
  for (const note of ['Payment','Paid via UPI','9876543210','user@example','https:site']) {
    assert.equal(read(note).paymentNote,undefined)
  }
})
