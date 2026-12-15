import test from 'node:test'
import assert from 'node:assert/strict'
import evidence from '../backend/local_evidence.json' with { type: 'json' }
import prompts from '../backend/prompt_candidates.json' with { type: 'json' }
import pairs from '../backend/holdout.json' with { type: 'json' }
import fixtures from '../backend/matching_cases.json' with { type: 'json' }
import { decide } from '../src/matching.ts'
test('the published local experiment uses disjoint inputs and verifiable scores', () => {
  const demos = new Set(prompts.candidates.flatMap((r) => r.demoIds))
  const dev = fixtures.filter((x) => x.split === 'dev' && !demos.has(x.id))
  assert.equal(dev.length, 9)
  assert.equal(pairs.length, 18)
  assert.equal(new Set([...fixtures, ...pairs].map((x) => x.left + '|' + x.right)).size, 54)
  for (const label of ['match', 'different', 'review'])
    assert.equal(pairs.filter((x) => x.expected === label).length, 6)
  for (const [i, run] of evidence.runs.entries()) {
    assert.equal(run.prompt, prompts.candidates[i].prompt)
    assert.deepEqual(
      run.validation.map((x) => x.id),
      dev.map((x) => x.id),
    )
    assert.deepEqual(
      run.test.map((x) => x.id),
      pairs.map((x) => x.id),
    )
    assert.equal(
      run.validation.filter((x, k) => x.output === dev[k].expected).length,
      run.validationCorrect,
    )
    assert.equal(run.validationCorrect, 3)
    assert.equal(run.test.filter((x, k) => x.output === pairs[k].expected).length, [9, 6][i])
    assert.equal(
      run.test.filter((x, k) => x.output === 'match' && pairs[k].expected !== 'match').length,
      [1, 11][i],
    )
    assert.equal(
      run.test.reduce((s, x) => s + x.inputTokens + x.outputTokens, 0),
      [2098, 5068][i],
    )
  }
  assert.equal(evidence.selected, 'zero-shot')
  assert.equal(pairs.filter((x) => decide(x).label === x.expected).length, 11)
  assert.equal(pairs.filter((x) => decide(x).label === 'review').length, 13)
})
