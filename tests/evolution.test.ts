import test from "node:test";
import assert from "node:assert/strict";
import data from "../backend/evolution.json" with { type: "json" };
import {
  check,
  measures,
  test as cases,
  validation,
} from "../src/evolution.ts";
import train from "../backend/matching_cases.json" with { type: "json" };
test("DSPy selection is replayable without using final scores", () => {
  const run = check(data);
  assert.equal(run.winner, 3);
  assert.deepEqual(
    run.candidates.map((c) => c.points),
    [3, 5, 5, 6, -5],
  );
  for (const c of run.candidates)
    for (const id of c.demoIds)
      assert.ok(
        train.some(
          (r) => r.id === id && r.split === "dev" && c.prompt.includes(r.left),
        ),
      );
  const all = [...train, ...cases, ...validation];
  assert.equal(
    new Set(all.map((x) => x.left + "|" + x.right)).size,
    all.length,
  );
  for (const label of ["match", "different", "review"])
    assert.equal(cases.filter((x) => x.expected === label).length, 5);
  const final = [0, run.winner].map((i) =>
    measures(run.candidates[i].test!, cases, 2),
  );
  assert.deepEqual(
    final.map((m) => [m.correct, m.merges, m.tokens, m.points]),
    [
      [8, 1, 1793, 6],
      [4, 0, 3053, 4],
    ],
  );
  assert.equal(run.candidates.filter((c) => c.test).length, 2);
});
test("reject mismatched predictions or selection", () => {
  assert.throws(() => check({ ...data, winner: 0 }));
  const bad = structuredClone(data);
  bad.candidates[0].validation.reverse();
  assert.throws(() => check(bad));
});
import { riskCurve } from "../src/evolution.ts";
test("false merge sensitivity replays frozen predictions", () => {
  const r = check(data);
  assert.deepEqual(
    [1, 3, 5, 6, 12].map((w) => riskCurve(r, w).delta),
    [-4, -2, 0, 1, 7],
  );
  assert.equal(riskCurve(r, 3).tie, 5);
  assert.equal(riskCurve(r, 3).ids.length, 1);
  assert.equal(riskCurve({ ...r, winner: 0 }, 3).tie, null);
  assert.throws(() => riskCurve(r, 0));
});
import presets from "../backend/penalties.json" with { type: "json" };
test("all four penalty reports reproduce with the same baseline", () => {
  const results = [presets[0], presets[1], data, presets[2]];
  results.forEach((result, penalty) => {
    assert.equal(check(result).penalty, penalty);
    assert.equal(result.candidates[0].prompt, data.candidates[0].prompt);
  });
});
