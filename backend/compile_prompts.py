"""Compile deterministic local prompt candidates with optional DSPy 3.5.0."""
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "matching_cases.json"
OUTPUT = ROOT / "prompt_candidates.json"
LABELS = ("match", "different", "review")
MAX_PROMPT_CHARS = 2000


def _load_examples():
    cases = json.loads(DATA.read_text(encoding="utf-8"))
    examples = []
    for label in LABELS:
        case = next((row for row in cases if row["split"] == "dev" and row["expected"] == label), None)
        if case is None:
            raise ValueError(f"Missing dev example for {label}")
        examples.append(case)
    return examples


def _render(instructions, demos):
    pieces = [instructions.strip()]
    for demo in demos:
        pieces.append(f"\nTitle A: {demo['left']}\nTitle B: {demo['right']}\nLabel: {demo['expected']}")
    prompt = "\n".join(pieces)
    if not prompt.strip() or len(prompt) > MAX_PROMPT_CHARS:
        raise ValueError("Compiled prompt exceeds the live evaluation input limit")
    return prompt


def compile_candidates():
    os.environ.setdefault("DSPY_CACHEDIR", str(ROOT.parent / ".local" / "dspy"))
    os.environ.setdefault("LITELLM_LOCAL_MODEL_COST_MAP", "True")
    try:
        import dspy
    except ImportError as exc:
        raise RuntimeError("Prompt compilation requires optional dspy==3.5.0") from exc
    version = getattr(dspy, "__version__", None)
    if version != "3.5.0":
        raise RuntimeError(f"Expected dspy 3.5.0, found {version}")

    class VariantMatch(dspy.Signature):
        """Compare Iranian e-commerce smartphone listings. Return exactly match, different, or review. A match requires explicit identical model, storage, and RAM. Conflicting model, capacity, or an accessory is different. Missing evidence is review. Never infer missing values."""
        left: str = dspy.InputField(desc="First listing title")
        right: str = dspy.InputField(desc="Second listing title")
        label: str = dspy.OutputField(desc="Exactly one label: match, different, review")

    examples = _load_examples()
    trainset = [dspy.Example(left=row["left"], right=row["right"], label=row["expected"]).with_inputs("left", "right") for row in examples]
    student = dspy.Predict(VariantMatch)
    compiled = dspy.LabeledFewShot(k=3).compile(student, trainset=trainset, sample=False)
    instructions = compiled.signature.instructions
    demos = []
    ids = []
    for example, row in zip(compiled.demos, examples):
        demos.append({"left": example.left, "right": example.right, "expected": example.label})
        ids.append(row["id"])
    result = {"dspyVersion": "3.5.0", "candidates": [
        {"id": "zero-shot", "prompt": _render(instructions, []), "demoIds": []},
        {"id": "three-shot", "prompt": _render(instructions, demos), "demoIds": ids},
    ]}
    OUTPUT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return result


if __name__ == "__main__":
    compile_candidates()
