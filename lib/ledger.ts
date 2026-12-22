export type Transaction = {
  id: string
  merchant: string | null
  amount: number
  type: 'credit' | 'debit'
  date: string
  note: string | null
  category_id: number | null
  payment_source_id: number | null
  raw_description: string | null
  is_recurring: boolean
  ai_categorised: boolean
  categories: { name: string; icon: string | null; color: string | null } | null
  payment_sources: { name: string } | null
}

export function indiaDate() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
}

export function parseEntry(form: FormData) {
  const field = (name: string) => String(form.get(name) ?? '').trim()
  const merchant = field('merchant')
  const amount = field('amount')
  const type = field('type')
  const date = field('date')
  const note = field('note')
  const category = field('category')
  const source = field('source')
  if (!merchant || merchant.length > 160 || note.length > 1000) return null
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) return null
  if (type !== 'credit' && type !== 'debit') return null
  if (!/^[1-9]\d{3}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date) return null
  if ([source, category].some(id => id && !/^[1-9]\d{0,9}$/.test(id))) return null
  return { merchant, amount, type, date, note: note || null, category_id: Number(category) || null,
    payment_source_id: Number(source) || null, is_recurring: form.has('recurring') }
}

export function exportRows(rows: Transaction[]) {
  function escape(value: string | null | undefined) {
    const text = value ?? ''
    const prefix = /^\s*[=+@-]|^[\t\r\n]/.test(text) ? "'" : ''
    return '"' + prefix + text.replaceAll('"', '""') + '"'
  }
  return ['Date,Merchant,Type,Amount (INR),Category,Source,Note', ...rows.map(t =>
    [t.date, escape(t.merchant), t.type, t.amount.toFixed(2), escape(t.categories?.name),
      escape(t.payment_sources?.name), escape(t.note)].join(',')
  )].join('\r\n')
}

// The ledger is already user-scoped. Only reuse a consistent manual choice.
// Conflicting examples (e.g. a multipurpose store) fall back to the classifier.
export function previousCategory(rows: (Pick<Transaction, 'type' | 'merchant' | 'category_id' | 'ai_categorised'> & { id?: string })[], merchant: string, type: string, exclude?: string) {
  const key = merchant.trim().toLowerCase()
  if (!key) return null
  const choices = new Set<number>()
  for (const row of rows) {
    if ((!exclude || row.id !== exclude) && row.type === type && row.ai_categorised === false &&
        row.category_id && row.merchant?.trim().toLowerCase() === key) {
      choices.add(row.category_id)
    }
  }
  return choices.size === 1 ? [...choices][0] : null
}
