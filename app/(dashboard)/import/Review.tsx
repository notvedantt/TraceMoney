'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Draft } from '@/lib/imports'
import type { History } from '@/lib/import-history'
import { counts, checkedEntry, matchKey } from '@/lib/import-batch'
import { suggestCategory } from '@/lib/categorise'
import GeminiAssist from '@/components/GeminiAssist'
import { previousCategory } from '@/lib/ledger'
import { money } from '@/lib/money'
import { saveImport } from '@/app/actions/import'

type Option = { id: number; name: string }
export type Options = {
  owner: string
  categories: Option[]
  sources: (Option & { last_four: string | null })[]
  history: History[]
}
type Item = Draft & { id: string; category: string; suggested: boolean; include?: boolean; hint: string }
const field = 'mt-1 block p-2.5 w-full rounded-lg font-normal bg-white border border-slate-300 text-navy focus:ring-2 focus:ring-brand'
const pageSize = 10

export default function Review({ rows, history, lastFour, categories, sources, owner, cancel, finish }:
  Options & { rows: Draft[]; lastFour: string; cancel: () => void; finish: (n: number) => void }) {
  const router = useRouter()
  const [source,setSource] = useState(() => {
    const matches = sources.filter(s => lastFour && s.last_four === lastFour)
    return matches.length === 1 ? String(matches[0].id) : ''
  })
  const [items,setItems] = useState<Item[]>(() => rows.map(row => ({
    ...row, id:crypto.randomUUID(), category:'', suggested:false, hint:''
  })))
  const [page,setPage] = useState(0)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [assist,setAssist] = useState(false)
  const [progress,setProgress] = useState('')
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  const known = useMemo(() => counts(history), [history])
  const seen = new Set<string>()
  const reviewed = items.map((row, index) => {
    const key = matchKey(row)
    const existing = known.get(key) ?? 0
    const valid = Boolean(checkedEntry({ ...row, source }))
    // A second visit on the same day is distinct when the bank supplies different times.
    const fileKey = JSON.stringify([key, row.time])
    const duplicate = valid && (existing > 0 || seen.has(fileKey))
    const selected = row.include ?? !duplicate
    if (valid) seen.add(fileKey)
    return { row, index, existing, valid, duplicate, selected }
  })
  const selected = reviewed.filter(r => r.selected)
  const issues = selected.filter(r => !r.valid)
  const duplicates = reviewed.filter(r => r.duplicate).length
  const differences = reviewed.filter(({row}) => row.valueDate && row.date !== row.valueDate)
  const total = (type:string) => money(selected.reduce((sum,{row}) =>
    row.type === type && /^\d{1,10}(\.\d{1,2})?$/.test(row.amount)
      ? sum + Math.round(Number(row.amount)*100) : sum, 0))
  const start = page * pageSize
  const visible = reviewed.slice(start,start+pageSize)
  const pending = visible.filter(r => r.selected && r.valid && !r.row.category)

  function jumpTo(index:number) {
    setPage(Math.floor(index/pageSize))
    requestAnimationFrame(() => {
      const card = document.getElementById('row-' + index)
      card?.scrollIntoView({ block:'center' })
      card?.querySelector('input')?.focus({ preventScroll:true })
    })
  }

  function skipIncomplete() {
    const skip = new Set(issues.map(item => item.index))
    setItems(old => old.map((item,i) => skip.has(i) ? { ...item, include:false } : item))
    setError('')
  }

  function change(index:number, patch:Partial<Item>) {
    setError('')
    setItems(old => old.map((item,i) => {
      if (i !== index) return item
      const include = item.include === false ? false : undefined
      if ('merchant' in patch || 'type' in patch || 'paymentNote' in patch) {
        return { ...item, ...patch, category:item.suggested ? '' : item.category, suggested:false, hint:'', include }
      }
      return { ...item, ...patch, include:'date' in patch || 'amount' in patch ? include
        : 'include' in patch ? patch.include : item.include }
    }))
  }

  async function suggest(targets: {row:Item; index:number}[]) {
    if (busy || !targets.length) return
    const controller = new AbortController()
    request.current = controller
    let useGemini = assist
    setBusy(true)
    try {
      for (const [position, {row,index}] of targets.entries()) {
        setProgress('Checking ' + (position+1) + ' of ' + targets.length)
        const prior = previousCategory(history, row.merchant, row.type)
        const result = await suggestCategory(row.merchant, row.type, row.paymentNote ?? '',
          prior, categories, useGemini, controller.signal)
        if (controller.signal.aborted) break
        if (result.pauseGemini) useGemini = false
        const hint = assist && !useGemini && !result.pauseGemini && !result.choice
          ? 'Gemini paused for this batch. Choose manually.' : result.hint
        change(index, result.choice ? {category:String(result.choice.id), suggested:true, hint} : {hint})
      }
    } finally {
      request.current = null
      setProgress('')
      setBusy(false)
    }
  }

  async function save() {
    if (busy || !selected.length || issues.length) return
    setBusy(true)
    setError('')
    try {
      const message = await saveImport(owner,selected.map(({ row,existing }) => ({
        id:row.id, merchant:row.merchant, amount:row.amount, date:row.date, type:row.type,
        time:row.time, category:row.category, suggested:row.suggested, source, existing
      })))
      if (message) setError(message)
      else {
        finish(selected.length)
        router.refresh()
      }
    } catch {
      setError('Connection interrupted. Check Transactions before retrying.')
    } finally {
      setBusy(false)
    }
  }

  return <fieldset disabled={busy} className="min-w-0 text-navy space-y-5 max-w-5xl mx-auto text-sm">
    {progress && <legend className="sticky top-2 z-10 rounded-lg bg-navy p-3 text-white">
      <span role="status">{progress}</span>
      <button type="button" className="ml-4 underline" onClick={() => request.current?.abort()}>Stop suggestions</button>
    </legend>}
    <div className="flex flex-wrap justify-between items-center gap-3">
      <h1 className="text-2xl font-bold">Review transactions</h1>
      <button className="font-semibold text-brand" onClick={cancel}>Discard preview</button>
    </div>
    <p>Check dates, amounts and merchant names. Remove private identifiers. Review suggestions before importing.</p>
    <div className="flex flex-wrap items-center gap-x-8 gap-y-4 bg-white p-5 border border-cream-border rounded-2xl">
      <div>Selected<strong className="block text-lg">{selected.length} of {rows.length}</strong></div>
      <div>Expenses<strong className="block text-lg">{total('debit')}</strong></div>
      <div>Income<strong className="block text-lg text-emerald-700">{total('credit')}</strong></div>
      <label className="min-w-0 grow font-medium">Payment source for all rows {lastFour && '(••' + lastFour + ')'}
        <select className={field} value={source} onChange={e => setSource(e.target.value)}>
          <option value="">Unspecified</option>
          {sources.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
    </div>
    {differences.length > 0 && <p className="rounded-xl bg-blue-50 text-navy p-3">
      {differences.length} {differences.length === 1 ? 'row has' : 'rows have'} a different bank value date. The ledger uses the transaction date.{' '}
      <button className="font-semibold text-brand" onClick={() => jumpTo(differences.find(r => r.index >= start+pageSize)?.index ?? differences[0].index)}>
        Show a difference
      </button>
    </p>}
    {issues.length > 0 && rows.length > 1 && <div className="rounded-xl bg-amber-50 p-4 flex flex-wrap gap-3 items-center">
      <span>{issues.length} incomplete. Private identifiers may leave a name blank.</span>
      <button className="font-semibold text-brand" onClick={() => jumpTo(issues[0].index)}>Review first incomplete row</button>
      <button className="font-semibold text-brand" onClick={skipIncomplete}>Uncheck incomplete rows</button>
    </div>}
    {duplicates > 0 && <p className="rounded-xl bg-amber-100 text-amber-950 p-3">
      Possible duplicates ({duplicates}) start unchecked. Select a match only if it is a separate payment.
    </p>}
    <div className="bg-brand-light rounded-xl p-4 space-y-3">
      <GeminiAssist enabled={assist} onChange={setAssist} preview />
      {rows.length > 1 && <button type="button" className="font-semibold text-brand disabled:opacity-50"
        disabled={!pending.length} onClick={() => suggest(pending)}>
        Suggest for uncategorized rows on this page ({pending.length})
      </button>}
    </div>
    {visible.map(({row,index,selected,duplicate,valid,existing}) =>
      <div id={'row-' + index} key={row.id} className="bg-white rounded-xl shadow-sm border border-cream-border p-4 space-y-3">
        <div className="flex gap-3 flex-wrap items-center font-semibold">
          <label className="inline-flex gap-2 items-center">
            <input type="checkbox" className="w-4 h-4 accent-brand" checked={selected}
              onChange={e => change(index,{include:e.target.checked})} /> Include row {index+1}
          </label>
          {row.time && <span className="font-normal text-slate-600">{row.time} IST</span>}
          {row.valueDate && row.valueDate !== row.date && <span className="font-normal text-slate-600">Bank value date {row.valueDate}</span>}
          {duplicate && <span className="text-amber-800">{existing ? 'Matches ledger' : 'Repeated in this file'}</span>}
          {!valid && <span className="text-red-700">Check missing or invalid fields</span>}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-3 text-slate-600 font-medium">
          <label className="min-w-0 sm:col-span-2">Merchant or payer
            <input className={field} maxLength={160} value={row.merchant} placeholder="Name required"
              onChange={e => change(index,{merchant:e.target.value})} />
          </label>
          <label className="min-w-0">Date
            <input className={field + ' min-w-0'} type="date" value={row.date}
              onChange={e => change(index,{date:e.target.value, time:undefined})} />
          </label>
          <label className="min-w-0">Amount (₹)
            <input className={field} inputMode="decimal" value={row.amount} placeholder="0.00"
              onChange={e => change(index,{amount:e.target.value})} />
          </label>
          <label className="min-w-0">Type
            <select className={field} value={row.type} onChange={e => change(index,{type:e.target.value as Draft['type']})}>
              <option value="">Choose</option><option value="debit">Expense</option><option value="credit">Income</option>
            </select>
          </label>
          <label className="min-w-0">Category
            <select className={field} value={row.category} onChange={e => change(index,{category:e.target.value,suggested:false,hint:''})}>
              <option value="">Uncategorized</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        </div>
        {row.paymentNote !== undefined && <label className="block text-slate-600">
          Payment note · used here only
          <input className={field} maxLength={120} value={row.paymentNote}
            onChange={e => change(index,{paymentNote:e.target.value})}/>
        </label>}
        <div className="flex gap-3 flex-wrap items-center">
          <button className="font-semibold text-brand disabled:opacity-50" disabled={!selected || !row.merchant.trim() || !row.type}
            onClick={() => suggest([{row,index}])}>Suggest category</button>
          <span role="status">{row.hint}</span>
        </div>
      </div>)}
    {rows.length > pageSize && <div className="flex flex-wrap justify-center gap-3 items-center">
      <button aria-label="Previous rows" disabled={!page} className="p-2 disabled:opacity-40" onClick={() => setPage(page-1)}><ChevronLeft/></button>
      {start+1}–{Math.min(start+pageSize,rows.length)} of {rows.length}
      <button aria-label="Next rows" disabled={start+pageSize >= rows.length} className="p-2 disabled:opacity-40" onClick={() => setPage(page+1)}><ChevronRight/></button>
    </div>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <div className="flex flex-wrap items-center justify-end gap-4">
      {issues.length > 0 && <button onClick={() => jumpTo(issues[0].index)}
        className="text-red-700 underline">Fix or uncheck row {issues[0].index+1}</button>}
      <button onClick={save} disabled={!selected.length || !!issues.length || busy}
        className="rounded-xl px-5 py-3 font-semibold bg-brand disabled:opacity-50 text-white">
        Import {selected.length} {selected.length === 1 ? 'transaction' : 'transactions'}
      </button>
    </div>
  </fieldset>
}
