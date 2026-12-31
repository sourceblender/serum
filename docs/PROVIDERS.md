# Pi providers vs Serum Phase 1

Read-only inventory of the Pi `packages/ai` reference tree as of 2026-12-31. Serum Phase 1
ports **one** wire API: OpenAI-compatible `/chat/completions`, reached through the
LiteLLM gateway. Direct provider catalogs are Phase 2.

Pi separates two layers:

- **API** (`packages/ai/src/api/`): the wire protocol. Every chat API exports
  `stream` / `streamSimple` (`ProviderStreams`).
- **Provider** (`packages/ai/src/providers/`): a named endpoint. Most providers
  are a base URL, auth env vars, a model catalog, and one or more APIs.

LiteLLM is not a Pi built-in provider. Serum treats it as a custom
`openai-completions` endpoint. Once that streamer exists, every provider below
that lists `openai-completions` is mostly catalog + auth + compat flags.

## Chat APIs

| Pi API | Implementation | Serum plan |
|---|---|---|
| `openai-completions` | `api/openai-completions.ts` | **Phase 1.** LiteLLM and most third-party hosts. |
| `openai-responses` | `api/openai-responses.ts` | Phase 2. OpenAI, xAI, Meta. |
| `azure-openai-responses` | `api/azure-openai-responses.ts` | Phase 2. |
| `openai-codex-responses` | `api/openai-codex-responses.ts` | Phase 2. ChatGPT OAuth. |
| `anthropic-messages` | `api/anthropic-messages.ts` | **Works**, for Anthropic itself. The gateways come next. |
| `google-generative-ai` | `api/google-generative-ai.ts` | Phase 2. |
| `google-vertex` | `api/google-vertex.ts` | Phase 2. |
| `google-interactions` | `api/google-interactions.ts` | Phase 2. Google AI Ultra. |
| `mistral-conversations` | `api/mistral-conversations.ts` | Phase 2. |
| `bedrock-converse-stream` | `api/bedrock-converse-stream.ts` | Phase 2. AWS credentials. |
| `pi-messages` | `api/pi-messages.ts` | Defer. Pi-native protocol. |

Image and classifier APIs (`openrouter-images`, `openai-decisions`,
`typesafe-system-one`, …) are out of Phase 1.

## Providers by API

### `openai-completions` only

These become thin wrappers after the Phase 1 streamer lands:

`ant-ling`, `baseten`, `cerebras`, `cloudflare-workers-ai`, `deepseek`, `groq`,
`huggingface`, `kimi-coding`, `moonshotai`, `moonshotai-cn`, `nvidia`,
`qwen-token-plan`, `qwen-token-plan-cn`, `qwen-token-plan-individual`,
`qwen-token-plan-individual-cn`, `together`, `xiaomi`, `xiaomi-token-plan-ams`,
`xiaomi-token-plan-cn`, `xiaomi-token-plan-sgp`, `zai`, `zai-coding-cn`.

Typical shape, from `providers/groq.ts`:

```ts
createProvider({
  id: "groq",
  baseUrl: "https://api.groq.com/openai/v1",
  auth: { apiKey: envApiKeyAuth("Groq API key", ["GROQ_API_KEY"]) },
  models: Object.values(GROQ_MODELS),
  api: openAICompletionsApi(),
})
```

### Mixed APIs

| Provider | APIs |
|---|---|
| `azure` | `openai-completions`, `azure-openai-responses` |
| `openrouter` | `openai-completions`, `anthropic-messages` (+ images/classifiers) |
| `fireworks` | `openai-completions`, `anthropic-messages` |
| `github-copilot` | `openai-completions`, `openai-responses`, `anthropic-messages` |
| `cloudflare-ai-gateway` | `openai-completions`, `openai-responses`, `anthropic-messages` |
| `opencode` | `openai-completions`, `openai-responses`, `anthropic-messages`, `google-generative-ai` |
| `opencode-go` | same as `opencode` |

### Other chat APIs

| Provider | API |
|---|---|
| `openai`, `xai`, `meta` | `openai-responses` |
| `openai-codex` | `openai-codex-responses` |
| `anthropic`, `minimax`, `minimax-cn`, `vercel-ai-gateway` | `anthropic-messages` |
| `google` | `google-generative-ai` |
| `google-vertex` | `google-vertex` |
| `google-ai-ultra` | `google-interactions` |
| `mistral` | `mistral-conversations` |
| `amazon-bedrock` | `bedrock-converse-stream` |

### Not a chat catalog port

| Provider | Why |
|---|---|
| `faux` | Test double. Port when agent e2e tests need a scripted stream. |
| `radius` | Dynamic gateway catalog + OAuth. |
| `typesafe` | Classifier API only. |

## Tests to mirror later

Phase 1, after the LiteLLM streamer exists:

- `packages/ai/test/sse.test.ts`
- `packages/ai/test/stream.test.ts`
- `packages/ai/test/tokens.test.ts`
- `packages/ai/test/retry.test.ts`
- `packages/ai/test/openai-completions-*.test.ts`
- `packages/ai/test/faux-provider.test.ts`

Phase 2, per API:

- `anthropic-*.test.ts`
- `openai-responses-*.test.ts`
- `google-*.test.ts`
- `bedrock-*.test.ts`
- `providers.test.ts`, `preferred-providers.test.ts`

Do not port `models.generated.ts` or the per-provider `*.models.ts` catalogs
until a direct provider is actually wired. LiteLLM already fronts many of those
model IDs.

## What Serum should not do yet

- Do not add provider modules under `packages/ai` while the LiteLLM stream
  contract is still moving.
- Do not copy Pi's generated catalog.
- Do not implement OAuth, images, or classifiers in Phase 1.
