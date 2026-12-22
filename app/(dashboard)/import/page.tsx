import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { importHistory } from '@/lib/import-history'
import ImportPanel from './ImportPanel'

export default async function ImportPage() {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) redirect('/login')
  const [history, categories, sources] = await Promise.all([
    importHistory(client, user.id),
    client.from('categories').select('id,name').order('name').throwOnError(),
    client.from('payment_sources').select('id,name,last_four').eq('user_id',user.id)
      .eq('is_active',true).order('name').throwOnError()
  ])
  return <ImportPanel key={user.id} owner={user.id} history={history}
    categories={categories.data} sources={sources.data} />
}
