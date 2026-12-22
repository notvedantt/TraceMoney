'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, CheckCircle2, Download, FileSpreadsheet, LockKeyhole, MessageSquareText, PenLine, UploadCloud } from 'lucide-react'
import { maxRows } from '@/lib/import-batch'
import { parseAlert, parseStatement, maxBytes, type Draft } from '@/lib/imports'
import Review, { type Options } from './Review'

const example = '₹342.00 debited from A/c XX1234 on 23-05-26 to VPA swiggy@icici Ref No 388389'
const sample = 'Date,Merchant,Debit,Credit\r\n23/05/2026,Swiggy,342.00,\r\n24/05/2026,Refund,,150.50'
const tab = 'rounded-xl flex items-center justify-center gap-2 p-3 font-semibold text-sm text-slate-600 hover:text-brand aria-pressed:bg-white aria-pressed:shadow-sm aria-pressed:text-brand'

export default function ImportPanel(options: Options) {
  const [csv, setCsv] = useState(false)
  const [sms, setSms] = useState('')
  const [reading, setReading] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<{ rows: Draft[]; lastFour: string }>()
  const [saved, setSaved] = useState(0)

  function readAlert() {
    try {
      const { row, lastFour } = parseAlert(sms)
      setPreview({ rows: [row], lastFour })
      setSms('')
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Check the message and try again.')
    }
  }

  async function readFile(file?: File) {
    if (!file || reading) return
    if (!/\.csv$/i.test(file.name) || file.size > maxBytes) {
      setError('Choose a CSV file up to 2 MB.')
      return
    }
    setReading(true)
    setError('')
    try {
      setPreview({ rows: parseStatement(await file.text()), lastFour: '' })
    } catch (e) {
      setError(e instanceof Error && !(e instanceof DOMException) ? e.message : 'Could not read the file.')
    } finally {
      setReading(false)
    }
  }

  if (preview) return <Review {...options} {...preview} cancel={() => setPreview(undefined)}
    finish={n => { setPreview(undefined); setSaved(n) }} />

  return <div className="max-w-3xl mx-auto text-navy space-y-6">
    <div>
      <h1 className="font-bold text-3xl">Import transactions</h1>
      <p className="mt-2 text-slate-600">Check the details and choose what goes into your ledger.</p>
    </div>
    {saved > 0 && <div role="status" className="rounded-xl p-4 bg-emerald-50 text-emerald-900 flex items-center flex-wrap gap-3">
      <CheckCircle2 size={20} /> Imported {saved} {saved === 1 ? 'transaction' : 'transactions'}.
      <Link href="/transactions" className="font-semibold underline">View transactions</Link>
    </div>}
    <div className="bg-white border border-cream-border shadow-sm rounded-2xl p-4 sm:p-6 space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-3 p-1 gap-1 rounded-2xl bg-slate-100">
        <button className={tab} disabled={reading} aria-pressed={!csv} onClick={() => {setCsv(false); setError('')}}>
          <MessageSquareText size={18} /> SMS</button>
        <button className={tab} disabled={reading} aria-pressed={csv} onClick={() => {setCsv(true); setSms(''); setError('')}}>
          <FileSpreadsheet size={18} /> CSV</button>
        <Link href="/transactions?add=1" className={tab + ' col-span-2 lg:col-span-1'}><PenLine size={18}/> Manual entry</Link>
      </div>
      {csv ? <>
        <div>
          <h2 className="font-bold text-xl">Bank statement</h2>
          <p className="text-sm text-slate-600 mt-2">Use a date and merchant or description, plus debit and credit columns or an amount with its type. Dates are day-first or YYYY-MM-DD.</p>
        </div>
        <label onDragOver={event => event.preventDefault()}
          onDrop={event => {event.preventDefault(); void readFile(event.dataTransfer.files[0])}}
          className="flex flex-col cursor-pointer items-center text-center border-2 border-dashed border-blue-200 rounded-xl bg-blue-50/50 p-6 gap-3 focus-within:ring-2 focus-within:ring-brand hover:border-brand">
          <UploadCloud className="text-brand" size={32} />
          <span className="font-medium">{reading ? 'Reading…' : 'Drop your statement here'}</span>
          <span className="text-sm text-slate-600">UTF-8 CSV · Up to 2 MB and {maxRows.toLocaleString('en-IN')} rows</span>
          <span className="bg-brand text-white px-5 py-2 rounded-xl font-semibold">Choose CSV</span>
          <input type="file" className="sr-only" aria-label="Choose CSV" accept=".csv,text/csv" disabled={reading}
            onChange={event => { void readFile(event.target.files?.[0]); event.target.value = '' }} />
        </label>
        <a className="inline-flex gap-2 text-brand font-semibold text-sm" download="tracemoney-sample.csv"
          href={'data:text/csv;charset=utf-8,' + encodeURIComponent(sample)}><Download size={18}/> Download sample CSV</a>
      </> : <>
        <div className="flex items-center flex-wrap gap-2 justify-between">
          <label htmlFor="sms" className="font-bold text-xl">Paste a bank alert</label>
          <button className="text-brand font-semibold text-sm" onClick={() => { setSms(example); setError('') }}>Try an example</button>
        </div>
        <textarea id="sms" value={sms} onChange={event => { setSms(event.target.value); setError('') }} rows={5}
          autoComplete="off" spellCheck={false} placeholder={example}
          className="w-full rounded-xl border border-slate-300 p-4 focus:ring-2 focus:ring-brand resize-y" />
        <div className="flex flex-wrap gap-4 justify-between items-center">
          <p className="text-slate-600 text-sm">One completed payment at a time. Leave out OTPs.</p>
          <button disabled={!sms.trim()} onClick={readAlert}
            className="rounded-xl bg-brand hover:bg-brand-hover px-5 py-3 flex items-center gap-2 font-semibold text-white disabled:opacity-50">
            Preview <ArrowRight size={18}/></button>
        </div>
      </>}
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </div>
    <p className="flex items-start gap-2 text-slate-600 text-sm">
      <LockKeyhole className="shrink-0" size={17}/> Your browser reads the file or message locally. Check merchant names for private details before saving or requesting suggestions.
    </p>
  </div>
}
