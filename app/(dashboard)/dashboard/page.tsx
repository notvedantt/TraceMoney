import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronLeft, ChevronRight, Lightbulb, Plus } from 'lucide-react'
import { monthlyEntries } from '@/lib/monthly'
import { monthlyTotals, period, progress, validMonth } from '@/lib/budgets'
import { categoryBreakdown, money, savings, shiftMonth, spendingTip } from '@/lib/dashboard'
import { indiaDate } from '@/lib/ledger'
import { createClient } from '@/lib/supabase/server'

const card = 'min-w-0 rounded-2xl border border-cream-border bg-white p-5 shadow-sm'
const title = 'font-bold text-lg'
const action = 'text-sm font-semibold text-brand hover:underline'
const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })

export default async function DashboardPage({ searchParams }: {
  searchParams: Promise<{ month?: string }>
}) {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) redirect('/login')

  const today = indiaDate()
  const current = today.slice(0, 7)
  const requested = (await searchParams).month
  const month = validMonth(requested) && requested <= current ? requested : current
  const { start, through } = period(month, today)
  const label = new Date(start).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })

  const [entries, { data: recent }, { data: budgets }, { data: profile }] = await Promise.all([
    monthlyEntries(client, user.id, month, today),
    client.from('transactions').select('id,amount,type,merchant,date,categories(name,icon)')
      .eq('user_id', user.id).gte('date', start).lte('date', through)
      .order('date', { ascending: false }).order('created_at', { ascending: false })
      .limit(8).throwOnError()
      .overrideTypes<Array<{ categories: { name: string; icon: string | null } | null }>>(),
    client.from('budgets').select('id,amount,category_id,categories(name)')
      .eq('user_id', user.id).eq('month', start).throwOnError()
      .overrideTypes<Array<{ categories: { name: string } | null }>>(),
    client.from('profiles').select('full_name').eq('id', user.id).maybeSingle()
  ])

  const firstName = profile?.full_name?.trim().split(/\s+/)[0]
  const { income, expenses, byCategory } = monthlyTotals(entries)
  const { net, rate } = savings(income, expenses)
  const groups = categoryBreakdown(entries)
  const limits = budgets.map(b => ({
    id: b.id, name: b.categories?.name ?? 'Uncategorized',
    ...progress(b.amount, byCategory[b.category_id] ?? 0)
  })).sort((a, b) => a.remaining - b.remaining)
  const tip = spendingTip(limits, expenses, income, groups[0])
  const tipLink = tip.route === 'transactions' ? '/transactions?add=1' : '/' + tip.route + '?month=' + month
  const stats = [
    ['Total spent', money(expenses), 'Expenses'],
    ['Total income', money(income), 'Credits'],
    [net < 0 ? 'Shortfall' : 'Net savings', money(Math.abs(net)), net < 0 ? 'Expenses above income' : 'Income less expenses'],
    ['Savings rate', rate === null ? '—' : rate + '%', income ? 'Of recorded income' : 'No income recorded']
  ]
  let offset = 0
  const stops = groups.map(group => {
    const start = offset
    offset += group.amount / expenses * 100
    return group.color + ' ' + start + '% ' + offset + '%'
  })

  return (
    <div className="space-y-6 text-navy tabular-nums">
      <div className="flex flex-wrap gap-4 justify-between items-center">
        <h1 className="text-3xl font-bold break-words min-w-0">{firstName ? 'Hello, ' + firstName : 'Welcome back'}</h1>
        <nav aria-label="Dashboard month" className="flex items-center gap-2 rounded-xl border border-cream-border bg-white">
          <Link className="p-3" aria-label="Previous month" href={'/dashboard?month=' + shiftMonth(month, -1)}><ChevronLeft size={18} /></Link>
          <span className="font-semibold text-sm">{label}</span>
          {month < current ? (
            <Link className="p-3" aria-label="Next month" href={'/dashboard?month=' + shiftMonth(month, 1)}><ChevronRight size={18} /></Link>
          ) : <ChevronRight className="m-3 text-gray-300" size={18} aria-hidden />}
        </nav>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(([heading, amount, caption]) => (
          <section key={heading} className={card}>
            <h2 className="text-xs uppercase font-semibold text-slate-600 tracking-wider">{heading}</h2>
            <p className="my-2 font-bold text-2xl break-words">{amount}</p>
            <p className="text-sm text-slate-600">{caption}</p>
          </section>
        ))}
      </div>
      <div className="grid xl:grid-cols-5 gap-6">
        <div className="xl:col-span-3 space-y-6 min-w-0">
          <section className={card}>
            <div className="flex flex-wrap gap-2 justify-between items-center">
              <h2 className={title}>Spending by category</h2>
              <Link className={action} href={'/analytics?month=' + month}>Explore trends →</Link>
            </div>
            {expenses ? (
              <div className="flex flex-col lg:flex-row gap-6 items-center mt-6">
                <div aria-hidden className="rounded-full w-44 h-44 shrink-0 p-5" style={{ background: 'conic-gradient(' + stops.join(',') + ')' }}>
                  <div className="rounded-full bg-white h-full grid place-content-center text-center">
                    <span className="text-xs text-slate-600">Largest share</span>
                    <strong className="text-3xl">{Math.round(groups[0].amount / expenses * 100)}%</strong>
                  </div>
                </div>
                <ul className="w-full min-w-0 space-y-3 text-sm">
                  {groups.map(group => (
                    <li key={group.name} className="flex flex-wrap gap-2 items-center">
                      <span className="h-3 w-3 rounded-full" style={{ background: group.color }} />
                      <span className="flex-1">{group.name}</span>
                      <strong>{money(group.amount)}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            ) : <p className="mt-5 text-slate-600">No spending recorded for {label}.</p>}
          </section>
          <section className={card}>
            <div className="flex flex-wrap gap-2 justify-between items-center mb-3">
              <h2 className={title}>Recent transactions</h2>
              <Link className={action} href="/transactions">View all →</Link>
            </div>
            {!recent.length && <p className="text-slate-600">No transactions in {label}.</p>}
            {recent.map(txn => (
              <div key={txn.id} className="flex gap-3 items-center py-3 border-b border-cream-border last:border-0">
                <span aria-hidden className="hidden sm:block bg-cream rounded-xl p-3">{txn.categories?.icon || '₹'}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold truncate">{txn.merchant || 'Unnamed transaction'}</p>
                  <p className="text-sm text-slate-600">{txn.categories?.name || 'Uncategorized'} · {dateFormat.format(new Date(txn.date))}</p>
                </div>
                <strong className={txn.type === 'credit' ? 'text-green-700' : ''}>
                  {txn.type === 'credit' ? '+' : '−'}{money(Math.round(txn.amount * 100))}
                </strong>
              </div>
            ))}
          </section>
        </div>
        <div className="xl:col-span-2 space-y-6 min-w-0">
          <section className="rounded-2xl p-6 bg-navy text-white">
            <h2 className="flex items-center gap-2 text-lg font-bold"><Lightbulb size={20} />{tip.title}</h2>
            <p className="mt-3 text-blue-100">{tip.detail}</p>
            <Link href={tipLink} className="mt-4 inline-block text-sm font-semibold underline underline-offset-4">
              {tip.route === 'transactions' ? 'Add transaction' : tip.route === 'analytics' ? 'View analytics' : 'Manage budgets'}
            </Link>
          </section>
          <section className={card}>
            <div className="flex flex-wrap gap-2 justify-between items-center mb-5">
              <h2 className={title}>Budget progress</h2>
              <Link href={'/budgets?month=' + month} className={action}>Manage →</Link>
            </div>
            {!limits.length && <p className="text-slate-600">No limits set for {label}.</p>}
            {limits.map(b => (
              <div key={b.id} className="mb-5 last:mb-0">
                <div className="flex flex-wrap justify-between gap-2 font-semibold">
                  <span>{b.name}</span><span>{b.percentage}%</span>
                </div>
                <div className="my-2 rounded-full bg-cream overflow-hidden">
                  <div className="h-2 rounded-full" style={{ width: Math.min(100, b.percentage) + '%',
                    backgroundColor: b.isOver ? '#dc2626' : b.percentage >= 85 ? '#d97706' : '#15803d' }} />
                </div>
                <p className={b.isOver ? 'text-red-700 text-sm' : 'text-slate-600 text-sm'}>
                  {money(Math.abs(b.remaining))} {b.isOver ? 'over' : 'left'} · {money(b.limit)} limit
                </p>
              </div>
            ))}
          </section>
          <Link href="/transactions?add=1" className="flex items-center justify-center gap-2 rounded-xl bg-brand hover:bg-brand-hover p-3 text-white font-semibold">
            <Plus size={18} /> Add transaction
          </Link>
        </div>
      </div>
    </div>
  )
}
