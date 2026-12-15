import type { Offer } from './types'
import { cost, type Load, type Money } from './engine.ts'
const listings = [
  ['gpt-6-luna', 'hv-openai/gpt-6-luna', 'or-openai/gpt-6-luna', 'irannet-openai-gpt-6-luna'],
  ['anthropic-sonnet-46', 'hv-anthropic/claude-sonnet-4.6', 'or-anthropic/claude-sonnet-4.6'],
  ['anthropic-haiku-45', 'hv-anthropic/claude-haiku-4.5'],
  ['gemini-31', 'hv-google/gemini-3.1-flash-lite', 'or-google/gemini-3.1-flash-lite'],
  ['hv-deepseek/deepseek-v3.2', 'or-deepseek/deepseek-v3.2', 'irannet-deepseek-v3-2'],
  ['openai-gpt-4o-mini', 'hv-openai/gpt-4o-mini', 'irannet-openai-gpt-4o-mini'],
]
export function sellers(o: Offer, offers: Offer[], w: Load, m: Money) {
  const ids = listings.find((group) => group.includes(o.id))
  return offers
    .filter((other) => ids?.includes(other.id))
    .map((offer) => ({ offer, total: cost(offer, w, m)?.total }))
    .sort((a, b) => (a.total && b.total ? a.total.cmp(b.total) : a.total ? -1 : b.total ? 1 : 0))
}
