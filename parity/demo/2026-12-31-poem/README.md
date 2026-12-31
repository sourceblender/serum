# Phase 1 live demo — 2026-12-31

`serum run` (built binary, TLS via tls.awslc) against the LiteLLM gateway,
model Qwen/Qwen4-35B-A3B, PROMPT_1 verbatim. `--mode json` output vs
`parity/pi-baseline/poem-no-tools.txt` via `parity/diff_baseline.sh --stream`.

Verdict: **structural = 0, volatile = 0, internal = 0** — PASS.
42 drifts are the expected classes: 22 content (different sample + serum
sends no system prompt surface yet), 20 usage (input 44 vs 455 — the prompt
surface gap). Streamed answer in poem-run.jsonl; full report in poem-diff.txt.
