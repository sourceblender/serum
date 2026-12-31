# Parity harness — demo acceptance artifacts

Rule (AGENTS.md "Definition of done"): the same prompt run through **pi** and through
**serum** must produce the same streamed transcript. This directory holds the evidence.

## Env contract (agreed with the `ai` port — keep these exact names)

Names follow convention: `LITELLM_API_KEY` is LiteLLM's own canonical proxy-key var (matches
pi's `<PROVIDER>_API_KEY` pattern); `LITELLM_API_BASE` matches LiteLLM's `api_base` param name.
`LITELLM_BASE_URL` is accepted as an alias, not preferred.

```sh
export LITELLM_API_BASE="https://<gateway>"   # OpenAI-compatible root; note whether yours needs /v1 appended
export LITELLM_API_KEY="sk-..."              # never committed; loaded from the local environment
export LITELLM_MODEL="<model-id>"            # the demo model
```

## Artifacts to capture

1. **`gateway.md`** — the raw curl probe output (see PROBE below). Redact the key.
2. **`probe.sh`** — reproducible gateway regression check. Prints the same Result
   table as `gateway.md` and exits non-zero on drift.
3. **`pi-baseline/poem.txt`** — output of PROMPT_1 run through pi against the gateway.
4. **`pi-baseline/tool-use.txt`** — output of PROMPT_2 run through pi (must show a tool call,
   e.g. a bash/read round-trip, and its final answer).
5. **`pi-baseline/<model-slug>/`** — the same two prompts against behaviorally
   different gateway models.
6. Note pi's version + the exact command line used at the top of each file.

## PROBE (task 1)

```sh
# LITELLM_API_BASE is preferred; LITELLM_BASE_URL is an alias. Host root or /v1 root.
parity/probe.sh
```

Manual equivalent:

```sh
BASE="${LITELLM_API_BASE:-$LITELLM_BASE_URL}"
curl -N "$BASE/v1/chat/completions" \
  -H "Authorization: Bearer $LITELLM_API_KEY" -H 'content-type: application/json' \
  -d '{"model":"'"$LITELLM_MODEL"'","stream":true,
       "messages":[{"role":"user","content":"say hi"}]}'
```

Pass = lines of `data: {"...delta..."}` ending in `data: [DONE]`, plus a final usage chunk
(note **whether the gateway sends usage in streaming** — the cost-tracking port depends on it;
if absent, note whether `stream_options: {"include_usage": true}` fixes it).

## Fixed prompts (verbatim — do not reword, demo diffs depend on it)

PROMPT_1 (streaming):
> Reply with exactly two lines. Line one: a haiku about terminals. Line two: the word DONE.

PROMPT_2 (tool use):
> Use a tool to list the files in the current directory, then answer: how many files are at
> the top level? Reply with just the number.

## Findings (2026-12-31, from the delivered artifacts)

- **Base URL normalization:** env may carry the host root; the client appends `/v1` iff not
  already present (double `/v1/v1` 404s on this gateway). pi's own `models.json` stores full
  `/v1` roots — same destination, idempotent path there.
- **Streaming usage:** this gateway emits no `usage` unless the request sets
  `stream_options: {"include_usage": true}`; the usage chunk arrives after the finish_reason
  chunk, `choices: []`, before `data: [DONE]`. Cost tracking on the streaming path depends on it.
- **Reasoning channel:** the demo model streams `delta.reasoning_content` before `delta.content`;
  pi maps it to a `thinking` block with `thinkingSignature: "reasoning_content"`. Serum mirrors.
  `google/gemma-4-E4B-it` and `gpt-6-luna` have no reasoning channel.
- **Non-stream usage:** `"stream": false` returns `usage` on the body. This capture omitted
  `completion_tokens_details` and `cost`, which the streaming `include_usage` chunk included.
- **Tool-call argument chunking:** Qwen often emits the whole arguments object in one delta.
  Gemma and GPT-6 Luna split the same JSON across many small deltas.
- **Demo diff is structured:** serum's `--mode json` adopts pi's JSONL event schema
  (`agent_start`/`turn_*`/`message_update{assistantMessageEvent}`/`tool_execution_*`/`agent_end`)
  as a compatibility surface — parity acceptance = diff of two JSONL streams, not prose.

## What we compare at demo time

- Token-by-token reassembly of PROMPT_1 (pi vs serum), modulo whitespace.
- PROMPT_2: same tool call issued, same final answer.

## JSONL parity diff harness (`parity/diff_baseline.sh`)

Acceptance tool for the demo definition of done: **same prompt through pi and
through serum ⇒ same streamed transcript** (the JSONL schema decision logged in
docs/CLONE-MAP.md). Built 2026-12-31.

```
parity/diff_baseline.sh <serum.jsonl> <baseline-file-or-dir> [options]

  --strict           line-by-line compare after normalization (default)
  --stream           streaming parity: collapse delta runs, compare
                     reassembled text/thinking/toolcall-args + event-type
                     sequence; ignores delta segmentation (token boundaries
                     differ between runs)
  --mask-model       mask model/gateway ids (off by default)
  --baseline NAME    member to use when the baseline arg is a directory
  --max N            show first N divergences (default 10)
  --quiet            summary + verdict only
  --json             machine-readable verdict on stdout
  exit: 0 parity · 1 drift · 2 error/usage
```

