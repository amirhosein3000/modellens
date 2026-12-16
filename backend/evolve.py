"""Bounded DSPy search with local inference only."""
import json
import os
import argparse
import sys
from pathlib import Path
from datetime import datetime, timezone

from .offline_eval import ROOT, HASH, main, read, run_case

os.environ["DSPY_CACHEDIR"] = str(ROOT.parent / ".local/dspy")
os.environ["LITELLM_LOCAL_MODEL_COST_MAP"] = "True"


def optimize(client, baseline, penalty=2):
    import dspy
    if dspy.__version__ != "3.5.0":
        raise RuntimeError("Requires dspy==3.5.0")
    if not baseline.strip() or len(baseline) > 800 or penalty not in (0, 1, 2, 3):
        raise ValueError("Invalid settings")
    train = [r for r in read("matching_cases.json") if r["split"] == "dev"]
    validation = read("challenge_cases.json")
    cache = {}

    def predict(prompt, pair):
        key = (prompt, pair["left"], pair["right"])
        if key not in cache:
            if len(cache) >= 126:
                raise RuntimeError("Local prediction cap")
            cache[key] = run_case(client, prompt, {**pair, "id": ""})
        return {**cache[key], "id": pair.get("id", "")}

    def render(demos):
        return baseline + "".join(
            f"\n\nTitle A: {d.left}\nTitle B: {d.right}\nLabel: {d.label}" for d in demos
        )

    class QwenAdapter(dspy.ChatAdapter):
        def __call__(self, lm, lm_kwargs, signature, demos, inputs, **kwargs):
            return [{"label": predict(render(demos), inputs)["output"]}]

    def examples(rows):
        return [dspy.Example(left=r["left"], right=r["right"], label=r["expected"])
                .with_inputs("left", "right") for r in rows]

    def metric(example, prediction, trace=None):
        if example.label == prediction.label:
            return 1
        return -penalty if prediction.label == "match" else 0

    class Matcher(dspy.Module):
        def __init__(self):
            super().__init__()
            self.match = dspy.Predict("left, right -> label")

        def forward(self, left, right):
            return self.match(left=left, right=right)

    search = dspy.BootstrapFewShotWithRandomSearch(
        metric=metric, metric_threshold=1, max_bootstrapped_demos=2,
        max_labeled_demos=2, num_candidate_programs=2, num_threads=1, max_errors=1)
    lm = dspy.LM("openai/qwen", api_base=str(client.base_url).rstrip("/")+"/v1",
                 api_key="local", cache=False, num_retries=0)
    with dspy.context(lm=lm, adapter=QwenAdapter()):
        chosen = search.compile(Matcher(), trainset=examples(train), valset=examples(validation))

    candidates = []
    for entry in sorted(chosen.candidate_programs, key=lambda x: x["seed"]):
        demos = entry["program"].match.demos
        prompt = render(demos)
        ids = [next(r["id"] for r in train if r["left"] == d.left and r["right"] == d.right) for d in demos]
        outputs = [predict(prompt, row) for row in validation]
        points = sum(1 if r["expected"] == o["output"] else -penalty if o["output"] == "match" else 0
                     for r, o in zip(validation, outputs))
        if abs(entry["score"] - 100 * points / len(validation)) > .01:
            raise RuntimeError("DSPy score mismatch")
        candidates.append(dict(seed=entry["seed"], prompt=prompt, demoIds=ids,
                               validation=outputs, points=points))
    winner = max(range(len(candidates)), key=lambda i: candidates[i]["points"])
    assert candidates[winner]["prompt"] == render(chosen.match.demos)
    print("Selected", winner, [c["points"] for c in candidates], flush=True)
    test = read("evolution_test.json")
    for idx in sorted({0, winner}):
        candidates[idx]["test"] = [predict(candidates[idx]["prompt"], row) for row in test]
    return dict(model="Qwen2.5-0.5B-Instruct Q4_K_M", sha256=HASH, dspy=dspy.__version__,
                optimizer="BootstrapFewShotWithRandomSearch", penalty=penalty, winner=winner,
                candidates=candidates, calls=len(cache), created=datetime.now(timezone.utc).isoformat())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--stdin", action="store_true")
    group.add_argument("--config", type=Path)
    args = parser.parse_args()
    if args.stdin:
        config = json.load(sys.stdin)
    elif args.config:
        config = json.loads(args.config.read_text(encoding="utf-8"))
    else:
        config = {"baseline": read("prompt_candidates.json")["candidates"][0]["prompt"], "penalty": 2}
    result = main(lambda client: optimize(client, config["baseline"], config["penalty"]))
    output = json.dumps(result, indent=2, ensure_ascii=False)
    if args.stdin:
        print("MODELLENS_RESULT=" + json.dumps(result, ensure_ascii=True))
    else:
        dest = ROOT / "evolution.json" if not args.config else args.config.with_suffix(".result.json")
        with dest.open("x" if args.config else "w", encoding="utf-8") as file:
            file.write(output+"\n")
