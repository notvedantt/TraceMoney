import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { indiaDate } from '@/lib/ledger'
import { monthlyEntries } from '@/lib/monthly'
import { validMonth, monthlyTotals } from '@/lib/budgets'
import BudgetPanel from './BudgetPanel'

export default async function BudgetsPage({ searchParams }: {
  searchParams: Promise<{ month?: string }>
}) {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) redirect('/login')
  const today = indiaDate()
  const requested = (await searchParams).month
  const month = validMonth(requested) ? requested : today.slice(0, 7)
  const [{ data: categories }, { data: budgets }, entries] = await Promise.all([
    client.from('categories').select('id,name,icon,color').order('name').throwOnError(),
    client.from('budgets').select('id,amount,category_id').eq('user_id', user.id)
      .eq('month', month + '-01').order('id').throwOnError(),
    monthlyEntries(client, user.id, month, today)
  ])
  return <BudgetPanel key={month} month={month} categories={categories} budgets={budgets}
    spending={monthlyTotals(entries).byCategory} />
}
