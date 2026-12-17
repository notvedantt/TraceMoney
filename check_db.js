// Run with node --env-file=.env.local check_db.js
const { createClient } = require('@supabase/supabase-js')

async function check() {
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
  const { error } = await client.auth.getSession()
  if (error) throw error
  const response = await fetch(new URL('/auth/v1/health', process.env.NEXT_PUBLIC_SUPABASE_URL), {
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY },
    signal: AbortSignal.timeout(10000),
    redirect: 'error'
  })
  if (!response.ok) throw new Error('Auth health request failed')
  console.log('Supabase Auth is reachable. Verify signed-in database access separately.')
}

check().catch(() => {
  console.error('Check your Supabase URL, public key and network access.')
  process.exitCode = 1
})
