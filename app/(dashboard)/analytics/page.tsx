import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { period, validMonth } from '@/lib/budgets'
import { indiaDate } from '@/lib/ledger'
import { spendingReport, trendMonths, type Expense } from '@/lib/analytics'
import Insights from './Insights'

export default async function AnalyticsPage({ searchParams }: {
  searchParams: Promise<{ month?: string }>
}) {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) redirect('/login')
  const today = indiaDate()
  const current = today.slice(0, 7)
  const requested = (await searchParams).month
  const month = validMonth(requested) && requested <= current ? requested : current
  const { through } = period(month, today)
  const start = trendMonths(month)[0] + '-01'
  const rows: Expense[] = []
  const size = 500
  for (;;) {
    const { data } = await client.from('transactions')
      .select('date,amount,merchant,is_recurring,categories(name)')
      .eq('user_id', user.id).eq('type', 'debit')
      .gte('date', start).lte('date', through)
      .order('date').order('id').range(rows.length, rows.length + size - 1)
      .throwOnError().overrideTypes<Expense[], { merge: false }>()
    rows.push(...data)
    if (data.length < size) break
  }
  return <Insights key={month} month={month} current={current} report={spendingReport(rows, month, through)} />
}
