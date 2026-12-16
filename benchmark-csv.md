# Local CSV model benchmark

This command runs labelled customer messages through local GGUF models served by the existing llama.cpp `llama-server`. It makes no network inference calls and downloads no weights. Messages remain on this machine. Each model starts and stops its own loopback server.

Input CSV must be UTF-8 with `input,expected` headers. Expected labels are `shipping`, `refund`, `technical`, and `billing`. For example:

```csv
input,expected
Where is my package?,shipping
درخواست بازگشت وجه دارم,refund
```

Run from the repository root, pointing at already present local files:

```powershell
python -m backend.benchmark_csv cases.csv results.csv `
  --runner .local/inference/llama/llama-server.exe `
  --model Qwen-0.5B=.local/inference/qwen-0.5b.gguf `
  --model Qwen-1.5B=.local/inference/qwen-1.5b.gguf
```

Output is a browser-friendly CSV with `input,expected` followed by one column per model name. Individual inference or startup failures are written as `ERROR: ...` in that model's cell; other models and cases continue. The prompt marks case text as untrusted and constrains output to the fixed label set. This is a local classification demonstration, not a quality or equivalence claim. Keep the labels aligned with the task represented by the input data.
