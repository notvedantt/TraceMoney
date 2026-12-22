// Evaluate payment context in the browser. No note text goes to the model.
const shops: [string, RegExp][] = [
  ['Groceries', /\b(?:kirana|kiryana|grocer(?:y|ies|s)?|super ?market|sabzi|vegetables?|dairy|fruit(?:s| market)?|ration|provisions?|milk (?:depot|centre)|grain merchants)\b/],
  ['Shopping', /\b(?:clothes|clothing|garments|textiles|apparel|electronics|hardware|footwear|mobile accessories|gifts?|jewellers|fashion|shoe store)\b/],
  ['Food & Dining', /\b(?:canteen|cafeteria|cafe|restaurant|bakery|dhaba|bhojanalaya|tiffin|biryani|dosa|pizza|chai|tea stall|snacks|vada pav)\b/],
  ['Health', /\b(?:medicals|medical store|chemist|drug store|hospital|clinic|diagnostics)\b/],
  ['Education', /\b(?:stationery|book depot|book store|tuition|exam fees|college fees)\b/],
  ['Transport', /\b(?:rickshaw|petrol|fuel station|bus pass|auto fare)\b/],
]
const incoming: typeof shops = [
  ['Income / Allowance', /\b(?:salary|payroll|stipend|allowance|pocket money|pension|bank interest|savings interest|interest credit|dividend)\b/],
  ['Rewards', /\b(?:cash ?back|rewards?|loyalty points redemption)\b/],
  ['Refunds', /\b(?:refunds?|refunded|reversal|reversed|returned payment)\b/],
]
const transfer: [string, RegExp] = ['Transfers', /\b(?:repayment|payback|(?:self|money|bank|account|family) transfer|family support)\b/]
const creditRules = [...incoming, transfer]
const purpose: typeof shops = [
  ...shops,
  ['Groceries', /\b(?:milk|bread|atta|dal|rice|eggs|veggies|grocery run|kitchen supplies)\b/],
  ['Shopping', /\b(?:shirts?|jeans|kurta|shoes|headphones|charging cable|phone case|shopping)\b/],
  ['Food & Dining', /\b(?:food|lunch|dinner|breakfast|coffee|sandwich|meal|thali|samosa)\b/],
  ['Health', /\b(?:medicines?|pharmacy|doctor fees)\b/],
  ['Utilities', /\b(?:electricity bill|mobile recharge|water bill|broadband|house rent)\b/],
  ['Investments', /\b(?:sip|mutual funds?|index fund|ppf contribution|nps contribution|fixed deposit|demat|stock purchase|equity investment)\b/],
  transfer
]
function normalize(value: string) {
  return value.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

export type Decision = { category: string | null; source: 'note' | 'history' | 'merchant' | 'fallback' | 'review' }

function match(text: string, rules: typeof shops, source: 'note' | 'merchant'): Decision | null {
  const found = new Set(rules.filter(([,pattern]) => pattern.test(text)).map(([category]) => category))
  if (!found.size) return null
  if (found.size > 1 || /\b(?:not|except|without)\b/.test(text)) {
    return { category:null, source:'review' }
  }
  return { category:[...found][0], source }
}

function suggestsCredit(text: string) {
  return incoming.some(([,pattern]) => pattern.test(text)) || /\b(?:returned|reimbursement)\b/.test(text)
}

export function localDecision(merchant: string, type: string, note: string, previous?: string): Decision | null {
  if (type !== 'credit' && type !== 'debit') return null
  const credit = type === 'credit'
  const name = normalize(merchant)
  const memo = normalize(note)
  if (!credit && suggestsCredit(memo)) return { category:null, source:'review' }
  const intent = match(memo, credit ? creditRules : purpose, 'note')
  if (intent) return intent
  if (previous) return { category:previous, source:'history' }
  if (credit) return match(name, creditRules, 'merchant')
  if (suggestsCredit(name)) return { category:null, source:'review' }
  const shop = match(name, shops, 'merchant')
  if (shop) return shop
  // Only a recognizable retail shop gets a fallback. Person names remain unclassified.
  if (/\b(?:general stores?|local shop|variety stores?|departmental stores?|retail shop)$/.test(name)) {
    return { category:'Shopping', source:'fallback' }
  }
  return null
}

export const unavailableCategory = 'Suggested category unavailable. Choose manually or apply the category update in db/expand_categories.sql.'

export const explanation = {
  note: 'Based on the payment note',
  history: 'Based on your previous entries',
  merchant: 'Based on the merchant or payer',
  fallback: 'General shop · check Shopping or Groceries',
  review: 'Mixed clues. Choose a category manually.'
}
