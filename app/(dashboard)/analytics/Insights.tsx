'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { spendingReport } from '@/lib/analytics'

const card = 'min-w-0 rounded-2xl border border-cream-border bg-white p-5 lg:p-6 shadow-sm'
const heading = 'font-bold text-lg'
const muted = 'text-sm text-slate-600'
const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 })
const money = (paise: number) => currency.format(paise / 100)
const label = (key: string, short = false) => new Date(key + '-01').toLocaleDateString('en-IN', {
  month: short ? 'short' : 'long', year: short ? undefined : 'numeric', timeZone: 'UTC'
})

export default function Insights({ report, month, current }: {
  report: ReturnType<typeof spendingReport>
  month: string
  current: string
}) {
  const router = useRouter()
  const { spent, prior, trend, daily, partial, cutoff, categories, recurring } = report
  const [day, setDay] = useState(daily.indexOf(Math.max(...daily)))
  const peak = Math.max(...daily, 1)
  const maxMonth = Math.max(...trend.map(t => t.amount), 1)
  const maxCategory = Math.max(...categories.map(c => Math.max(c.amount, c.prior)), 1)
  const previous = label(trend[4].month, true)
  const difference = spent - prior
  const previousEnd = new Date(month + '-01')
  previousEnd.setUTCDate(0)
  const comparison = partial && cutoff < previousEnd.getUTCDate() ? 'First ' + cutoff + (cutoff === 1 ? ' day' : ' days') : 'Full month'
  const recurringTotal = recurring.reduce((sum, item) => sum + item.amount, 0)

  return (
    <div className="space-y-5 text-navy tabular-nums">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">Spending insights</h1>
        <input type="month" aria-label="Report month" value={month} max={current}
          className="bg-white rounded-xl px-4 py-2 border border-cream-border font-medium"
          onChange={e => {
            const value = e.target.value
            if (value && value <= current) router.push('/analytics?month=' + value)
          }} />
      </div>
      <div className="grid gap-5 xl:grid-cols-5">
        <section className="xl:col-span-2 rounded-2xl bg-navy text-white p-6 flex flex-col justify-between gap-5">
          <div>
            <p className="text-sm text-blue-100">{label(month)} {partial && '· through day ' + cutoff}</p>
            <h2 className="text-3xl font-bold mt-2 break-words">{money(spent)}</h2>
            <p className="mt-1 text-sm text-blue-100">{report.count ? report.count + (report.count === 1 ? ' expense' : ' expenses') : 'No expenses recorded this month'}</p>
          </div>
          <div className="border-t border-white/20 pt-4">
            <p className="font-semibold">{!prior ? 'No previous spending recorded' : !difference ? 'Spending unchanged' :
              money(Math.abs(difference)) + (difference > 0 ? ' more' : ' less') + ' than ' + previous}</p>
            <p className="text-sm text-blue-100 mt-1">{comparison} of {previous} · {money(prior)}</p>
          </div>
        </section>
        <section className={card + ' xl:col-span-3'}>
          <h2 className={heading}>Six-month trend</h2>
          <p className={muted}>Select a month to explore its spending.</p>
          <div className="space-y-1 mt-4">
            {trend.map(t => (
              <Link key={t.month} href={'/analytics?month=' + t.month} aria-label={label(t.month) + ' ' + money(t.amount)}
                aria-current={t.month === month ? 'page' : undefined}
                className="flex gap-3 items-center text-sm hover:text-brand py-1">
                <span className="w-10">{label(t.month, true)}</span>
                <span className="flex-1 rounded-full bg-cream">
                  <span className={'block rounded-full h-3 ' + (t.month === month ? 'bg-brand' : 'bg-blue-200')}
                    style={{ width: t.amount / maxMonth * 100 + '%' }} />
                </span>
                <strong>{money(t.amount)}</strong>
              </Link>
            ))}
          </div>
        </section>
        <section className={card + ' xl:col-span-3'}>
          <h2 className={heading}>Category trends</h2>
          <p className={muted}>Select a category for its top merchants.</p>
          <div className="flex gap-4 text-xs mt-4">
            <span><span className="inline-block w-2 h-2 rounded-full bg-brand" /> {label(month, true)}</span><span><span className="inline-block w-2 h-2 rounded-full bg-slate-400" /> {previous} · {comparison}</span>
          </div>
          {!categories.length && <p className="mt-5">No expenses in either period.</p>}
          {categories.map(c => (
            <details key={c.name} className="border-b border-cream-border py-4 last:border-0">
              <summary className="cursor-pointer text-sm font-semibold">
                {c.name}
                <span className="grid grid-cols-[1fr_7rem] gap-2 items-center text-right mt-2">
                  <span className="flex-1 h-2 bg-brand-light rounded-full">
                    <span className="block bg-brand h-full rounded-full" style={{ width: c.amount / maxCategory * 100 + '%' }} />
                  </span>{money(c.amount)}
                </span>
                <span className="grid grid-cols-[1fr_7rem] gap-2 items-center text-right mt-1 text-slate-600 font-normal">
                  <span className="flex-1 h-2 bg-cream rounded-full">
                    <span className="block bg-slate-400 h-full rounded-full" style={{ width: c.prior / maxCategory * 100 + '%' }} />
                  </span>{money(c.prior)}
                </span>
              </summary>
              <div className="bg-cream p-3 mt-3 rounded-xl space-y-2 text-sm">
                {c.merchants.length === 0 && <p>No spending this month.</p>}
                {c.merchants.map(m => <p key={m.name} className="flex justify-between gap-3">
                  <span className="break-words min-w-0">{m.name}</span>{money(m.amount)}
                </p>)}
              </div>
            </details>
          ))}
        </section>
        <div className="space-y-5 xl:col-span-2 min-w-0">
          <section className={card}>
            <h2 className={heading}>Daily spending</h2>
            <p className={muted}>Darker days mean higher spending.</p>
            <div className="grid grid-cols-7 gap-1.5 text-center mt-5 text-xs">
              {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => <span key={d}>{d}</span>)}
              {daily.map((amount, i) => {
                const intensity = Math.ceil(amount / peak * 4)
                const color = ['bg-cream','bg-blue-100','bg-blue-300','bg-blue-600 text-white','bg-navy text-white'][intensity]
                return <button key={i} disabled={i >= cutoff} aria-pressed={day === i}
                  aria-label={label(month, true) + ' ' + (i + 1) + (i >= cutoff ? ' upcoming' : ' ' + money(amount))}
                  style={{ gridColumnStart: i === 0 ? new Date(month + '-01').getUTCDay() + 1 : undefined }}
                  onClick={() => setDay(i)}
                  className={color + ' rounded-lg h-9 disabled:opacity-30 aria-pressed:ring-2 ring-brand ring-offset-1'}>{i + 1}</button>
              })}
            </div>
            <p className="text-sm font-semibold mt-5" aria-live="polite">{day + 1} {label(month)} · {money(daily[day])}</p>
          </section>
          <section className={card}>
            <h2 className={heading}>Recurring expenses</h2>
            <p className={muted}>Payments marked recurring this month</p>
            <p className="text-2xl font-bold mt-3">{money(recurringTotal)}</p>
            {!recurring.length && <p className="mt-4 text-sm">No recurring expenses recorded.</p>}
            {recurring.map(item => <div key={item.name} className="flex justify-between gap-3 mt-3 text-sm">
              <span className="min-w-0 break-words">{item.name}</span><strong>{money(item.amount)}</strong>
            </div>)}
          </section>
        </div>
      </div>
    </div>
  )
}
