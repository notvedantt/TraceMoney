'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { counts, prepareBatch, type Selection } from '@/lib/import-batch'
import { importHistory } from '@/lib/import-history'

export async function saveImport(owner: string, selected: Selection[]) {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user || user.id !== owner) return 'Your session changed. Sign in and preview again.'
  const known = counts(await importHistory(client, user.id))
  const batch = prepareBatch(selected, user.id, known)
  if (!batch) return 'Check each selected row and try again.'
  if (batch === 'changed') return 'Matching transactions changed. Reload and review duplicates before importing.'
  // One PostgREST insert is atomic. Stable draft IDs prevent replay on retries.
  const { error } = await client.from('transactions').insert(batch)
  if (error) return error.code === '23505'
    ? 'This import may already be saved. Check Transactions before retrying.'
    : 'Could not save the import. Check the selected rows and your connection.'
  for (const path of ['/import', '/transactions', '/dashboard', '/budgets', '/analytics']) revalidatePath(path)
  return null
}
