'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { changeTransaction } from '@/app/actions/transactions'
import { localDecision, explanation, unavailableCategory } from '@/lib/shop-category'
import { indiaDate, previousCategory, type Transaction } from '@/lib/ledger'

type Option = { id: number; name: string }
const field = 'block mt-1 w-full rounded-xl border border-cream-border bg-white p-3 font-normal focus:ring-2 focus:ring-brand'

export default function TransactionEditor({ ledger, row, categories, sources, close }: {
  ledger: Transaction[]
  row: Transaction | null
  categories: Option[]
  sources: Option[]
  close: (changed: boolean) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [merchant, setMerchant] = useState(row?.merchant ?? '')
  const [note, setNote] = useState(row?.note ?? '')
  const [type, setType] = useState(row?.type ?? 'debit')
  const [category, setCategory] = useState(String(row?.category_id ?? ''))
  const [automatic, setAutomatic] = useState(row?.ai_categorised ?? false)
  const [checking, setChecking] = useState(false)
  const [hint, setHint] = useState('')
  const [external, setExternal] = useState(false)
  const [choice, setChoice] = useState<Option | null>(null)

  function clearSuggestion() {
    setChoice(null)
    setHint('')
    setExternal(false)
  }

  function changeInput() {
    clearSuggestion()
    if (automatic) setCategory('')
    setAutomatic(false)
  }

  async function suggest(allowGemini = false) {
    clearSuggestion()
    const prior = previousCategory(ledger, merchant, type, row?.id)
    const decision = localDecision(merchant, type, note, categories.find(c => c.id === prior)?.name)
    if (decision) {
      const match = categories.find(c => c.name === decision.category)
      setHint(decision.category && !match ? unavailableCategory : explanation[decision.source])
      setChoice(match ?? null)
      return
    }
    setChecking(true)
    try {
      const response = await fetch('/api/categorise', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ merchant, type, allowGemini })
      })
      if (!response.ok) throw new Error()
      const result = await response.json()
      const match = categories.find(c => c.name === result.category)
      const signal = result.recurring ? ' Possible recurring payment.' : result.salary ? ' Possible salary payment.' : ''
      setExternal(result.geminiAvailable === true)
      if (match) {
        setChoice(match)
        const source = result.source === 'model' ? 'Model score ' + result.confidence.toFixed(2)
          : result.source === 'gemini' ? 'Gemini suggestion' : 'Merchant rule'
        setHint(source + '.' + signal)
      } else {
        setHint(result.category ? unavailableCategory : 'No reliable suggestion. Choose a category manually.' + signal)
      }
    } catch {
      setHint('Suggestions unavailable. You can still choose a category and save.')
    } finally {
      setChecking(false)
    }
  }

  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const remove = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'delete'
    if (checking || busy || (remove && !window.confirm('Delete this transaction permanently?'))) return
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
        <fieldset disabled={busy || checking} className="space-y-4 text-sm font-semibold">
          <div className="flex justify-between items-center">
            <h2 id="entry-title" className="text-xl font-bold">{row ? 'Edit' : 'Add'} transaction</h2>
            <button type="button" aria-label="Close" onClick={() => close(false)}><X /></button>
          </div>
          <label className="block">Merchant or payer
            <input className={field} name="merchant" required maxLength={160} value={merchant} onChange={e => { changeInput(); setMerchant(e.target.value) }} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>Amount (₹)
              <input className={field} name="amount" type="number" step="0.01" min="0.01" max="9999999999.99" required defaultValue={row?.amount} />
            </label>
            <label>Type
              <select name="type" className={field} value={type} onChange={e => {
                changeInput()
                setType(e.target.value === 'credit' ? 'credit' : 'debit')
              }}>
                <option value="debit">Expense</option><option value="credit">Income</option>
              </select>
            </label>
          </div>
          <label className="block">Date
            <input type="date" name="date" required className={field} defaultValue={row?.date ?? indiaDate()} />
          </label>
          <label className="block">Category
            <select name="category" className={field} value={category}
              onChange={e => { setCategory(e.target.value); setAutomatic(false); clearSuggestion() }}>
              <option value="">Uncategorized</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <input type="hidden" name="suggested" value={automatic ? 'yes' : 'no'} />
          <div className="rounded-xl bg-brand-light p-3 space-y-2">
            <button type="button" className="text-brand disabled:opacity-50" disabled={!merchant.trim()}
              onClick={() => suggest()}>{checking ? 'Checking…' : 'Suggest category'}</button>
            <p role="status" className="font-normal empty:hidden">{hint}</p>
            {choice && <button type="button" className="rounded-lg bg-brand text-white px-3 py-2"
              onClick={() => { setCategory(String(choice.id)); setAutomatic(true); clearSuggestion() }}>
              Use {choice.name}
            </button>}
            {external && <button type="button" className="text-brand" onClick={() => suggest(true)}>
              Send merchant name to Gemini for a suggestion
            </button>}
          </div>
          <label className="block">Source
            <select name="source" className={field} defaultValue={row?.payment_source_id ?? ''}>
              <option value="">Unspecified</option>
              {sources.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="block"><input name="recurring" type="checkbox" defaultChecked={row?.is_recurring} /> Recurring payment</label>
          <label className="block">Notes
            <textarea className={field} name="note" maxLength={1000} value={note} onChange={e => { changeInput(); setNote(e.target.value) }} />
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
