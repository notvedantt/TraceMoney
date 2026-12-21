import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import type { Transaction } from '@/lib/ledger'
import TransactionDataTable from '@/components/TransactionDataTable'

export const dynamic = 'force-dynamic'

export default async function TransactionsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Stay below the default Supabase response limit. Keep ties deterministic.
  const pageSize = 500
  const loadPage = (offset: number) => supabase
    .from('transactions')
    .select(`
      id,
      amount,
      type,
      merchant,
      date,
      is_recurring,
      ai_categorised,
      note,
      raw_description,
      category_id,
      payment_source_id,
      categories (id, name, color, icon),
      payment_sources (id, name, type, last_four)
    `)
    .eq('user_id', user.id)
    .order('date', { ascending: false })
    .order('id')
    .range(offset, offset + pageSize - 1)
    .throwOnError()
    .overrideTypes<Transaction[], { merge: false }>()

  const transactions = []
  for (;;) {
    const { data } = await loadPage(transactions.length)
    transactions.push(...data)
    if (data.length < pageSize) break
  }

  // Fetch all categories for the dropdown in the drawer
  const { data: categories } = await supabase
    .from('categories')
    .select('id, name, color, icon')
    .order('name')
    .throwOnError()

  const { data: sources } = await supabase.from('payment_sources')
    .select('id, name').eq('user_id', user.id).order('name').throwOnError()

  return (
    <div className="flex flex-col gap-6 relative max-w-7xl mx-auto w-full">
      <TransactionDataTable
        transactions={transactions}
        sources={sources}
        categories={categories || []}
      />
    </div>
  )
}
