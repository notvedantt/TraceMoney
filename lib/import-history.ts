import type { createClient } from './supabase/server'
import type { Transaction } from './ledger'

export type History = Pick<Transaction, 'date'|'merchant'|'amount'|'type'|'category_id'|'ai_categorised'>

export async function importHistory(client: Awaited<ReturnType<typeof createClient>>, owner: string) {
  const rows: History[] = []
  const size = 500
  for (;;) {
    const { data } = await client.from('transactions')
      .select('date,merchant,amount,type,category_id,ai_categorised')
      .eq('user_id', owner).order('id').range(rows.length, rows.length + size - 1)
      .throwOnError().overrideTypes<History[], {merge:false}>()
    rows.push(...data)
    if (data.length < size) return rows
  }
}
