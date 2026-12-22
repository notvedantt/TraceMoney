import { parseEntry } from './ledger.ts'

export const maxRows = 500
export type Identity = { merchant: string | null; type: string; date: string; amount: number | string }
export type Selection = {
  id: string
  merchant: string
  date: string
  amount: string
  type: string
  category: string
  source: string
  suggested: boolean
  existing: number
}

export function matchKey(row: Identity) {
  return JSON.stringify([row.date, row.type, row.merchant?.trim().toLowerCase().replace(/\s+/g, ' '),
    Math.round(Number(row.amount) * 100)])
}

export function counts(rows: Identity[]) {
  const found = new Map<string, number>()
  for (const row of rows) {
    const key = matchKey(row)
    found.set(key, (found.get(key) ?? 0) + 1)
  }
  return found
}

export function checkedEntry(row: Pick<Selection, 'merchant'|'type'|'amount'|'date'|'category'|'source'>) {
  const form = new FormData()
  for (const key of ['merchant', 'type', 'amount', 'date', 'category', 'source'] as const) {
    if (typeof row[key] !== 'string' || row[key].includes('\0')) return null
    form.set(key, row[key])
  }
  return parseEntry(form)
}

// Only accept the fields reviewed in the editor. Ownership comes from Auth.
export function prepareBatch(input: unknown, userId: string, known: Map<string, number>) {
  if (!Array.isArray(input) || !input.length || input.length > maxRows) return null
  const batch = []
  const ids = new Set<string>()
  for (const row of input) {
    if (!row || typeof row.id !== 'string' || ids.has(row.id) ||
        !/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(row.id)) return null
    const entry = checkedEntry(row)
    if (!entry || typeof row.suggested !== 'boolean') return null
    if (row.existing !== (known.get(matchKey(entry)) ?? 0)) return 'changed'
    ids.add(row.id)
    batch.push({ ...entry, id: row.id, user_id: userId, ai_categorised: Boolean(entry.category_id && row.suggested) })
  }
  return batch
}
