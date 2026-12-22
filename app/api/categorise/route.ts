import { createClient } from '@/lib/supabase/server'
import { createHash } from 'node:crypto'

export async function POST(request: Request) {
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json')
    return new Response(null, { status: 415 })
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) return new Response(null, { status: 401 })

  const body = await request.json().catch(() => null)
  const description = typeof body?.merchant === 'string' ? body.merchant.trim() : ''
  if (!description || description.length > 160) return new Response(null, { status: 400 })
  if (body.type !== 'credit' && body.type !== 'debit') return new Response(null, { status: 400 })
  const allow = body.allowGemini === true
  const port = process.env.ML_SERVICE_PORT || '8010'
  if (!/^\d{1,5}$/.test(port)) return new Response(null, { status: 503 })
  try {
    const response = await fetch('http://127.0.0.1:' + port + '/predict', {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        description, direction: body.type, allow_gemini: allow,
        scope: allow ? createHash('sha256').update(user.id).digest('hex') : undefined
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(allow ? 10000 : 3000)
    })
    if (!response.ok) return new Response(null, { status: 503 })
    const result = await response.json()
    return Response.json({
      category: result.category, source: result.source, confidence: result.confidence,
      recurring: result.recurring, salary: result.salary, geminiAvailable: result.gemini_available,
      geminiStatus: result.gemini_status
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return new Response(null, { status: 503 })
  }
}
