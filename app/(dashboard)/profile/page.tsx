import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import ProfileForm from './ProfileForm'

export default async function ProfilePage() {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) redirect('/login')
  const { data: profile } = await client.from('profiles')
    .select('full_name,phone,created_at').eq('id', user.id).single().throwOnError()
    .overrideTypes<{ full_name: string | null; phone: string | null; created_at: string | null }, { merge: false }>()
  const joined = profile.created_at && new Date(profile.created_at).toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric'
  })

  return (
    <div className="max-w-4xl mx-auto text-navy">
      <h1 className="font-bold text-3xl mb-6">Profile settings</h1>
      <div className="grid xl:grid-cols-3 gap-5 items-start">
        <section className="min-w-0 bg-navy text-white rounded-2xl p-6">
          <div aria-hidden className="rounded-full w-14 h-14 bg-brand grid place-items-center text-xl font-bold">
            {Array.from((profile.full_name || user.email || 'T').trim())[0]?.toUpperCase()}
          </div>
          <h2 className="mt-4 text-xl font-bold break-words">{profile.full_name || 'Your account'}</h2>
          <p className="mt-4 text-blue-100 text-sm">Sign-in email</p>
          <p className="break-all">{user.email || 'No email linked'}</p>
          {joined && <p className="mt-5 text-sm text-blue-100">Member since {joined}</p>}
        </section>
        <ProfileForm name={profile.full_name ?? ''} phone={profile.phone ?? ''} />
      </div>
    </div>
  )
}
