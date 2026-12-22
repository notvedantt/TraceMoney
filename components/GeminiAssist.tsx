export default function GeminiAssist({ enabled, onChange, preview = false }: {
  enabled: boolean
  onChange: (enabled: boolean) => void
  preview?: boolean
}) {
  return <div className="space-y-1">
    <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
      <input type="checkbox" className="accent-brand h-4 w-4" checked={enabled}
        onChange={e => onChange(e.target.checked)} />
      Use Gemini when unsure
    </label>
    <p className="text-xs leading-5 font-normal text-slate-600">
      For this {preview ? 'preview' : 'entry'}, requesting suggestions can send eligible merchant or payer names
      and payment direction to Google when local checks are uncertain. Remove sensitive names first.
      Notes, amounts and dates stay out of the request.
    </p>
  </div>
}
