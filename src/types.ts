export type Feature = 'vision' | 'json' | 'tools' | 'reasoning'
export type Currency = 'USD' | 'IRT' | 'IRR'
export interface Offer {
  id: string
  model: string
  family: 'openai' | 'google' | 'anthropic' | 'deepseek' | 'meta'
  provider: string
  apiId: string
  identity: 'alias' | 'version' | 'uncertain'
  input: string
  output: string
  cached?: string
  batchInput?: string
  batchOutput?: string
  currency: Currency
  context: number | null
  features: Feature[]
  source: string
  spec: string
  collected: string
  status: 'snapshot' | 'unverified'
  quotedToman?: [string, string]
}
