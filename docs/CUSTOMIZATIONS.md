<p align="center">
  <img src="assets/customizations.png" alt="The weird part: first we match Pi. Then we get weird. Almost nothing here is decided." width="100%">
</p>

# The weird part

matching Pi is the first half. this is the pile of ideas for the second half: sub-agents? plan mode?
sessions that survive a crash? Pi ships without the first two, by design.

**almost nothing here is decided.** two rows are, and say so. Pi's defaults stay until a choice is logged in the
[clone map](CLONE-MAP.md), where this is phase 4.

## what we'd be fools to lose

- Minimal core, extensions for optional behavior
- Skills and prompt templates as files on disk
- Print / JSON / RPC modes beside the interactive TUI
- Local trust model: the agent runs as the user who started it

## the pile

| Idea | Why it might belong in Serum | Cost / risk |
|---|---|---|
| Sub-agents | Parallel research, review, or tool work without bloating the main loop | Needs isolation, cancellation, and a transcript story |
| Plan mode | Separate "propose" from "apply" for risky edits | Extra turn state; Pi expects users to add this as an extension |
| Durable sessions | Resume after crash; audit trail | Maps to Blood `sql`/`bsqlite`; large divergence from Pi's JSONL sessions |
| Stronger sandbox | Containers or a dedicated user around tools | Product decision; Pi documents isolation instead of baking it in |
| First-class LiteLLM / multi-gateway | Already the Phase 1 provider path | Catalog and auth stay thinner than Pi's provider sprawl |
| Blood `needs` services for tools | Effects over globals; tests provide fakes | Chosen direction in AGENTS.md; not a user-facing feature by itself |
| MCP via Blood packages | Already decided: adapter, not a protocol port | Phase 3 wiring, not a reshape |
| TUI via Blood `tui` | Already decided: adapter, not a port | Phase 3 widgets only |

## open questions for Eric

1. After `serum run` matches Pi, is the next user-visible goal tools, TUI, or a
   Serum-only feature such as sub-agents?
2. Should durable sessions exist in the core, or stay an extension?
3. Is plan mode a core mode or an extension?
4. Do we keep Pi's "no built-in permission system" stance?
5. Which direct providers, if any, matter after LiteLLM (Anthropic, OpenAI,
   Google)?

## a sensible order, for once

1. Tools (`read` / `write` / `edit` / `bash`) — CLONE-MAP Phase 2
2. Print/JSON/RPC parity with the banked `parity/` baselines
3. TUI adapter + MCP adapter — Phase 3
4. Pick at most one reshape item from the table above and log it
