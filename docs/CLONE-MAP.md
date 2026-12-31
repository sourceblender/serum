# Pi → Serum feature-parity map

Serum is an independent implementation in the Blood language. It uses Pi
(https://pi.dev) as a behavioral reference. The goal is feature parity, not a
line-for-line clone.

Pi source: `~/Projects/pi` (TypeScript monorepo, read-only reference).
LOC counts are pi's `src/**/*.ts`, for scale, not for translation.

| Pi package | LOC | Serum package | Plan |
|---|---|---|---|
| `coding-agent` | ~82k | `packages/serum` | Port last; CLI + interactive loop + tool wiring. Start from `main.ts`, `core/`, `modes/`. |
| `agent` | ~2.6k | `packages/agent` | **Port first** — small, central: `agent-loop.ts`, `agent.ts`, `types.ts`, `stream-fn.ts`. Maps to Blood `std.tasks` + `Channel`/`Sink`. |
| `ai` | ~32k | `packages/ai` | Port **one provider only** (whichever we use). Skip the catalog sprawl (`models.generated.ts`, bedrock, images) until needed. `@derive(std.Json)` replaces most serde code. Needs `crypto.awslc`/`tls.awslc`. |
| `tui` | ~21k | `packages/tui` | **Decided 2026-12-31: adapter, not port.** Blood `tui`+`terminal` cover pi's renderer half (diffing, raw mode, Kitty input, `VList` scrollback, headless `TestApp`); port only editor semantics + markdown-transcript widget behavior (~3–5k LOC). See docs/tui-evaluation.md. |
| `mcp` | ~5.9k | `packages/mcp` | **Decided 2026-12-31: use Blood's `mcp` family as-is + thin adapter (~400–700 LOC).** Protocol layer fully covered (`mcp.client`/`.stdio`/`.http`/`.oauth`); port 5 small helpers when tools register MCP servers; defer ~5k agent bridge to the coding-agent slice. See docs/mcp-evaluation.md. |
| `schema` | ~4.9k | — | Likely `std.json` + `@derive` + Blood's json-schema support. Decide in Phase 2. |
| `telemetry` | ~1.6k | — | Maps to `std.Log` + Blood `otel`/`metrics` packages. Add `packages/telemetry` only when wiring spans. |
| `durable` | ~38k | — | Deferred. If wanted later, maps to Blood `sql`/`bsqlite` + a commit log; big divergence candidate. |
| `env` | ~3.9k | — | Deferred; remote-exec is a harness decision we haven't made. |
| `chord` | ~87k | — | **Not implementing.** Distributed-object framework; our harness needs are served by `std.tasks` + channels. Revisit only if multi-process UI appears. |
| `codemode` | ~4.3k | — | Deferred. Blood compiles to wasm itself; model-written-code-in-sandbox may be a native Blood design, not a port. |
| `evals` | ~1.4k | — | Port as `packages/serum` tests + property tests (`blood test --fuzz`) rather than a framework. |
| `apps/roam*` | — | — | Out of scope. |

## Phases

1. **Core loop, one provider, dumb terminal mode.** `agent` port + `ai` single-provider port;
   `serum run "prompt"` prints streamed tokens. No TUI, no MCP, no extensions.
2. **Tools.** Port pi's tool surface (read/write/edit/bash) as Blood services under `needs`;
   RPC/print modes from `coding-agent`.
3. **Interactive UI.** Decide adapter-vs-port for `tui`; skills + prompt templates (Blood
   skills are already the same idea — reuse the `~/.config/opencode/skills` format).
4. **Divergence pass.** Where the harness should differ from pi: sub-agents? plan mode?
   durable sessions? (pi ships without the first two by design.)

## Divergence log

- 2026-12-31 — Initial decision: skip `chord`; use Blood workspace packages instead of an
  object-across-processes framework.
- 2026-12-31 — Initial decision: `schema`/`telemetry`/`mcp` are evaluate-Blood-first, port-gaps-only.
- 2026-12-31 — **Definition of done:** pi feature parity, demonstrated — Blood tests mirror pi's
  `packages/*/test/*.test.ts` as the parity oracle, plus side-by-side runs. First milestone:
  `serum run "prompt"` streams tokens via LiteLLM like pi does.
- 2026-12-31 — `tui`: **adapter, not port.** Blood `tui`/`terminal` are the renderer; only pi's
  editor semantics (kill-ring, word nav, autocomplete providers, history) and themed
  markdown-transcript rendering are ported as widgets. Unblocks `caps: [.Env]` + ffi grant on
  `packages/tui/package.blood` when phase 3 starts.
- 2026-12-31 — `mcp`: no protocol port. pi's promise-based `McpClient` → Blood's sans-I/O
  queue/drain/`feed()` client is a chosen difference (effects over hidden promises).
- 2026-12-31 — `ai`: first provider is the **LiteLLM gateway** (OpenAI-compatible) to exercise
  many endpoints; direct provider integrations (Anthropic, OpenAI, …) are phase 2.
- 2026-12-31 — **JSONL event schema adopted from pi** (`--mode json`): serum reproduces pi's
  `agent_start`/`turn_*`/`message_update`/`tool_execution_*`/`agent_end` stream verbatim so
  baselines in `parity/pi-baseline/` diff structurally against serum output. Golden fixture for
  the agent-loop tests: `parity/pi-baseline/tool-use.txt`.
