# ModelLens

[Open ModelLens](https://amirhosein3000.github.io/modellens/) · [Inspect the Qwen experiment](https://amirhosein3000.github.io/modellens/#evidence) · [Try product matching](https://amirhosein3000.github.io/modellens/#matching)

مدل‌لنز برای مقایسهٔ مدل‌های هوش مصنوعی و فروشنده‌های API ساخته شده است. مصرف‌تان را به فارسی بنویسید، هزینه را ببینید و بررسی کنید که مدل در تشخیص دو کالای مشابه کجا اشتباه می‌کند.

## Why this exists

A store comparing thousands of listings needs to know what a wrong merge looks like. A 128 GB phone and its 256 GB sibling can have almost identical titles. The lowest token price alone tells us little about the cost of making this decision reliably.

ModelLens is a Persian-first, bilingual MVP. This repository contains the browser edition, synthetic benchmark cases, offline evaluation tools and the measured outputs behind the experiment. No account or API key is required.

- Search by task, model or provider. The catalog contains 24 source-linked offers from six providers, including five lifecycle-limited listings. Prices are snapshots. Verify current rates and model availability with the seller. Listings with similar names can have different underlying versions and capabilities.
- Compare monthly spend using your own workload. USD conversion requires an explicit exchange rate. One toman equals ten rials.
- Edit two product titles. Inspect the normalized variant attributes and compare local rules with word overlap. Simulate sending uncertain cases to a model and view how overhead and assumed cache hits affect the estimate.
- Open [Model Arena](https://amirhosein3000.github.io/modellens/#arena) to run two small local classifiers or score completed model outputs. Compare quality, cost per success and replay policies that retry on observable failures. Replays are estimates. No inference proxy runs on this website.

## One experiment

I compared zero-shot and three-shot instructions prepared with DSPy 3.5.0. Both scored 3/9 on development examples. Lower token usage selected zero-shot before testing on 18 additional synthetic pairs, balanced across three labels. The examples, selection cases and holdout are disjoint.

| Method | Correct / 18 | False merges | Sent to review | Input + output tokens |
| --- | ---: | ---: | ---: | ---: |
| Qwen zero-shot | 9 | 1 | 13 | 2,098 |
| Qwen three-shot | 6 | 11 | 1 | 5,068 |
| Variant rules | 11 | 0 | 13 | — |

A false merge means predicting a match for a different or ambiguous pair. The model overpredicted matches with this specific three-shot prompt. The rules missed all six true matches on the holdout. These small synthetic results support inspecting errors and reserving ambiguous cases for review. They do not predict production performance.

The LLM results were measured offline on CPU with [Qwen2.5-0.5B-Instruct Q4_K_M](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF), llama.cpp b13350, temperature 0, seed 42 and three-label constrained decoding. Recorded traces are in [local_evidence.json](backend/local_evidence.json). The site serves these traces and does not download the LLM. No commercial endpoint was evaluated.

## Run locally

Use Node 24 and npm. The public edition uses React, TypeScript, Vite, Decimal.js and Vazirmatn. The built website is checked into docs for GitHub Pages.

~~~sh
npm ci
npm test
npm run dev
npm run build
npm run preview
~~~

Scoring runs in the browser. Reports persist in browser storage only if you choose to save them. Use synthetic or redacted cases. Clearing site data removes local reports. No analytics, backend credentials or model weights are bundled. GitHub hosts the site and processes ordinary web requests.

## Reproduce the optional CPU experiment

The browser demo works without Python. To regenerate prompts use Python with dspy==3.5.0 and run `python -m backend.compile_prompts`. Install httpx in the Python environment to run the evaluation. The supplied runner targets Windows x64.

1. Extract the [official llama.cpp b13350 CPU build](https://github.com/ggml-org/llama.cpp/releases/tag/b13350) into `.local/inference/llama/` so llama-server.exe and its libraries are together.
2. Place the [Q4_K_M weights](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/tree/9217f5db79a29953eb74d5343926648285ec7e67) at `.local/inference/qwen.gguf`. The runner checks their SHA-256 digest.
3. Run `python -m backend.offline_eval`. The runner starts a temporary loopback-only process, scores 54 predictions, rewrites backend/local_evidence.json and stops the server. Timing depends on hardware. Rebuild the website to show updated results.

## Attribution

See [third-party notices](public/THIRD-PARTY.txt). Provider names and marks belong to their owners. ModelLens is an independent demonstration. Each listing links to its pricing source.

## Prompt Evolution

[Explore the recorded DSPy search](https://amirhosein3000.github.io/modellens/#evolution). Select trials 1 and 4 to inspect the two added examples. Export the selected prompt or the complete report. The final comparison stays fixed as you browse the candidates.

This is a separate experiment from the 18-pair comparison. DSPy 3.5.0 BootstrapFewShotWithRandomSearch used 12 training pairs to construct five programs. It scored each on 12 separate validation pairs. A correct label earns one point, a false merge loses two, and other mistakes score zero. Equal scores favor the earlier candidate. The model was Qwen2.5-0.5B-Instruct Q4_K_M running locally with three-label constrained decoding. Identical prompt and input pairs reused results within the run.

Trial 4 scored 6 against the baseline's 3 on validation. After freezing the choice, we compared those two prompts on 15 new synthetic pairs. Correct predictions fell from 8 to 4, false merges fell from 1 to 0, and total tokens increased from 1,793 to 3,053. The final score fell from 6 to 4. We kept the baseline for further testing. Neither version is ready for automatic matching.

### Run a custom experiment

GitHub Pages displays recorded results and processes imports in the browser. For local inference, follow the Windows CPU runtime and weight setup above, with Python, httpx and dspy==3.5.0 installed. Open **Try your own prompt**, edit the instructions and choose a false merge penalty from 0 to 3. Export settings and put the downloaded file at the project root. Run this command from that folder.

~~~sh
python -m backend.evolve --config modellens-settings.json
~~~

Choose **Import result** on the page and open `modellens-settings.result.json`. Use a new settings filename for subsequent runs to avoid overwriting results. A run uses at most 126 local predictions. The model sees only the instructions, demonstrations and two titles for each prediction. No commercial endpoint or API key is required. Imported reports are checked for consistency, not authenticated. Reusing the 15 published examples for tuning means they no longer provide a fresh test.

To reproduce the published configuration, run `python -m backend.evolve` without arguments. This rewrites backend/evolution.json. Rebuild and rerun tests before publishing changes. Results and timings may vary by runtime and hardware.

## Dataset playground

[Open the playground](https://amirhosein3000.github.io/modellens/#playground). Try 75%, 90% and 95% minimum accuracy to see the recommended route change. Sample prices and responses are illustrative. Monthly spend scales each supplied per-1,000 rate by call volume, including fallback calls on blank answers only. Unknown prices are excluded from cost ranking. Exported Python implements this routing policy with a caller-provided prediction function. It contains model names only.

CSV format is UTF-8 with input,expected followed by up to eight named prediction columns. Files stay in memory. A two-column dataset runs a leave-one-out nearest-neighbour label baseline using Jaccard overlap on the first 100 words. Ties use file order and zero overlap abstains. The Wilson intervals assume independent trials and are descriptive for these small samples. Recheck on independent data after choosing a route.

The Qwen comparison uses [16 synthetic Persian tickets](src/measured.ts), two Qwen2.5 Instruct Q4_K_M models, greedy constrained labels and local llama.cpp CPU inference. [Reproduction guide](benchmark-csv.md). No training or prompt tuning on those tickets. Model prices were left unknown.

The weekly read-only check compares the OpenRouter feed with the immutable snapshot and replays regression tests against saved evidence. A failure prompts review. It never updates prices or runs paid inference.


## Run DSPy without local installation

[Open the CPU notebook in Colab](https://colab.research.google.com/github/amirhosein3000/modellens/blob/main/ModelLens.ipynb). Use a free CPU runtime and Run all. No API key is required. Google sign-in and available compute are required. The notebook verifies model and runtime hashes. Export settings from ModelLens and enable upload_settings for a custom prompt. Settings uploaded to Colab are processed in your Google runtime. Keep sensitive data offline. Import settings.result.json under Try your own prompt.

Four precomputed CPU searches are available directly on the site. They use the same synthetic examples, so multiple runs do not constitute independent evidence.

With penalty 2 the [Linux verification run](https://github.com/amirhosein3000/modellens/actions/runs/49870789991) selected candidate 2 (106 calls), while the recorded Windows run selected candidate 4 (104 calls). Runtime and hardware differences may affect selection. The cause has not been isolated.
