import validation from '../backend/challenge_cases.json' with { type: 'json' }
import test from '../backend/evolution_test.json' with { type: 'json' }
export { validation, test }
export type Prediction = {
  id: string
  output: string
  inputTokens: number
  outputTokens: number
  latencyMs: number
}
export type Candidate = {
  prompt: string
  seed: number
  demoIds: string[]
  points: number
  validation: Prediction[]
  test?: Prediction[]
}
export type Run = {
  model: string
  optimizer: string
  dspy: string
  winner: number
  penalty: number
  calls: number
  candidates: Candidate[]
  created: string
}
export function measures(rows: Prediction[], cases: typeof test, penalty: number) {
  if (rows.length !== cases.length) throw Error()
  let correct = 0,
    merges = 0,
    tokens = 0,
    reviews = 0
  rows.forEach((r, i) => {
    if (
      r.id !== cases[i].id ||
      !['match', 'different', 'review'].includes(r.output) ||
      ![r.inputTokens, r.outputTokens].every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 2048)
    )
      throw Error()
    if (r.output === cases[i].expected) correct++
    else if (r.output === 'match') merges++
    if (r.output === 'review') reviews++
    tokens += r.inputTokens + r.outputTokens
  })
  return { correct, merges, reviews, tokens, points: correct - penalty * merges }
}
export function check(run: Run) {
  if (
    ![0, 1, 2, 3].includes(run.penalty) ||
    !Array.isArray(run.candidates) ||
    run.candidates.length !== 5 ||
    typeof run.model !== 'string' ||
    typeof run.dspy !== 'string' ||
    run.optimizer !== 'BootstrapFewShotWithRandomSearch' ||
    !Number.isInteger(run.calls) ||
    run.calls < 1 ||
    run.calls > 126
  )
    throw Error()
  const scores = run.candidates.map((c, i) => {
    if (
      c.seed !== i - 3 ||
      typeof c.prompt !== 'string' ||
      !c.prompt.trim() ||
      c.prompt.length > 2400 ||
      !Array.isArray(c.demoIds) ||
      !c.demoIds.every((x) => typeof x === 'string' && /^d\d\d$/.test(x))
    )
      throw Error()
    const m = measures(c.validation, validation, run.penalty)
    if (c.points !== m.points) throw Error()
    if (i === 0 || i === run.winner) measures(c.test!, test, run.penalty)
    return m.points
  })
  if (run.winner !== scores.indexOf(Math.max(...scores))) throw Error()
  return run
}
