# Pi → Serum clone map

Pi source: `~/Projects/pi` (TypeScript monorepo, read-only reference).
LOC counts are pi's `src/**/*.ts`, for scale, not for translation.

| Pi package | LOC | Serum package | Plan |
|---|---|---|---|
| `coding-agent` | ~82k | `packages/serum` | Port last; CLI + interactive loop + tool wiring. Start from `main.ts`, `core/`, `modes/`. |
| `agent` | ~2.6k | `packages/agent` | **Port first** — small, central: `agent-loop.ts`, `agent.ts`, `types.ts`, `stream-fn.ts`. Maps to Blood `std.tasks` + `Channel`/`Sink`. |
| `ai` | ~32k | `packages/ai` | Port **one provider only** (whichever we use). Skip the catalog sprawl (`models.generated.ts`, bedrock, images) until needed. `@derive(std.Json)` replaces most serde code. Needs `crypto.awslc`/`tls.awslc`. |
| `tui` | ~21k | `packages/tui` | Evaluate Blood's `tui`/`terminal`/`vt` packages first (`blood pkg search tui`); may be a thin adapter, not a port. |
| `mcp` | ~5.9k | `packages/mcp` | `blood pkg add mcp` likely covers it; port only the gaps. |
| `schema` | ~4.9k | — | Likely `std.json` + `@derive` + Blood's json-schema support. Decide in Phase 2. |
| `telemetry` | ~1.6k | — | Maps to `std.Log` + Blood `otel`/`metrics` packages. Add `packages/telemetry` only when wiring spans. |
| `durable` | ~38k | — | Deferred. If wanted later, maps to Blood `sql`/`bsqlite` + a commit log; big divergence candidate. |
| `env` | ~3.9k | — | Deferred; remote-exec is a harness decision we haven't made. |
| `chord` | ~87k | — | **Not cloning.** Distributed-object framework; our harness needs are served by `std.tasks` + channels. Revisit only if multi-process UI appears. |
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
