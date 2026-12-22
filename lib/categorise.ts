import { localDecision, explanation, unavailableCategory } from './shop-category.ts'

type Category = { id: number; name: string }
type Suggestion = { choice?: Category; hint: string; pauseGemini?: boolean }

const reviewMessages: Record<string, string> = {
  unconfigured: 'Gemini is not configured. Choose manually.',
  rate_limited: 'Gemini reached its request limit. Try later or choose manually.',
  unavailable: 'Gemini is unavailable. Choose manually.',
  ineligible: 'This name cannot be sent to Gemini. Choose manually.',
  conflict: 'The category conflicts with the payment direction. Choose manually.',
  unknown: 'Gemini could not identify a category. Choose manually.'
}

export async function suggestCategory(
  merchant: string, type: string, note: string, prior: number | null,
  categories: Category[], allowGemini: boolean, signal?: AbortSignal
): Promise<Suggestion> {
  function resolve(label: string | null, hint: string) {
    const choice = categories.find(c => c.name === label)
    return { choice, hint: label && !choice ? unavailableCategory : hint }
  }

  const previous = categories.find(c => c.id === prior)?.name
  const decision = localDecision(merchant, type, note, previous)
  if (decision) return resolve(decision.category, explanation[decision.source])

  try {
    // Never send the note, ledger, raw statement or amounts for classification.
    const response = await fetch('/api/categorise', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ merchant, type, allowGemini }), signal
    })
    if (!response.ok) throw new Error()
    const result = await response.json()
    const extra = result.recurring ? ' Possible recurring payment.' : result.salary ? ' Possible salary payment.' : ''
    if (result.category) {
      const source = result.source === 'model' ? 'Model score ' + result.confidence.toFixed(2)
        : result.source === 'gemini' ? 'Gemini suggestion' : 'Merchant rule'
      return resolve(result.category, source + '.' + extra)
    }
    if (allowGemini && reviewMessages[result.geminiStatus]) {
      return {
        hint: reviewMessages[result.geminiStatus],
        pauseGemini: ['rate_limited', 'unavailable', 'unconfigured'].includes(result.geminiStatus)
      }
    }
    return { hint: 'No reliable suggestion. ' + (result.geminiAvailable
      ? 'Enable Gemini and try again, or choose manually.' : 'Choose manually.') + extra }
  } catch {
    return { hint: 'Suggestions unavailable. Choose manually.', pauseGemini: true }
  }
}
