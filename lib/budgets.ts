export type Category = { id: number; name: string; icon: string | null; color: string | null }
export type Budget = { id: number; amount: number; category_id: number }
export type Entry = {
  category_id: number | null
  type: 'debit' | 'credit'
  amount: number
  categories: Pick<Category, 'name' | 'color'> | null
}

export function validMonth(value: unknown): value is string {
  return typeof value === 'string' && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value)
}

export function period(month: string, today: string) {
  const start = month + '-01'
  const last = new Date(start)
  last.setUTCMonth(last.getUTCMonth() + 1, 0)
  const end = last.toISOString().slice(0, 10)
  return { start, through: today < end ? today : end }
}

export function monthlyTotals(entries: Entry[]) {
  let expenses = 0
  let income = 0
  const byCategory: Record<number, number> = {}
  for (const entry of entries) {
    const paise = Math.round(entry.amount * 100)
    if (entry.type === 'credit') {
      income += paise
      continue
    }
    expenses += paise
    const id = entry.category_id
    if (id !== null) byCategory[id] = (byCategory[id] ?? 0) + paise
  }
  return { byCategory, expenses, income }
}

export function progress(amount: number, spent: number) {
  const limit = Math.round(amount * 100)
  const remaining = limit - spent
  const percentage = Math.floor(spent * 100 / limit)
  return { limit, remaining, percentage, isOver: remaining < 0 }
}

export function budgetFields(form: FormData) {
  const amount = String(form.get('amount') ?? '')
  const category = String(form.get('category') ?? '')
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0 ||
      !/^[1-9]\d{0,9}$/.test(category)) return null
  return { amount, category_id: Number(category) }
}
