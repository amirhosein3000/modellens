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
