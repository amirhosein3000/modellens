import test from 'node:test'
import assert from 'node:assert/strict'
import { demo, type Config } from '../src/arenaData.ts'
import { evaluateBrowser } from '../src/browserArena.ts'
import { validateExpected } from '../src/browserGrade.ts'
test('browser replays bilingual classifier runs with reproducible fingerprints', async () => {
  for (const fa of [true, false]) {
    const config = demo(fa)
    const report = await evaluateBrowser(config)
    assert.deepEqual(
      report.results.map((x) => x.passed),
      fa ? [7, 8] : [6, 7],
    )
    assert.equal((await evaluateBrowser(report.config)).fingerprint, report.fingerprint)
    assert.ok(report.results.every((r) => r.cost === null))
    await assert.rejects(evaluateBrowser({ ...config, cases: [config.cases[0], config.cases[0]] }))
  }
})
test('browser grades imports without inventing costs and rejects invalid usage', async () => {
  const config: Config = {
    mode: 'import',
    models: ['gpt-6-luna', 'irannet-openai-gpt-6-luna'],
    prompt: 'JSON',
    validator: 'json',
    cases: [
      {
        input: 'A',
        expected: '{"n":1}',
        responses: {
          'gpt-6-luna': { output: '{"n":1.0}', inputTokens: 1000, outputTokens: 100 },
          'irannet-openai-gpt-6-luna': { output: '{}', inputTokens: 100, outputTokens: 100 },
        },
      },
    ],
  }
  const [a, b] = (await evaluateBrowser(config)).results
  assert.equal(a.cost, '0.00015')
  assert.equal(a.passed, 1)
  assert.equal(b.cost, null)
  assert.equal(b.rows[0].reason, 'missing_field')
  config.cases[0].responses!['gpt-6-luna'].inputTokens = -1
  await assert.rejects(evaluateBrowser(config))
  assert.equal(validateExpected('json', '1'), false)
})
