'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { validMonth, budgetFields } from '@/lib/budgets'

export async function changeBudget(month: string, id: number | null, input: FormData | 'delete') {
  if (!validMonth(month) || (id !== null && (!Number.isSafeInteger(id) || id <= 0)))
    return 'Invalid month or budget.'
  const fields = input instanceof FormData ? budgetFields(input) : null
  if (!fields && (input !== 'delete' || !id)) return 'Choose a category and enter a positive amount with up to two decimal places.'

  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) return 'Sign in again to manage budgets.'
  const table = client.from('budgets')
  const start = month + '-01'
  const query = id === null
    ? table.insert({ ...fields, user_id: user.id, month: start })
    : (fields ? table.update(fields) : table.delete())
      .eq('id', id).eq('user_id', user.id).eq('month', start)
  const { error } = await query.select('id').single()
  if (error?.code === '23505') return 'This category already has a budget for the selected month.'
  if (error) return 'Unable to update budgets. Refresh and try again.'
  revalidatePath('/budgets')
  revalidatePath('/dashboard')
  return null
}
