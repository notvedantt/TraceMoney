'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { parseProfile } from '@/lib/profile'

export async function saveProfile(form: FormData) {
  const fields = parseProfile(form)
  if (!fields.data) return { error: fields.error }

  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) return { error: 'Sign in again to edit your profile.' }

  const { error } = await client.from('profiles').update(fields.data)
    .eq('id', user.id).select('id').single()
  if (error) return { error: 'Unable to save your profile. Please try again.' }

  revalidatePath('/profile')
  revalidatePath('/dashboard')
  return { saved: fields.data }
}
