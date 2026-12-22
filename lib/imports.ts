import Papa from 'papaparse'

import { maxRows } from './import-batch.ts'
export const maxBytes = 2 * 1024 * 1024
export type Draft = {
  date: string
  paymentNote?: string
  time?: string
  valueDate?: string
  merchant: string
  type: 'debit' | 'credit' | ''
  amount: string
}

const months = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']

function dateOf(value: string) {
  const iso = value.match(/^(\d{4})-(\d\d)-(\d\d)$/)
  const local = value.match(/^(\d{1,2})[-/ ](\d{1,2}|[a-z]{3})[-/ ](\d{4}|\d{2})$/i)
  if (!iso && !local) return ''
  const [, day, month, year] = iso ? ['', iso[3], iso[2], iso[1]] : local!
  const m = Number(month) || months.indexOf(month.toLowerCase()) + 1
  const date = [year.length === 2 ? '20' + year : year, String(m).padStart(2,'0'), day.padStart(2,'0')].join('-')
  return Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10) === date ? date : ''
}

function amountOf(value: string) {
  const s = value.replace(/^(?:₹|rs\.?|inr)\s*/i, '')
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?$/.test(s)) return ''
  const amount = s.replaceAll(',', '')
  return /^\d{1,10}(\.\d{1,2})?$/.test(amount) && Number(amount) > 0 ? amount : ''
}

function cleanMerchant(description: string) {
  const text = description.replace(/[\r\n\t]+/g, ' ').trim()
    .replace(/^(?:upi[/-])(?:dr[/-]|cr[/-])?(?:\d+[/-])?/i, '')
    .replace(/(?:@|[/-]\d{6,}|\s+(?:ref\b|utr\b|avl\b|bal\b|on\s+\d|via\b|using\b|a\/c)).*$/i, '')
    .replace(/[. ]+$/, '').trim()
  return text.length <= 160 && !/\d{6}|\b[x*]{2,}\d|^[=+@-]/i.test(text) ? text : ''
}

export function parseAlert(input: string): { row: Draft; lastFour: string } {
  const text = input.trim().replace(/\s+/g, ' ')
  const direction = text.match(/\b(?:debited|credited|spent|paid|received)\b/gi)
  if (input.length > 1500 || direction?.length !== 1 ||
    /\b(?:otp|failed|declined|unsuccessful|reversed|pending|will be|due|request|scheduled|not debited|not credited)\b/i.test(text)) {
    throw new Error('Paste one completed debit or credit alert without OTPs or payment requests.')
  }
  const type = /credited|received/i.test(direction[0]) ? 'credit' : 'debit'
  const amounts = text.split(/\b(?:avl|available|balance|bal)\b/i)[0]
    .match(/(?:₹|\b(?:INR|Rs)\.?)\s*[\d,]+(?:\.\d+)?/gi)
  const dates = text.match(/\b(?:\d{4}-\d\d-\d\d|\d{1,2}[-/ ](?:\d{1,2}|[a-z]{3})[-/ ](?:\d{4}|\d{2}))\b/gi)
  const lastFour = text.match(/(?:[X*]{2,}|ending\s+)(\d{4})\b/i)?.[1] ?? ''
  const description = text.match(/\b(?:info|merchant)\s*:\s*(.+)/i)?.[1]
    ?? text.match(/\bVPA\s+(.+)/i)?.[1]
    ?? text.match(type === 'debit' ? /\b(?:to|at)\s+(.+)/i : /\bfrom\s+(.+)/i)?.[1] ?? ''
  const row = {
    type, merchant: cleanMerchant(description),
    date: dates?.length === 1 ? dateOf(dates[0]) : '',
    amount: amounts?.length === 1 ? amountOf(amounts[0]) : ''
  } satisfies Draft
  if (!row.amount) throw new Error('Could not identify one INR amount. Use manual entry instead.')
  return { row, lastFour }
}

const aliases = {
  date: ['date','txndate','trandate','transactiondate','postingdate','valuedate'],
  merchant: ['merchant','merchantname','narration','description','particulars','transactionremarks','transactionparticulars','remarks','transactiondetails'],
  debit: ['debit','debitamount','withdrawal','withdrawals','withdrawaldr','withdrawalamt','withdrawalamount','dramount','dr'],
  credit: ['credit','creditamount','deposit','deposits','depositcr','depositamt','depositamount','cramount','cr'],
  type: ['type','transactiontype','drcr','crdr','debitcredit','creditdebit'],
  amount: ['amount','amountinr','transactionamount']
}

function direction(value: string): Draft['type'] {
  if (/^(dr|d|debit|expense|withdrawal)\.?$/i.test(value)) return 'debit'
  if (/^(cr|c|credit|income|deposit)\.?$/i.test(value)) return 'credit'
  return ''
}

// Kotak has two Dr / Cr columns. The first describes the amount, the second
// describes the running balance. Only disambiguate a recognized layout.
function kotakLayout(headers: string[]) {
  return headers.join(',') === 'slno,transactiondate,valuedate,description,chqrefno,amount,drcr,balance,drcr'
}

