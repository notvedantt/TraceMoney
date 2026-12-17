'use client'

import { useState, type FormEvent } from 'react'
import { saveProfile } from '@/app/actions/profile'

const field = 'block mt-2 rounded-xl border border-cream-border font-normal px-4 py-3 w-full focus:ring-2 focus:ring-brand'

export default function ProfileForm({ name, phone }: { name: string; phone: string }) {
  const [draft, setDraft] = useState({ name, phone })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const changed = draft.name !== name || draft.phone !== phone

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!changed || busy) return
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setMessage('')
    try {
      const result = await saveProfile(form)
      if (result.saved) {
        setDraft({ name: result.saved.full_name, phone: result.saved.phone ?? '' })
        setMessage('Profile saved.')
      } else setMessage(result.error)
    } catch {
      setMessage('Connection interrupted. Refresh to check your profile.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} onChange={() => setMessage('')}
      className="xl:col-span-2 bg-white rounded-2xl border border-cream-border shadow-sm p-5 sm:p-7">
      <fieldset disabled={busy} className="space-y-5">
        <legend className="text-lg font-bold">Personal details</legend>
        <label className="block font-semibold">Full name
          <input name="full_name" className={field} required maxLength={80} autoComplete="name"
            value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} />
        </label>
        <label className="block font-semibold">Phone (optional)
          <input name="phone" type="tel" className={field} autoComplete="tel" aria-describedby="phone-note"
            value={draft.phone} onChange={e => setDraft({ ...draft, phone: e.target.value })} />
        </label>
        <p id="phone-note" className="text-sm text-slate-600">This contact number is only stored in your profile. Your sign-in details stay the same.</p>
        <div className="flex flex-wrap items-center gap-4">
          <button disabled={!changed} className="bg-brand rounded-xl text-white font-semibold px-5 py-3 disabled:opacity-50">
            {busy ? 'Saving…' : 'Save changes'}
          </button>
          <button type="button" disabled={!changed} className="font-semibold disabled:opacity-50"
            onClick={() => { setDraft({ name, phone }); setMessage('') }}>Cancel</button>
        </div>
      </fieldset>
      <p role="status" className="mt-3 text-sm font-medium">{message}</p>
    </form>
  )
}
