'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { changeTransaction } from '@/app/actions/transactions'
import { indiaDate, type Transaction } from '@/lib/ledger'

type Option = { id: number; name: string }
const field = 'block mt-1 w-full rounded-xl border border-cream-border bg-white p-3 font-normal focus:ring-2 focus:ring-brand'

export default function TransactionEditor({ row, categories, sources, close }: {
  row: Transaction | null
  categories: Option[]
  sources: Option[]
  close: (changed: boolean) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const remove = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'delete'
    if (busy || (remove && !window.confirm('Delete this transaction permanently?'))) return
    const form = remove ? 'delete' : new FormData(event.currentTarget)
    setBusy(true)
    try {
      const message = await changeTransaction(row?.id ?? null, form)
      if (message) setError(message)
      else close(true)
    } catch {
      setError('Connection interrupted. Refresh before retrying to avoid duplicates.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="entry-title" className="m-auto w-full max-w-lg rounded-2xl text-navy backdrop:bg-navy/40"
      onCancel={e => { e.preventDefault(); if (!busy) close(false) }}>
      <form onSubmit={submit} className="p-6">
        <fieldset disabled={busy} className="space-y-4 text-sm font-semibold">
          <div className="flex justify-between items-center">
            <h2 id="entry-title" className="text-xl font-bold">{row ? 'Edit' : 'Add'} transaction</h2>
            <button type="button" aria-label="Close" onClick={() => close(false)}><X /></button>
          </div>
          <label className="block">Merchant or payer
            <input className={field} name="merchant" required maxLength={160} defaultValue={row?.merchant ?? ''} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>Amount (₹)
              <input className={field} name="amount" type="number" step="0.01" min="0.01" max="9999999999.99" required defaultValue={row?.amount} />
            </label>
            <label>Type
              <select name="type" className={field} defaultValue={row?.type ?? 'debit'}>
                <option value="debit">Expense</option><option value="credit">Income</option>
              </select>
            </label>
          </div>
          <label className="block">Date
            <input type="date" name="date" required className={field} defaultValue={row?.date ?? indiaDate()} />
          </label>
          <label className="block">Category
            <select name="category" className={field} defaultValue={row?.category_id ?? ''}>
              <option value="">Uncategorized</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="block">Source
            <select name="source" className={field} defaultValue={row?.payment_source_id ?? ''}>
              <option value="">Unspecified</option>
              {sources.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="block"><input name="recurring" type="checkbox" defaultChecked={row?.is_recurring} /> Recurring payment</label>
          <label className="block">Notes
            <textarea className={field} name="note" maxLength={1000} defaultValue={row?.note ?? ''} />
          </label>
          {row?.raw_description && <p className="break-words text-gray-500">Original description · {row.raw_description}</p>}
          {error && <p role="alert" className="text-red-700">{error}</p>}
          <div className="flex gap-4">
            <button className="flex-1 rounded-xl bg-brand p-3 text-white">{busy ? 'Working…' : 'Save transaction'}</button>
            {row && <button value="delete" formNoValidate className="text-red-700">Delete</button>}
          </div>
        </fieldset>
      </form>
    </dialog>
  )
}
