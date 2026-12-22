// Loopback-only fixture. No requests or credentials go to a hosted project.
import { createServer } from 'node:http'

const user = { id: '00000000-0000-4000-8000-000000000001', email: 'demo@example.test', user_metadata: {} }
const category = { id: 1, name: 'Food', icon: '🍔', color: '#E8593C' }
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url')
const token = [
  encode({ alg: 'HS256' }),
  encode({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 }),
  encode('fixture')
].join('.')
let transactions = []

createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost')
  function send(value, code = 200) {
    res.writeHead(code, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(value))
  }

  if (pathname === '/auth/v1/signup') return send(user)
  if (pathname === '/auth/v1/token') {
    transactions = []
    return send({ access_token: token, refresh_token: 'fixture', expires_in: 3600, token_type: 'bearer', user })
  }
  if (req.headers.authorization !== 'Bearer ' + token) return send({}, 401)
  if (pathname === '/auth/v1/user') return send(user)
  if (pathname === '/auth/v1/logout') return send(null, 204)
  if (pathname === '/rest/v1/categories') return send([category, {id: 6, name: 'Health'}, {id: 3, name: 'Shopping'}, {id: 8, name: 'Groceries'},
    {id: 13, name: 'Income / Allowance'}, {id: 14, name: 'Rewards'}, {id: 15, name: 'Refunds'}, {id: 16, name: 'Investments'}])
  if (pathname === '/rest/v1/profiles') return send([{ full_name: 'Demo User' }])
  const owner = 'eq.' + user.id
  if (req.method !== 'POST' && searchParams.get('user_id') !== owner) return send({}, 403)
  if (pathname === '/rest/v1/payment_sources') return send([])
  if (pathname === '/rest/v1/budgets') {
    return send([{ id: 1, category_id: 1, categories: category, amount: 100 }])
  }
  if (pathname !== '/rest/v1/transactions') return send({}, 404)

  const id = '00000000-0000-4000-8000-000000000002'
  if (req.method === 'GET') {
    const rows = transactions.filter(row => searchParams.getAll('date').every(value =>
      value.startsWith('gte.') ? row.date >= value.slice(4) : row.date <= value.slice(4)))
    if (searchParams.has('id')) return send(rows[0] ?? {})
    return send(rows.slice(Number(searchParams.get('offset')) || 0, (Number(searchParams.get('offset')) || 0) + (Number(searchParams.get('limit')) || rows.length)))
  }
  if (req.method !== 'POST' && searchParams.get('id') !== 'eq.' + id) return send({}, 404)
  if (req.method === 'DELETE') transactions = []
  else {
    let body = ''
    for await (const chunk of req) body += chunk
    const entry = JSON.parse(body)
    if (req.method === 'POST' && Array.isArray(entry)) {
      if (entry.some(row => row.user_id !== user.id || 'raw_description' in row)) return send({}, 403)
      if (entry.some(row => transactions.some(saved => saved.id === row.id))) return send({code:'23505'}, 409)
      transactions.push(...entry.map(row => ({ ...row, amount:Number(row.amount),
        categories:row.category_id === 1 ? category : null })))
      return send(null, 201)
    }
    if (req.method === 'POST' && entry.user_id !== user.id) return send({}, 403)
    transactions = [{ ...entry, id, amount: Number(entry.amount), categories: entry.category_id === 1 ? category : null }]
  }
  send({ id })
}).listen(4067, '127.0.0.1')
