<p align="center">
  <img src="assets/mcp.png" alt="MCP: the protocol was already in Blood. We're the adapter." width="100%">
</p>

# MCP: Pi's package or Blood's?

**the short version:** we went to port Pi's MCP client and found that Blood had one, plus prompts, which
Pi's client doesn't do. so we use Blood's and write a thin adapter.

the adapter exists. nothing is plugged into it yet, so serum can't use MCP tools today.

the long version is the evaluation as we wrote it. it's a record, so it stays as it was.

Date: 2026-12-31. Reference: pi `packages/mcp/src` (~5.9k LOC) + the agent-side bridge in
pi `coding-agent` (~5.0k LOC, `extensions/mcp/` + `core/mcp-*`). Blood side inspected from the
v0.0.28 registry (`blood pkg add mcp*` in a scratch app; sources under `~/.cache/blood/v1/pkgs`).
Verdict up front: **use Blood's package as-is for the protocol layer; thin adapter only.**

## (a) What Blood ships today

The registry has a whole `mcp` family (all tagged `early`), ~21.8k src LOC + ~13k test LOC:

| Blood package | LOC (src) | What it is |
|---|---|---|
| `mcp` | 4.8k | Dual-era protocol core (handshake 2025-06-18/2025-11-25 **and** stateless 2026-07-28): `Session`, `Catalog`, frames, schema, subscriptions, version negotiation, all content types (text/image/audio/blob/resource-link/embedded). Pure, sans-I/O, on `jsonrpc`. |
| `mcp.client` | 3.1k | Sans-I/O client state machine: queue requests → drain `Outbound` frames → `feed()` inbound. Auto protocol probing (discover↔initialize fallback), `PageCursorTracker` pagination, `x-mcp-header`/`Mcp-Param-*` validation, cancel/progress/timeout, transient-error classification, tolerant per-tool decode. **Has `prompts/list` + `prompts/get` — pi's client does not.** Deliberately drops `sampling`/`roots`/client logging (deprecated in 2026-07-28). |
| `mcp.process` | 0.96k | Client-side stdio subprocess runner: spawn, bounded stderr tail, connect under startup deadline, single-restart legacy fallback. Covers pi's `transports/stdio.ts` + `pipe.ts`. |
| `mcp.http` | 4.9k | Streamable HTTP client **and** server, SSE framing, `Mcp-Session-Id`, live client over `pkg/http`. Caps: `[.Clock,.Fs,.Net,.Process,.Random,.Scheduler]`. |
| `mcp.oauth` | 1.9k | OAuth 2.1: WWW-Authenticate parsing, protected-resource metadata discovery, PKCE flow, dynamic client registration, token handling, loopback callback. Mirrors pi's `oauth/` (~2.0k) almost file-for-file. |
| `mcp.events` / `mcp.tasks` / `mcp.skills` | 2.2k / 1.3k / 2.1k | Extensions pi doesn't ship (events/webhooks, tasks, skills-over-MCP). Free upside. |
| `mcp.testing` | 96 | In-memory `Pair` transport for tests. |

Deps: `jsonrpc` (3.9k), and for http/oauth/skills: `http`, `tls`, `crypto`, `yaml`.
Design divergence from pi: Blood splits transport from protocol and keeps the client sans-I/O
(you drain frames and feed messages yourself); pi hides that behind promises. Behavior parity is
equal or better on: handshake, pagination, subscriptions, progress, cancellation, timeouts,
OAuth, tool-call retry on header mismatch.

## (b) What pi's `mcp` adds on top

Almost nothing at the protocol layer — pi's extras are **harness glue**:

1. **Agent bridge** (in `coding-agent`, not the mcp pkg): `extensions/mcp/index.ts` (1.4k —
   server registration, exposure modes codemode/deferred/direct/hidden, pending namespaces,
   `mcp__<server>__<tool>` naming, resource tools `list_mcp_resources`/`read_mcp_resource`),
   `runtime.ts` (526 — per-server state machine, lazy reconnect on dropped connection, HTTP
   retry backoff, background connect so the first prompt isn't blocked), `tools.ts`,
   `resources.ts`, `oauth.ts` sign-in orchestration, `cli.ts`+`ui.ts` (`/mcp` manager),
   `core/mcp-servers.ts` + `mcp-config-schema.ts` (mcp.json validation).
2. **Small helpers** in the mcp pkg itself: `naming.ts` (45), `output-limit.ts` (77 — cap tool
   output, save overflow), `model-content.ts`+`protocol/content.ts` (~200 — MCP content → model
   content blocks), `input-schema.ts` (40 — normalize tool schemas for declaration),
   `config.ts`+`config-schema.ts` (~370 — mcp.json parse/validate).

Pi's client itself has **no auto-reconnect** (the runtime owns that) — same split as Blood.

## (c) Gap list (pi → Blood), rough LOC

| Gap | Blood status | Port LOC |
|---|---|---|
| mcp.json config parse + validate | not shipped | ~370 |
| Tool naming (`mcp__server__tool`, namespaces, summaries) | not shipped | ~45 |
| Output limit / save-overflow for tool results | not shipped | ~77 |
| MCP content → serum agent content conversion | wire types exist; bridge is serum's | ~200 |
| Input-schema normalization for tool declarations | `mcp` has schema machinery; adapter glue | ~40 |
| `roots/list` | Blood's client leaves it out; done in `packages/mcp/connection.blood` | ~60 |
| Agent bridge (registration, lazy reconnect, exposure, `/mcp` UI, sign-in flow) | none — **belongs to the coding-agent slice**, not the mcp pkg | ~5.0k, deferred |
| Prompts, tasks/skills/events extensions | Blood ships them, pi doesn't | negative gap |

Nothing in pi's `client.ts`, transports, or `oauth/` needs porting: the Blood family covers all
of it with a different (sans-I/O) shape.

## (d) Recommended plan

**Use Blood's package as-is + a thin adapter (~400–700 LOC in `packages/mcp`).**

- Add deps `mcp`, `mcp.client`, `mcp.process` (caps `.Stdio`/`.Clock`/`.Process`), and
  `mcp.http` + `mcp.oauth` when HTTP servers land. All pure except those caps; fits the existing
  `packages/mcp` placeholder (`caps: [.Net, .Process, .Fs]` — revisit when http is added).
- Do **not** port pi's `client.ts`/`transports/`/`oauth/`: rewrite cost buys nothing; Blood's
  client is testable without I/O and speaks both protocol eras plus prompts.
- Port pi's five small helper files (naming, output-limit, model-content, input-schema, config)
  into `serum.mcp` as Blood versions when the **agent/tools slice** (phase 2/3) needs to register
  MCP tools — that's the only consumer. ~700 LOC total.
- Defer the ~5k coding-agent MCP extension (server manager, exposure modes, `/mcp` UI) to the
  coding-agent slice; it's harness wiring, and pi's `runtime.ts` lazy-reconnect design ports
  naturally onto Blood `needs`/services.
- Caveats: every Blood mcp pkg is `early` (API churn expected — `blood rewrite` on bump);
  `mcp.http`/`mcp.oauth` carry the pre-alpha TLS/crypto warning, so pair them with the
  `crypto.awslc`/`tls.awslc` rule from AGENTS.md at integration time.

Divergence note for CLONE-MAP: pi's promise-based client → Blood's sans-I/O queue/feed client is a
chosen difference (effects over hidden promises), consistent with the house policy.
