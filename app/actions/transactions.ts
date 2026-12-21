'use server'

import { createClient } from '@/lib/supabase/server'
import { parseEntry } from '@/lib/ledger'
import { revalidatePath } from 'next/cache'

export async function changeTransaction(id: string | null, form: FormData | 'delete') {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return 'Sign in again to change transactions.'
  const table = supabase.from('transactions')
  const parsed = form instanceof FormData ? parseEntry(form) : null
  const entry = parsed && {
    ...parsed,
    ai_categorised: Boolean(parsed.category_id && form instanceof FormData && form.get('suggested') === 'yes')
  }
  if (form !== 'delete' && !entry) return 'Check the merchant, date, amount and other fields.'
  if (!entry && !id) return 'Select a transaction first.'

  // An imported timestamp no longer describes the event after a date correction.
  let clearTime = false
  if (entry && id) {
    const { data } = await table.select('date').eq('id', id).eq('user_id', user.id).single()
    if (!data) return 'Transaction unavailable. Refresh the list and try again.'
    clearTime = data.date !== entry.date
  }
  const query = entry
    ? id
      ? table.update(clearTime ? { ...entry, transaction_at: null } : entry).eq('id', id).eq('user_id', user.id)
      : table.insert({ ...entry, user_id: user.id })
    : table.delete().eq('id', id).eq('user_id', user.id)
  const { error } = await query.select('id').single()
  if (error) return 'Could not apply this change. Refresh the list and try again.'
  revalidatePath('/transactions')
  revalidatePath('/dashboard')
  revalidatePath('/budgets')
  revalidatePath('/analytics')
  return null
}
