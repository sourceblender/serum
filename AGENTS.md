# Serum — agent working notes

**Mission:** build an independent implementation of [Pi](https://pi.dev) (a minimal,
extensible coding-agent harness) in the [Blood](https://github.com/anomalyco/blood)
language, aiming at feature parity, then reshape it heavily for our own harness needs.
Pi's TypeScript source is the behavioral reference, not a spec to match line for line —
port the behavior, then diverge deliberately (divergences: see docs/CLONE-MAP.md).

## First steps for a fresh session

1. The `blood` skill is installed globally (`~/.config/opencode/skills/blood`) and auto-loads
   on `.blood` work. If it hasn't, load it now — it carries the syntax table, std signatures,
   and CLI reference.
2. `blood --version` should print 0.0.28 (toolchain pinned in `workspace.blood`; it's on PATH
   via `~/.zshenv`).
3. `blood test` in this directory — the skeleton should pass.
4. Read [docs/CLONE-MAP.md](docs/CLONE-MAP.md) before porting a package.

## Layout

- `packages/serum` — CLI entry (`serum.main`). Port target: pi `coding-agent` (CLI + RPC parts).
- `packages/agent` — stateful agent loop, tools, events. Port target: pi `agent`.
- `packages/ai` — provider/auth/token-cost layer. Port target: pi `ai`.
- `packages/tui` — flicker-free terminal UI. Port target: pi `tui` (check `blood pkg search tui`
  and `blood guide ui` first — Blood may already have what we need).
- `packages/mcp` — MCP client. **Check `blood pkg add mcp` before porting anything.**

Pi packages we are not implementing yet (chord, codemode, durable, env, evals, schema, telemetry):
decide per-package in docs/CLONE-MAP.md; Blood packages or deliberate omission may win.

## Definition of done (2026-12-31)

**Feature parity with pi, demonstrated — not "we built a harness."** A slice is done only when:

1. It passes tests that **mirror pi's own test suite** (`~/Projects/pi/packages/*/test/*.test.ts`
   is the parity oracle — port the assertions, not just invent convenient ones).
2. The user-visible behavior was **run side by side with pi** (or its output compared) at least once.
3. First demo milestone (Phase 1): `serum run "prompt"` streams tokens end-to-end through the
   LiteLLM gateway — the same prompt given to pi produces the same streamed transcript.
4. Its rows in the [Pi capability checklist](docs/parity/README.md) say `matched` or `different`.

## Rules of the house

- **Reference checkout:** `~/Projects/pi` — read-only. Never edit it; it's a git clone we diff
  against for behavior.
- **Before writing any reusable helper:** `blood pkg search <kw>` + `blood map --sig 'std.*<kw>*'`.
  The skill's "Already Exists" list matters doubly here — Pi hand-rolls things Blood ships
  (json, url, compress, regex, toml, sqlite, http...).
- **Inner loop:** edit → `blood test`. **Finish:** `blood check` + `blood lint`; `blood build`
  for the binary.
- **Port in vertical slices** (one user-visible behavior end-to-end) rather than translating
  whole packages. Each slice: failing test first, mirroring the pi behavior it reproduces.
- **Effects over globals:** pi's env/telemetry/durable concerns map to Blood `needs { ... }`
  services and `provide { ... }` in tests — that's a design upgrade, take it.
- **TLS/crypto:** any provider call needs `crypto.awslc` + `tls.awslc` provided in `main`
  (`allow_ffi: true`). Never ship `crypto.Unaudited` outside tests.
- Blood is pre-alpha: expect syntax churn; `blood rewrite --to X.Y.Z` migrates.

## Divergence policy

Every place we intentionally deviate from pi (naming, dropped features, new harness design)
gets a dated entry in docs/CLONE-MAP.md's divergence log, so future sessions can tell
"port bug" from "chosen difference".
