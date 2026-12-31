<p align="center">
  <img src="assets/blood-first.png" alt="Blood first: before you write it, check if Blood has it. It usually does." width="100%">
</p>

# Blood first

Pi had to build a lot of its own furniture. Blood comes furnished.

so there's one rule, and it is not a joke: every reusable helper must survive
`blood pkg search <kw>` + `blood map --sig 'std.*<kw>*'` before it gets written. this is the map of
what's already on the shelf.
Verified against the v0.0.28 registry on 2026-12-31.

## what's on the shelf

| Pi hand-rolls | Blood already ships | Slice |
|---|---|---|
| Agent loop concurrency, cancellation | `std.tasks` (PoolTasks, `fork`/`all`/`race`, `par_map`, `with_timeout`, scope tokens) | agent |
| Event streaming / pub-sub | `std.sync.Channel<T>` / `Sink<T>` (unbounded, `recv_timeout`, `with_receiver`, `.sink()`, `.share()`) | agent |
| Deterministic test harness | `std.sim` (SimHost, Sim{Tape,Clock,Net,Env}Store), `std.sys.Clock.{Test,Fixed}` | all |
| LLM HTTP + SSE streaming | `http` package (HTTP/1.1+2 clients, routing, **SSE**, WebSockets); `http.tls` for HTTPS | ai |
| JSON / serde / schemas | `std.json` + `@derive(std.Json)`; `@derive(std.JsonSchema)` → `json_schema()` | ai, schema |
| Constrained model output | `grammar` package (JSON Schema / regex / EBNF) | replaces pi `schema` |
| MCP client (JSON-RPC, transports) | `mcp` family: `mcp.client`, `mcp.stdio`, `mcp.http`, `mcp.tasks`, `mcp.skills`, `mcp.oauth`, `mcp.events`; `jsonrpc` underneath | mcp |
| Diff / patch / three-way merge (edit tool) | `diff` package [ffi] | tools |
| Directory walking (read/list tools) | `walk` (follows `.gitignore`), `std.sys.Fs.list` | tools |
| Markdown → terminal (assistant output) | `md` package (Markdown+GFM → HTML or terminal text) | tui |
| Terminal UI | `tui` + `terminal` + `vt` + `ansi` + `pty`; `blood guide ui` | tui |
| Provider config (env/dotenv/TOML) | `config` package | ai |
| Retries / backoff / rate limits | `schedule` (retry/backoff/jitter/cron), `ratelimit` (GCRA), `cache` (LRU/TTL/single-flight) | ai |
| Crypto/TLS backends | `crypto.awslc` + `tls.awslc` in `main` (allow_ffi); `crypto.Unaudited`/`tls.Unaudited` tests only | ai |

## the rules

these decide whether a port gets in.

1. **No hand-rolled SSE parsing, diffing, JSON-schema, terminal emulation, or retry loops**
   in Serum code unless the registry check came up empty and the report says so.
2. **Effects over globals:** pi's env/config/telemetry → Blood `needs { ... }` + `provide { ... }`;
   tests use `std.sim` / provided stubs, never live network outside one marked integration test.
3. **Every divergence from pi** gets a dated entry in `docs/CLONE-MAP.md` — the subagent reports
   them, the gatekeeper logs them.
4. **TLS/crypto:** `crypto.awslc` + `tls.awslc` provided in `main`; `crypto.Unaudited` never
   ships outside tests.
5. Subagent reports must state, per package: which registry packages were used, which were
   checked and rejected (with reason), and what was hand-rolled anyway.

## things we learned the hard way

47 scratch experiments died for this list (agent port, 2026-12-31). don't repeat them:

- A `fork` may borrow an outer `Sink`/`Channel` but must call `.share()` **inside** the fork.
- Linear state in a layer needs a `move` param + `defer` to release.
- `Shared<Mutex<T>>` release needs `release_mutex` (`release_mutex_with` for linear `T`).
- `provide { ... }` works inside helper fns and forks.
- `buf<T>` needs `.view_of()` to iterate.
- `match` on a borrowed enum yields **views** — clone the value or match an owned clone.
- `??` binds looser than `==`.
- A dep's `caps` must stay within the consumer's ceiling — shrinking `serum.agent` caps
  requires shrinking `packages/ai/package.blood` first.