function kotakMerchant(description: string) {
  // Do not turn a payment handle, reference, card or phone into a merchant name.
  const parts = description.split('/')
  let name = description
  if (/^(?:rev-)?upi\w*$/i.test(parts[0]) && parts.length >= 3) {
    name = parts[1]
  } else if (/^[a-z]+:imps\/\d+\//i.test(description)) {
    name = parts[2]
  } else if (/^[a-z]*imps[a-z]*\d{10,}/i.test(description)) {
    name = parts[0].replace(/^[a-z]*imps[a-z]*\d{10,}/i, '')
  } else if (/^mb:/i.test(description)) {
    name = parts[0].slice(3)
  } else if (/^nach-/i.test(description)) {
    name = description.split('-').slice(3, -1).join(' ')
  } else if (/^int\.pd:/i.test(description)) {
    return 'Bank interest'
  } else if (/^neft\s/i.test(description)) {
    name = description.split(/\s+/).slice(2, -1).join(' ')
  }
  if (/@|\d{4}|[/:_]|^[^a-z]*$/i.test(name)) return ''
  return cleanMerchant(name)
}

// A short user remark can follow the UPI reference. Keep it in the preview only.
function noteFields(description: string, explicit = '') {
  const trailing = description.match(/^upi\/[^/]+\/\d{6,}\/([^/]+)$/i)?.[1] ?? ''
  const note = (explicit || trailing).trim().replace(/\s+/g,' ')
  if (!note || note.length > 120 || /@|\d{4}|https?:|www\.|[=:<>]/i.test(note) ||
      /^(?:upi|payment|upi payment|sent (?:using|via) .+|paid (?:using|via|with|through) .+|pay|na|no remarks|transaction|transfer)$/i.test(note)) return {}
  return { paymentNote:note }
}

function kotakRow(cells: string[]): Draft {
  const [, stamp, value, narration, , amount, side] = cells
  const [day, clock, ...rest] = stamp.split(/\s+/)
  const time = clock?.padStart(8, '0')
  const valid = !rest.length && (!clock || /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time))
  const date = valid ? dateOf(day) : ''
  const valueDate = dateOf(value)
  return {
    date, ...noteFields(narration), merchant: kotakMerchant(narration), amount: amountOf(amount), type: direction(side),
    ...(time && date ? { time } : {}),
    ...(valueDate && valueDate !== date ? { valueDate } : {})
  }
}

export function parseStatement(text: string): Draft[] {
  if (text.length > maxBytes || /[\u0000\ufffd]/.test(text)) throw new Error('Use a UTF-8 CSV file up to 2 MB.')
  const result = Papa.parse<string[]>(text, { delimiter: ',', skipEmptyLines: 'greedy' })
  if (result.errors.length) throw new Error('Malformed CSV. Check the quotes and commas.')
  const headerIndex = result.data.findIndex(row => {
    const labels = row.map(normalize)
    return aliases.date.some(s => labels.includes(s)) && aliases.merchant.some(s => labels.includes(s))
  })
  if (headerIndex < 0) throw new Error('Missing date or merchant column. Try the sample CSV format.')
  function normalize(s: string) {
    return s.toLowerCase().replace(/\((?:inr|rs\.?|₹)\)/g,'').replace(/[^a-z]/g,'')
  }
  const headers = result.data[headerIndex].map(normalize)
  const kotak = kotakLayout(headers)
  function column(field: keyof typeof aliases) {
    const name = aliases[field].find(label => headers.includes(label))
    if (!name) return -1
    if (headers.lastIndexOf(name) !== headers.indexOf(name)) throw new Error('Remove duplicate column headings.')
    return headers.indexOf(name)
  }
  const date = column('date'), merchant = column('merchant')
  const note = headers.findIndex(name => ['note','notes','paymentnote','remarks'].includes(name))
  const debit = column('debit'), credit = column('credit')
  const amount = column('amount'), type = kotak ? 6 : column('type')
  const split = debit >= 0 && credit >= 0
  if (!split && (amount < 0 || type < 0)) throw new Error('Include Debit and Credit columns or Amount and Type.')
  const rows = result.data.slice(headerIndex + 1)
  if (kotak) {
    const footer = rows.findIndex(row => /^closing balance\b/i.test(row[0].trim()) &&
      row.slice(1).every(cell => !cell.trim()))
    if (footer >= 0) {
      if (rows.slice(footer + 1).some(row => row.slice(1).some(cell => cell.trim()))) {
        throw new Error('Unexpected data after the closing balance. Upload one statement at a time.')
      }
      rows.length = footer
    }
  }
  if (!rows.length || rows.length > maxRows) throw new Error(`Choose a statement with 1–${maxRows} transactions.`)
  return rows.map((fields, index) => {
    if (fields.length !== headers.length) throw new Error('Column count mismatch in record ' + (index + 1) + '. Check commas and footers.')
    const cells = fields.map(s => s.trim())
    if (kotak) return kotakRow(cells)
    const base = { date: dateOf(cells[date]), merchant: cleanMerchant(cells[merchant]),
      ...noteFields(cells[merchant], note === merchant ? '' : cells[note]) }
    if (!split) return { ...base, type: direction(cells[type]), amount: amountOf(cells[amount]) }
    const empty = (s: string) => /^(?:-|0+(?:\.0{1,2})?)?$/.test(s)
    const dr = !empty(cells[debit]), cr = !empty(cells[credit])
    if (dr === cr) return { ...base, type: '', amount: '' }
    return { ...base, type: dr ? 'debit' : 'credit', amount: amountOf(cells[dr ? debit : credit]) }
  })
}
