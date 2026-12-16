import validation from "../backend/challenge_cases.json" with { type: "json" };
import test from "../backend/evolution_test.json" with { type: "json" };
export { validation, test };
export type Prediction = {
  id: string;
  output: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
};
export type Candidate = {
  prompt: string;
  seed: number;
  demoIds: string[];
  points: number;
  validation: Prediction[];
  test?: Prediction[];
};
export type Run = {
  model: string;
  optimizer: string;
  dspy: string;
  winner: number;
  penalty: number;
  calls: number;
  candidates: Candidate[];
  created: string;
};
export function measures(
  rows: Prediction[],
  cases: typeof test,
  penalty: number,
) {
  if (rows.length !== cases.length) throw Error();
  let correct = 0,
    merges = 0,
    tokens = 0,
    reviews = 0;
  rows.forEach((r, i) => {
    if (
      r.id !== cases[i].id ||
      !["match", "different", "review"].includes(r.output) ||
      ![r.inputTokens, r.outputTokens].every(
        (n) => Number.isSafeInteger(n) && n >= 0 && n <= 2048,
      )
    )
      throw Error();
    if (r.output === cases[i].expected) correct++;
    else if (r.output === "match") merges++;
    if (r.output === "review") reviews++;
    tokens += r.inputTokens + r.outputTokens;
  });
  return {
    correct,
    merges,
    reviews,
    tokens,
    points: correct - penalty * merges,
  };
}
export function check(run: Run) {
  if (
    ![0, 1, 2, 3].includes(run.penalty) ||
    !Array.isArray(run.candidates) ||
    run.candidates.length !== 5 ||
    typeof run.model !== "string" ||
    typeof run.dspy !== "string" ||
    run.optimizer !== "BootstrapFewShotWithRandomSearch" ||
    !Number.isInteger(run.calls) ||
    run.calls < 1 ||
    run.calls > 126
  )
    throw Error();
  const scores = run.candidates.map((c, i) => {
    if (
      c.seed !== i - 3 ||
      typeof c.prompt !== "string" ||
      !c.prompt.trim() ||
      c.prompt.length > 2400 ||
      !Array.isArray(c.demoIds) ||
      !c.demoIds.every((x) => typeof x === "string" && /^d\d\d$/.test(x))
    )
      throw Error();
    const m = measures(c.validation, validation, run.penalty);
    if (c.points !== m.points) throw Error();
    if (i === 0 || i === run.winner) measures(c.test!, test, run.penalty);
    return m.points;
  });
  if (run.winner !== scores.indexOf(Math.max(...scores))) throw Error();
  return run;
}
export function riskCurve(run: Run, weight: number) {
  if (!Number.isInteger(weight) || weight < 1 || weight > 12)
    throw RangeError();
  const rows = [0, run.winner].map((i) => {
    const predictions = run.candidates[i].test!;
    const { correct, merges } = measures(predictions, test, run.penalty);
    const other = test.length - correct - merges;
    return { other, merges, loss: other + merges * weight };
  });
  const delta = rows[0].loss - rows[1].loss;
  const gap = rows[0].merges - rows[1].merges;
  const tie = gap ? (rows[1].other - rows[0].other) / gap : null;
  return {
    rows,
    delta,
    tie:
      tie !== null && tie >= 1 && tie <= 12 && Number.isInteger(tie)
        ? tie
        : null,
    ids: test.flatMap((r, i) =>
      [0, run.winner].some(
        (j) =>
          run.candidates[j].test![i].output === "match" &&
          r.expected !== "match",
      )
        ? [i]
        : [],
    ),
  };
}
