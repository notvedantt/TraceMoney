'use client'

export default function ProfileError({ reset }: { reset: () => void }) {
  return <div role="alert" className="bg-white rounded-2xl p-6">
    <p>Unable to load your profile.</p>
    <button onClick={reset} className="mt-3 font-semibold text-brand">Try again</button>
  </div>
}
