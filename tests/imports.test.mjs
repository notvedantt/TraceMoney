import test from 'node:test'
import assert from 'node:assert/strict'
import { parseAlert, parseStatement } from '../lib/imports.ts'

test('extracts alert fields and excludes account, reference, balance and payment handles', () => {
  assert.deepEqual(parseAlert('₹342.00 debited from A/c XX1234 on 23-05-26 to VPA swiggy@icici Ref No 388389'), {
    lastFour:'1234', row: { amount:'342.00', type:'debit', date:'2026-05-23', merchant:'swiggy' }
  })
  const sbi = parseAlert('Your A/c XXXXX1234 debited by Rs 180.00 on 21-05-2026 by UPI Ref No 123456')
  assert.equal(sbi.row.merchant, '')
  assert.equal(sbi.row.amount, '180.00')
  assert.equal(parseAlert('ICICI Bank: Rs 499.00 debited from XX1234 on 03-May-26. Info: NETFLIX*MONTHLY').row.merchant, 'NETFLIX*MONTHLY')
  assert.deepEqual(parseAlert('INR 1,23,456.78 credited on 2026-05-20 from Example Corp. Avl Bal INR 123456.78').row,
    {amount:'123456.78', type:'credit', date:'2026-05-20', merchant:'Example Corp'})
})

test('fails closed on ambiguous SMS and leaves impossible dates blank', () => {
  for (const sms of ['OTP to pay ₹10', '₹35 will be debited', '₹45 debited ₹20 credited', '₹40 debited and reversed',
    '₹20 debited. Fee ₹10', '₹30 debited. OTP 1234', 'Cashback pending']) assert.throws(() => parseAlert(sms))
  assert.equal(parseAlert('Rs.50 spent at Goods on 31/02/26').row.date, '')
})

test('handles common Indian bank headers, quoted fields, BOM, preamble, CRLF and paise', () => {
  for (const headings of [
    'Date,Narration,Withdrawal Amt.,Deposit Amt.',
    'Txn Date,Description,Debit,Credit',
    'Transaction Date,Transaction Remarks,Withdrawal Amount (INR),Deposit Amount (INR)',
    'Tran Date,Particulars,Debit Amount,Credit Amount',
    'Date,Description,Withdrawal (Dr),Deposit (Cr)'
  ]) {
    const csv = '\uFEFFAccount Summary\r\n'+headings+'\r\n29/02/24,"Corner, ""Store""","1,234.50",0.00\r\n17-Feb-2024,Salary,-,30000'
    assert.deepEqual(parseStatement(csv), [
      { date:'2024-02-29',merchant:'Corner, "Store"',type:'debit',amount:'1234.50' },
      { date:'2024-02-17',merchant:'Salary',type:'credit',amount:'30000' }
    ])
  }
})

test('accepts explicit direction and flags invalid amounts, dates or conflicting directions for review', () => {
  const rows = parseStatement('Date,Merchant,Amount (INR),Type\n2026-02-01,Café,12.03,dr\n31/04/26,UPI/123456/Shop/654321,"1,23",other')
  assert.equal(rows[0].type, 'debit')
  assert.deepEqual(rows[1], {date:'',merchant:'Shop',amount:'',type:''})
  assert.equal(parseStatement('Date,Merchant,Debit,Credit\n1/2/26,Shop,12,20')[0].type, '')
})

test('rejects missing headers, broken records, invalid encoding and oversized batches', () => {
  const header = 'Date,Merchant,Type,Amount\n'
  for (const csv of ['','Date,Merchant,Amount\n1,2,3',header,header+'1,a,b',header+'1,"open,dr,12',
    header+'1,\0,b,1',header+'1,a,b,1\n'.repeat(1001)]) assert.throws(() => parseStatement(csv))
})

const kotak = [
  'Account statement,,,,,,,,',
  'Sl. No.,Transaction Date,Value Date,Description,Chq /Ref No.,Amount,Dr / Cr,Balance,Dr / Cr',
  '1,31-12-2024 8:09:00,31-12-2024,UPI/Test Café/900000000000/Payment,TEST-1,"1,250.50",DR,"2,000.00",CR',
  '2,01-01-2025 00:02:01,31-12-2024,UPI/1234567890@demo/900000000001/Payment,TEST-2,50,CR,25,DR',
  'Closing Balance as on 31/12/2024,,,,,,,,',
  'Terms and conditions,,,,,,,,'
]

test('Kotak uses the direction after Amount and preserves the actual timestamp and differing value date', () => {
  assert.deepEqual(parseStatement(kotak.join('\r\n')), [
    { date:'2024-12-31', time:'08:09:00', merchant:'Test Café', type:'debit', amount:'1250.50' },
    { date:'2025-01-01', time:'00:02:01', valueDate:'2024-12-31', merchant:'', type:'credit', amount:'50' }
  ])
})

test('Kotak keeps ambiguous rows for review and rejects unexpected tables and ambiguous headers', () => {
  const csv = kotak.join('\n')
  assert.equal(parseStatement(csv.replace('8:09:00','25:09:00'))[0].date,'')
  assert.equal(parseStatement(csv.replace('DR,"2,000.00"','?,"2,000.00"'))[0].type,'')
  assert.throws(() => parseStatement(csv+'\n'+kotak[2]), /closing balance/)
  assert.throws(() => parseStatement('Date,Merchant,Amount,Dr\/Cr,Dr\/Cr\n12/04/24,Shop,10,DR,CR'), /duplicate/)
})
