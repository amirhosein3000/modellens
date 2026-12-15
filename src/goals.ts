import { createContext } from 'react'
export const Goals = createContext<{
  requests: number
  min?: number
  latency?: number
  budget?: string
}>({ requests: 10000 })
