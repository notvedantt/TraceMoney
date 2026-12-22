'use client'

export default function ImportError({ reset }: { reset: () => void }) {
  return <div role="alert" className="bg-white rounded-2xl p-6">
    <p>Couldn’t load your ledger for duplicate checks.</p>
    <button onClick={reset} className="mt-3 font-semibold text-brand">Try again</button>
  </div>
}
