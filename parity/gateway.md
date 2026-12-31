# Gateway probe

Date: 2026-12-31
Gateway: SourceBlender LiteLLM
Model: `Qwen/Qwen4-35B-A3B`

## Env contract used

Preferred names from `parity/README.md`:

```sh
export LITELLM_API_BASE="https://litellm.sourceblender.network"   # host root; client appends /v1 if missing
export LITELLM_API_KEY="…"                                      # from ~/.config/opencode/litellm-api-key; never committed
export LITELLM_MODEL="Qwen/Qwen4-35B-A3B"
```

This probe was originally run with the alias `LITELLM_BASE_URL` set to the same
host root. `LITELLM_BASE_URL` remains accepted.

Notes:

- The README PROBE calls `"$BASE/v1/chat/completions"` with `BASE="${LITELLM_API_BASE:-$LITELLM_BASE_URL}"`, so the host root has no trailing `/v1`.
- OpenAI-compatible clients and Pi `models.json` want the `/v1` root: `https://litellm.sourceblender.network/v1`.
- `"https://litellm.sourceblender.network/v1/v1/chat/completions"` returns HTTP 404.
- The key lives in `~/.config/opencode/litellm-api-key`. It is not in this file.

## Result

| Check | Result |
|---|---|
| `GET /v1/models` | HTTP 200, 13 models, includes `Qwen/Qwen4-35B-A3B` |
| Default `stream: true` | HTTP 200, `data:` delta lines, ends with `data: [DONE]` |
| Default stream usage | **absent** — final chunk has `finish_reason: stop` and empty `delta`, then `[DONE]` |
| `stream_options: {"include_usage": true}` | HTTP 200, same delta/`[DONE]` shape, **plus a final usage chunk** before `[DONE]` |
| Reasoning | This model streams `delta.reasoning_content` before `delta.content` |

Cost tracking on the streaming path needs `stream_options.include_usage = true`. Without it the gateway does not emit `usage`.

Usage chunk observed with `include_usage`:

```json
{"completion_tokens":30,"prompt_tokens":24,"total_tokens":54,"completion_tokens_details":{"reasoning_tokens":16,"text_tokens":14},"prompt_tokens_details":{"cached_tokens":0},"cost":0.0}
```

## Command

```sh
curl -N "$LITELLM_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'content-type: application/json' \
  -d '{"model":"'"$LITELLM_MODEL"'","stream":true,
       "messages":[{"role":"user","content":"say hi"}]}'
```

## Raw default stream (`stream: true`, no `stream_options`)

```
data: {"id":"chatcmpl-a939f391276daa04c76b51473ec600ba","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"content":"","role":"assistant"},"finish_reason":null}]}

data: {"id":"chatcmpl-a939f391276daa04c76b51473ec600ba","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"reasoning_content":"The"},"finish_reason":null}]}

data: {"id":"chatcmpl-a939f391276daa04c76b51473ec600ba","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"reasoning_content":" user just said \"say hi\"."},"finish_reason":null}]}

data: {"id":"chatcmpl-a939f391276daa04c76b51473ec600ba","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"reasoning_content":" Simple friendly"},"finish_reason":null}]}

data: {"id":"chatcmpl-a939f391276daa04c76b51473ec600ba","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"reasoning_content":" response."},"finish_reason":null}]}

data: {"id":"chatcmpl-a939f391276daa04c76b51473ec600ba","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"content":"Hi"},"finish_reason":null}]}

data: {"id":"chatcmpl-a939f391276daa04c76b51473ec600ba","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"content":"! 👋 What"},"finish_reason":null}]}

data: {"id":"chatcmpl-a939f391276daa04c76b51473ec600ba","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"content":" can"},"finish_reason":null}]}

data: {"id":"chatcmpl-a939f391276daa04c76b51473ec600ba","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"content":" I help you with"},"finish_reason":null}]}

data: {"id":"chatcmpl-a939f391276daa04c76b51473ec600ba","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"content":"?"},"finish_reason":null}]}

data: {"id":"chatcmpl-a939f391276daa04c76b51473ec600ba","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"finish_reason":"stop","index":0,"delta":{}}]}

data: [DONE]
```

## Raw stream with `stream_options.include_usage`

```
data: {"id":"chatcmpl-ff2d3219e43155957b7ead53cc269038","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"content":"","role":"assistant"},"finish_reason":null}]}

data: {"id":"chatcmpl-ff2d3219e43155957b7ead53cc269038","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"reasoning_content":"The"},"finish_reason":null}]}

data: {"id":"chatcmpl-ff2d3219e43155957b7ead53cc269038","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"reasoning_content":" user just said \"say"},"finish_reason":null}]}

data: {"id":"chatcmpl-ff2d3219e43155957b7ead53cc269038","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"reasoning_content":" hi\". Simple"},"finish_reason":null}]}

data: {"id":"chatcmpl-ff2d3219e43155957b7ead53cc269038","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"reasoning_content":" greeting"},"finish_reason":null}]}

data: {"id":"chatcmpl-ff2d3219e43155957b7ead53cc269038","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"reasoning_content":". Respond"},"finish_reason":null}]}

data: {"id":"chatcmpl-ff2d3219e43155957b7ead53cc269038","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"reasoning_content":" warmly and"},"finish_reason":null}]}

data: {"id":"chatcmpl-ff2d3219e43155957b7ead53cc269038","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"reasoning_content":" briefly."},"finish_reason":null}]}

data: {"id":"chatcmpl-ff2d3219e43155957b7ead53cc269038","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"content":"Hi"},"finish_reason":null}]}

data: {"id":"chatcmpl-ff2d3219e43155957b7ead53cc269038","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"content":" there"},"finish_reason":null}]}

data: {"id":"chatcmpl-ff2d3219e43155957b7ead53cc269038","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"content":"! 👋 What"},"finish_reason":null}]}

data: {"id":"chatcmpl-ff2d3219e43155957b7ead53cc269038","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"content":" can"},"finish_reason":null}]}

data: {"id":"chatcmpl-ff2d3219e43155957b7ead53cc269038","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"content":" I help you with"},"finish_reason":null}]}

data: {"id":"chatcmpl-ff2d3219e43155957b7ead53cc269038","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"index":0,"delta":{"content":"?"},"finish_reason":null}]}

data: {"id":"chatcmpl-ff2d3219e43155957b7ead53cc269038","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[{"finish_reason":"stop","index":0,"delta":{}}]}

data: {"id":"chatcmpl-ff2d3219e43155957b7ead53cc269038","created":1798732663,"model":"Qwen/Qwen4-35B-A3B","object":"chat.completion.chunk","system_fingerprint":"fp_2ed994b02ec86dd0","choices":[],"usage":{"completion_tokens":30,"prompt_tokens":24,"total_tokens":54,"completion_tokens_details":{"reasoning_tokens":16,"text_tokens":14},"prompt_tokens_details":{"cached_tokens":0},"cost":0.0}}

data: [DONE]
```
