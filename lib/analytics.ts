export type Expense = {
  date: string
  amount: number
  merchant: string | null
  is_recurring: boolean
  categories: { name: string } | null
}

export function trendMonths(month: string) {
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(month + '-01')
    date.setUTCMonth(date.getUTCMonth() + index - 5)
    return date.toISOString().slice(0, 7)
  })
}

function add(map: Map<string, number>, name: string, amount: number) {
  map.set(name, (map.get(name) ?? 0) + amount)
}

function ranked(map: Map<string, number>) {
  return Array.from(map, ([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name))
}

// Input is the signed-in user's debits. Keep arithmetic in paise.
export function spendingReport(expenses: Expense[], month: string, through: string) {
  const months = trendMonths(month)
  const previous = months[4]
  const days = new Date(month + '-01')
  days.setUTCMonth(days.getUTCMonth() + 1, 0)
  const daily = Array<number>(days.getUTCDate()).fill(0)
  const cutoff = Number(through.slice(-2))
  const partial = cutoff < daily.length
  const totals = new Map<string, number>()
  const categories = new Map<string, number>()
  const priorCategories = new Map<string, number>()
  const merchants = new Map<string, Map<string, number>>()
  const recurring = new Map<string, number>()
  let prior = 0
  let count = 0

  for (const row of expenses) {
    if (row.date > through) continue
    const key = row.date.slice(0, 7)
    const day = Number(row.date.slice(-2))
    const amount = Math.round(row.amount * 100)
    const category = row.categories?.name ?? 'Uncategorized'
    add(totals, key, amount)
    if (key === previous && (!partial || day <= cutoff)) {
      prior += amount
      add(priorCategories, category, amount)
    }
    if (key !== month) continue
    count++
    daily[day - 1] += amount
    add(categories, category, amount)
    const merchant = row.merchant?.trim() || 'Unknown merchant'
    const group = merchants.get(category) ?? new Map<string, number>()
    add(group, merchant, amount)
    merchants.set(category, group)
    if (row.is_recurring) add(recurring, merchant, amount)
  }

  for (const name of priorCategories.keys()) {
    if (!categories.has(name)) categories.set(name, 0)
  }
  return {
    count, daily, cutoff, partial, prior, spent: totals.get(month) ?? 0,
    trend: months.map(key => ({ month: key, amount: totals.get(key) ?? 0 })),
    recurring: ranked(recurring),
    categories: ranked(categories).map(item => ({
      ...item, prior: priorCategories.get(item.name) ?? 0,
      merchants: ranked(merchants.get(item.name) ?? new Map()).slice(0, 5)
    }))
  }
}
