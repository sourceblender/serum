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