Example (the requirement-4 proof, real baselines):

```sh
parity/diff_baseline.sh parity/pi-baseline/poem.txt \
                        parity/pi-baseline/poem-no-tools.txt --stream
# -> DRIFT: 0 structural / 19 content / 20 usage / 0 volatile / 0 internal.
#    Diverges ONLY in thinking+text content and usage numbers (different
#    samples), exactly as expected — ids, timestamps, durations, cwd masked.
```

**Implementation: bash wrapper + `parity/diff/compare.py` (python3 stdlib
only).** Chosen over a Blood script deliberately: the harness must run at demo
time on any checkout (including a fresh clone mid-demo) without the blood
toolchain or a built workspace; `json`/`re`/`argparse` cover everything needed.
`parity/diff_baseline.sh` is a 3-line `exec python3` wrapper.

### Normalization (volatile fields, masked per file)

| field | mask |
|---|---|
| `timestamp` (epoch ms **and** ISO), `durationMs`, `wall_time_seconds` | `<ts>` / `<dur>` |
| `id`, `toolCallId`, `responseId` (any depth) | `#k` — sequential per file, first-seen `#0`; repeated ids keep their placeholder so cross-references (toolcall_start ↔ tool_execution_* ↔ toolResult) still align |
| `cwd` keys + machine-local absolute paths (`/tmp`, `/private/tmp`, `/Users`, `/var`, `/home`, `/opt`) inside strings | `<cwd>` / `<path>` |
| `model`/`gateway_model` keys + the same id embedded in text (`--mask-model` only) | `<model>` |

Compared **exactly**: text/thinking/toolcall content, event types, event
order, usage numbers, tool names, tool args, `stopReason`/`rawStopReason`,
tool execution results, `isError`/`aborted`/`willRetry`/`version`,
`contentIndex`. Baseline header blocks (`# pi baseline` + key: value lines)
are skipped; everything from the first JSON-parseable line on must be JSONL.

### Report classes

`structural` (event type/order/shape), `content` (text/thinking/args/prompt),
`usage` (token/cost numbers), `volatile` (a masked field still differing —
masking gap, should always be 0), `internal` (a stream whose deltas don't
reassemble to its own terminal `*_end` content — emitter sanity check).
Divergences name line numbers/spans in **both** files and the field path
(`.message.sections.tools`, `.messages[2].content[1].text`, …). In `--stream`
mode reassembled content reports the full line span of each delta run
(`A:21-29 vs B:21-119`).

### Self-test

```sh
bash parity/diff/selftest.sh        # 25 assertions, all green 2026-12-31
python3 parity/diff/make_fixtures.py  # regenerate parity/fixtures/ (deterministic)
```

Covers: poem vs poem-no-tools confined to content+usage; resampled
tool-use (fresh ids/timestamps/durations) diffing clean; rechunked deltas
stream-clean/strict-drift; gemma (no reasoning channel, many small
toolcall deltas) self-clean; qwen-vs-gemma structural drift; `--mask-model`;
the tiny handcrafted pair (exactly the stopReason divergences, zero volatile
leaks); error exits; `--json`; directory baselines; `--quiet`.

### Schema observations for serum's JSONL emitter

From diffing the five pi baselines (Qwen + gemma + luna):

1. **toolCallId formats vary by model** — `chatcmpl-tool-*` (Qwen), bare
   alphanum (gemma), `call_*` (luna). Mask/emit by key, not by prefix.
2. **`contentIndex` is model-dependent**: with a reasoning channel,
   thinking=0 and text/toolcall=1; without (gemma, luna) text/toolcall=0.
   Reassembly keys on (assistant-message, contentIndex, kind), never on a
   fixed index.
3. **Tool-call argument deltas differ wildly**: Qwen sends the whole arguments
   object in one `toolcall_delta`; gemma/luna split the same JSON across many
   token-sized deltas, and the raw text spacing differs (`{"command":"ls -a"}`
   vs `{"command": "ls -la"}`). Reassembled raw text is segmentation- and
   provider-format-dependent — **do not re-serialize `toolcall_end.arguments`
   from delta text**; keep the parsed object (the harness compares the parsed
   object exactly and the raw reassembly only across streams).
4. **Deltas must reassemble to the terminal `*_end.content`** within a stream
   (the `internal` class checks this); `thinking_end`/`text_end` carry the
   full content plus the final `usage` snapshot, and `usage` updates land on
   the terminal events, not the deltas.
5. `message_update.usage` is a running snapshot (zeros until the terminal
   events); stream mode compares usage on non-delta events only.
6. The system message's `sections`/`toolsAdded` are harness chrome: they
   classify as `content`, so pi-vs-serum diffs will show them until serum's
   prompt surface matches (or the comparison is scoped with `--mask-model` +
   attention to the class table).