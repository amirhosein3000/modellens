import type { Result, Report } from './arenaData'

function tokens(r: Result) {
  return r.rows.every((x) => x.inputTokens !== undefined && x.outputTokens !== undefined)
    ? r.rows.reduce((s, x) => s + x.inputTokens! + x.outputTokens!, 0)
    : null
}
export function compatible(before: Report, after: Report) {
  return (
    before.config.mode === 'import' &&
    after.config.mode === 'import' &&
    JSON.stringify(before.config.models) === JSON.stringify(after.config.models) &&
    JSON.stringify(before.versions) === JSON.stringify(after.versions) &&
    before.config.prompt !== after.config.prompt &&
    before.config.validator === after.config.validator &&
    JSON.stringify(before.config.cases.map((c) => [c.input, c.expected])) ===
      JSON.stringify(after.config.cases.map((c) => [c.input, c.expected])) &&
    before.results.every((a) =>
      after.results.some(
        (b) =>
          a.id === b.id &&
          a.offer?.currency === b.offer?.currency &&
          a.offer?.provider === b.offer?.provider &&
          a.rows.every((row, i) => row.resolvedModel === b.rows[i]?.resolvedModel) &&
          JSON.stringify(a.offer?.input) === JSON.stringify(b.offer?.input) &&
          JSON.stringify(a.offer?.output) === JSON.stringify(b.offer?.output),
      ),
    )
  )
}
export function compare(before: Report, after: Report) {
  return before.results.map((a) => {
    const b = after.results.find((x) => x.id === a.id)!
    const regressions = b.rows.flatMap((row, i) =>
      row.reason !== null && a.rows[i]?.reason === null ? [i] : [],
    )
    return {
      id: a.id,
      model: a.model,
      before: {
        passed: a.passed,
        total: before.config.cases.length,
        tokens: tokens(a),
        perSuccess: a.perSuccess,
      },
      after: {
        passed: b.passed,
        total: after.config.cases.length,
        tokens: tokens(b),
        perSuccess: b.perSuccess,
      },
      regressions,
    }
  })
}
