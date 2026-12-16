"""Evaluate the fixed DSPy prompts against authored examples. No remote endpoint."""
from pathlib import Path
import hashlib
import json
import socket
import subprocess
import time
from datetime import datetime, timezone

import httpx

ROOT = Path(__file__).resolve().parent
LOCAL = ROOT.parent / ".local/inference"
WEIGHTS = LOCAL / "qwen.gguf"
HASH = "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db"
LABELS = ("match", "different", "review")


def read(name):
    return json.loads((ROOT / name).read_text(encoding="utf-8"))


def run_case(client, prompt, row):
    body = {"messages": [
        {"role": "system", "content": prompt},
        {"role": "user", "content": "Title A: " + row["left"] + "\nTitle B: " + row["right"] + "\nLabel:"},
    ], "temperature": 0, "max_tokens": 8, "seed": 42, "cache_prompt": False,
        "grammar": 'root ::= "match" | "different" | "review"'}
    start = time.perf_counter()
    response = client.post("/v1/chat/completions", json=body)
    response.raise_for_status()
    elapsed = round(1000 * (time.perf_counter() - start), 2)
    result = response.json()
    label = result["choices"][0]["message"]["content"].strip()
    if label not in LABELS:
        raise ValueError(f"Unexpected label {label!r}")
    return {"id": row["id"], "output": label,
            "inputTokens": result["usage"]["prompt_tokens"],
            "outputTokens": result["usage"]["completion_tokens"], "latencyMs": elapsed}


def evaluate(client):
    prompts = read("prompt_candidates.json")
    demos = {key for c in prompts["candidates"] for key in c["demoIds"]}
    validation = [r for r in read("matching_cases.json") if r["split"] == "dev" and r["id"] not in demos]
    test = read("holdout.json")
    assert len(validation) == 9 and len(test) == 18 and len(prompts["candidates"]) == 2
    assert len({r["id"] for r in validation + test} | demos) == 30
    summary = {"model": "Qwen2.5-0.5B-Instruct", "quantization": "Q4_K_M",
               "runtime": "llama.cpp b13350", "sha256": HASH, "dspyVersion": prompts["dspyVersion"],
               "date": datetime.now(timezone.utc).isoformat(), "temperature": 0, "seed": 42, "runs": []}
    for prompt in prompts["candidates"]:
        scores = [run_case(client, prompt["prompt"], row) for row in validation]
        correct = sum(row["expected"] == out["output"] for row, out in zip(validation, scores))
        summary["runs"].append({**prompt, "validation": scores, "validationCorrect": correct})
    # Freeze choice before the first holdout prediction. Fewer tokens break ties.
    choice = min(summary["runs"], key=lambda r: (-r["validationCorrect"],
                 sum(x["inputTokens"]+x["outputTokens"] for x in r["validation"])))
    summary["selected"] = choice["id"]
    print("Selected on development cases", summary["selected"], flush=True)
    for run in summary["runs"]:
        run["test"] = [run_case(client, run["prompt"], row) for row in test]
        print(run["id"], "correct", sum(r["expected"] == o["output"] for r, o in zip(test, run["test"])), flush=True)
    (ROOT / "local_evidence.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False)+"\n", encoding="utf-8")


def main(job=evaluate):
    with WEIGHTS.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != HASH:
            raise ValueError("Check Qwen model checksum")
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    command = [str(LOCAL / "llama/llama-server.exe"), "-m", str(WEIGHTS),
               "--offline", "--no-webui", "--host", "127.0.0.1", "--port", str(port),
               "-ngl", "0", "-np", "1", "-c", "2048", "-t", "4"]
    with (LOCAL / "evaluation.log").open("w") as log:
        proc = subprocess.Popen(command, stdout=log, stderr=log)
        try:
            with httpx.Client(base_url=f"http://127.0.0.1:{port}", trust_env=False, timeout=30) as client:
                for _ in range(120):
                    if proc.poll() is not None:
                        raise RuntimeError("Unable to start private model process")
                    try:
                        if client.get("/health").is_success:
                            break
                    except httpx.ConnectError:
                        pass
                    time.sleep(.25)
                else:
                    raise RuntimeError("Local model not ready")
                return job(client)
        finally:
            if proc.poll() is None:
                proc.terminate()
                proc.wait(timeout=10)


if __name__ == "__main__":
    main()
