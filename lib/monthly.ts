import type { createClient } from './supabase/server'
import { period, type Entry } from './budgets'

export async function monthlyEntries(client: Awaited<ReturnType<typeof createClient>>,
  userId: string, month: string, today: string) {
  const { start, through } = period(month, today)
  const entries: Entry[] = []
  const size = 500
  if (start > through) return entries
  for (;;) {
    const { data } = await client.from('transactions')
      .select('amount,type,category_id,categories(name,color)')
      .eq('user_id', userId).gte('date', start).lte('date', through)
      .order('id').range(entries.length, entries.length + size - 1)
      .throwOnError().overrideTypes<Entry[], { merge: false }>()
    entries.push(...data)
    if (data.length < size) return entries
  }
}
