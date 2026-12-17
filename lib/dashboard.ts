import type { Entry } from './budgets'

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: 0
})

export function money(paise: number) {
  return rupees.format(paise / 100)
}

export function shiftMonth(month: string, offset: number) {
  const date = new Date(month + '-01')
  date.setUTCMonth(date.getUTCMonth() + offset)
  return date.toISOString().slice(0, 7)
}

export function categoryBreakdown(entries: Entry[]) {
  const groups = new Map<number | null, { name: string; color: string; amount: number }>()
  for (const row of entries) {
    if (row.type !== 'debit') continue
    const group = groups.get(row.category_id) ?? {
      name: row.categories?.name ?? 'Uncategorized',
      color: row.categories?.color || '#64748b',
      amount: 0
    }
    group.amount += Math.round(row.amount * 100)
    groups.set(row.category_id, group)
  }
  const sorted = Array.from(groups.values()).sort((a, b) => b.amount - a.amount)
  if (sorted.length <= 6) return sorted
  const remainder = sorted.slice(5).reduce((sum, group) => sum + group.amount, 0)
  return [...sorted.slice(0, 5), { name: 'Remaining categories', color: '#94a3b8', amount: remainder }]
}

export function savings(income: number, expenses: number) {
  const net = income - expenses
  const rate = income ? Math.round(net * 100 / income) : null
  return { net, rate }
}

type Limit = { name: string; remaining: number; percentage: number }

export function spendingTip(limits: Limit[], expenses: number, income: number, top?: { name: string; amount: number }) {
  const over = limits.filter(l => l.remaining < 0).sort((a, b) => a.remaining - b.remaining)
  const near = limits.filter(l => l.percentage >= 85).sort((a,b) => b.percentage - a.percentage)
  if (over.length) return {
    title: over.length === 1 ? 'One budget exceeded' : over.length + ' budgets exceeded',
    detail: over[0].name + ' is ' + money(-over[0].remaining) + ' over its limit. Review your category limits.',
    route: 'budgets'
  }
  if (expenses > income && income > 0) return {
    title: 'Spending exceeds income',
    detail: 'Expenses exceed recorded income by ' + money(expenses - income) + '. Check your largest expenses.',
    route: 'analytics'
  }
  if (near.length) return {
    title: near[0].remaining === 0 ? 'Budget reached' : 'Approaching your limit',
    detail: near[0].name + ' has ' + money(near[0].remaining) + ' left in its monthly budget.',
    route: 'budgets'
  }
  if (!expenses || !top) return {
    title: 'No expenses recorded',
    detail: 'Record a payment to see your spending breakdown.',
    route: 'transactions'
  }
  return {
    title: 'Largest spending category',
    detail: top.name + ' accounts for ' + Math.round(top.amount * 100 / expenses) + '% of spending. ' +
      (limits.length ? 'Explore the merchants behind it.' : 'Set a monthly limit to track it.'),
    route: limits.length ? 'analytics' : 'budgets'
  }
}
