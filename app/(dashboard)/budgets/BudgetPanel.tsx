'use client'

import { useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil, Plus, X } from 'lucide-react'
import { changeBudget } from '@/app/actions/budgets'
import { progress, type Budget, type Category } from '@/lib/budgets'

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 })
const money = (paise: number) => currency.format(paise / 100)
const primary = 'flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-white font-semibold disabled:opacity-50'

export default function BudgetPanel({ month, categories, budgets, spending }: {
  month: string
  categories: Category[]
  budgets: Budget[]
  spending: Record<number, number>
}) {
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const [editing, setEditing] = useState<Budget | null>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const label = new Date(month + '-01').toLocaleDateString('en-IN', { timeZone: 'UTC', month: 'long', year: 'numeric' })
  const available = categories.filter(c => !budgets.some(b => b.category_id === c.id))
  const cards = budgets.map(budget => {
    const spent = spending[budget.category_id] ?? 0
    return { budget, spent, category: categories.find(c => c.id === budget.category_id), ...progress(budget.amount, spent) }
  })
  const allocated = cards.reduce((sum, c) => sum + c.limit, 0)
  const spentTotal = cards.reduce((sum, c) => sum + c.spent, 0)
  const over = cards.filter(c => c.isOver).length

  function open(row: Budget | null) {
    setError('')
    setEditing(row)
    dialog.current?.querySelector('form')?.reset()
    dialog.current?.showModal()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const remove = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'delete'
    if (pending || (remove && !window.confirm('Delete this monthly budget? Your transactions will stay unchanged.'))) return
    setPending(true)
    try {
      const result = await changeBudget(month, editing?.id ?? null, remove ? 'delete' : new FormData(event.currentTarget))
      if (result) setError(result)
      else dialog.current?.close()
    } catch {
      setError('Connection interrupted. Refresh before retrying.')
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="max-w-5xl mx-auto space-y-6 text-navy">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <h1 className="text-3xl font-bold">{label} budgets</h1>
        <div className="flex flex-wrap gap-3">
          <input type="month" aria-label="Budget month" value={month} className="rounded-xl border border-cream-border px-3"
            onChange={e => { if (e.target.value) router.push('/budgets?month=' + e.target.value) }} />
          <button className={primary} disabled={!available.length} onClick={() => open(null)}>
            <Plus size={18} /> New budget
          </button>
        </div>
      </div>
      {!cards.length ? (
        <div className="rounded-2xl bg-white border border-cream-border p-10 text-center">
          <h2 className="font-bold text-xl">No budgets for {label}</h2>
          <p className="mt-2 text-gray-600">Set a category limit to track how much you have left.</p>
        </div>
      ) : (
        <div className="flex flex-wrap gap-6 justify-between rounded-2xl bg-navy p-6 text-white">
          <div><p className="text-sm text-navy-muted">Spent in budgeted categories</p>
            <p className="mt-1 text-2xl font-bold">{money(spentTotal)} of {money(allocated)}</p></div>
          <div><p className="text-sm text-navy-muted">{spentTotal > allocated ? 'Over total limit' : 'Remaining'}</p>
            <p className="mt-1 text-2xl font-bold">{money(Math.abs(allocated - spentTotal))}</p></div>
          <p className="self-center font-semibold">{over ? over + (over === 1 ? ' category' : ' categories') + ' over budget' : 'All within budget'}</p>
        </div>
      )}
      <div className="grid xl:grid-cols-2 gap-6">
        {cards.map(({ budget, category, spent, limit, remaining, percentage, isOver }) => (
          <article key={budget.id} className={'bg-white rounded-2xl p-6 shadow-sm border ' + (isOver ? 'border-red-300' : 'border-cream-border')}>
            <div className="flex items-center gap-3 mb-6">
              <span className="p-3 rounded-xl text-xl bg-cream" aria-hidden>{category?.icon || '₹'}</span>
              <h2 className="font-bold text-lg flex-1">{category?.name ?? 'Uncategorized'}</h2>
              <button onClick={() => open(budget)} className="text-gray-500 hover:text-brand p-2" aria-label={'Edit ' + category?.name}>
                <Pencil size={18} />
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p><strong className="text-xl">{money(spent)}</strong> / {money(limit)}</p>
              <span className="text-sm font-semibold">{percentage}% used</span>
            </div>
            <div className="my-3 rounded-full bg-cream overflow-hidden">
              <div className="h-2 rounded-full" style={{ width: Math.min(percentage, 100) + '%',
                backgroundColor: isOver ? '#dc2626' : percentage >= 85 ? '#d97706' : '#15803d' }} />
            </div>
            <p className={isOver ? 'text-red-700 font-bold' : 'text-gray-600'}>
              {money(Math.abs(remaining))} {isOver ? 'over budget' : 'left'}
            </p>
          </article>
        ))}
      </div>
      <dialog ref={dialog} aria-labelledby="budget-heading" onCancel={e => { if (pending) e.preventDefault() }}
        className="m-auto p-6 rounded-2xl w-full max-w-md backdrop:bg-navy/40 text-navy">
        <form key={editing?.id ?? 'new'} onSubmit={submit}>
          <fieldset disabled={pending} className="space-y-5">
            <div className="flex justify-between">
              <h2 className="font-bold text-xl" id="budget-heading">{editing ? 'Edit' : 'New'} budget · {label}</h2>
              <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
            </div>
            <label className="block">Category
              <select required name="category" className="block w-full mt-2 border p-3 rounded-xl" defaultValue={editing?.category_id ?? ''}>
                <option value="">Choose a category</option>
                {categories.filter(c => c.id === editing?.category_id || available.includes(c)).map(c =>
                  <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className="block">Monthly limit (₹)
              <input required name="amount" type="number" min="0.01" max="9999999999.99" step="0.01"
                defaultValue={editing?.amount} className="block w-full mt-2 border p-3 rounded-xl" />
            </label>
            {error && <p role="alert" className="text-red-700">{error}</p>}
            <div className="flex justify-between">
              <button className={primary}>{pending ? 'Working…' : 'Save budget'}</button>
              {editing && <button value="delete" formNoValidate className="text-red-700">Delete</button>}
            </div>
          </fieldset>
        </form>
      </dialog>
    </section>
  )
}
