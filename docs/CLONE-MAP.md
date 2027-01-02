<p align="center">
  <img src="assets/clone-map.png" alt="Clone map: what we took from Pi, what we left, and what we changed on purpose." width="100%">
</p>

# Clone map

serum does what [Pi](https://pi.dev) does, written again in Blood. we copy the behavior, not the lines.

this page is how we keep that honest: the plan for each Pi package, the phases, and
[a dated log](#divergence-log) of every place we differ on purpose. if serum does something Pi doesn't and
it isn't in the log, it's a bug.

Pi source: `~/Projects/pi` (TypeScript monorepo, read-only reference).
LOC counts are pi's `src/**/*.ts`, for scale, not for translation.

| Pi package | LOC | Serum package | Plan |
|---|---|---|---|
| `coding-agent` | ~82k | `packages/serum` | Port last; CLI + interactive loop + tool wiring. Start from `main.ts`, `core/`, `modes/`. |
| `agent` | ~2.6k | `packages/agent` | **Port first** — small, central: `agent-loop.ts`, `agent.ts`, `types.ts`, `stream-fn.ts`. Maps to Blood `std.tasks` + `Channel`/`Sink`. |
| `ai` | ~32k | `packages/ai` | Port **one provider only** (whichever we use). Skip the catalog sprawl (`models.generated.ts`, bedrock, images) until needed. `@derive(std.Json)` replaces most serde code. Needs `crypto.awslc`/`tls.awslc`. |
| `tui` | ~21k | `packages/tui` | **Decided 2026-12-31: adapter, not port.** Blood `tui`+`terminal` cover pi's renderer half (diffing, raw mode, Kitty input, `VList` scrollback, headless `TestApp`); port only editor semantics + markdown-transcript widget behavior (~3–5k LOC). See docs/tui-evaluation.md. |
| `mcp` | ~5.9k | `packages/mcp` | **Decided 2026-12-31: use Blood's `mcp` family as-is + thin adapter (~400–700 LOC).** Protocol layer fully covered (`mcp.client`/`.stdio`/`.http`/`.oauth`); port 5 small helpers when tools register MCP servers; defer ~5k agent bridge to the coding-agent slice. See docs/mcp-evaluation.md. |
| `schema` | ~4.9k | `serum.schema` | Ported. `blood pkg search` has no JSON Schema validator. |
| `telemetry` | ~1.6k | `packages/telemetry` | Ported. Pi's contract, its in-memory adapter and its text tree. Blood's `otel` can stand behind it as an adapter. |
| `durable` | ~38k | — | Deferred. If wanted later, maps to Blood `sql`/`bsqlite` + a commit log; big divergence candidate. |
| `env` | ~3.9k | — | Deferred; remote-exec is a harness decision we haven't made. |
| `chord` | ~87k | — | **Not implementing.** Distributed-object framework; our harness needs are served by `std.tasks` + channels. Revisit only if multi-process UI appears. |
| `codemode` | ~4.3k | — | **In scope since 2026-12-31** (rows in `docs/parity/work.md`). The tool runs and looks tools up; `models` and the chat's view of it are still to come. |
| `evals` | ~1.4k | — | Port as `packages/serum` tests + property tests (`blood test --fuzz`) rather than a framework. |
| `apps/roam*` | — | — | Out of scope. |

## Phases

1. **Core loop, one provider, dumb terminal mode.** ✅ **DONE 2026-12-31** — live demo passed:
   `serum run` streams via LiteLLM gateway over audited TLS; JSONL vs pi baseline diff =
   **structural 0** (evidence banked in `parity/demo/2026-12-31-poem/`; 159/159 tests).
   Known gap carried into Phase 2: serum sends no system prompt surface (usage.input 44 vs pi's 455).
2. **Tools.** Port pi's tool surface (read/write/edit/bash) as Blood services under `needs`;
   RPC/print modes from `coding-agent`.
3. **Interactive UI.** Decide adapter-vs-port for `tui`; skills + prompt templates (Blood
   skills are already the same idea — reuse the `~/.config/opencode/skills` format).
4. **Divergence pass.** Where the harness should differ from pi: sub-agents? plan mode?
   durable sessions? (pi ships without the first two by design.)

What is left, row by row: [docs/parity/](parity/README.md).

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
- 2027-01-01 · `input_for` in `packages/mcp/connection.blood`: **answering a server that asks for more**, from `answerResult` and
  `answerInputRequests` in pi's `mcp/src/client.ts`. Servers hear that Serum has `roots`, so they may ask which folder a
  conversation is about: with a request of their own, or on the newer protocol inside the answer to a call, which is then sent
  again with the folder, 16 times at most. Questions for the user or the model are refused, in pi's words. Older servers hear
  "Method not found" without the method's name, which Blood's client leaves out.
  A tool call that has been answered with a question is never started over, as the server may have done part of it. pi does
  that when the server then turns down the headers.
- 2026-12-31 — `ai`: first provider is the **LiteLLM gateway** (OpenAI-compatible) to exercise
  many endpoints; direct provider integrations (Anthropic, OpenAI, …) are phase 2.
- 2026-12-31 — **JSONL event schema adopted from pi** (`--mode json`): serum reproduces pi's
  `agent_start`/`turn_*`/`message_update`/`tool_execution_*`/`agent_end` stream verbatim so
  baselines in `parity/pi-baseline/` diff structurally against serum output. Golden fixture for
  the agent-loop tests: `parity/pi-baseline/tool-use.txt`.
- 2026-12-31 — RPC input reads one LF-delimited record at a time, including a final unterminated
  record. Serum bounds a record to 16 MiB and closes the connection with a stderr diagnostic if
  it exceeds that limit. Parse errors use the same response envelope and report Blood's byte
  offset and expected token.
- 2026-12-31 — RPC streams text turns through the shared conversation loop. It reads the next command after settlement. Images, in-flight abort and queued prompts were pending then.
- 2026-12-31 — `rpc` and `--mode rpc` can open a saved conversation with `--session` or `--continue`.
  `get_messages` returns the active branch using the saved message schema, without requiring provider
  credentials. Different on purpose: an ID found in another project fails with a stderr diagnostic
  instead of reading a fork confirmation from the protocol input. Pass the explicit path to open it.
- 2026-12-31 — `agent`: **callbacks → services.** pi's `StreamFn`, `AgentTool.execute` /
  `prepareArguments` and every `AgentLoopConfig` hook become Blood services (`Stream`, `Tools`,
  `Hooks`) that the loop declares in `needs` and hosts/tests wire with `provide`. Blood has no
  stored capturing closures, so this is forced by the language and it *is* the "effects over
  globals" upgrade AGENTS.md asks for. `Hooks.None` / `Tools.None` / `Stream.None` are the
  "not configured" defaults; test layers forward with `..`.
- 2026-12-31 — `agent`: **event sink → channel.** pi's awaited `AgentEventSink` + `EventStream`
  become one `std.sync.Sink<AgentEvent>` (unbounded channel). The `Agent` runs the loop in a
  `fork` and drains the channel itself, reducing state *before* forwarding each event to the host
  sink, which keeps pi's "state is updated before listeners see the event" order and makes run
  settlement mean "every event was forwarded".
- 2026-12-31 — `agent`: **parallel tools → `std.tasks`.** pi's `Promise.all` over prepared calls
  becomes `scope { fork { .. } }` per deferred call. Each fork owns a private update channel
  (closed when `execute` returns, so late updates are dropped exactly like pi's
  `acceptingUpdates`), emits its own `tool_execution_end` in completion order, and reports its
  finalized outcome through a channel the parent orders by source index.
- 2026-12-31 — `agent`: **`AbortSignal` → `std.tasks.CancelToken`.** Hosts own a `CancelSource`
  and pass the token; a struct cannot own linear state, so `Agent` has no `abort()` and the
  "abort while a run is active" tests drive cancellation from a tool/hook layer.
- 2026-12-31 — `agent`: **`CustomAgentMessages`/`convertToLlm` dropped.** `AgentMessage` *is*
  `serum.ai.Message`, so conversion is the identity; `transformContext` survives as
  `Hooks.transform_context`. Reintroduce a wrapper type only if a custom message kind appears.
- 2026-12-31 — `agent`: **tool-result message fields.** serum.ai's `ToolResultMessage` has no
  `details`/`usage`/`durationMs`, so those stay on `tool_execution_end`; pi's
  `records how long execute() took` assertion is adapted to the event. Add the fields in the `ai`
  slice and the loop will forward them.
- 2026-12-31 — `agent`: tool arguments go through `serum.schema` before a tool runs, with pi's error
  text. The schema is compiled for every call; pi keeps one compiled copy per tool.
- 2026-12-31 — `agent`: **tool updates are drained at settle time**, not pumped while `execute`
  runs (a per-call channel plus a drain loop). Order and drop-after-settle semantics match pi;
  liveness does not. Upgrade path: a pump fork per call once a tool needs live progress.
- 2026-12-31 — `agent`: **provider plumbing deferred to `ai`.** `getApiKey`, `identity` /
  `PI_ATTRIBUTION`, `onPayload`/`onResponse`/`onProviderStreamEvent`,
  `transport`, `maxRetryDelayMs` are not in `StreamOptions` (which carries `thinking_level`,
  `session_id`, `api_key`, `signal`); `agent_settled` is an Agent-wrapper event the low-level loop
  does not emit.
- 2026-12-31 — `ai` streaming parser: pending scalar rides the innermost **copy** (pi
  `#copyOpenPath`), not the live frame — fixes a leaked `1` into the next snapshot (found by
  differential fuzz vs pi oracle).
- 2026-12-31 — `ai`: `snapshot()` returns a region-borrowed **view** + `revision()` for
  change-detection (pi returns shared objects / compares identity); callers `.to_owned()`
  before the next parser call. `ToolCallArgumentsStream` follows the same rule: `append`/`replace`
  return a view and `revision()` never repeats, also across a restart.
- 2026-12-31 — `ai`: **no `JsonChange[]`/`Mirror` change-reporting** — pi's change tests became
  snapshot-state tests; one >32-levels report-shape test skipped (unobservable).
- 2026-12-31 — `ai`: `work_copied` stands in for pi's `allocatedBytes` cost oracle (no GC
  profiler); close-publish by move makes closing d nested frames O(d), not O(d²).
- 2026-12-31 — `ai`: fuzz chunking rounds to **UTF-8 char boundaries** (Blood slices trap
  mid-glyph; pi's UTF-16 can split surrogate pairs — escaped pairs cover the join).
- 2026-12-31 — `ai`: numbers keep **exact text**; all comparisons numeric-aware
  (`as_f64() == None` on overflow mirrors JS `Infinity == Infinity`).
- 2026-12-31 — `ai` transport: OpenAI-SDK + fetch override → **`Wire` service**
  (`Wire.Live` over `http` SSE / `Wire.Canned` fake replaying raw SSE); no hand-rolled framing.
- 2026-12-31 — `ai`/`agent`: events carry **only what changed**. Pi puts the whole message on every
  event (`partial`, and `message` on `message_update`) as one shared object; Blood would copy it per
  event. `serum.ai.AssistantFold` rebuilds the message for whoever needs it, tool arguments included.
  The running usage is its own provider event (`UsageUpdate`) and rides on `MessageUpdate.usage`.
  A tool call's id or name that arrives after the call opened rides on its `ToolcallDelta`.
  `--mode json` keeps pi's lines, which drop the cumulative message too. A mid-stream `responseId` /
  `responseModel` shows only on the final message.
- 2026-12-31 — `agent`: `Stream.stream` pushes events into a sink and returns the final message; the
  loop runs it in a fork and forwards while the response arrives (pi's `for await`).
- 2026-12-31 — `ai` not ported (phase 2): retries/`schedule`, payload/response hooks,
  prompt-cache, `sanitizeSurrogates`, context clamping, OpenRouter extras, opaque reasoning replay.
- 2026-12-31 — `serum`: env → `Config` service; `serum run` forks the loop and prints its events
  as they arrive, in both modes (thinking on stderr).
- 2026-12-31 — `serum` JSONL: no `session`/`agent_settled` events; no `durationMs`/`thinkingLevel` (both there since);
  `totalFromProvider` only post-usage-chunk. Diff harness masks these classes.
  *(Superseded by the 2026-12-31 live-demo entries below for `session`/`agent_settled` and the
  system message event pair.)*
- 2026-12-31 — **TLS is real, and it lives in `serum.main`, not in `serum.ai`.** `packages/serum`
  gained `Dep { name: "http.tls", … }` + `Dep { name: "tls.awslc", allow_ffi: true, caps: [.Fs,
  .Random] }`; `main` provides `serum.ai.Wire.Host` (machine layers + DNS + `Wire.Live`, no TLS
  layer) together with `http.tls.Live`, `tls.awslc.Sys` and `tls.awslc.Live` — Blood's `http.Tls`
  seam over the audited AWS-LC backend, as AGENTS.md's TLS/crypto rule asks. `serum.ai` stays
  FFI-free: the TLS backend is a host/deployment choice, and `Wire.CleartextHost` (`http.TlsNone`)
  is kept for a local `http://` gateway. **No new root `Grant` was needed** — `workspace.blood`'s
  existing `via: ["http", "tls"]` / `["http", "tls.io"]` grants already approve the shared
  transitive deps, and the new caps were approved on the direct `serum` dep edges.
- 2026-12-31 — **`crypto.awslc` deliberately not wired.** The skill's "real apps" recipe names
  `crypto.awslc` + `tls.awslc`, but nothing on the HTTPS path requests `crypto.Crypto` (the locked
  `http` package has zero `crypto.Crypto` references and `tls.awslc` depends only on `tls`), so
  adding it would be an unused FFI link. Revisit when a `crypto.Crypto` consumer appears.
- 2026-12-31 — **a gateway on a private address needs `--allow-private`.** `http`'s fail-closed
  egress policy refuses private addresses unless it is passed; the demo command is
  `serum run --allow-private [--mode json] "<PROMPT_1>"` with `LITELLM_API_BASE/_API_KEY/_MODEL`.
- 2026-12-31 — **`serum` JSONL now carries pi's `session` header and `agent_settled` tail**
  (`stream_lines` in `packages/serum/jsonl.blood`): `session` is `{type, version: 3, id, timestamp,
  cwd}`, `agent_settled` is `{type, aborted}`. Both are pi's session-layer / `Agent`-wrapper lines
  the low-level loop never emits, so `run` writes them around the agent events — the event
  sequence now matches pi's baseline exactly (`--stream` structural divergences: 0). The session
  `timestamp` is epoch milliseconds where pi writes an ISO string (the harness masks the field).
- 2026-12-31 — **`serum run` seeds an empty system message** so the transcript opens like pi's
  (system `message_start`/`message_end` before the prompt). Its prompt surface is still empty —
  no `sections` (preamble/tools/rules/docs/model/cwd) — and `convert_messages` skips an empty
  system message, so the provider request is unchanged. Visible as content drift, plus pi's larger
  `usage.input` (455 vs serum's 44 for PROMPT_1: pi sends its preamble, serum sends nothing).
- 2026-12-31 — `serum.tools`: **`read` for text files is live in `serum run`** (pi
  `core/tools/{read,truncate,path-utils}.ts`), through the `Tools.Builtin(place)` layer. Images are
  covered in the next entry.
  - `offset` and `limit` must be whole numbers and `limit` must not be negative. pi slices with
    whatever it gets (`limit: -1` drops the last line and then suggests `offset=0`); here the model
    gets an error it can act on.
  - File errors keep Node's wording (`ENOENT: no such file or directory, access '…'`).
  - `read`, `write` and `edit` don't watch the abort signal, so they finish what they started.
  - POSIX paths only: pi's Git Bash and WSL drive paths are not ported.
- 2026-12-31 — `serum.tools`: **`read` attaches images** (pi `utils/{mime,image-process,image-resize-core,exif-orientation}.ts`),
  on Blood's `image` package. `image.normalize` looked ready-made, but its size rules differ from
  pi's and it ignores photo rotation, so only the codecs and the resizer are used. Divergences:
  - PNG or JPEG is still "whichever is smaller", but Blood's PNGs are smaller than pi's, so it picks
    PNG more often.
  - A transparent picture sent as JPEG goes on white. Pi shows the colour hidden under the
    transparency.
  - A file that is cut off is left out with pi's own "Image omitted" note. Pi's decoder accepts some
    of these and sends the damaged file on.
  - A very thin picture is never scaled to a height or width of 0; pi leaves it out.
  - Not ported yet: a model's own size limits (`inputLimits.images.resize`) and the user-only warning
    that the model can't see images. Both need a model catalog.
- 2026-12-31 — `serum.ai`: a model without image input gets pi's "(image omitted: ...)" notes
  (`api/transform-messages.ts`). A model whose gateway doesn't say gets them too.
- 2026-12-31 — `serum.tools`: **`write`** (pi `core/tools/write.ts`). It writes into the file itself,
  as pi does; `std.sys.write_text` swaps in a new file, which turns a link into a separate private
  one.
- 2026-12-31 — `serum.agent`: pi's file queue (`core/tools/file-mutation-queue.ts`) is an answer the
  tools give, not a lock they take: `Tools.changed_files` names the files a call will change, and the
  loop runs calls that share one in order. Two divergences:
  - A call waits as a whole, so it also starts looking its file up only when its turn comes.
  - Two calls that share no file still wait for each other when a third shares a file with both.
  - pi's queue covers every session in the process; this order covers the calls of one message. It
    matters once one process runs several sessions.
- 2027-01-01 · `serum.telemetry`: **spans and measurements** (pi `packages/telemetry`), and a model request as one
  (`stream_reply_within`, pi `packages/ai/src/telemetry.ts`). Like pi's, Serum's own program sends nothing anywhere: this is
  for programs that build on these packages. What differs:
  - An adapter is a layer of the service `Telemetry`. A place in the tree is a value, `Spot`, that you pass along.
  - Work that fails marks its span as wrong without a name or message, unless it set a status itself. Pi copies them from
    JavaScript's `Error`.
  - Instead of a schema written as data, attributes are a struct with `Facts`. The compiler checks them; there's no schema to
    read at run time.
  - Times of spans are whole microseconds where pi has milliseconds with a fraction. The text tree looks the same, except that
    it also writes out DEL and C1 control characters inside attribute values. Pi lets those through to the terminal.
  - Pi's list of checks for other people's adapters (`/testing`) isn't a library here. They are the tests of this package.
  - Serum has no deferred replies, so there is no `pi.ai.poll`. Extensions can't hand in a place for their requests yet.
- 2026-12-31 — `serum.schema`: **JSON Schema (drafts 2020-12 and 7) with pi's messages and argument
  repair** (pi `packages/schema`). `packages/schema/fixtures/` holds pi's answers to the JSON Schema
  project's test suite and to every call pi's own schema tests make. Divergences:
  - `format`: the three that read a web address (`url`, `iri`, `iri-reference`) use `std.url`, which
    skips two of JavaScript's checks on international host names. A host that mixes writing directions
    or misplaces an invisible joiner is accepted here and refused by pi. `regex` refuses groups nested
    more than 500 deep.
  - No builders (`obj`, `str`, ...): they exist to give TypeScript static types. Schemas here are JSON.
    For the same reason there are no `bigint`, `undefined` or byte values.
  - A schema that applies itself to the same value for ever (`{"$ref": "#"}`) refuses the value at that
    place, or fails to compile when unresolved `$ref`s do. Pi reports JavaScript's stack overflow; here
    that would end the program.
  - In draft 7, keywords beside a `$ref` are ignored for repairs too. Pi ignores them when checking but
    still repairs by them.
  - Patterns are JavaScript's, translated for Blood's `regex`. One that needs lookaround or a
    back-reference stops at a step limit and then doesn't match, where JavaScript would hang. The reason
    given for a malformed pattern is in Blood's words.
- 2026-12-31 — `serum.tools`: **`edit`** (pi `core/tools/{edit,edit-diff}.ts`). 30,000 random edits gave
  pi's result, diff, patch or error, byte for byte. The line diff follows the `diff` package pi uses,
  since another shortest diff can line up differently. Blood has no NFKC, so
  `tools/unicode_table.blood` is generated. Divergences:
  - A file that isn't UTF-8 is refused. Pi writes replacement characters over the bytes it can't read.
  - A pipe or device is refused; pi tries to read it.
  - The streaming preview belongs to the TUI and isn't here yet.
- 2026-12-31 — `serum.ai` + `serum`: **the model list comes from LiteLLM** (`/v1/model/info`). Pi has no
  LiteLLM discovery; there you type every model and its limits into `models.json`. `load_catalog` is the
  one call for `--list-models`, the picker and a run. Different from pi's own catalogs on purpose:
  - A limit, price or ability nobody reported is unknown. Pi fills in 128,000 and 16,384 tokens, `$0`
    and "no". A reported price of 0 is free. Older LiteLLM versions also send 0 for a price nobody
    set, and that can't be told apart.
  - Input and output limits are separate, because LiteLLM reports them so. It has no total, so
    `context_window` stays unknown. Its `max_tokens` means different things on different rows and is
    ignored.
  - A model listed once for each machine is one model, with what holds on all of them.
  - `serum run` refreshes a list that's missing or four hours old. Pi's print mode never does, so a new
    model there has no details until you open the interactive app. A failed refresh doesn't stop the run.
  - A run's cost is still a number, so an unknown price adds 0 to it, as in pi. Whoever shows a cost has
    to check `model.cost` for prices that are unknown.
  - The saved list belongs to one gateway and one key; the key itself isn't in it, only a keyed hash.
  - The saved list (`~/.serum/agent/models-store.json`) has no addresses or headers. They come from the
    settings each time, so editing the file can't send the key elsewhere.
  - `--thinking max` goes out as `max` when the model lists it, and as `high` when it lists nothing.
  - Not here yet: the other providers' lists, ETags, one refresh shared by several callers, and
    cancelling one.

- 2026-12-31 — `serum --list-models [search]` lists the credential-scoped LiteLLM catalog.
  The table includes separate input and output limits and audio input support. Unreported values
  are shown as `-`, and refresh failures go to stderr while cached rows stay on stdout. Search
  follows the provider, ID and label token filter using Blood's fuzzy package. Pi's special
  letter/number query reversal is not implemented in this slice.

- 2026-12-31 — Each host is asked the way pi asks it (`packages/ai/compat.blood`): the token-limit
  field, `store`, the developer role, replayed reasoning, and pi's ten ways to ask for thinking, all
  worked out from the provider and address and then changed by what the model says. Checked against
  pi's own code on 20,000 random models and hosts with no difference; 121 of them are kept in
  `packages/ai/test_data/pi_compat.jsonl`.
  - A model that doesn't say whether it can think still gets the level someone asks for. Pi would call
    it a model that can't. It's never told to stop thinking.
  - `supportsThinkingTokenBudget` is only an alias in pi, so here there is just the field's name.
  - `serum run` without `--thinking` now asks for `medium`, pi's default, from a model known to think,
    and `--thinking off` says so to a model that has a word for it.
  - Only a LiteLLM address gets `/v1` added. Other providers' addresses are used as they are.
  - Not here yet: reading these settings from `models.json`, routing preferences, session-affinity
    headers, prompt-cache settings, grammar tools.

- 2026-12-31 — `serum.tools` + `serum`: **`bash`** (pi `core/tools/{bash,output-accumulator}.ts`,
  `utils/{shell,child-process}.ts`) and stopping a run (`modes/print-mode.ts`). 1,600 random outputs in
  random chunks gave pi's result, apart from the line size below. Different on purpose:
  - For an over-long last line that ends in a newline, pi's notice says "line is 0B". Here it is the
    line's size.
  - stdout and stderr share one pipe, so they arrive in the order they were written. Pi reads two.
  - The file with all of the output is named `serum-bash-….log`.
  - Pi's print mode handles SIGTERM and SIGHUP, but not Ctrl-C, which leaves the command running.
    Here all three cancel the run: the command dies with everything it started, the events
    end as usual, and Serum exits with 128 and the signal's number. A second signal, or two seconds
    without an end, exits at once. While a model hasn't sent anything yet, it is the two seconds.
  - A cancelled run sends no further model request, and a connection that fails after a cancel counts as
    cancelled.
  - Not here yet: the settings for the shell and the prefix (`ShellOptions` takes both), the `PI_*`
    variables, which need sessions, `!` commands and Windows.
- 2026-12-31 — `serum.tools`: **`grep`** (pi `core/tools/grep.ts`), without ripgrep since 2027-01-02
  (see there). Different on purpose:
  - Like pi's, it is off unless asked for. `all_tools()` has every tool, `builtin_tools()` the default ones.
- 2026-12-31 — `serum.ai` (`packages/ai/providers.blood`): **the model lists of pi's 21 chat-completions
  providers**, from Ant Ling to Z.AI (pi `packages/ai/catalog` and `src/providers`). Pi's generator reads
  all of models.dev and pi.dev serves the result. Serum reads models.dev's file for one provider, a few
  KB, and makes the same corrections itself. The 263 real models of that day and 6,911 made-up ones came
  out as pi's do. Different on purpose:
  - A price or limit models.dev doesn't give stays unknown. Pi writes 0 and 4096.
  - Audio, video and PDF input and spoken output are kept. Pi only keeps images.
  - Nothing is built in for working offline before the first fetch (M151, M158).
  - Not here yet: image size limits, session-affinity headers, long cache retention, and system messages or tools added
    mid-conversation.
- 2026-12-31 — `serum` (`packages/serum/provider_catalog.blood`): **fetching those lists** (pi
  `core/remote-catalog-provider.ts`), for each provider whose key is in the environment. The key itself is
  never sent to models.dev or saved. As in pi, a list is good for four hours, is then checked with its
  ETag, and outlives a host in trouble. Different on purpose:
  - Serum saves what models.dev sent, in `lists/`, and applies its corrections on each read. So a
    corrected rule also reaches a list that hasn't changed.
  - A host that can't be reached is tried for one provider, not for each. Serum waits for a list that was
    never fetched, and the chat fetches newer ones in the background since 2027-01-02.
  - A separate limit on what a model reads is kept as `max_input_tokens`. Pi drops it.
  - `--list-models` shows control characters and marks that turn text around as `?`.
- 2026-12-31 — `serum.tools`: **`find`** and **`ls`** (pi `core/tools/{find,ls}.ts`), also off unless asked
  for. `find` works without fd since 2027-01-02 (see there). Different on purpose:
  - pi drops spaces at the end of a name that `find` lists. Here the name stays whole.
  - `ls` sorts as `localeCompare` does for signs, digits, Latin letters and accents. Other scripts go by
    their code points, and `…` and `·` come after the ASCII signs, where pi puts them before `(`.
- 2026-12-31 — `serum` (`packages/serum/{model_choice,run_model}.blood`): **choosing a model by name**
  (pi `core/model-resolver.ts`) and running on any of the 21 providers whose key is in the environment.
  36,000 made-up names over made-up lists gave pi's model, level, warning and error. Each provider gets
  its own key at its own address. Different on purpose:
  - `LITELLM_MODEL` is always the gateway's own id. With only a gateway, so is any other name.
  - A gateway that's asked for, by `LITELLM_MODEL` or by name, but has no address or key is an error.
    Serum doesn't use another provider's key instead.
  - When the gateway's list can't be had, a bare name another provider has is used with a warning.
  - An id the gateway doesn't list gets no assumed abilities or limits. pi copies another model's.
  - Without a model, Serum never picks one of the gateway's.
  - When a model can't be found and a provider's list couldn't be fetched, the error says so.
  - `--allow-http` and `--allow-private` only apply to the gateway.
  - Not here yet: `--models`, saved defaults, and `--api-key` for a provider other than the gateway.
- 2026-12-31 — `serum.sessions`: **saved sessions** (pi `core/session-manager.ts`): the file format, the
  tree, labels, names, context edits, compaction and summary entries, migration, forks, and what the
  model sees of a branch. 2,100 random histories with 34,000 steps, on new, old and damaged files, gave
  pi's files, trees, contexts and refusals. Pi's and Serum's files are interchangeable. Different on purpose:
  - The refusal of a file that isn't a session says "serum session".
  - Bringing an old file up to date replaces it in one step. Pi writes over it, so a crash there can lose it.
    `fork` brings its copy up to date before writing it.
  - A failed write can leave part of a line. The next entry then starts on a line of its own, where pi's
    runs on and both are lost. A new file that can't be written is removed.
  - Entries without an ID, or that aren't objects, are left out of the tree. Parents that form a circle end
    the branch, where pi never returns.
  - A line nested deeper than 256 levels counts as damaged.
- 2027-01-01 · `packages/extensions/components_tests.blood`, **pi's own tests of its components, run as extensions**: 320 cases of
  `packages/tui/test` at `65caf26a5a` with other imports, in `fixtures/pi_tui/`. Each file says which cases it leaves out.
  - Different: T202. Ctrl+W and Alt+D in `Input` take one character of a Chinese, Japanese or Thai word, for want of a dictionary.
  - Different: pi's screens don't listen for the end of the program in the VM. Serum puts the terminal back in order.
- 2027-01-01 · `packages/serum/terminal_questions.blood`, **the newest question of an extension comes first**, and the one it covers
  is there again afterwards, from `pushExtensionDialog` and `countdown-timer.ts` in pi's `modes/interactive/` at `65caf26a5a`. Serum
  asked in the order the questions came. The time that is left stands behind the title.
- 2027-01-02 · **What tools do, in the chat.** Calls, results, diffs and times from pi's `core/tools/renderers/`, `components/diff.ts`,
  `components/tool-execution.ts` and `extensions/codemode/renderer.ts` at `65caf26a5a`, adapted from
  [pi-blood's `tool_row.blood`](https://github.com/arhen/pi-blood/blob/29ad5c4/src/tool_row.blood) at `29ad5c4`.
  - Different: reads of pi's own docs are short in pi. Serum names its docs by web address, so the model doesn't read them as files.
  - Different: an edit's preview is worked out when the reply is complete, and not when that one call is.
  - Different: a failed edit has one empty line above its error, where pi has two.
- 2027-01-02 · **Summaries and skills in the chat, which open with a click**, in `packages/serum/chat_folded.blood`, from pi's
  `components/compaction-summary-message.ts`, `branch-summary-message.ts`, `skill-invocation-message.ts`,
  `compacted-history-notice.ts` and `renderKeptEntriesBelowNotice` in `interactive-mode.ts` at `65caf26a5a`.
  - Different: the key that opens them is written as elsewhere in Serum, `Ctrl+O`.
- 2027-01-02 · `packages/extensions/stage.blood` and `packages/serum/terminal_stage.blood`, **prompt editors, key listeners and
  completions of extensions**, from `setCustomEditorComponent`, `setupAutocompleteProvider` and `addExtensionTerminalInputListener`
  in pi's `modes/interactive/interactive-mode.ts` at `65caf26a5a`, and `blocked` from its `ProgramStatusReporter`. An editor runs in
  the VM and Serum's prompt has the same text, so sending, history and sessions work as without one. A key that the editor leaves
  to the application comes back to Serum, which does what it always does with it.
  - Different: what Serum shows in place of its own prompt, such as a question, `/settings` or a running answer, hides an
    extension's editor too. Its text stays.
  - Different: three Ctrl+C in a row give back Serum's own prompt when an editor hangs.
  - Different: what you type for a question of Serum itself, such as an API key in `/login`, reaches no extension. Key listeners
    don't see it, and a question that an extension asks while the field is hidden waits until you're done. In pi listeners see every key.
  - Different: an error in a key listener is shown in the chat, and the key goes on. In pi it ends the program.
  - Different: in Serum's own prompt the list of an extension's completions looks like Serum's. In an extension's editor it's pi's.
- 2027-01-01 · `packages/extensions/stage.blood` and `packages/serum/terminal_stage.blood`, **components of extensions that live in
  the chat**: `ctx.ui.custom()` in place of the prompt or as an overlay with its handle, `setHeader`, `setFooter` and `setWidget` with
  a component, `getEditorText`, `getToolsExpanded` and `setToolsExpanded`, from `showExtensionCustom`, `setExtensionHeader`,
  `setExtensionFooter`, `setExtensionWidget` and `pushExtensionDialog` in pi's `modes/interactive/interactive-mode.ts` at `65caf26a5a`.
  pi's own `TuiAltScreen` runs in the VM and decides who has the keys, where overlays go and when to draw. It writes to no terminal:
  Serum gets the lines and draws them, and sends keys and mouse events back the way a terminal would.
  - Different: three Ctrl+C in a row close what extensions opened, and it answers `undefined`. In pi a component that ignores
    Ctrl+C can't be left.
  - Different: a component that fails while it's drawn goes away with an error in the chat. pi ends.
  - Different: when the chat ends, open components answer `undefined`. pi leaves them waiting.
  - Different: text put in the editor while a component has its place stays there. pi brings back what was there before.
  - Different: a question of Serum itself, such as one for a key, comes before any component.
  - Different: widgets, headers and footers are two cells narrower than the terminal, as everything around them is.
  - 2027-01-02: `tui.stop()` comes back once the chat has let go of the terminal, and `tui.start()` gives it back, so pi's own example
    `interactive-shell.ts` runs `vim` and `less` from the chat, with the same results in both. Ctrl+C is for the program meanwhile.
  - Different: when nobody gives the terminal back, the chat does go on: at once if the component failed, and otherwise after Ctrl+C.
    pi ends without a word.
  - Different: until `tui.stop()`, a program with `stdio: "inherit"` gets nothing of the terminal. In pi it writes over the chat.
  - Different: nothing moves in front of "Running" until an extension asks with `setWorkingIndicator()`. pi has a spinner from the start.
- 2027-01-01 · Session IDs (pi `utils/uuid.ts`) sort by the millisecond they were made in. pi also counts within one, which only
  matters to a process that starts several sessions at once.
- 2026-12-31 — `serum.sessions` (`list.blood`) and `serum` (`run_session.blood`, `saved_messages.blood`):
  **`serum run` saves and resumes** (pi `core/session-manager.ts` `list`, `listAll` and `findById`,
  `core/messages.ts` `convertToLlm`, `main.ts` `createSessionManager`). Adapted from
  [pi-blood](https://github.com/arhen/pi-blood) at `29ad5c4`: `session.blood`, `message.blood` and
  `open_session` in `main.blood`. 10,000 random sets of messages came out as pi's. So did the lists and
  lookups of 3,000 random folders, except between two files with one ID. Different on purpose:
  - Of two files with one ID in a folder, Serum opens the newest. pi opens the one the disk names first.
  - Files are under `~/.serum/agent/sessions`, and the variable is `SERUM_CODING_AGENT_SESSION_DIR`.
  - The question whether to copy another folder's session goes to stderr, so stdout only has replies.
  - An empty `--name` is refused before a copy is made. pi leaves the copy behind.
  - When an entry can't be saved, the run goes on and says so once. pi stops.
  - Without a home folder nothing is saved.
  - Not here yet: `--resume`, the `sessionDir` setting, and sessions in `serum chat` and RPC.
- 2026-12-31 — `serum.tools` (`bash.blood`): **commands can see the session they're part of** (pi
  `resolveSpawnContext` in `core/tools/bash.ts`). pi's `PI_SESSION_ID`, `PI_SESSION_FILE`, `PI_PROVIDER`,
  `PI_MODEL` and `PI_REASONING_LEVEL` are `SERUM_*` here. Serum doesn't set pi's names, or take them away.
  `serum chat` has no session yet, so its commands get none of them.
- 2026-12-31 — `serum.resources`: **skills and prompt files** (pi `core/skills.ts`, `core/prompt-templates.ts`,
  `utils/frontmatter.ts`, and the finders in `core/package-manager.ts`). Adapted from
  [pi-blood](https://github.com/arhen/pi-blood) at `29ad5c4`: `skills.blood`, `prompts.blood` and
  `frontmatter.blood`. 6,000 random folder trees gave pi's skills, prompts, warnings and filled-in prompts.
  Different on purpose:
  - The folders are `~/.serum/agent/skills` and `prompts`. `~/.agents/skills` is the same as in pi.
  - A link back to a folder above is followed once. pi goes round until the system stops it.
  - `\!name` in an ignore file is a file called `!name`, as in git. pi takes it for `!name`, the opposite.
  - A YAML error is in Serum's words. `serum run` warns on stderr about paths that were named; pi says nothing
    outside its own screen, and nothing at all about a named prompt that isn't a `.md` file.
  - A description cut at 60 characters loses a halved emoji instead of keeping half.
  - Not here yet: the project's own files, which wait for the trust question; settings, packages,
    completion, `serum chat` and RPC. A session that is gone on with keeps the skills it started with.
- 2026-12-31 — `serum.sessions` (`tree_view.blood`): **the session tree as a list, with filters, search and folding**
  (pi `TreeList` in `modes/interactive/components/tree-selector.ts`). Adapted from pi-blood's `tree_selector.blood`
  at `29ad5c4`, without its keys, colours and drawing. Compared with pi on 4,262 random trees and 34,304 steps:
  every row, its lines and tones, the selection and the copied text are the same.
- 2026-12-31 — `serum.sessions` (`branches.blood`) and `serum` (`leaving.blood`): **a summary of the branch
  that is left** (pi `core/compaction/branch-summarization.ts` and `navigateTree`). Adapted from
  [pi-blood](https://github.com/arhen/pi-blood) at `29ad5c4`: `branch.blood`. Nothing in the program calls it yet: it waits for `/tree`, and extensions
  can't take part yet.
  - An input limit below the context window counts, as for compaction.
  - An earlier branch summary without text is skipped. pi puts an empty one in the request.
- 2026-12-31 — `serum` (`talk.blood`, `show.blood`): **a conversation of many prompts, apart from what shows it**
  (pi `AgentSession` in `core/agent-session.ts`). `serum run` is one prompt through it. What pi's sessions tell
  their listeners goes through the `Show` service here, with a layer for JSON lines and plain text.
- 2026-12-31 — `serum.sessions` (`compaction.blood`), `serum.ai` (`overflow.blood`) and `serum`
  (`shortening.blood`): **shortening a long conversation** (pi `core/compaction`, `utils/overflow.ts`,
  `core/agent-session.ts`). Adapted from [pi-blood](https://github.com/arhen/pi-blood) at `29ad5c4`:
  `compact.blood` and `estimate.blood`. 30,000 random conversations were cut where pi cuts them, 6,000
  more gave pi's requests and summaries, and 20,000 error texts and counts got pi's answer.
  Different on purpose:
  - Serum's own words for HTTP 413, and Cerebras's 400 and 413 without a reason, count as too long too.
  - When the model's input limit is below its context window, the input limit is what counts.
  - When an entry of the conversation couldn't be saved, it isn't shortened: the summary would miss it.
  - In text mode, shortening and its failures are told on stderr.
  - Not here yet: `/compact`, the `compaction` settings, extension hooks, and `serum chat` and RPC.
- 2026-12-31 — `serum.ai` (`retry.blood`) and `serum` (`retries.blood`): **asking again** when a reply fails
  in a way that may pass (pi `utils/retry.ts`, `core/agent-session.ts`). Three more tries, after 2, 4 and
  8 seconds. 1,500 error texts, pi's own cases among them, got pi's answer. Different on purpose:
  - Blood words network errors in its own way, so a lost connection is reported as `Connection error: …`.
    A certificate that isn't trusted is final. pi asks again.
  - In text mode the wait is told on stderr.
  - Not here yet: the `retry` settings, `serum chat`, and a request's own retries with
    `Retry-After`.

- RPC request IDs use the JSON value from the request, including explicit `null`; an absent ID
  is omitted. Adapted from [pi-blood's RPC dispatcher](https://github.com/arhen/pi-blood/blob/29ad5c4/src/rpc.blood)
  and its [`raw_at` helper](https://github.com/arhen/pi-blood/blob/29ad5c4/src/tool.blood)
  at `29ad5c4`, with the unknown-command case from
  [its RPC tests](https://github.com/arhen/pi-blood/blob/29ad5c4/src/parity/rpc_tests.blood).
  The MIT license text is in `LICENSE-Pi`.
- 2026-12-31 — `ai`, `agent`: **system messages that say what changed** (pi `utils/transcript.ts` and
  `declareToolChanges`). `SystemMessage` has pi's `sections`, `toolsAdded` and `toolsRemoved`, and
  `serum run --mode json` writes them under those names. Before, each message held the full list of
  tools, so a change couldn't be told apart from a repeat, and a session without tools left couldn't
  be told at all. A host takes later system messages, or tools inside them, only when its settings say
  so; no provider's list of models sets that yet. pi's `"changes"` way of sending tools belongs to the
  Anthropic and Responses APIs and comes with them. `content` is one string; pi also allows a list of
  text blocks.
  5,000 random transcripts gave pi's changes, messages and list of tools.
- 2026-12-31 — `serum.ai` (`packages/ai/{anthropic,transform,claude}.blood`): **Claude, over Anthropic's own
  API** (pi `api/anthropic-messages.ts`, `api/transform-messages.ts`, `catalog/families/anthropic.ts`). The
  request, the stream and the repair of a transcript started from
  [pi-blood's `anthropic.blood`](https://github.com/arhen/pi-blood/blob/29ad5c4/src/anthropic.blood) at
  `29ad5c4`, and were fitted to Serum's types and streaming. 20,300 random conversations and answers gave
  pi's URL, headers, body, events, reply and cost, byte for byte, and Anthropic's 18 models pi's prices,
  limits and levels. Different on purpose:
  - A Claude plan's token (`sk-ant-oat…`) is refused with a message that says to set `ANTHROPIC_API_KEY`.
    pi makes them work by sending Claude Code's user agent, prompt and tool names. Serum doesn't pretend to
    be another app. When a later variable has a key, that is used.
  - A tool call that was never finished makes the reply an error, unless the reply hit its token limit. pi
    runs the call with the arguments it has.
  - No `anthropic-dangerous-direct-browser-access` header: Serum doesn't run in a browser.
  - An HTTP error is worded as it is for the other providers.
  - A tool call that a failure cut off now keeps the arguments that could be read, as pi's does, for
    every provider.
- 2026-12-31 — `serum.ai` (`packages/ai/{responses,gpt,estimate}.blood`): **OpenAI, xAI and Meta, over
  OpenAI's Responses API** (pi `api/openai-responses.ts`, `api/openai-responses-shared.ts`,
  `catalog/families/openai.ts`). The request, the stream and the hash of long ids started from
  [pi-blood's `responses.blood` and `openai.blood`](https://github.com/arhen/pi-blood/blob/29ad5c4/src/responses.blood)
  at `29ad5c4`. 36,000 random conversations and answers gave pi's URL, headers, body, events, reply and
  cost, byte for byte, and the 49 models of the three pi's prices, limits and levels. Different on purpose:
  - An HTTP error is worded as it is for the other providers.
  - A tool call that ends with another call's id or name is an error. pi gives the first call the
    second one's arguments and runs it. A server that leaves out `output_index`, as llama.cpp has, can
    cause that.
  - Not here yet: a service tier, `tool_choice`, long caching,
    changes of effort, prompt or tools in the middle of a conversation, grammar tools, tool namespaces,
    the notice that a provider dropped reasoning, and the gateways that speak this API.
  - A text block keeps pi's `textSignature`, also in saved chats. A chat that was saved and opened again
    now also knows which thinking was redacted; before, Claude would have been sent it wrong.
- 2026-12-31 — `serum.ai` (`packages/ai/estimate.blood`): **the answer has to fit beside the prompt** (pi
  `utils/estimate.ts`, `clampMaxTokensToContext`), for the Responses API and for Claude. The requests of
  the other providers are not limited yet. Pi lets the answer be one token when the prompt fills the
  window, and so do we.
- 2026-12-31 — `serum.ai` (`packages/ai/google.blood`): **Google's Gemini API** (pi
  `api/google-generative-ai.ts`, `google-shared.ts`, `google-model-id.ts`). The request, the rules for each
  model and the reading of a stream are borrowed from pi-blood `29ad5c4` (`src/google.blood`, MIT) and
  refitted to our types. pi sends through Google's SDK; we write the same request ourselves. Compared with
  pi over 10,542 random conversations: address, key, body, events and reply were the same in all of them,
  except that a made-up call id holds the time. 11,521 more after the change for signed parts below. The 25 models have pi's prices, limits and levels.
  Different on purpose:
  - A signed part of the answer stays a part of its own, as
    [Google asks](https://docs.cloud.google.com/gemini/platform/models/capabilities/thinking/thought-signatures).
    pi adds it to the text before it and sends both back as one, and of two signatures it keeps the last.
  - An HTTP error is worded as it is for the other providers.
  - The SDK's own `user-agent` and `x-goog-api-client` headers aren't sent.
  - A call the provider gave no id is named after its time and place in the reply; pi counts calls instead.
  - Not here yet: Google AI Ultra, strict tools (Gemini's validated calling), `tool_choice`, and
    budgets of your own for thinking.
  - A tool call keeps pi's `thoughtSignature`, also in saved chats. Gemini wants it back with the call.

- 2026-12-31 — `serum chat` without a prompt opens a terminal editor for the first message.
  Submission trims the draft and backslash followed by Enter inserts a newline, adapted from
  [pi-blood's editor.blood at `29ad5c4`](https://github.com/arhen/pi-blood/blob/29ad5c4/src/editor.blood).
  Serum uses Blood's text input widget and retains the single-prompt chat view.
- 2026-12-31 — `serum.ai` (`packages/ai/hosts.blood`): **Fireworks, MiniMax, MiniMax CN, OpenCode Zen and
  OpenCode Go** (pi `catalog/providers/{fireworks,minimax,minimax-cn,opencode,opencode-go}.ts`,
  `catalog/families` and `providers/opencode-headers.ts`). Our own code. pi's catalog code and ours give the
  same 224 models from the same lists, and for one conversation at every thinking level all 1,063 requests
  have the same address, headers and body, in whatever order of keys. Notes:
  - Whether a Claude model always thinks comes from Anthropic's own list, as in pi, so `opencode` reads two
    lists.
  - Not here yet: changes in the middle of a conversation for the Claude and GPT models, grammar tools,
    Gemini's strict tools, and the cache marks for Alibaba's models, of which models.dev lists none today.
  - OpenCode Go gets its thinking back as `reasoning_content` even when it came as `reasoning`, as in pi.
  - `minimax-cn` and `moonshotai-cn` can't connect: their servers only spoke TLS 1.2 when we tried, and
    Blood's `tls` package only speaks 1.3.
- 2027-01-01 · `serum.ai` (`packages/ai/identity.blood`): **who asks** (pi `utils/identity.ts`). Our own code. Every request to a
  provider says `serum/0.1.0 (darwin)`, and OpenRouter, NVIDIA and OpenCode also learn that it's Serum, each by the headers
  it has for that. With 72 different `models.json` files the same headers go to the same providers as from pi 1.12.0, and what the
  user configured goes first. Notes:
  - Serum has its own name and page there. pi's user agent also has the version of Node and the kind of processor.
  - A header that is configured as `""` goes out without a value, as in pi. Only the Responses and Messages APIs leave it out
    here, as they did before.
- 2027-01-01 · `serum.proxy` (`packages/proxy/proxy.blood`): **proxies** (pi `core/http-dispatcher.ts`, and `undici`'s
  `EnvHttpProxyAgent` under it). Our own code, as Blood's `http` knows no proxies. Everything Serum asks for goes this way:
  models, sign-ins, lists, updates and MCP servers. For 72 of 75 addresses and environments that we ran pi 1.12.0 with, it
  goes the same way, asks the proxy for the same and logs in alike. Notes:
  - `HTTP_PROXY`, `HTTPS_PROXY` and `NO_PROXY`, in small letters first. Without `HTTPS_PROXY` the other one is for `https://`
    too. `ALL_PROXY` doesn't count, as in pi. Plain `http://` goes through a tunnel as well.
  - `httpProxy` in the user's settings is for what the environment doesn't name. A project's is never looked at.
  - Different: a proxy's address may have a path or no `http://` before it, and one that can't be used is explained. pi ends with a
    stack trace for those. Serum never shows an address that could have a password in it.
  - Different: SOCKS is refused, as pi does for Bedrock. Its other providers do take a SOCKS5 proxy.
  - Different: Bedrock goes by the same rules as the others. In pi it also looks at `ALL_PROXY`, and not at `HTTP_PROXY` for an
    `https://` address.
  - What Amazon keeps for a container is asked for directly, as Amazon's own library does.
  - **An exception to our own rule on private addresses.** Without a proxy, a request that isn't allowed on private networks is
    held to the address it goes to. Behind a proxy that rule isn't met: the proxy chooses the address and doesn't tell us. `https://`
    proves the server's name and nothing about where it is, so a private server with a certificate that this machine trusts for the
    name can be reached. Only what can be told beforehand is refused, before the proxy is called: plain `http://` by name, names
    such as `localhost`, `box` or `x.internal`, and private addresses written as numbers. The provider's or the user's own settings
    choose these servers, never an answer from one. Looking names up here and asking the proxy for the address instead would break
    proxies that go by names, and networks that don't look up outside names. pi has no such rule at all.
  - Not here yet: a proxy that is itself reached over `https://`. Serum says so.
  - The session header for OpenCode used to replace one from `models.json`, and didn't go out for a provider of the user's own that
    points at `opencode.ai`. Both are as in pi now.
  - Amazon Bedrock gets the same user agent as the others, which isn't signed. pi adds `pi/1.12.0` to the one of Amazon's library.
  - `before_provider_headers` shows these headers to extensions, and pi adds them later. What a handler sets or removes counts
    in both.
- 2026-12-31 — `serum.ai` (`packages/ai/litellm.blood`): **the answer has to fit beside the prompt** on
  chat completions too, for the gateway and every direct provider. Before, a model whose longest answer is
  as big as its window was asked for more than fits.
- 2026-12-31 — `serum.ai` (`packages/ai/routers.blood`): **OpenRouter and Vercel's AI Gateway** (pi
  `catalog/providers/{openrouter,vercel-ai-gateway}.ts`, `catalog/sources`, `utils/openrouter-cost.ts` and
  `utils/openrouter-finish-reason.ts`). Our own code. From the services' own lists pi and Serum make the
  same 748 models, and every request to 744 of them is the same at every thinking level. OpenRouter's bill
  goes over the listed price. Notes:
  - Different on purpose: four models are listed without a limit. pi takes that as 4,096 tokens, we leave
    it unknown and don't send one where we don't have to.
  - Which Claude models always think is in Anthropic's list on models.dev. pi reads that when it's built, we do
    when we run. When it can't be had and no copy is saved, the models are still listed, with a warning, and
    every Claude that sets its own thinking counts as one that can't stop.
  - Not here yet: routing preferences and the headers that say which app is asking.
- 2027-01-01 · `packages/ai/openrouter_key.blood`, `packages/serum/openrouter_key.blood` and `serum update --models`: **the
  OpenRouter models that your key may use**, from pi's `ai/src/providers/openrouter-user-models.ts`,
  `core/remote-catalog-provider.ts` and `package-manager-cli.ts`. Our own code. `test_data/pi_openrouter_key.json` is what
  pi's function left of ten models. With the same key and a server that answers, refuses or fails, real pi 1.12.0 and Serum
  said the same and had the same models, limits and exit statuses, but for what follows.
  - Different: what is saved is OpenRouter's answer, for one key and one address, and the key isn't in it. Another key starts
    with every model and asks at once. pi keeps showing the list of the key before, until the next refresh.
  - Different: the list is asked for when it's four hours old, like every other one, and not at each start of the chat or each
    `/model`. Serum also does that in a run and over RPC, where pi only uses what is saved.
  - Different: one try of four seconds, since a start waits for it. pi gives it fifteen in the background.
  - Different: a key that is a command isn't run for a list, so all models are listed.
  - Different: `update --models` is refused with `SERUM_OFFLINE`. pi goes to the network all the same. It has no word about a
    login that ran out, as none of our lists needs one.
- 2026-12-31 — `serum.ai` (`packages/ai/reasoning.blood`): **thinking goes back with what came beside it**,
  OpenRouter's `reasoning_details` and Copilot's `reasoning_opaque` (pi
  `api/openai-completions-reasoning.ts`). Adapted from
  [pi-blood's openai.blood at `29ad5c4`](https://github.com/arhen/pi-blood/blob/29ad5c4/src/openai.blood).
  One change: a signature that comes alone is only kept when the rest of the entry is sound, as in pi.
- 2026-12-31 — `serum.ai` (`packages/ai/litellm.blood`): **Chat Completions, side by side with pi** for the
  first time on random conversations and answers, 13,500 of them. It found and fixed five things: OpenAI's own
  address gets a `prompt_cache_key`, an answer with nothing in it still starts, several thoughts go back
  with one newline between them, texts beside thinking stay apart, and a message that isn't sent no longer
  counts as the last one.
- 2026-12-31 — `serum.ai` (`packages/ai/cloudflare.blood`): **Cloudflare Workers AI and AI Gateway** (pi
  `catalog/providers/cloudflare-*.ts`, `providers/cloudflare-{auth,stream}.ts` and `api/cloudflare.ts`). Our own
  code. From the same models.dev files pi and Serum make the same 66 models, and all 297 requests to them, at
  every thinking level, are the same. The account and gateway names come from the environment. Notes:
  - Different on purpose: the gateway's list needs a second one, of Cloudflare's own models. When that can't be
    had, the OpenAI and Claude models are still listed, with a warning. pi reads both when it's built.
  - Not here yet: an account saved at sign-in, a key of OpenAI's or Anthropic's for the gateway to pass on (it
    goes in `models.json`), the Workers binding, and Cloudflare's classifiers.
- 2026-12-31 — `serum.extensions`: **extensions**, the first part (pi `core/extensions/loader.ts`). An extension is
  the same TypeScript file pi takes. QuickJS runs it, Sucrase takes the types out, and TypeBox is the real one. Sucrase leaves newer JavaScript
  alone, since QuickJS knows it, and is changed in one place: it can write names in quotes (`vendor/scripts/bundle.sh`).
  `engine.blood`, `vendor/quickjs/serum_js.c` and the QuickJS beside it are adapted from
  [pi-blood](https://github.com/arhen/pi-blood) at `29ad5c4` (`js.blood`, `pi_js.c`), which takes plain
  JavaScript; the lock around the VM is ours. pi's `hello.ts` runs unchanged, also with a live model. Notes:
  - Different on purpose: pi runs extensions in Node. Here they have only what Serum gives them.
  - A `prepareArguments` that throws leaves the arguments as they were. pi ends the call with the error.
  - Events (pi `core/extensions/runner.ts`, `core/agent-session.ts`): session, agent, turn, message and tool
    events, `tool_call`, `tool_result` and `context`. The same extension in pi 1.12.0 and Serum, against the same
    scripted model, heard the same 19 events in the same order. pi's `permission-gate.ts` runs unchanged. The loop
    waits for earlier events to be heard before it asks for a tool call, a result or a request, as pi does.
  - Content that isn't a list (pi `test/suite/lax-message-content.test.ts`): `null` or nothing is an empty list, and a
    field that a `tool_result` handler makes `null` stays what the tool said, but for `structuredContent`. Different: plain text counts as text, in a
    reply of an old session and from a tool. pi 1.12.0 fails on it or loses it. An unknown block is always left out,
    where pi sends it to chat models as an image without data.
  - `pi.exec` (pi `core/exec.ts`), timers, `AbortController`, `console` and the `signal` of a tool and of `ctx`. Twelve
    calls in pi 1.12.0 and Serum gave the same answers, but for a missing program: Node says `EACCES` when a folder
    of `PATH` can't be read, and Serum always `ENOENT`.
  - The VM never waits. It says what it waits for, and the calls that wait sleep until the next timer and look
    after all programs. None belongs to a call, so a tool that is done never waits for another's.
  - Something that waits for nothing that can still come is given up at once and reported. pi waits for it.
  - Commands (pi `runner.ts` `resolveRegisteredCommands`, `agent-session.ts` `_tryExecuteExtensionCommand`): the
    names, the arguments, errors and exit codes are those of pi 1.12.0, side by side.
  - Different: `getCommands` also lists `llama` and `mcp` in pi, its two built-in extensions.
  - As in pi, a second message from a command needs `deliverAs`, or it is refused.
  - Different: when a command or handler waits for something Serum doesn't have, Serum gives up on it and runs no
    command until it is through. pi would run the next one, and mix up the messages of the two.
  - Different: `serum run` waits for the answers to what a command asks with `pi.sendUserMessage`. `pi -p` ends at once, and
    pi 1.12.0 never sent the request.
  - Different: `pi.exec` keeps 32 MiB of output at most, pi 256. When the run is stopped,
    the programs it started have one second to end, pi gives them five, because Serum itself ends after two. What an
    extension starts after that, to clean up, isn't hurried.
  - Timers and programs also go on between the calls (`Extensions.keep_going`): while the model answers, and while the
    chat or `--mode rpc` waits for a prompt. Different: Serum looks every 10 ms while one is pending, and every 50 ms
    otherwise, so a timer can be that late. An error in
    one is reported, and Serum goes on. pi ends with it. What a timer adds to the conversation between two prompts is saved with the next one, and a message from there can't start
    an answer yet.
  - The conversation (pi `session-manager.ts`): extensions have a copy in the VM, because pi's calls answer at once.
    Serum sends what is new before they run, and saves what they add while they still run. What handlers, tools and commands see, and the saved
    file, are those of pi 1.12.0, side by side.
  - `pi.sendMessage` (pi `core/agent-session.ts` `sendCustomMessage`): a message of an extension is a user message
    that remembers who wrote it, so providers need to know nothing of it. Every way to deliver one gives the
    events, the saved file and the requests of pi 1.12.0. `getEntries` right after sending doesn't have it yet.
  - Node's modules (`packages/extensions/node.blood`, `vendor/quickjs/serum_sys.c`, ours): `path`, `fs`, `fs/promises`,
    `os`, `url`, `process` and `Buffer`, as far as pi's examples use them. Of 1,084 calls in Node 24 and Serum, 1,077
    gave the same answer or error. The rest are odd cases of `path` and the wording of three errors.
  - Different: a file never holds Serum up. A named pipe nobody writes to reads as empty, where Node waits. A file over
    128 MiB is refused. `process.env` is a copy: what an
    extension sets there, its programs see, and Serum's own tools don't. Programs
    are looked up in the `PATH` they get, as in Node (`fixtures/pi_own_path.txt`, from pi 1.12.0).
  - `codemode` (`packages/extensions/sandbox.blood`, `prelude.blood`, `packages/serum/codemode.blood`,
    `codemode_output.blood`; pi `packages/codemode/src/sandbox.ts` and `extensions/codemode/{tool,execute}.ts`). The
    sandbox's JavaScript and the reading of a script's options are adapted from
    [pi-blood](https://github.com/arhen/pi-blood) at `29ad5c4`: `prelude.blood` and `codemode.blood`. Each script has a
    VM and a thread of its own instead of a worker with wasm. Two run at once; `PI_CODEMODE_MAX_WORKERS` isn't read.
  - Looking tools up (`packages/discovery`, `packages/serum/codemode_lookup.blood`; pi `packages/codemode/src/{discovery,
    declarations,ranking,names}.ts` and `extensions/codemode/{tool,index}.ts`): `api()`, `searchTools()`,
    `describeTool()`, `describeNamespace()`, `ALL_TOOLS` and the `codemode` section of the system prompt. Adapted from
    [pi-blood](https://github.com/arhen/pi-blood) at `29ad5c4`: `declarations.blood`, `discovery.blood` and
    `ranking.blood`. 191 lookups recorded from pi 1.12.0 are in the tests, and 14,700 more on made-up schemas came out
    the same. So did 15 scripts in whole conversations with two MCP servers, but for Serum's own names.
  - Different: a search takes each Chinese, Japanese, Thai, Lao or Khmer character as a word. pi splits them with the
    dictionaries of ICU. A query still finds the tools that have its characters, in another order at times.
  - Different: two tools whose types have the same name and the same text share one `type`. pi writes out the second.
  - `codemode.mode` and `codemode.inlineBudget` (2027-01-01; pi `createCodemodeSection` and `prepareCodemodeLoadout` in
    `extensions/codemode/tool.ts`, `_installHiddenDeclarationsProjection` in `core/agent-session.ts`): ten conversations
    of three prompts with `only`, and four budgets, gave the same requests and answers as pi 1.12.0. As in pi the saved
    conversation still has the tools that requests leave out.
  - `input` and `before_agent_start` (`packages/serum/prompt_events.blood`, `packages/extensions/prompt.blood`, ours; pi
    `agent-session.ts` `_runInputHandlers` and `_prepareRun`): 22 cases in pi 1.12.0 and Serum sent and saved the same.
    Four of pi's examples for them run unchanged and send the same. Handlers see a prompt that is made in JavaScript,
    because they can read it right after changing it. 60 of pi's prompts come out the same there and in Blood.
  - As in pi, a prompt that replaces ours isn't saved, and a change of `selectedTools` stays for later prompts.
  - Different: in the next prompt `selectedTools` then has the tools that are really on. pi shows those of the start, and
    takes a handler that asks for exactly those again as one that changed nothing.
  - As in pi, these handlers get no `signal`. A prompt that is stopped waits for them and then has no run.
  - `session_before_compact`, `session_compact` and `session_compact_failed` (pi `agent-session.ts` `compact` and
    `_runAutoCompaction`): an extension's own summary, one without a place to start from, a cancelled one, one that
    throws and the model's, seven cases in all, gave the same events, saved entries and requests in pi 1.12.0 and Serum.
  - Different: a `compaction` without a `summary` fails in both, but pi has saved an entry without text by then.
    Serum saves nothing.
  - `before_provider_headers`, `before_provider_request`, `after_provider_response` and `provider_stream_event` (pi
    `sdk.ts`, `runner.ts` and the providers in `packages/ai/src/api`): seven cases (only looking, with a 503 that is
    tried again and a summary; changes; another key; no key; headers replaced outright; a body of `null`; handlers that
    throw) gave the same events in the same order and the same requests in pi 1.12.0 and Serum, over Chat Completions.
    As there, a summary's request has only the first of the four, and a handler that throws keeps what it had changed.
  - So that the order is pi's, a reply now starts with the head of a good answer, not with the first piece of its body.
  - Different: `headers` also has those pi doesn't show because its SDKs add them, but never a key. A body that isn't an
    object is refused with a message of ours; pi's is a `TypeError`.
  - Different: for Bedrock, `payload` is the body that is sent and `data` the event itself. pi has its SDK's command
    and `{ [name]: data }`.
  - From reading pi, not from running it: of Claude's events only the six of a message are told, and a changed body for
    Claude always asks for a stream, in both. Different: for Google and Vertex, pi's `payload` is its SDK's
    `{ model, contents, config }`, and it tells of a response only when that is an error; Serum tells of all. For
    Mistral, pi shows the body before it takes on Mistral's names, Serum after.
  - `resources_discover` (pi `runner.ts`, `extendResourcesFromExtensions`, `extendResources`): eleven cases (files,
    folders, relative paths and `~`, missing ones, names that are taken, a handler that throws or takes its time, two
    with something other than a list of paths, none, and with `-ns -np`). Ten gave the same skills, commands and prompts
    in pi 1.12.0 and Serum. In the other, a number for a path, pi ends; Serum says so and goes on.
  - Different: what's wrong with a path an extension brings is said on stderr; pi shows that only on its own screen.
  - `serum chat -e` (pi `interactive-mode.ts`, `agent-session-runtime.ts`): six cases in a real terminal (a prompt and a
    command, a first prompt, `/resume`, SIGTERM, and a `session_start` or `session_shutdown` that never returns). pi
    1.12.0 and Serum told the extension the same events, with the same fields, in the same order.
  - Different on purpose: what an extension prints is a line of the conversation on screen; pi writes it over its screen.
    When a `session_start` never returns, pi no longer reacts to keys; in Serum a second Ctrl+C leaves. SIGTERM ends
    with 143, pi's with 0.
  - Different: when the session chosen in `/resume` can't be read, the old one ends and starts again for the extension,
    because Serum closes a chat before it opens the next. pi reads the file first.
  - `ctx.ui.select`, `confirm`, `input` and `notify` in `serum chat` (pi `interactive-mode.ts`, `showExtensionSelector`
    to `showExtensionNotify`): what each answer, a cancelled one, `timeout` and `signal` give is read from pi's code.
  - Different: when the user stops what an extension was called for, its open questions are cancelled. In pi only the
    extension's own `signal` does that.
  - Different on purpose: a yes or no question starts on No. In pi it starts on Yes, so Enter agrees.
  - Different: each notice stays as a line. In pi an `info` notice takes the place of the one right before it.
  - `ctx.ui.setStatus` (pi `components/footer.ts`): one line under the chat, in the order of the keys, cut with `…`
    where pi has `...`. Colors stay, also those of widgets.
  - `setWidget` with lines, `setTitle`, `setWorkingMessage`, `setWorkingVisible`, `setEditorText` and `pasteToEditor`
    work as in pi. While it works, the chat still says how to cancel. A title
    set when the session starts stays; pi writes its own over it. On a small screen widgets give way to the prompt.
  - `ctx.ui.editor` (pi `components/extension-editor.ts`) works as in pi, without the external editor.
  - Not here yet: `getEditorText`, widgets that are components, the countdown of `timeout`, `blockedKind`, and the rest
    of `ctx.ui`.
  - Not here yet in `serum chat`: completion of commands.
  - `session_before_switch`, `model_select`, `thinking_level_select`, `session_info_changed`, `ctx.model`,
    `ctx.thinkingLevel` and `pi.getThinkingLevel()`: four cases in a real terminal (other models and a name, and a
    `/resume` that goes through, is stopped, or meets a handler that throws) told the extension the same in pi 1.12.0
    and Serum, apart from the names of the models. A changed thinking level comes before the model, as there.
  - Different: when an extension keeps the conversation open, Serum says so; pi says nothing.
  - Different: `ctx.model` leaves out `headers`, and `contextWindow` or `maxTokens` when nobody reported them.
  - 2027-01-01 · `message_end` (pi `agent-session.ts`, `extensions/runner.ts`): what a handler gives back, or changes in
    the message it was given, takes the message's place in the events, the session, the next request and the tool calls
    that run. `message_end_tests.blood` replays nineteen runs of `fixtures/enders.ts` recorded from pi 1.12.0.
  - Different: a message changed during `message_start` or `message_update` stays as it was. In pi it is the run's own.
  - 2027-01-01 · `message_update` and `context_with_system` (pi `agent-session.ts`, `emitContext` in `extensions/runner.ts`),
    and `parseStreamingJson` and `ToolCallArgumentsStream` (`pi-ai/src/utils/json-parse.ts`, bundled as they are with
    `partial-json` in `packages/extensions/streaming_json.blood`): `request_events_tests.blood` has what
    `fixtures/request_events.ts` did in pi 1.12.0, where 15 runs were compared side by side, and replays ten runs of
    `fixtures/every_event.ts`, which writes down every event in the order it comes. 15 of those were compared, with retries, a
    provider that refuses, queued messages, a stop and compaction.
  - Different: in a `message_update` the message holds exactly what was told so far. In pi the provider's reader may be further
    already. `responseId`, `rawStopReason` and `durationMs` are only on the finished message.
  - Different: when a `context` handler gives back something that isn't a list of messages, Serum says so and sends what it had.
    Pi ends the run with that error.
  - Different: a reply that a handler builds without a `stopReason` ends with `stop`. Pi leaves it out. Keys that pi
    doesn't know are dropped.
  - 2027-01-01 · `turn_end` and `agent_before_settle` (pi `_dispatchTurnEndBoundary` and `_runBeforeSettleBoundary` in
    `agent-session.ts`, `emitBoundary` in `extensions/runner.ts`, the checks of `SessionManager`): drafts of entries, previews of
    the context, and one more reply. `boundaries_tests.blood` replays 39 runs of `fixtures/boundaries.ts` recorded from pi
    1.12.0, and 78 more were compared side by side.
  - Different: `sendUserMessage` in such a handler is in `pendingMessages` for the next handler already. In pi it may come later.
  - 2027-01-01 · `ctx.newSession`, `ctx.fork` and `ctx.switchSession` with `setup` and `withSession` (pi
    `agent-session-runtime.ts`, `extensions/runner.ts`, `modes/print-mode.ts`): in the chat, in one-shot runs and over RPC.
    `session_commands_tests.blood` replays 21 one-shot runs of `fixtures/session_commands.ts` recorded from pi 1.12.0, and
    28 more were compared side by side, over RPC and in one-shot runs.
  - Different: a prompt that a command sent and that hasn't begun isn't begun any more when the command changes the session. Pi
    begins it at once and stops it, so it's saved there with an empty reply.
  - Different: a command that opens the same session again also sees what was added to it while it was left. Pi sees that the next
    time.
  - Different: each session loads its extensions afresh, so what a module keeps in its own variables is gone in the next one.
    Pi keeps the modules and only calls their default function again.
  - Different: when `setup` throws, the command hears of it and the new session works. In pi it stays half open, and everything
    after that fails.
  - Different: what `setup` writes isn't told as events. When the new session can't be opened, the conversation before it is opened
    again and the command gets the error. Pi's chat ends there.
  - Different: when the client changes the session over RPC while a command runs, the command is told to stop and has one second for
    that. Then the client hears that it's over, and that the session changed. In pi the session changes at once, and the command goes
    on beside the new one.
  - 2027-01-01 · `ctx.reload()` and `/reload` (pi `agent-session.ts` `reload`, `interactive-mode.ts` `handleReloadCommand`): the
    conversation is closed and opened again around the same session, with its model, thinking level, tools and waiting notes.
    `session_commands_tests.blood` replays 19 runs of `fixtures/reload_commands.ts` recorded from pi 1.12.0: new `AGENTS.md`,
    skills, prompt files and settings, tools that were turned off, an extension that changed or broke, and a command from
    `agent_settled`.
    22 were compared side by side, in one-shot runs, and 18 of them over RPC. Over RPC a command that an extension sends after an answer
    can change the session too, and what the client asks meanwhile is answered there.
  - Different: a prompt that a command sent right before it reloads is answered first, and the command hears that it has to wait.
    Pi begins it, and then it fails on the old extension.
  - Different: of two reloads at the same time the second is refused. Pi does both.
  - Different: a reload at the very moment that a command wants the conversation summed up is refused, as it is in pi a moment
    later. Pi reloads then, and the summary is lost.
  - Different: when an extension no longer loads, one-shot runs say so on stderr. Pi says it only in its own screen.
  - Not here yet: the other events, adding a
    handler after loading, everything of `pi` but `registerTool`, `on`, `exec`,
    `registerCommand`, `getCommands`, `appendEntry`, `sendMessage`, `setLabel`, `setSessionName`, `getSessionName`,
    `getThinkingLevel`, `setThinkingLevel`, `setModel` and `sendUserMessage` in a command or a run, everything of `ctx` but `cwd`, `mode`, `model`, `thinkingLevel`, `hasUI`, `signal`, `sessionManager`, `isIdle`, `abort`,
    `hasPendingMessages`, `shutdown`, `scopedModels`, a
    silent `ui`, `getSystemPrompt` and, in a command, `getSystemPromptOptions` and `waitForIdle`, `fs.watch`, streams and Node's other modules, and npm packages.
- 2026-12-31 — `serum.ai` (`packages/ai/azure.blood`): **Azure** (pi `catalog/providers/azure.ts`,
  `providers/azure.ts`, `api/azure-openai-config.ts` and `api/azure-openai-responses.ts`), on our Responses and
  Chat Completions code. From the same models.dev file pi and Serum make the same 40 models, and all 214
  requests to them, at every thinking level, are the same. Addresses and deployment names were checked against
  pi's own functions. Notes:
  - A proxy's address with a `?` in it keeps that after the path, for both APIs, as pi does.
  - Not here yet: a Foundry model of your own (it goes in `models.json`) and OpenAI's grammar tools.
- 2026-12-31 — `serum.ai` (`packages/ai/mistral.blood`): **Mistral**, with an API of its own (pi
  `api/mistral-conversations.ts` and `catalog/providers/mistral.ts`). The call ids, tool results and thinking
  settings follow pi-blood's [`mistral.blood`](https://github.com/arhen/pi-blood/blob/29ad5c4/src/mistral.blood)
  at `29ad5c4`; the stream is on our own stream state. From the same models.dev file pi and Serum make the same
  24 models, and all 53 requests to them, at every thinking level, are the same. 12,000 random conversations and
  answers went through both: requests, events and replies are the same. Notes:
  - An HTTP error reads as it does for our other providers, `HTTP 429 from the provider: …`. pi has a wording of
    its own here.
  - Serum waits up to 120 seconds for an answer to begin, as with every provider. pi gives Mistral 60.
- 2027-01-01 · `serum.ai` (`packages/ai/pi_messages.blood`): **pi's own protocol**, `pi-messages`, from pi's
  `packages/ai/src/api/pi-messages.ts`. Part of it follows pi-blood's
  [`pi_messages.blood`](https://github.com/arhen/pi-blood/blob/29ad5c4/src/pi_messages.blood) (MIT). Messages are written by
  `packages/ai/pi_json.blood`, which the sessions and `--mode json` use, too.
  - Different: when the stream breaks off or is stopped, what was said stays, as with every other API. Pi's reply is empty then.
  - Different: a refusal reads "HTTP 400 from the provider: …", as with every other API. Pi has "400 Bad Request: …". The saved
    details don't have the status in words.
  - Different: an event without `contentIndex` that needs one is passed over. Pi hands it on.
  - The `debug` option is only for programs that use pi as a library.
- 2027-01-01 · `packages/ai/radius.blood` and `packages/serum/radius_gateways.blood`: **Radius, and gateways like it**, from pi's
  `providers/radius.ts`, `providers/radius-config.ts`, `core/model-runtime.ts`, `core/model-resolver.ts` and `completeProviderAuthentication`
  in `interactive-mode.ts` at `65caf26a5a`. `radius_list.blood` is made from pi's own list of what Radius offers everyone. Real pi
  1.12.0 and Serum ran against a made-up gateway, 45 runs in 27 cases: wherever both got to a model from the same state it was the same one, with the same request.
  Different on purpose:
  - `RADIUS_API_KEY` is for the provider `radius` only. pi sends it to any gateway in `models.json` that has no key of its own. When
    `models.json` gives `radius` itself another `baseUrl`, the variable follows, as in pi and for every provider.
  - A saved key goes only to the addresses it was saved for, also when a gateway says that its models are elsewhere.
  - `--list-models` and `--model gate/x` ask a gateway that has no saved list. In pi its models aren't known until a chat has asked.
  - The list is asked for when it's four hours old, like every other one.
  - A list belongs to the key it was asked with. Another key starts from scratch.
  - A model that `models.json` adds to a gateway speaks `pi-messages` when it has no `api`. pi refuses the whole provider.
  - When a gateway can't be asked, its saved list still counts at the start, and the reason has the HTTP status.
  - No `!command` is run to get a key for the list.
  - A gateway is asked twice at the start when the saved model is gone: once for its list, once for what it recommends.
  - `baseUrl` without `oauth` moves Radius itself: the list comes from there, and so do the models.
  Not there yet: signing in with a browser or device code.
- 2027-01-02 · `packages/serum/radius_billing.blood`: who pays for a Radius model, from pi's `core/radius.ts`. The warning that the
  membership's credits are used up goes to the chat, and to an RPC client as the `extension_ui_request` with `notify` that pi sends.
- 2027-01-02 · `packages/serum/share.blood`: **`/share`**, from pi's `modes/interactive/session-share.ts` at `65caf26a5a`. With the same
  made-up `gh`, pi 1.12.0 and Serum ran the same commands and gave the same links and messages, with a gist made, refused and stopped,
  and without a login. The upload to Radius was only tried against made-up answers. Nothing real was uploaded.
  - Different: Serum says who can read what was shared, and how to delete a gist.
  - Different: the page of a gist goes through a folder that only the user can open. It's gone afterwards.
  - Different: `RADIUS_API_KEY` and a saved login aren't used when `models.json` has `radius` at another address. It's a gist then.
  - Different: a link has to be a web address in plain characters, or the upload counts as failed.
  - Different: the viewer's address is in `SERUM_SHARE_VIEWER_URL`. pi has `PI_SHARE_VIEWER_URL`. Without it both use pi's own.
  - Different: a conversation that isn't being saved (`--no-session`) can be shared too. pi refuses.
  - Different: an artifact is called "Serum session". Its last entry keeps pi's type, `pi.share`, which pi's viewer reads.
- 2027-01-01 · `packages/serum/radius_mcp.blood`: **Radius's MCP server comes with the login**, from pi's `core/radius-mcp.ts` and
  `cli/auth-login.ts`. `serum auth login radius` adds it to the global `mcp.json`, or makes an entry with that address use the
  login.
  - Different: an entry that can't be used still keeps its name. Pi only sees the good ones, and would write over it.
  - Different: when `models.json` sends the `radius` key to another address, nothing is added, because the server wouldn't get
    the key.
  - Different: `/login` in the chat asks pi's question about the server after a typed key as well. pi asks only after a sign-in with the
    browser, which Serum doesn't have for Radius yet. Serum leaves the `/reload` that connects to the server to the user.
- 2026-12-31 — `serum` (`packages/serum/system_prompt.blood`, `packages/serum/resources/instructions.blood`): **the
  system prompt** (pi `core/system-prompt.ts` and the context files of `core/resource-loader.ts`). The first prompt
  of a conversation carries all sections, and a later one only those that changed, as in pi. 3,000 random prompts
  and 3,000 changes between them are pi's word for word, but for the two texts below. 600 random folder trees, with
  worktrees, bare repositories, submodules and links, give the same files as pi's own loader. Notes:
  - Different on purpose: it says "inside Serum", and where pi names the docs installed beside it, Serum gives the
    addresses of ours on GitHub. Serum is one file and brings no docs.
  - `SYSTEM.md` and `APPEND_SYSTEM.md` of a project are read once it's trusted, and nothing can trust one yet.
  - Not here yet: tools hidden from the list, and the flags in `serum chat`, which has the prompt itself. `--mode rpc` accepts text prompts.
- 2027-01-01 · `serum.ai` (`packages/ai/workload.blood`): **Claude for a program with an identity**, from
  `getAnthropicFederation` in pi's `api/anthropic-messages.ts` and the variables in `providers/anthropic.ts`. pi leaves
  the exchange to Anthropic's library, so this follows that one's `lib/credentials` (`oidc-federation`, `token-cache`).
  Real pi ran against a stand-in for Anthropic in 64 cases, and Serum sent and did the same in 54. A new token whose
  `expires_in` is zero or less is still sent once, in both, and the next prompt gets another.
  Different on purpose:
  - A token with 30 to 120 seconds left is renewed before the request, and still used if that fails. pi sends the
    request with the old one and renews behind it.
  - A redirect of the exchange isn't followed. pi follows it.
  - A token of a Claude plan doesn't go before this. Serum can't use those.
  - The reasons are in Serum's words, and say which file or variable it's about. What the server repeats of the
    identity token is cut out.
  - Without the three variables Serum says what it always says when there's no key.
- 2026-12-31 — `serum.ai` (`packages/ai/vertex.blood`) and `serum.signer` (`packages/signer`): **Google Vertex AI**, from
  pi's `api/google-vertex.ts` and `providers/google-vertex.ts`. Requests and streams are the Gemini API's code.
  The sign-in follows pi-blood's `src/vertex.blood` at `29ad5c4`, corrected against Google's library: the `us`
  and `eu` addresses, the token address, and what is signed. AWS-LC reads a service account's key and signs
  with it, through a small C file: Blood's own bindings have no RS256. It's the library TLS already links.
  So `serum.ai` links C code now, though its TLS is still `main`'s to provide. Compared with pi over 11,470 random conversations, without a difference. 31 addresses, sign-ins
  and sets of headers are the same too, signatures included.
  Different on purpose:
  - A token is kept until five minutes before it runs out, and thrown away when Google refuses it. pi gets a
    new one for every request.
  - A token only counts in an answer that says it worked (a status from 200 to 299).
  - A login that doesn't work says which file it came from and what to do.
  - Without a key, or a login with a project and a location, Vertex isn't offered. pi says so when a prompt is
    sent, if a placeholder stands where the key would be.
  - `CLOUDSDK_CONFIG` also counts when serum looks for a login. pi only looks in the home folder, though
    Google's library then reads the other one.
  - In a proxy's address the query stays behind the path, and extra slashes at the end go.
  - Not here yet: logins of the kinds `external_account`, `impersonated_service_account` and
    `gdch_service_account`, `GOOGLE_CLOUD_QUOTA_PROJECT`, a sign-in screen, strict tools and `tool_choice`.
- 2026-12-31 — `serum.ai` (`packages/ai/bedrock.blood`, `packages/ai/aws.blood`): **Amazon Bedrock**, from pi's
  `api/bedrock-converse-stream.ts` and `providers/amazon-bedrock.ts`. pi leaves the signing, the sign-ins and the
  frames to Amazon's library for JavaScript. Here they are ours, checked against that library: 3,000 signatures,
  4,498 made-up sets of settings and files with what each asks for and which keys it gives, and its frames. The HMAC of a signature
  is AWS-LC's; plain hashes of what is sent anyway are Blood's own. 9,000 random conversations went through pi and
  through Serum. Requests, events and replies are the same but for two, where a stream used the number of an open block again: we keep the
  thinking that was in it. All 211 models and 1,074 requests to them are the same too.
  Adapted from [pi-blood](https://github.com/arhen/pi-blood) at `29ad5c4`: `aws.blood`, `sigv4.blood`,
  `eventstream.blood` and `bedrock.blood`.
  Different on purpose:
  - An address that ends in `/` gets one slash before `model`. pi's gets two.
  - A reply that stops inside a tool call is an error. The call isn't run.
  - An HTTP error reads as it does for our other providers.
  - The request says which kind of answer it takes (`accept`).
  - A sign-in without a region says so, where Amazon's library fails with a `TypeError`.
  - Not here yet: `aws login`, MFA codes and the keys of an EC2 machine.
- 2027-01-01 · `amazon_questions` in `packages/serum/auth_login.blood`: **signing in to Bedrock with something saved**, from `login`
  and `resolve` in pi's `providers/amazon-bedrock.ts`: a bearer token, an AWS profile, or whatever login there is. What is
  saved goes along with each request (`WireRequest.aws`), and a saved profile goes before keys in the environment. In twelve
  setups pi 1.12.0 with Amazon's own library signed with the same keys as Serum, but for the second of these.
  Different on purpose:
  - A saved profile's region counts. pi goes to `us-east-1` unless `AWS_PROFILE` is set too.
  - Someone who picks the login there is can also have it in `~/.aws`. pi then says that there is no key.
  - pi asks for Enter before it saves the last way. There's nothing to wait for.
  - A saved profile also goes before `AWS_BEARER_TOKEN_BEDROCK` in the environment. In pi that token wins without a word.
    With the third way, "Existing AWS credential chain", it's used as in pi.
  - Our keys stay with the address they were saved for, and Bedrock has one for each region. A token saved for one of them may
    go to the others, over HTTPS. Amazon decides where it's good: its short-term keys are for one region.
- 2027-01-01 · `note_bedrock_failure` in `packages/ai/bedrock.blood`: **what Amazon said about a failure** is kept with the reply:
  the HTTP status, Amazon's code and its request ID, from pi's `appendBedrockFailureDiagnostic`. `test_data/pi_bedrock_failures.jsonl`
  has 29 answers that a server on this machine gave to pi 1.12.0 with Amazon's real library, and what pi kept of each. Pi's own
  test says that trouble inside a stream has no code. With the real library it has one, so it has one here.
- 2026-12-31 — `serum.mcp` (`packages/mcp/config.blood`, `packages/mcp/names.blood`): **reading `mcp.json`** and the
  names of MCP tools, from pi's `mcp/src/config.ts`, `mcp/src/naming.ts`, `core/mcp-servers.ts` and
  `extensions/mcp/config.ts`. Written with [pi-blood](https://github.com/arhen/pi-blood)'s `mcp_config.blood` and
  `mcp.blood` at `29ad5c4` alongside. 6,000 random files for all projects and for one went through pi's loader and
  through ours: the servers, every setting, each tool's exposure and every complaint are the same. So are 2,001 names
  of tools and servers. Nothing in the program calls it yet: connecting comes next.
  Different on purpose:
  - `oauth.clientRegistration: "cimd"` is refused. pi points servers at documents on pi.dev that say it's pi. Those
    don't speak for Serum, which has none yet.
  - A file that isn't JSON is reported in one sentence, without the parser's own words.
- 2026-12-31 — `serum.mcp` (`program.blood`, `connection.blood`, `settings.blood`) and `packages/serum/mcp_list.blood`:
  **servers that are programs**, and `serum mcp list`, from pi's `mcp/src/transports/stdio.ts`, `mcp/src/client.ts`,
  `core/resolve-config-value.ts` and `extensions/mcp/runtime.ts` and `cli.ts`. The protocol is Blood's `mcp.client`.
  Starting and stopping the program is ours: Blood's `mcp.process` ends a server for one message that is too long, and
  never sends SIGTERM. Reading `$NAME` is adapted from [pi-blood](https://github.com/arhen/pi-blood)'s
  `config_value.blood` at `29ad5c4`. pi's own `mcp list --json` and ours say the same about working, newer, broken,
  missing, disabled and badly written servers, but for the sentences below.
  Different on purpose:
  - What a server started and left behind gets SIGTERM, and is killed when it is still there after two seconds. pi
    sends it SIGTERM and moves on.
  - Ctrl+C during `serum mcp list` ends the servers, and kills those that won't go. pi leaves that to the servers.
  - A `!command` in the settings ends with Ctrl+C too. It can't ask questions in the terminal.
  - A server that ended, or couldn't be started, is reported in words instead of "MCP connection closed" and
    "spawn x EACCES".
  - Serum calls itself `serum`.
  - A project's `.serum/mcp.json` is never read yet: Serum can't tell which projects to trust.
  - Not here yet: servers at an address, calling tools from a conversation, `mcp.log`, reconnecting, following changed
    tools, and questions a server on the newer protocol asks back.
- 2026-12-31 — `serum.mcp` (`web.blood`, `events.blood`, `connection.blood`): **MCP servers at an address**, over
  streamable HTTP, from pi's `mcp/src/transports/streamable-http.ts`, `mcp/src/protocol/http-headers.ts` and
  `extensions/mcp/runtime.ts`. Reading events is adapted from [pi-blood](https://github.com/arhen/pi-blood)'s
  `mcp_sse.blood` at `29ad5c4`, because Blood's own reader stops at 1 MiB a line. Sending is ours: a request of Blood's
  `mcp.http` can't be cancelled. pi's `mcp list --json` and ours ran against the same 25 servers (JSON, events,
  sessions, no sessions, redirects, sign-in, busy, silent, dripping, cut off, too big) and came to the same state, tools
  and resources for each.
  Different on purpose:
  - A redirect is only followed on the same scheme, host and port, and only when it keeps the message (307, 308): the
    headers may hold a key. pi follows any.
  - The time a request may take also holds for reading an error. pi waits for that as long as the server likes.
  - After a timeout or Ctrl+C the server is told with `notifications/cancelled`, which gets half a second to a second.
  - A pause the server asks for before the rest of a stream is at most an hour.
  - Errors are written in words.
  Not here yet: signing in, sending the key of one of Serum's own logins (`auth`), `x-mcp-header`, a new session when
  the server forgot the old one, and listening for news between requests (pi's long-lived GET).
- 2026-12-31 — `serum.mcp` (`fleet.blood`, `schemas.blood`, `connection.blood`): **all MCP servers of a conversation**,
  the tools they offer and calling one, from pi's `extensions/mcp/index.ts`, `runtime.ts` and `tools.ts`,
  `mcp/src/input-schema.ts` and `mcp/src/result-schema.ts`. The schema rules are adapted from
  [pi-blood](https://github.com/arhen/pi-blood)'s `mcp_content.blood` at `29ad5c4`; 401 random schemas went through
  pi's functions and ours with the same result. `Fleet` is the service for the rest of Serum: `tools()` gives each tool
  with its server, full name, schemas and exposure, and `call()` calls one. Nothing in a conversation uses it yet.
  Different on purpose:
  - A tool that a server lists twice is offered once. pi offers it a second time with a hash in its name.
  - When a server forgets the session, calls it is still answering are waited for on the old one.
  - A lost reply to a server's ping doesn't throw away what arrived with it.
  Not here yet: turning results into text and images for the model with their size limit, connecting in the background
  while a conversation starts, following changed tools, and `x-mcp-header`.
- 2026-12-31 — `serum.mcp` (`content.blood`): **what the model sees of an MCP tool's result**, from pi's
  `mcp/src/model-content.ts`, `output-limit.ts`, `protocol/content.ts` and `convertMcpResult` in
  `extensions/mcp/tools.ts`. Adapted from [pi-blood](https://github.com/arhen/pi-blood)'s `mcp_content.blood` at
  `29ad5c4`, but for three things where it differs from pi: the ending of a saved file never comes from a host name,
  base64 may have line breaks or lack its padding, and an error that holds only a picture still says that it is one.
  1,000 random results, 230 of them too long, went through pi's functions and ours with the same outcome. Nothing in a
  conversation uses it yet, and where the files go is up to whoever does.
- 2026-12-31 — `serum.mcp_talk` (`packages/serum/mcp_talk.blood`): **the model uses MCP tools in a conversation**, from
  pi's `extensions/mcp/index.ts` and `tools.ts`. `serum run` and `serum chat` connect to the servers in the background,
  and the first prompt waits up to ten seconds for those with tools set to `direct`. Scripts wait for the others
  (`packages/serum/codemode_wait.blood`; pi `createPendingCalls` in `extensions/codemode/execute.ts`), and the
  `mcp_servers` section names those nobody can reach now (`packages/mcp/prompt.blood`). A tool is turned on when it first
  comes, and then stays as an extension may have left it. Calls show their progress, and `--no-mcp` leaves all of it out.
  Different on purpose:
  - Servers aren't started when `--tools` or `--no-tools` leaves out all their tools.
  - After leaving a conversation and coming back, the first prompt also waits for a server whose tools `tool_search` had
    found there. pi's documentation says they stay. In pi 1.12.0 they were gone in each of five tries with `-c -p`,
    because the prompt is sent before the server is back.
  `--mode rpc`, changed tools, `/mcp`, signing in and a project's servers came later, each with its own entry.
- 2027-01-01 — **extensions switch tools** (`packages/serum/tool_switch.blood`; pi `_applyToolLoadout`,
  `_restoreToolsFromTranscript`, `_recordThinkingLevel` and `_installAgentNextTurnRefresh` in `core/agent-session.ts`):
  `pi.getActiveTools`, `getAllTools` and `setActiveTools`. The next request has the chosen tools and a system prompt that
  fits them, also in the middle of a reply. A conversation that goes on, or moves in its tree, has the tools of its
  branch. Thirteen conversations of three prompts, with and without a server, were compared with pi 1.12.0. Different:
  - As before, the prompt waits for a server with `direct` tools before extensions hear of it, and for servers whose
    tools were found when the conversation was left. So `getActiveTools` can have these a little earlier than in pi.
  - `getAllTools` has no `powershell`, and with `--tools` that names no server tool it leaves out those of servers. pi
    lists them, but they can't be turned on there either.
- 2027-01-01 — **who can call a tool** (`serum.agent.Exposure` and `Namespace` in `packages/agent/types.blood`; pi
  `_getCallableTools`, `_isDeclarable` and `_applyToolLoadout` in `core/agent-session.ts`, `prepareCodemodeLoadout` in
  `extensions/codemode/tool.ts`, `searchAndLoad` in `extensions/tool-search/tool.ts`): `exposure`, `defaultActive`,
  `namespace` and `annotations` of an extension's tools. Tools of servers now go the same way. Seventeen conversations
  of three prompts were compared with pi 1.12.0. Different:
  - `getAllTools` says `hidden` for an exposure that doesn't exist. pi repeats the word, and nobody can call it either.
  - A tool that an extension gives a server's name, or the name `codemode` or `tool_search`, is the extension's, as in pi.
    Both say so at the start, in other words.
- 2027-01-01 — **tools that come late** (`packages/extensions/runtime.blood`, `packages/serum/tool_switch.blood`; pi
  `_refreshToolRegistry` and `_restoreToolsFromTranscript` in `core/agent-session.ts`): `pi.registerTool` after loading,
  from a handler, a command or a tool. 23 conversations of three prompts were compared with pi 1.12.0. Different:
  - A tool that is registered again brings its new `promptSnippet` and `promptGuidelines` into the prompt at once. In pi
    the old ones stay until the next prompt.
- 2027-01-01 — **tools that stand for others** (`packages/serum/own_loadout.blood`; pi `_applyToolLoadout` and
  `_directCallError` in `core/agent-session.ts`, `tool_call` in `extensions/mcp/index.ts`): `prepareLoadout`,
  `directCallError` and `reachesTools`, so an extension can bring a `codemode` or `tool_search` of its own. Ten
  conversations of three prompts were compared with pi 1.12.0, and their requests are the same. Different:
  - Serum asks `prepareLoadout` once more or less here and there, always before a request. It says what went wrong in one
    once, and again when that changes. pi repeats it each time.
  - When Serum's `codemode` and an extension both describe a tool, the extension's words count. In pi it's the later one.
  - A call waits for the servers that `reachesTools` names after the `tool_call` handlers have seen it. In pi that is one
    of those handlers.
  - The tools that these functions get have no `execute`. `ctx.executeTool` calls them.
- 2027-01-01 — **tools that call tools** (`packages/serum/nested_calls.blood`; pi `core/nested-tool-calls.ts` and
  `_executeNestedToolCall` in `core/agent-session.ts`): `ctx.executeTool` and `ctx.tools`. A script's calls go the same
  way, so their events and their record are the same. One loop around the model's call serves all those below it,
  however deep. Ten conversations were compared with pi 1.12.0. Different:
  - A call that a tool left behind is stopped when the tool is done, and the reply goes on once it has stopped, or after
    two seconds without it: an extension can ignore that it should stop. In pi it runs on beside the reply. The record says `unfinished` in both.
  - Calls that start side by side may reach `tool_call` in another order than they were made.
  - A tool that is over can't call others with the `ctx` it kept. It gets an error as the result.
  - A server that comes while a tool runs can be called at once, but is in `ctx.tools` only from the next request on.
- 2027-01-01 — `tool_search` (`packages/serum/tool_search.blood`; pi `extensions/tool-search/tool.ts` and
  `ensureDiscoveryActive` in `extensions/mcp/index.ts`): the model finds tools it wasn't offered, and has them from its
  next request on. Tools can now change in the middle of a reply, which pi does in `prepareNextTurnWithContext`
  (`agent-session.ts`); a `direct` server that comes late uses it too. Its tools also join when an extension had picked
  the tools for that run, as in pi, where a new tool turns itself on. An extension that wants to keep one from running
  blocks it in `tool_call`. What was found is read back from the saved conversation, so it holds for a branch, and after
  coming back. Six conversations of two prompts, with servers that were quick, slow, missing or two at once, gave the
  same requests and answers as pi 1.12.0 up to the end of the first prompt. Only tools that match equally well come in the order of `mcp.json`, and in pi in that of connecting.
- 2026-12-31 — `serum.mcp.logins` and `serum.mcp.sign_in_service` (`packages/mcp/`): **saved logins of MCP servers**, from
  pi's `mcp/src/oauth/` (`discovery.ts`, `flow.ts`, `auth-provider.ts`) and `extensions/mcp/oauth.ts`, started from
  pi-blood's `oauth.blood` at `29ad5c4`. A login in `~/.serum/agent/mcp-auth.json` goes along with every message, and
  is renewed half a minute before it ends or when the server turns it down, once for all programs on this machine.
  Different on purpose:
  - The locks are those of the operating system, which end with the program that holds them. The lock files of pi and
    pi-blood can outlive theirs, and count as abandoned after 20 seconds.
  - When the key in an `Authorization` header of `mcp.json` is refused, the message says so.
  - A login is only sent over HTTPS or to this machine, and a sign-in service that answers with a server error never ends
    one. pi sends it over plain HTTP as well, and goes by the error in the answer whatever the status.
  - There are no Client ID Metadata Documents. pi's say who pi is, and pi under another name doesn't use
    them either.
  Not here yet: signing in itself (`serum mcp login` and `logout`).
- 2026-12-31 — `serum` (`models_file.blood`, `models_schema.blood`) and `serum.ai` (`model_settings.blood`): **the user's
  own providers and models**, `models.json`, from pi's `core/model-config.ts`, `core/provider-composer.ts` and
  `core/resolve-config-value.ts`. Reading it past comments is from pi-blood's `models_config.blood` at `29ad5c4`. The
  schema is made from pi's own by a script. 73 files were given to pi, and Serum takes and refuses the same ones for the
  same settings (`test_data/pi_models_files.jsonl`). Different on purpose:
  - The complaints are in our schema checker's words, name every missing setting, and don't stop after eight.
  - Who asks for a model of a provider that has no key is told so after "not found". pi opens the chat with that model,
    and says it when the first message is sent. Only a provider that can be meant is named, and none to
    whoever brings a key with `--api-key`.
  - An `api` that Serum doesn't speak is a mistake when the file is read, not when the model is asked.
  - A model that says no `cost` has an unknown one, not none.
  - 2027-01-01 · `rank` and `label` of a model come from extensions alone, as in pi: in `models.json` they do nothing. A
    `rank` that isn't a number counts as none, where pi reads text as one.
  - `litellm` isn't taken: what the gateway offers is set up there.
  - A model that can't be found brings along what is wrong with the file, and which variables its keys wait for.
  - Settings that Serum reads but doesn't use yet are named at the start.
  - Direct providers still need a public address and TLS, unless the address is from this file.
  Not here yet: those settings, the display name of a provider (`name`), and models for images and
  classifying.
- 2026-12-31 — `serum` (`llama.blood`): **the models of a llama.cpp router**, from pi's `extensions/llama/` (`client.ts`,
  `provider.ts`, `model-kind.ts`), with pi's own router catalog as a test (`test_data/pi_llama_router.json`).
  `LLAMA_BASE_URL` and `LLAMA_API_KEY` are all it needs. Different on purpose:
  - It's built in and not an extension, so there is nothing to turn off. Without an address nothing is asked.
  - A loaded model that doesn't answer about its template stays in the list, thinking as it did before. In pi the whole
    list fails.
  - When the router doesn't say whether it loads models by itself, those that were usable stay, the reason is shown and
    the saved list isn't replaced. pi drops them without a word.
  - `LLAMA_API_KEY` only goes to the server of `LLAMA_BASE_URL`. An address in `models.json` is asked for its models too.
  - The saved list belongs to one address and one key.
  - An address that isn't `http://` or `https://` is named and doesn't stop the program.
  `/login llama.cpp` and `/llama` came on 2027-01-02, and classifying on 2027-01-01, see below.
- 2026-12-31 — `serum.mcp` (`sign_in.blood`) and `serum` (`mcp_login.blood`): **signing in to an MCP server**, `serum mcp
  login` and `logout`, from pi's `mcp/src/oauth/sign-in.ts` and `loopback.ts`, `extensions/mcp/oauth.ts` and `cli.ts`.
  Different on purpose:
  - Nothing is saved before the sign-in worked, except that a client the service no longer knows is forgotten. pi saves the
    client, the state and the verifier before the browser opens, and drops an old login first when its port is taken.
  - The page in the browser says how it went, after the code was exchanged. pi says "complete" before that.
  - The pasted address is read key by key. A terminal hands over 1,024 characters of a line at most, and addresses can be
    longer.
  - When a server answers without a sign-in, `login` says so instead of "already signed in".
  - Port 0 in `callbackUrl` or `callbackPort` is any free port, and the service hears the real one. pi sends `:0`.
  - `--timeout` takes whole seconds, a day at most.
  Not here yet: `-l` for the servers of a project, and sending the key of one of Serum's own
  logins (`auth`).
- 2027-01-01 · `packages/serum/mcp_chat.blood`, `Fleet.reconnect` in `packages/mcp/fleet.blood`: **`/mcp` in the chat**, with
  `login`, `logout` and `reconnect`, from the command in pi's `extensions/mcp/index.ts`. A server's name can be left out when
  it is clear; otherwise the chat asks. Different on purpose:
  - `/mcp logout` connects again at once, so the server is seen to need a sign-in. Pi only leaves the connection.
  - With `--no-mcp` it says that MCP is off. Pi has no such command then, and the model gets the text.
- 2027-01-01 · `packages/serum/mcp_outside.blood`: **`/mcp` over RPC and with `-p`**, from the command in pi's
  `extensions/mcp/index.ts`. 22 lines over RPC, sign-ins included, were sent to pi 1.12.0 and to Serum: the same kinds of replies in
  the same order, apart from the words that the chat has as well. Different on purpose:
  - `serum -p /mcp` prints what came of it, and ends with 1 when that is an error. Pi's `docs/mcp.md` says that it prints the
    status, but pi 1.12.0 prints nothing and ends with 0. With `--mode json` it goes to stderr, so stdout only has events.
  - `serum -p "/mcp login x"` says which command signs in without a chat. Pi says nothing.
  - The servers that are still starting are waited for, so the status is never "connecting".
  Not here yet: pi tells an RPC client once, after the start, which servers need attention.
- 2027-01-01 · `packages/serum/mcp_menu.blood`, `Fleet.put` in `packages/mcp/fleet.blood`: **the menu of `/mcp`**, from
  `manage` in pi's `extensions/mcp/index.ts` and `updateMcpServerConfig` in its `config.ts`. It turns servers on and off, also
  for one trusted project, and changes how their tools are offered. `test_data/pi_server_changes.jsonl` has 188 files that
  pi's own function changed or refused; Serum writes the same bytes. Different on purpose:
  - A list shows how things were when it opened. Pi's redraws itself while it's open.
  - Numbers in the file stay as they were typed. Pi makes `2.5` of `2.50`.
  - A server that an extension registers with `enabled: false` isn't in the list. Pi lists it as disabled.
- 2026-12-31 · `packages/ai/model_settings.blood`: sampling fields of a model, from pi's `api/simple-options.ts`
  (`resolveSamplingParams`) and `core/provider-composer.ts`. `test_data/pi_sampling.jsonl` holds 396 requests of pi's own.
  Different on purpose: a `stream` other than true is a mistake in `models.json`. pi sends it, can't read the answer, and
  asks again.
- 2026-12-31 · `packages/serum/tools/image.blood` (`image_options`, `fitted_blocks`, `Hooks.Sized`): a model's own image
  limits, and the images of every tool, from pi's `utils/tool-result-images.ts` and `core/agent-session.ts`.
- 2026-12-31 · `packages/serum/stored_keys.blood`, `auth_login.blood` and `packages/mcp/json_file.blood`: saved API keys,
  from pi's `core/auth-storage.ts`, `cli/auth-login.ts`, `cli/auth-logout.ts` and `cli/auth-terminal.ts`.
  Different on purpose:
  - An empty answer saves nothing, and spaces around an answer are dropped. pi saves both.
  - An arrow key never ends up in the key. pi only drops one that comes by itself.
  - A mistake in one entry of `auth.json` only takes that provider's key. In pi it takes them all.
  - `litellm` can be saved too, with its address. Its key only goes there, and no other key does.
  - Azure's address is asked for and saved with the key.
  - `origins` in an entry says where the key went when it was saved: to the provider's usual address, to one in
    `models.json`, or both. Anywhere else later, and the key isn't used. pi sends it along. An entry without `origins`, as pi writes them, works as in pi.
  - Something on the screen says that a key has arrived, and not how long it is.
  - An entry from a sign-in with an account isn't used, and then no other key is either.
  Not here yet: accounts, `/login`, Bedrock, Vertex AI, llama.cpp, and keeping what a `!command` said (M29).
- 2027-01-01 · `packages/mcp/openrouter_sign_in.blood`, and `packages/serum/auth_login.blood`, `mcp_login.blood` and
  `stored_keys.blood`: signing in to OpenRouter, from pi's `ai/src/auth/oauth/openrouter.ts` and `cli/auth-login.ts`. It
  uses the browser sign-in that MCP servers have. The entry in `auth.json` is pi's, with our `origins`.
  Different on purpose:
  - A pasted address has to be the one of this sign-in. pi takes the code out of any.
  - `auth.json` is read before the sign-in begins, since a key that can't be saved stays behind at OpenRouter.
  - The browser always comes back to 127.0.0.1. There is no `PI_OAUTH_CALLBACK_HOST`.
  - A second visit while the code is traded gets no page. pi sends one with a 409.
  As in pi, a random path tells this sign-in from others, without `state`. pi's comment says that OpenRouter sends none.
  Its documentation says it does, except after a refusal.
  Not here yet: every other account, `/login`, and choosing between ways to sign in (C163).
- 2027-01-01 · `packages/serum/auth_check.blood`: `serum auth check`, `print-api-key` and `print-bearer-token`, from pi's
  `cli/auth-check.ts`, `cli/auth-command.ts` and `cli/credential-print.ts`. The words, the JSON and the exit codes are
  pi's. Different on purpose:
  - Why a provider isn't ready is on stderr. pi only gives the `reason`.
  - `--provider` takes the name as well as the id, in any case.
  - A key that can't be used, or whose `!command` fails, is `not_ready` with `credential_not_available`. pi says
    `invalid` when it can't read such an entry. `invalid` is for a file that can't be read.
  - Why a `!command` gave nothing never shows the command, here and for every other setting. It may have a secret
    among its arguments. pi shows it whole.
  - `--no-refresh` also leaves a `!command` alone, unless `--credentials` asks for what it says.
  - `--model` looks in the lists that were saved before, since Serum has no list of its own. With `provider/model` the
    provider is enough.
  - `--min-expiry 30M` is 30 minutes. pi takes a capital for hours.
  - A mistake in the command line has our usual message and exit code.
  Not here yet: renewing a login, which no provider with accounts here needs.

- **2027-01-01: half a character in text.** JSON can name one half of an emoji (`\ud83d` alone). Serum's text can't hold
  that, so it becomes U+FFFD (�) when it's read, and every later request has that mark. pi keeps the half and takes it
  out before it sends a request.

- 2027-01-01 · `packages/serum/settings.blood`: **the user's `settings.json`**, from pi's `core/settings-manager.ts` and
  `core/settings-schema.ts`. So far `defaultTools`, `compaction`, `branchSummary` and `retry`, with pi's names and defaults.
  `serum/test_data/pi_settings.jsonl` has what pi makes of 21 files. `codemode.mode` and `codemode.inlineBudget` came the
  same day. Different on purpose:
  - A setting that makes no sense is named when a conversation opens, and the usual value holds. pi doesn't check most of
    them, and a wrong token count makes its compaction fail each time. `"defaultTools": "read"` turns every tool off there.
  - pi says what JavaScript's parser says about a broken file. Ours only says that it isn't valid JSON.
  Not here yet: pi's other settings, its old names, saving, and a project's own file. That one has to wait until Serum
  asks whether a project is trusted.

- 2027-01-01 · `packages/serum/settings.blood`, **the start of a conversation**: `defaultProvider`, `defaultModel`,
  `defaultThinkingLevel`, `modelThinkingLevels`, `sessionDir`, `shellPath`, `shellCommandPrefix` and `images`, from pi's
  `core/model-resolver.ts` (`findInitialModel`), `core/sdk.ts` and `core/agent-session.ts`.
  `serum/test_data/pi_settings_start.jsonl` has what pi makes of 17 files. Different on purpose:
  - `LITELLM_MODEL` goes before `defaultModel`, as the environment does for `sessionDir`.
  - A default model that isn't there, or has no key, is said before another one answers. pi takes the other one silently.
  - One of `defaultProvider` and `defaultModel` without the other is said too. pi ignores it.
  - `defaultThinkingLevel` only holds for models that are known to think. A gateway often doesn't say.
  - `images.blockImages` also holds for a request that an extension wrote itself in `before_provider_request`. pi 1.12.0
    sends such a picture. What tools take and what the model gave them is left alone.

- 2027-01-01 · `packages/serum/settings.blood`, **waiting messages and the tree**: `steeringMode`, `followUpMode`,
  `treeFilterMode`, and `queueMode`, the old name of the first. `serum/test_data/pi_settings_queues.jsonl` has what pi makes
  of 13 files. `enableSkillCommands` is read, and nothing uses it until commands are suggested as you type. Different on
  purpose: a value that isn't one of the words is named, and the usual one holds. pi doesn't check it.
    sends such a picture. What tools take and what the model gave them is left alone. In a tool result for Gemini, whose
    `parts` only take media, the text goes into `response`. A request with a screenshot for OpenAI's computer tool isn't sent.

- 2027-01-01 · `packages/ai/patience.blood`: **slow and busy providers**, from pi's `utils/provider-retry.ts`, with the
  settings `httpIdleTimeoutMs` and `retry.provider`, and `retry.maxDelayMs`, the old name of its limit.
  `serum/test_data/pi_settings_patience.jsonl` has what pi makes of 15 files. An answer may now be silent for five minutes,
  as in pi, and no longer for one. Different on purpose:
  - Retries hold for every provider. pi never asks Mistral again, and leaves Bedrock to the SDK of AWS, which has a
    policy of its own.
  - A time that makes no sense is named, and the usual one holds. pi ends with an error.
  `packages/ai/wire.blood` shortens what a provider says about a refusal as pi's `utils/error-body.ts` does.

- 2027-01-01 · `Settings.save` in `packages/serum/settings.blood` and the RPC commands `set_steering_mode` and
  `set_follow_up_mode`: **one setting is saved**, from pi's `core/settings-manager.ts` (`persistScopedSettings`). Under a lock,
  on top of what the file says by then. `packages/mcp/json_file.blood` writes it, like the keys and logins. Different on purpose:
  - A mode that doesn't exist is an error. pi reports success and writes it to the file.
  - When the file can't be written, or isn't valid JSON, that is said on stderr. pi reports success and doesn't say so. In both
    the mode holds until the program ends, and the file stays as it is.
  - Nothing else in the file changes, but for old names, which get today's then, as in pi: see `old_settings.blood` below.

- 2027-01-01 · `ThinkingBudgets` in `packages/ai/compat.blood` and the setting `thinkingBudgets`: **how many tokens a model may
  think with**, from pi's `api/simple-options.ts` and `getGoogleBudget`. `ai/test_data/pi_budgets.jsonl` has 370 requests of
  pi's. As in pi, a summary doesn't use them. Different on purpose: a number that isn't whole, or is below 0, is named and
  doesn't count. pi sends it, and only Gemini knows what -1 means.

- 2027-01-01 · `packages/serum/model_scope.blood`, `--models` and `enabledModels`: **the models to choose between**, from pi's
  `resolveModelScopeFromModels`. `packages/serum/glob.blood` does what pi has `minimatch` for, with `nocase`. Out of 114,433
  random pairs, 43 came out differently: broken patterns such as `*(`, texts that are only a slash, and a few like `***/x`. Serum has
  one rule more: `LITELLM_MODEL` counts as the saved model. So with `enabledModels` it's used if it is one of them.
- 2027-01-01 · `packages/serum/model_switch.blood`: **another model or level for an open conversation**, from pi's
  `setModel`, `cycleModel`, `setThinkingLevel` and `cycleThinkingLevel`, and the six RPC commands on top of them. The
  answers are pi's, word for word, but for prices (`1.0` where pi writes `1`). Different on purpose: a level that doesn't
  exist is an error, where pi takes any text and turns thinking off. A command without `modelId` says so, where pi looks for
  a model called `undefined`.
- 2027-01-01 · `packages/serum/run_key.blood`, `--api-key`: **a key for one run**, from pi's `RuntimeCredentials`. As in pi
  it goes before every other key, is never saved and doesn't choose between providers. Different on purpose: `LITELLM_MODEL`
  counts as a model that was named, and with `--api-base` the key is the gateway's. When the gateway has an address and no
  key, and the model's name starts with another provider's, Serum asks which one is meant. When `--model deepseek/x` names
  a model that only OpenRouter has, under that whole name, pi gives OpenRouter the key. Serum stops and says so.
  Until now the gateway got the key whatever model was named.
- 2027-01-01 · `packages/serum/talk_args.blood`: **the same options for `serum run`, `serum chat` and `serum rpc`**, from
  pi's `cli/args.ts`. In pi they're one command, and here they're three that share their options. As in pi, what you give
  the chat also holds for the next session you open in it, apart from the options that choose or name a session. RPC loads
  extensions once, before it reads the first command, and a file that can't be loaded ends it with exit code 1.
  - RPC without a key or a model opens a conversation as in pi: everything that needs no answer works, the model is pi's
    `unknown`, and only a prompt is refused until `set_model` chose one. Different: with a `--model` that doesn't exist pi
    ends at once. Serum goes on, says why on stderr and to a prompt, and a program can choose another.
    Whose the `--api-key` is, the command line says, and a model chosen later doesn't change it.
- 2027-01-01 · `SaidKeys` in `packages/serum/stored_keys.blood`, a saved key that is a command: **it runs once**, from pi's
  `resolve-config-value.ts`. One in `models.json` still runs for every request, as in pi. Two things are different on
  purpose: pi keeps the key as long as the program runs, and Serum as long as the conversation is open. And pi also
  remembers that a command failed, so a locked password manager stays locked until pi is started again. Serum tries again.
- 2027-01-01 · `packages/serum/codemode_wait.blood` and `registerPendingNamespace` in `packages/extensions/runtime.blood`:
  **namespaces that an extension still fills**, from pi's `loader.ts` and `createPendingCalls` in
  `extensions/codemode/execute.ts`. They wait the same way as servers that are still starting, and a script gets pi's words
  when none comes. Eleven conversations give the same results as pi's. Only the order of some updates differs: pi sends
  one before a call waits under the name that the script wrote, and Serum under the real one if it knows it by then.
- 2027-01-01 · `packages/sessions/totals.blood` and `appendUsage` in `packages/extensions/runtime.blood`: **what a session
  used**, from pi's `getSessionStats`, `getContextUsage`, `usage-totals.ts` and `computeCacheWaste`.
  `sessions/test_data/pi_totals.jsonl` has 70 sessions put together at random and what pi 1.12.0 counts for them. 180 more
  came out the same.
- 2027-01-01 · `Session.each_cache_miss` in `packages/sessions/totals.blood` and `packages/serum/notices.blood`: **a line about
  a reply that paid again for what was in the cache**, from `collectCacheMisses` and `addCacheMissNotice`, when `notices.cacheMisses`
  is on. `test_data/pi_cache_notices.jsonl` has 45 made-up sessions with the 164 misses that pi 1.12.0 finds in them and its
  line for each. Its neighbours are there too: what a summary cost (`addCompactionCostNotice`, `notices.compactionCosts`) and the
  reasoning that Anthropic or OpenAI left out of a request (`maybeShowThinkingDropNotice`, `notices.reasoningDrops`). For the
  last one a reply of OpenAI's now keeps the list, as pi's `appendReasoningRemovals` does. Pi's old `showCacheMissNotices` turns
  all of them on. A switch in `/settings` redraws the open conversation once the panel is closed; in pi it does so behind the panel.
- 2027-01-01 · `packages/ai/cache_warming.blood` and `packages/serum/cache_warming.blood`: **keeps the provider's cache warm**, from
  pi's `core/cache-warmer.ts`. Shortly before a prompt is forgotten the last request goes out once more, for a single token, when
  that is expected to save at least $0.05. What it cost is a `usage` entry of the session, `/session` says how it stands, and
  extensions hear `cache_warming_decision` and can overrule it. The tests are those of `cache-warmer.test.ts`, and real pi
  1.12.0 and Serum sent the same requests at the same times to a server that stood in for Anthropic.
  - Lifetimes are pi's: five minutes and an hour for Anthropic's own models, and `promptCache` in `models.json` for others.
  - Different: what was spent is saved at the next quiet moment of a run, not in the middle of it, so the entry can come a little
    later than in pi.
  - Different: a change in `/settings` counts once the chat is idle, and `/settings` can't be opened before that either.
  - Different: `/reload` starts anew, and the next request is the first to be kept warm.
  - As in pi: the cost of a request that was replaced while it was on its way isn't written down.
- 2027-01-01 · `fetch_within` in `packages/ai/fetch.blood`: **the attempts of one request share a time budget**, pi's `timeoutMs`
  of `fetchWithRetry`. The search for a new version has pi's 10 seconds. Before, it could take 12, and no single attempt more
  than 4.
- 2027-01-01 · `Fetch.Until` in `packages/ai/fetch.blood`: **Ctrl+C stops loading the model list**, from `fetchWithRetry` in
  pi's `utils/management-http.ts`. As there, stopping ends the request and its retries, and a try that takes too long
  only ends that one.
- 2027-01-01, the tools for resources of MCP servers: `packages/mcp/resources.blood` and `fleet.blood`, from pi's
  `extensions/mcp/resources.ts` and `runtime.ts`. Adapted from pi-blood's `mcp_resources.blood` at `29ad5c4`. In pi 1.12.0
  and here, 17 calls to the same server answered with the same text, and the three tools have the same definitions.
  - Different: what only reads is asked once more after a lost connection too. In pi that's after HTTP 408, 429 and 5xx
    except 501. Here an entry of a list can't name another server than the one that sent it.
- 2027-01-01, arguments of MCP tools that go into headers, too: `packages/mcp/marks.blood`, from pi's
  `mcp/src/protocol/http-headers.ts`. 600 random schemas gave the same as pi's function.
  - Different: pi lists the tools again and repeats a call after a header mismatch also when the server is a program.
    Programs get no headers, so Serum does that only at an address.
- 2027-01-01 · `packages/ai/{media,decisions,pictures,media_list}.blood` and `packages/serum/media_models.blood`: **decision and
  image models**, from pi's `api/{system-one-shared,typesafe-system-one,cloudflare-workers-ai-system-one,openai-decisions,
  pi-decision,openrouter-images,openrouter-chat-images,pi-image}.ts`, `core/provider-composer.ts` and `core/model-runtime.ts`.
  Written after pi-blood's `classify.blood` and `openrouter_images.blood` at `29ad5c4`. The list is pi 1.12.0's own.
  500 calls send the same as real pi and make the same of the answer (`ai/test_data/pi_media.jsonl`), and 400 `models.json`
  files put together at random give the same models and requests (`serum/test_data/pi_media_files.jsonl`).
  - Different: a provider with a mistake in `models.json` is left out whole, as for chat models. pi still sends its headers.
  - Different: the account in Cloudflare's address is filled in for any API. pi does it only for the one it expects there.
  - Not here: newer lists from pi's server.
- 2027-01-01 · `packages/serum/script_models.blood` and its part of `codemode.blood`: **`models` in scripts**, from pi's
  `extensions/codemode/execute.ts`. Written after pi-blood's `codemode_models.blood` at `29ad5c4`. The same seven scripts ran in
  real pi 1.12.0 and here: lists, 52 mistakes, results, requests, rows, costs and notes came out alike.
  - Different: chat models are listed only for providers with a key, as Serum asks nobody else for theirs.
  - Different: why a provider has no key is told in Serum's words, as it is for chat models.
  - Different: `SERUM_CODEMODE_MAX_WORKERS` instead of `PI_CODEMODE_MAX_WORKERS`.
  - Different: with `images.blockImages` on, a call with pictures ends in an error. pi 1.12.0 sends them all the same.
- 2027-01-01, tools that a server changes while a conversation is open: `packages/mcp/follow.blood`, from `watchToolChanges`
  in pi's `extensions/mcp/runtime.ts` and the GET stream of `mcp/src/transports/streamable-http.ts`. Eight kinds of server
  did the same with pi 1.12.0 and here: a program, a stream that stays, ends or isn't there, and a subscription that
  stays, ends, is declined or can't be had.
  - Different: when listing the tools again fails, pi shows it with the server's state. Serum keeps the old tools, and
    the reason goes to the server's log.
- 2027-01-01, the login of a model provider for an MCP server (`auth.provider`): `packages/serum/mcp_provider_key.blood`,
  from `runtime.ts` and `cli.ts` in pi's `extensions/mcp`. Nine ways to have a key, or not to have one, sent the same
  headers with pi 1.12.0 and here, also when the key changed between two calls.
  - Different: when the server turns the key down, serum names `serum auth login <provider>`, which works everywhere. Pi names
    `/login`.
- 2027-01-01 · `/login` and `/logout` in the chat: `packages/serum/chat_login.blood`, from pi's
  `modes/interactive/interactive-mode.ts` and `core/provider-matching.ts`. They ask with the panel that extensions ask with, and
  save with the code of `serum auth`. In a real terminal five runs (by name, by way, out again, cancelled, nothing to
  forget) left the same keys in `auth.json` as in pi 1.12.0, next to our own `origins`.
  - Different: a key isn't shown while it's typed, only how many characters there are. Pi shows it.
  - Different: pi opens its list with what was typed as the search, and one can go on typing. Here it narrows the list.
  - Different: cancelling ends the command and says so. Pi goes back one step, and then says nothing.
  - A saved address and key for LiteLLM count at once too. Its list is fetched as part of the login, so a wrong key is said
    there. The command line still goes before them, and the environment after them (`LiteLLMConfig.today`).
    A key from the command line stays with the gateway it was given for, so a login to another one brings its own.
  - Not here yet: completing a provider's name.
- 2027-01-01 · Settings under the names they had once: `packages/serum/resources/old_settings.blood`, from `migrateSettings` in pi's
  `core/settings-manager.ts`. `queueMode`, `websockets`, `showCacheMissNotices`, `skills` as an object and `retry.maxDelayMs` count as
  before, and any save gives the file today's names. `serum/test_data/pi_old_settings.jsonl` has 34 files as pi 1.12.0 read and saved
  them, and Serum does the same with each.
  - Different: a wrong value is named as it's written in the file (`queueMode`), and doesn't count. Pi says nothing and keeps it.
  - `transport` gets its name too, but nothing here goes by it yet (C382).
- 2027-01-01 · A chat without a model, and the one that the first login chooses: `Talk.first_model` in
  `packages/serum/model_picker_chat.blood`, from `completeProviderAuthentication` in pi's `interactive-mode.ts`. With nothing
  set up, pi 1.12.0 and serum both open in a terminal, turn a prompt down, and use `openai/gpt-oss-120b` after `/login groq`.
  - Different: a saved default of that provider stays. With `groq/openai/gpt-oss-20b` saved, pi chose its own default and saved
    that. It only keeps one when the provider itself recommends a model.
  - Different: pi looks for the provider's models after every login, for at most 15 seconds. Serum does when it has no model and
    its own list lacks the one to choose. `/model` looks again by itself.
  - Different: the login is confirmed first, and the model that was chosen is said after that. Pi says both at the end.
  - LiteLLM has no model of its own to choose, as with any provider without a known default. It says so and points to `/model`.
- 2027-01-01 · How each provider stands in those lists: `packages/serum/login_states.blood`, from pi's
  `modes/interactive/components/oauth-selector.ts` and `getProviderAuthStatus` in `core/model-runtime.ts`. With the same
  files and variables, 17 rows for keys and 2 for accounts said the same in a terminal as in pi 1.12.0, but for what's below.
  - Different: pi calls a key or command of `models.json` `models_json_key` and `models_json_command`, and one of an extension
    `fallback`. Here they're `models.json key`, `models.json command`, and `extension key` or `extension command`.
  - Different: a saved `$NAME` that isn't set counts as a key that did not resolve. Pi uses the provider's own variable then, if
    that's set, and says `✓ stored`. Here a saved key never gives way to another one.
  - Different: saved commands run side by side and get ten seconds each, and only those of the providers that are listed run.
- 2027-01-01, `serum mcp add` and `remove`: `packages/serum/mcp_add.blood` and `JsonFile.set_within`, from `cli.ts` and
  `config.ts` in pi's `extensions/mcp`. Forty command lines and files wrote the same bytes with pi 1.12.0 and here,
  tabs included, apart from these differences:
  - A new `mcp.json` can be read by its owner only, since a header may hold a key. One that was there keeps its mode.
  - A name that clashes with another one (`a-b` and `a_b`) is refused. Pi writes it and complains when it reads the file.
  - An empty file counts as one without servers. Pi stops at it.
  - `--env` and `--header` without a name aren't shown again when they're wrong, as they may hold a key.
  `-l` is there too, also for `login` and `logout`: it means the project's `.serum/mcp.json`. 16 more command lines said and
  wrote the same as pi. Two hints are ours: after `add --local` the sign-in command has `--local` too, and for a project
  that isn't trusted nobody is told to omit it. In pi both lead to a server of your own with the same name.
- 2027-01-01, judging with a llama.cpp server: `packages/ai/llama_decisions.blood`, from pi's `api/llama-cpp-classify.ts`
  with much of it taken from pi-blood's `src/classify_llama.blood` (29ad5c4, MIT), and `LlamaModel.as_judge` in
  `packages/serum/llama.blood`, from `toPiClassifierModel` in pi's `extensions/llama/provider.ts`. 170 calls recorded from
  real pi 1.12.0 are in `test_data/pi_llama_decisions.jsonl`. Different on purpose:
  - A model that was found on one server isn't asked once `LLAMA_BASE_URL` or `models.json` names another one. The key
    would go to the old address.
  - The tokens of the labels are remembered for one run of serum, not in a global.
  Extensions can set a `temperature`. Scripts can't, as in pi.
- 2027-01-01, the log of MCP servers: `packages/mcp/log.blood`, from `log.ts` in pi's `extensions/mcp`. The lines are the
  same, apart from these differences:
  - Serum adds lines of its own, from a logger called `serum`: why a server couldn't connect, a tool it had to leave out,
    a list of tools it couldn't get again, a message that was too long.
  - Control characters are spelled out (`\x1b`), so that looking at the log doesn't change the terminal.
  - Only its owner can read the file. One that others could read is closed to them before anything is added.
  - One Serum at a time moves the file, so that two can't lose what was in it. pi looks once more before it moves it, without a lock.
- 2027-01-01, the long cache (`SERUM_CACHE_RETENTION`), `promptCacheKeyMode`, `supportsLongCacheRetention`,
  `supportsExplicitPromptCacheMode`, `openRouterRouting`, `vercelGatewayRouting` and `vllmPriority`: from the five APIs in
  pi's `packages/ai/src/api` that have them. 165 requests made by pi's own code are in `test_data/pi_cache.jsonl`, and the
  916 models that pi 1.12.0 and Serum both list have the same settings.
  - The variable has Serum's name. `PI_CACHE_RETENTION` isn't read.
  - Different: a request that nothing follows, such as the one for a summary, never names its session. Pi names it to Azure.
- 2027-01-01, `packages/ai/strict.blood`: **strict tools**, from pi's `packages/ai/src/api/constrained-sampling.ts` and
  `strict-tool-rejections.ts`, for all six APIs that have them. 1392 tools as pi's own code sends them are in
  `test_data/pi_strict.jsonl`. Beside real pi 1.12.0 against one server: the same requests, the same fallback when Claude refuses,
  and the same note on the reply (`diagnostics`).
  - Pi remembers the sessions that go without in a list for the whole program. Here an open conversation knows its own.
- 2027-01-01 · `packages/ai/*.blood`, **tool choice** (`RequestOptions.tool_choice`, pi's `toolChoice`), at `65caf26a5a`. An extension
  gives it as the model's API has it, and each provider passes it on as pi does: Gemini turns it into a mode, Bedrock gets no tools for
  `none`, Claude gets a word as `{ type }`. `packages/ai/test_data/pi_tool_choice.jsonl` has what pi's own code sent for 192 cases.
  - Different: `null` counts as no choice for every provider. pi passes `null` and `""` on to OpenAI's Responses API.
  - Different: what Mistral has no name for goes out as it is, and Mistral can say so. pi throws on it.
- 2027-01-01, `packages/ai/grammar.blood`: **tools with a grammar**, from pi's `constrained-sampling.ts`, `openai-responses-shared.ts`
  and `openai-completions.ts`, and the grammar of `codemode` from `packages/codemode/src/source.ts`. Requests, events and replies of
  6700 conversations are those of pi's own code. 300 of them are in `test_data/pi_grammar.jsonl`.
  - Different: an earlier call that lacks the one argument, such as one of another model's that went wrong, is sent as what it
    had. Pi refuses every further request of that conversation.
  - Different: `supportsLongCacheRetention: false` holds on Bedrock too. Pi only has it for the other APIs, and asks for the hour.
- 2027-01-01 · `packages/serum/extension_models.blood` and `ctx.modelRegistry` in `packages/extensions/runtime.blood`: **models
  for extensions**, from pi's `core/model-registry.ts` and `core/model-runtime.ts`. The extension `judges.ts` ran in real pi 1.12.0
  and here: lists, keys, results, stream events and requests came out alike.
  - Different: an extension names a model, and Serum asks the one it knows by that name. A changed `baseUrl` is ignored.
  - Different: options that Serum doesn't have (`headers`, `apiKey`, `onPayload`, `toolChoice`, …) end the call with an error.
  - Different: `complete()` and `stream()` send the model's own limit for a reply when there's no `maxTokens`, as `streamSimple()`
    does in pi.
  - Different: with `images.blockImages` on, pictures stay out of these calls. pi 1.12.0 sends them.
  - Different: `partial` of a stream has no `thinkingSignature`. The finished message does.
  - 2027-01-01 · `cacheRetention` counts here, and without it the user's `SERUM_CACHE_RETENTION`, as pi's `PI_CACHE_RETENTION`.
    A stream of an extension's own gets the word as it was said, and nothing of the user's setting.
    `caching.ts` asked nineteen kinds of model at the six APIs with each choice: 228 requests came out as pi 1.12.0's.
  - Different: `getProviderAuth` has no `source`, and gives nothing for a provider without a key, where pi throws.
    `getApiKeyAndHeaders` always names the address as well.
  - Not there yet: `getProvider`, `isUsingOAuth` and the calls for deferred replies. `getProviderAuthStatus` says
    only whether there's a key.
- 2027-01-01 · `packages/serum/found_models.blood`, and `findModels` in `packages/extensions/runtime.blood`: **models that a provider
  looks up by itself** (`refreshModels`), from pi's `Models.refresh` in `ai/src/models.ts` and `core/model-runtime.ts`. One
  extension ran in real pi 1.12.0 and here in 19 situations, before a session, in RPC and from a command: with a key, a login or
  neither, offline, failing, and keeping its list for the next start. It was asked the same things in the same order, and the same
  models were there afterwards, but for what follows.
  - Different: a search before the session runs once. pi repeats the same offline question up to three times.
  - Different: what a provider keeps is in `models-found.json`. pi's `models-store.json` also holds it. Serum writes that file anew
    with its own lists.
  - Different: a found model with an API that Serum doesn't speak is refused, like one that is registered. pi lists it.
  - Different: a provider that is registered again is asked alone. pi asks all of them, without the network.
  - Different: a login is renewed five minutes before its end here as well, as for a request. pi waits for the end.
  - Different: nothing is kept when `auth.json` has another login for the provider by then, also one from another program, and
    nobody is told. pi ends a search after its own logins and logouts alone.
  - Different: what `publish` is to keep is written when the search is over, because the login can change until then. `publish`
    says yes before that. When writing fails, it's in `errors`, and a search that is stopped keeps nothing.
  - Not there yet: `/model` doesn't start a search. `getDefaultModelId` is still refused.
- 2027-01-01 · `addNative` and `tokenOf` in `packages/extensions/runtime.blood`, `over_whole` in
  `packages/serum/extension_providers.blood`, and `their_word` in `packages/serum/brought_logins.blood`: **complete providers**
  (`registerProvider(provider)`, `createProvider`, `envApiKeyAuth`), from pi's `core/provider-composer.ts`, `ai/src/models.ts` and
  `ai/src/auth/`. `whole_providers.ts` ran in real pi 1.12.0 and here in 24 situations, with the same variables and files. Keys, addresses, headers,
  variables and the lists of models were the same, but for what follows.
  - Different: when one provider fails to say whether it has a key, only that one isn't available. In pi none of them is.
  - Different: one without any way to sign in is refused, and what had its name stays. pi takes it, says nothing, and can't use it.
  - Different: a model without a key can't be chosen at the start. pi starts, and says so at the first prompt.
  - Different: Serum says when a saved login is for a provider that has no sign-in. pi is silent.
  - Different: one that hasn't said within 15 seconds whether it has a key counts as not having one.
  - Different: the gateway's name, `litellm`, is refused, as everywhere.
  - Different: a model in use that the provider doesn't list any more loses the headers of its own. pi keeps them.
  - A key, like a request, is only asked of the registration that it's for.
  - Not there yet: `auth.apiKey.login`, so `/login` asks for a key in the usual way; `getDefaultModelId`; `fetchDeferred`.
  - Different: a key that the provider's code finds, or makes of a login, is thrown away when another provider took the name meanwhile,
    or none has it any more. pi sends it. A login that was renewed is saved all the same, since it belongs to the name.
- 2027-01-01 · `packages/serum/extension_providers.blood`, and `registerProvider` and `unregisterProvider` in
  `packages/extensions/runtime.blood`: **providers from extensions**, from pi's `core/provider-composer.ts` and
  `core/model-runtime.ts`. `provides.ts` says the same in real pi 1.12.0 and here (`test_data/pi_providers.txt`), and requests
  before and after a change went to the same places with the same keys and headers.
  - Complete providers, and `images` and `classifiers`, have entries of their own above and below.
  - Different: `apiKey: ""` is no key, as in `models.json`. pi sends such requests without one.
  - Different: a provider that loses its key stops being available at once. pi offers its models until it next looks.
  - Different: `getAll()` leaves out the built-in providers without a key. Those of `models.json` and extensions are in it.
  - Different: `--model` with a provider whose key isn't set says "not found", where pi says "No API key found".
  - Different: `litellm` can't be registered, as in `models.json`. An unknown `api` is an error at once, where pi fails later.
  - Serum ties a saved key to an address. One that an extension gives counts as agreed to: its code can read the key anyway.
- 2027-01-01 · `packages/serum/brought_logins.blood`, and `signIn` and `tokenOf` in `packages/extensions/runtime.blood`:
  **sign-ins that extensions bring** with `registerProvider({ oauth })`, from `adaptOAuth` in pi's `core/provider-composer.ts`
  and the renewal in `ai/src/auth/resolve.ts`. `/login` offers them. A login is renewed five minutes before it ends, by one
  Serum at a time, and saved before its key is used. With `signs_in.ts` and five logins (good, six and four minutes left,
  over, and one that can't be renewed) pi 1.12.0 and Serum sent the same key and left the same login. Typed into the chat of
  both, the same keys led to the same page and questions, and out again.
  - Until a request goes out, a mark stands in for the key inside Serum.
  - Different: pi has a dialog that keeps the page and the instructions on top. Here they stay above each question.
  - Different: a saved API key for a provider that only has its own sign-in is used. pi ignores it and finds no key.
  - Different: cancelling says "Login cancelled.", whichever question it was at.
  - Not there yet: `oauth.modifyModels`, which Serum refuses by name; `serum auth login` with these providers, because it
    loads no extensions; and their keys for models that decide or draw, and for MCP servers.
- 2027-01-01 · `ModelsFile.make_media` in `packages/serum/media_models.blood`, and `make` in `packages/extensions/runtime.blood`:
  **image and classifier code that extensions bring** (`images` and `classifiers` of a provider), from pi's
  `core/provider-composer.ts` and `ai/src/models.ts`. `makes_media.ts` ran in real pi 1.12.0 and here in 8 situations, 19 requests:
  the code was given the same model, key, headers and options, and the results were the same, but for what follows.
  - Different: code that gives back nothing is an error here. pi hands on the nothing.
  - Different: without a key it says "Provider is not configured", as for every model here. pi names the variable.
  - Different: `usage.cost` always says whether the total came from the provider (`totalFromProvider`).
  - Not there yet: a provider's own login (`oauth`) for these models. A key works.
  - A provider that is registered again while a request is on its way: the request ends with an error, and the new code never
    gets the old address, key or headers. The same goes for `streamSimple`.
- 2027-01-01 · `packages/serum/own_streams.blood`, `packages/extensions/pi_ai.blood`, and `streamSimple` and the built-in APIs in
  `packages/extensions/runtime.blood`: **providers that talk to their models by themselves**, from pi's
  `core/provider-composer.ts`, and `models.ts`, `utils/` and `api/` of its `packages/ai`. `own_streams.ts` ran in real pi 1.12.0
  and here, 18 runs with the same events, results and requests (`test_data/pi_own_streams.txt`).
  - Different: a stream that is closed with neither `done` nor `error` ends the reply with an error. pi waits for ever.
  - Different: what came of a reply is kept when its last word doesn't come: the result never does, or fails, or the stream breaks.
    It's an aborted reply after a stop, and one with an error otherwise. pi waits for ever, or ends with an empty reply.
  - Different: only the first `start` counts, and nothing before it. pi shows a second one as another message.
  - Different: the options are those that pi documents. In pi the loop's own ones (`afterToolCall`, `identity`, …) are in there, too.
  - Different: a request that an extension makes through `ctx.modelRegistry` has a `signal`, `headers` and time limits as well.
  - Different: `message_start` has no content yet. In pi it has all that came by the time it's written, as it's the same object.
  - Different: with `systemPrompt` in the context, `openAICompletionsApi().streamSimple()` and the others send it. pi only does so in
    `streamSimple()` of `pi-ai/compat`, and here leaves it out without a word.
  - Different: an error from a built-in API has Serum's words ("HTTP 402 from the provider: …").
  - Not there yet: `createProvider` and `createModels`, and settings for a
    built-in API, such as `anthropicMessagesApi({ … })`. A login that Serum signs with (AWS, Google) isn't passed on.
- 2027-01-01 · `stream()`, `complete()` and the list of who speaks each API in `packages/extensions/runtime.blood`, and the keys from
  the environment in `packages/extensions/pi_ai.blood`: **requests that an extension makes by itself**, from pi's `compat.ts`,
  `env-api-keys.ts` and `api/lazy.ts` in `packages/ai`. `direct_calls.ts` ran in real pi 1.12.0 and here, with the same 172 answers
  and 46 requests (`test_data/pi_direct_calls.jsonl`).
  - Same: no key ends the stream with an error, and nothing is sent. pi's docs say that such a call may throw at once. In an
    extension it never does, as pi loads each API only when it's asked.
  - Same: `stream()` sends a level as it was asked for, also one that the model doesn't list, so the provider turns it down.
    `streamSimple()` takes the nearest one.
  - Different: `getModel()`, `getModels()` and `getProviders()` know the models of `ctx.modelRegistry`, those of Serum's own
    providers, with what `models.json` changes. pi has a fixed list in the program. Serum's is there once all extensions are loaded,
    and a call before that says so.
  - Different: of an `env` in the options only the key counts. With anything else in it, Serum says that it doesn't have that yet.
  - Different: pi crashes on a provider called `toString`.
  - Not there yet: the API `google-interactions`, the lists for image and decision
    models, `registerFauxProvider` and the rest of what `pi-ai` exports. Each says so by name.
- 2027-01-01 · `packages/serum/virtual_models.blood`, and `registerVirtualModel` and `unregisterVirtualModel` in
  `packages/extensions/runtime.blood`: **virtual models**, from pi's `core/virtual-models.ts`, `core/model-runtime.ts` and
  `core/agent-session.ts`. `routers.ts` ran in real pi 1.12.0 and here, 20 runs with the same words, requests and saved state
  (`test_data/pi_routers.txt`). pi's example `jev-router.ts` ran unchanged in both and went to the same models.
  - Different: a prompt for a virtual model that's gone gets a reply that says it isn't registered. pi refuses the prompt, says that
    its provider has no key, and suggests `/login`.
  - Different: when the user stops a route, the reply says "Request was aborted", where pi has the route's own error.
  - Different: `apiKey`, `headers` and `env` for `streamSimple()` on a virtual model never reach another provider, as in pi. For a
    route within the same provider they're an error, as they are for every other model here.
- 2027-01-01 · `packages/serum/footer.blood`: **the chat's footer and `/session`**, from pi's `components/footer.ts`,
  `core/footer-data-provider.ts` and `handleSessionCommand()` of `modes/interactive/interactive-mode.ts`. 3,000 made-up sessions
  gave the same two lines as the footer of real pi 1.12.0, and 40 the same `/session` (`test_data/pi_footer.jsonl` and
  `pi_session_info.jsonl` have some of them).
  - Different: a window of fewer than 12 rows has no footer. pi always shows it.
  - 2027-01-01 · T304. Serum follows HEAD at half-second intervals in a background task, adapted from
    pi-blood `footer.blood`. It checks both the shared and worktree-local reftable lists. In a linked
    reftable worktree on Git 2.98, Serum showed the new branch while Pi 1.12.0 still showed the old one
    after six seconds. Both updated in ordinary worktrees and standalone reftable repositories.
  - Different: `/session` waits for a reply to end, as every command here does. In pi it works meanwhile.
  - A handler, tool or route that only waits for its `signal` is no longer taken for one that can never end.
  - Not there yet: the routed model in the chat's last line, and the cost for each model in `/session`.
  - A handler, tool or route that only waits for its `signal` is no longer taken for one that can never end. Different: in an
    unattended `serum run` such a tool waits until Ctrl+C. `pi -p` ends at once, without an answer.
- 2027-01-01 · `pi.events` and `pi.getSettings()` in `packages/extensions/runtime.blood`, from pi's `core/event-bus.ts` and
  `core/extensions/loader.ts`. Two extensions that talk to each other did the same in real pi 1.12.0 and here.
  - `getSettings()` has old names in their new form, as in pi.
  - Different: an error from a listener that comes late, from something said while loading, is shown. pi drops it.
- 2027-01-01, `packages/ai/responses.blood` and `gpt.blood`: **what changes in a conversation, told to OpenAI in its place**, from
  pi's `openai-responses-shared.ts`, `openai-responses.ts` and `catalog/families/openai.ts`: later system messages,
  `additional_tools`, tools as if searched for, and `configuration_update` for the thinking level. The requests of 5400
  conversations are those of pi's own code. 300 of them are in `test_data/pi_later_changes.jsonl`.
- 2027-01-01 · `pi.registerMcpServer()`, `unregisterMcpServer()` and `getMcpServers()` in `packages/extensions/runtime.blood`, and
  `Fleet.change` in `packages/mcp/fleet.blood`, from pi's `core/mcp-servers.ts`, `core/extensions/loader.ts` and
  `extensions/mcp/index.ts`. Two extensions that bring, swap and take back servers did the same in real pi 1.12.0 and
  here, with the same words for 37 wrong entries.
  - Different: what an extension registers counts at once, also while it loads. So it sees its own servers, and a clash
    (`a-b` and `a_b`) in one extension is refused. pi takes them in when the extension has loaded, and has both then.
  - Different: with `--no-mcp` the user hears about each server when the first prompt goes out. pi reports an error.
  - Different: while a tool of an extension runs, `pi.getAllTools()` doesn't have the tools of a server that came meanwhile.
    They're there when it's done. pi has them at once.
  - Not there yet: `clientRegistration: "cimd"`.
- 2027-01-01 · `packages/extensions/exports.blood`, what extensions import from pi's package without a screen or a session, from pi's
  `core/tools/truncate.ts`, `core/messages.ts`, `core/compaction/`, `core/event-bus.ts`, `core/source-info.ts` and `config.ts` at
  `65caf26a5a`. `test_data/pi_exports.txt` is what pi 1.12.0 makes of 351 cases, and Serum's is the same.
  - 2027-01-02: `parseFrontmatter` and `stripFrontmatter` from `utils/frontmatter.ts`, with [yaml](https://github.com/eemeli/yaml) 2.9.0,
    which pi uses too. Bundled by `vendor/scripts/bundle_yaml.ts` and not edited.
  - Different: `CONFIG_DIR_NAME` is `.serum`, `getAgentDir()` is Serum's folder, and `VERSION` is Serum's own.
- 2027-01-02 · `packages/extensions/modules.blood` and `url.blood`, **extensions of several files and with npm packages**. pi has
  [jiti](https://github.com/unjs/jiti) 2.7.0 for that (`core/extensions/loader.ts` at `65caf26a5a`). Ours is written after Node's
  documentation of modules and packages and the WHATWG URL standard. `fixtures/pi_own_files.txt`, `own_names.txt` and `pi_file_lines.txt`
  are what pi 1.12.0 says to the same files, `fixtures/node_urls.txt` is what Node 24 makes of the same addresses, and Serum's is the
  same. pi's own example `subagent` starts Serum from within Serum, with the same results. 71 of pi's examples ran side by side over RPC,
  each with a prompt, a tool call and all of its commands: 61 say the same, 7 the same in another order, and 3 differ because Serum has
  no `/llama`, doesn't know a provider's models without a key, and has a shorter system prompt.
  - `fs.watch` and `fs.watchFile` look at the files again and again, ten times a second for `watch`. Node is told by the system.
  - Different: a package's native code (`.node`) is refused by name.
  - Different: one of Serum's tools, or a model, that an extension asks for while it loads is refused with a reason. pi answers.
  - Different: whether a `.js` file is an older module is decided as in Node, by its code. jiti also goes by the words in its comments
    and strings, and then runs it as strict code.
  - Different: a module that failed is run again by the next import. In pi that one gets an empty module.
  - Different: a host name outside ASCII is lower-cased and normalized, without the other replacements of UTS #46.
- 2027-01-02 · `packages/extensions/toolshed.blood` and `packages/serum/extension_tools.blood`, **tools that extensions rebuild, and
  programs that they start**, from pi's `core/tools/` (`read.ts`, `write.ts`, `edit.ts`, `grep.ts`, `find.ts`, `ls.ts`, `bash.ts`,
  `output-accumulator.ts`, `file-mutation-queue.ts`) at `65caf26a5a`, and Node's documentation of `child_process`, `events` and
  `util.promisify`. What an extension doesn't replace runs in Serum's own tools. `fixtures/pi_elsewhere.txt` and
  `fixtures/pi_programs.txt` are what pi 1.12.0 makes of 40 calls of such tools and 28 programs, and Serum's is the same. Pi's own examples
  `ssh.ts` and `bash-spawn-hook.ts` run unchanged, with the same results.
  - Different: an edit by an extension waits for the other edits of extensions to the same file, and one by the model for those of the
    model. pi has one line for both.
  - 2027-01-02: programs run in the extensions' own engine (`packages/extensions/spawned.blood`), so they also do while it loads.
  - 2027-01-02, `packages/extensions/waited.blood` and `vendor/quickjs/serum_run.c`: `execSync`, `execFileSync` and `spawnSync`, after
    Node's documentation. `fixtures/node_waits.txt` is what Node 24 answers to the same 82 calls, and Serum's is the same. The ten
    seconds that an extension may compute without a pause don't count while it waits. Different: at most three streams.
  - Not there yet: `fork`, and `spawn` with a file or another stream.
- 2027-01-01, `packages/mcp/chatgpt_sign_in.blood` and `packages/serum/account_tokens.blood`: **signing in with ChatGPT**, from pi's
  `packages/ai/src/auth/oauth/openai-chatgpt.ts`, `auth/resolve.ts` and `core/auth-storage.ts`, and OpenAI's own documentation. The
  sign-in page has the same parameters in both programs, but for the name of the program.
  - Different: a later sign-in uses the client that OpenAI made for the first one, and another account is refused until the old login is
    forgotten. The ID token is checked: its signature, by the keys that OpenAI publishes, who it's from and for, its end and its
    nonce. OpenAI's documentation asks for both, pi does neither.
  - Different: what a plan doesn't take is left out of a request at the very end. pi leaves out some of it, and then a model's
    `samplingParams` can put it back. `store` and `stream` stay as OpenAI wants them, the prompt is always from the `developer`, and
    later tools never come by way of a search. Tools are in `additional_tools`, or else in one namespace, `serum`. OpenAI's
    documentation asks for that, and pi sends them bare.
  - Different: when port 1455 is taken, another one is used.
  - Different: the login is read, and renewed if need be, just before each request is sent. Until then there is only a mark in
    its place, and the login never goes anywhere but to `https://api.openai.com`. An extension that looks at the headers sees the mark. One
    that asks for the key gets the real one.
- 2027-01-01 · the same file, **what the model sees of a conversation and how many tokens that is**, from pi's
  `buildContextEntries`, `buildSessionProjection` and `buildSessionContext` in `core/session-manager.ts` and `getContextUsage`
  in `core/agent-session.ts` at `65caf26a5a`. `packages/sessions/test_data/pi_contexts.jsonl` has 60 sessions put together at
  random and what pi 1.12.0 makes of each. extensions get the same from it, and `Session.context_tokens` the same size.
- 2027-01-01 · `packages/extensions/pi_tui.blood`, **pi's own screen components and themes for extensions**: `@earendil-works/pi-tui`
  1.12.0 and, of pi's package, `Theme`, `getMarkdownTheme`, `highlightCode`, `DynamicBorder`, `BorderedLoader` and what belongs to them.
  Bundled by `vendor/scripts/bundle_tui.ts` and not edited. `tui.blood` has what the VM lacks: characters as Unicode 17 splits them (the
  same as Node's `Intl.Segmenter` in 2.6 million texts), words and an `EventEmitter`. It starts when an extension first asks for it.
  `test_data/pi_tui.txt` is what pi 1.12.0 draws for 399 random cases, and Serum's is the same.
  - Different: Chinese, Japanese, Thai, Lao, Khmer and Burmese words need a dictionary, so each character counts as one.
  - Not there yet: pi's `CustomEditor` and its other components.
- 2027-01-02 · `packages/extensions/pi_core.blood`, **pi's package for agents, for extensions**: `@earendil-works/pi-agent-core` 1.12.0, those
  functions of `@earendil-works/pi-ai` 1.12.0 that need no provider, and `typebox/value` and `typebox/compile` 1.3.27. Bundled by
  `vendor/scripts/bundle_core.ts` and not edited, except that event streams and the reader of unfinished JSON are Serum's, so there is
  one of each. `core.blood` starts it when an extension first asks for it. `fixtures/own_agent.ts` says the same in pi 1.12.0 and
  here while it loads, with an agent, its tools and events. With the chat's model, an agent without a key, with its own, with one
  from `getApiKey` and with the registry's ends the same in both.
  - Different: `identity` and `transport` other than an agent's defaults are refused by name. Serum says itself who it is.
  - Not there yet: Codex's and Google's Interactions API, and `pi-ai/providers/all`.
- 2027-01-02 · `packages/extensions/pi_parts.blood`, **the parts of pi's chat that extensions import**: 65 names of
  `@earendil-works/pi-coding-agent` 1.12.0, from `core/compaction/`, `core/session-manager.ts`, `core/settings-manager.ts`,
  `core/skills.ts`, `core/model-resolver.ts`, `core/auth-storage.ts`, `core/resource-loader.ts`, `core/tools/{edit-diff,powershell}.ts`,
  `core/trust-manager.ts`, `cli/args.ts`, `utils/clipboard.ts`, `modes/rpc/rpc-client.ts` and
  `modes/interactive/components/`. Bundled by `vendor/scripts/bundle_parts.ts` and not edited. Folders, themes, keys and YAML are
  Serum's. `fixtures/pi_parts.ts` says the same 264 lines in pi 1.12.0 and here, and `generateSummary`, `compact` and
  `generateBranchSummary` ask a model the same, word for word (`fixtures/pi_sums_up.json`). Finding a model, a key and a
  project's instructions, and PowerShell's tools, give the same 203 lines (`fixtures/pi_finds_one.txt`).
  - Serum's own tools decode the pictures of `resizeImage` and `convertToPng`, with pi's rules for sizes and types. Bytes
    differ, so a low `maxBytes` can end at another size. A limit given as `undefined` counts as left out, where pi encodes the
    picture again. While an extension loads there is nobody to do it: that waits for `session_start`, and pi doesn't.
  - Different: a component shows its keys also over RPC, where pi leaves the place empty.
  - Not there: what runs a whole session (`createAgentSession`, `AgentSession`, `ModelRuntime`, `main`, the modes), since Serum isn't
    a library. Nor what only such a program uses: `createExtensionRuntime`, `discoverAndLoadExtensions`, and the functions that make
    pi's own extensions. `getDocsPath`, `getExamplesPath`, `getReadmePath` and `getPackageDir` are missing because nothing lies
    beside Serum's program (C428). Each says so by name when it's used.
- 2027-01-02 · `packages/extensions/blobs.blood`, **`Blob`, `File` and `FormData`**, written after the standards and Node 24's answers
  (`fixtures/node_forms.txt`), also as bodies of `fetch`, `Request` and `Response`, with `blob()` and `formData()`. Anthropic's npm
  package runs on them: pi's example `custom-provider-anthropic` sends the same requests as in pi 1.12.0, but for our prompt.
  - Different: a `Blob` holds its bytes in memory, also one made of a large file. `stream()` gives them in one piece.
- 2027-01-02 · `packages/extensions/buffer.blood`, **the rest of Node's `Buffer`**, written after Node 24's documentation and answers
  (`fixtures/node_buffers.txt`). In 250,000 random calls 77 differ, all in how an error shows half of a surrogate pair.
  - Different: `allocUnsafe` gives zeros. Looking for an odd number of bytes as `utf16le` can find them where Node says -1.
- 2027-01-02 · `packages/extensions/node_zip.blood` and `vendor/quickjs/serum_zip.c`, **`node:zlib`** and the web's `CompressionStream` and
  `DecompressionStream` for extensions. The packing is zlib's own, 1.3.1, and the reading of Brotli and Zstandard is theirs, 1.1.0 and
  1.5.7 (`vendor/zlib`, `vendor/brotli`, `vendor/zstd`, unchanged, except that Zstandard keeps
  the words of its errors; zlib's `gz…` files are left out). What goes around it is ours, after Node 24's `lib/zlib.js`, and works in the same steps, so that
  streams cut their pieces where Node cuts them.
  - `fixtures/node_zip.txt` is what Node 24 answers to 105 uses, and Serum's is the same, to the byte also for packed data.
  - Different: Brotli and Zstandard can be read but not written, and `createBrotliCompress` and its kin say so when they're used.
    What Node does in its other threads happens in between here, piece by piece.
- 2027-01-02 · `packages/extensions/node_net.blood` and `vendor/quickjs/serum_net.c`, **`node:net`** and **`node:dns`** for extensions,
  written after Node 24's `lib/net.js`. The sockets are the system's. None of them makes a script wait: Serum asks which are ready,
  every millisecond while something happens and every ten otherwise.
  - `fixtures/node_net.txt` is what Node 24 says, and Serum's is the same.
  - Different: `dns` asks the system (`getaddrinfo`), also for `resolve4` and `resolve6`. Other kinds of records (`MX`, `TXT`) are refused by name.
    `BlockList`, `SocketAddress`, sockets of an open file, and a local address of one's own aren't there.
- 2027-01-02 · `packages/extensions/node_http_parts.blood` and `node_http.blood`, **`node:http`** for extensions. The first is Node's own
  `http`, v24.24.0, file by file (`vendor/scripts/bundle_http.ts`). The second has what those files ask for inside Node, and what
  reads HTTP, in the place of `llhttp`: ours, and as strict. Of 150,000 damaged messages 33 are judged otherwise.
  - `fixtures/node_http.txt` is what Node 24 says, and Serum's is the same.
  - Different: `bytesParsed` of a refused message names the start of the line, not the byte.
- 2027-01-02 · `packages/extensions/node_tls.blood` and `vendor/quickjs/serum_tls.c`, **`node:tls`** and **`node:https`** for extensions.
  `tls.js`, `https.js` and what's in `internal/tls` are Node's own (`node_http_parts.blood`). Under them, in the place of Node's C++,
  is ours: AWS-LC's handshake in memory, whose bytes `net` carries.
  - `fixtures/node_tls.txt` is what Node 24 says, and Serum's is the same: who is trusted and who is refused and why, names, client
    certificates, resumed sessions, protocols and ciphers, `https` with an agent.
  - Who is trusted: Node 24.24's own list (`vendor/node/node_root_certs.h`, unchanged), and those in `NODE_EXTRA_CA_CERTS`. With
    `NODE_USE_SYSTEM_CA=1` also those in the system's file; on a Mac that's `/etc/ssl/cert.pem`, not the Keychain. `fetch` isn't part of
    this: it goes through Serum's own client, which trusts whom the system trusts.
  - Different: pre-shared keys, `X509Certificate`, renegotiation, a server's own store for sessions and Diffie-Hellman parameters aren't
    there. What's wrong with a key or a password is said in AWS-LC's words.
  - Of `node:http2` there are only the constants. A client doesn't offer `h2` when it offers something else as well, so `undici`, which
    would take it, speaks HTTP/1.1.
- 2027-01-02 · `packages/extensions/node_more.blood` (`MessagePort`, `MessageChannel`, `BroadcastChannel`, `MessageEvent`, `navigator`) and
  the parts of **`node:worker_threads`** that need no thread, ours, after what Node 24 does (`fixtures/node_ports.txt`). Different:
  `Worker` isn't there, and a port can't be sent through a port.
- 2027-01-02 · `packages/extensions/wasm.blood` and `vendor/quickjs/serum_wasm.c`, **`WebAssembly`** for extensions. wasm3 0.9.2 runs
  it (`vendor/wasm3`, MIT); the objects that scripts see are ours, after the WebAssembly JavaScript Interface.
  - `fixtures/node_wasm.txt` and `fixtures/node_wasm_shared.txt` are what Node 24 says, and Serum's is the same: numbers of every kind,
    what traps and with which words, imports and why they don't fit, memories that grow in the middle of a call, shared tables and globals.
  - Changed in wasm3, marked `(Serum)`: a loop looks now and then whether its script may still run, so one that never ends is stopped as
    any other script is (`fixtures/wasm_endless.ts`), and two traps have words of their own.
  - QuickJS got two additions: a buffer that can't be handed over (`JS_PinArrayBuffer`), and a `WeakRef` that keeps what somebody asked
    for until the turn is over, as JavaScript wants it (`JS_ClearKeptObjects`, `fixtures/weak.ts`).
  - Different: wasm3 interprets where V8 compiles, so long calculations take longer. There's no SIMD, no shared memory, no tags and
    exceptions and no `promising`. What's wrong with a module's code is said in wasm3's words. Instances that share something have 1 GiB
    of memory together, and two groups of them that share nothing yet can't be brought together by a third.
- 2027-01-02 · `packages/extensions/node_more.blood` (`hooks`), **`AsyncLocalStorage`** and the rest of `node:async_hooks` for extensions.
  The code is ours, and QuickJS got one addition for it. A context now has one value, `async_context`, which goes along with promises:
  each reaction keeps the value from when it was made, and it's there again while the reaction runs (`promise_reaction_job`,
  `js_promise_resolve_thenable_job` and `js_microtask_job` in `vendor/quickjs/quickjs-amalgam.c`; `JS_GetAsyncContext` and
  `JS_SetAsyncContext`, also in `quickjs.h`). Timers, files and programs take it along in JavaScript (`bound`). Every call from Serum
  starts without one (`serum_js.c`).
  - `fixtures/node_along.txt` is what Node 24 says, and Serum's is the same.
  - Different: `createHook` tells nobody about single steps, and `executionAsyncId()` is always 1.
- 2027-01-02 · `packages/extensions/intl.blood` and `intl_data.blood`, **`Intl`** for extensions, because QuickJS has none: `Collator`,
  `DateTimeFormat`, `NumberFormat`, `PluralRules`, `ListFormat`, `RelativeTimeFormat`, `DurationFormat`, `DisplayNames`, `Locale` and
  `Segmenter`, and `localeCompare` and the `toLocale…String`s on top of them. The code is ours. The names and the order of
  characters are the Unicode CLDR's, asked from Node 24 by `vendor/scripts/intl_data.mjs`. Time zones are read from the system's files.
  It starts when somebody first asks for it.
  - `fixtures/node_intl.txt` is what Node 24 answers to 604 uses, and Serum's is the same. With random texts and options, splitting,
    lists, plurals and times from now were the same in 20,000 tries each, and sorting in all but 33. All of Node's time zones agreed at
    1,041 moments between 1972 and 2045, except Havana, where macOS and Node have different rules for 2026.
  - Different: everything is in English (`en-US`, `en-GB`, `en-CA`), and `sv-SE` for dates, since many use it to get `2027-01-02 15:05`.
    Another language gives `en-US`, and `resolvedOptions().locale` says so. Node knows words in Chinese, Japanese and Thai from a
    dictionary, and here each character is one. Chinese is sorted by character code. Unusual sets of fields, such as a year and a day
    without a month, can come in another order. Names of time zones are today's, also for dates long ago.
- 2027-01-02 · `packages/extensions/node_more.blood`, `events.blood` and `node_parts.blood`, **Node's streams, `events`, `util`, `assert`
  and more**, for npm packages in extensions. Streams, `util.inspect`, `util.parseArgs` and `url.parse` are Node's own code, from the
  packages in `vendor/scripts/bundle_node.ts` (all MIT), changed where Node 24 is newer. The rest is ours, written after Node 24's
  documentation and answers: `events` with `EventTarget`, the rest of `util`, `assert`, `fs`'s streams, `cp`, `glob`, `opendir` and
  `statfs`, the rest of `os` and `process`, `timers/promises`, `stream/consumers`, `querystring`, `perf_hooks`,
  `diagnostics_channel`, the cursor's part of `readline`, and the web's `WritableStream` and `TransformStream`. `AbortSignal` is an
  `EventTarget`, and a program's `stdin`, `stdout` and `stderr` are streams.
  - `fixtures/node_streams.txt`, `node_events.txt`, `node_rest.txt` and `node_edges.txt` are what Node 24 answers to about 330 small uses,
    and Serum's is the same.
  - Of 101 well-known npm packages, each used for something small in pi 1.12.0 and in Serum, 92 give the same. It was 41 before. The
    others need an `http` client.
  - `NODE_NAMES` lists what Node 24 has in each module. A name that isn't here yet can be imported and says so when it's used. What Node
    doesn't have either is `undefined`, since packages look around for that.
  - Different: `process.stdin` gives nothing, because the keys are the chat's. `process.exit` and `chdir` aren't there. An open file's
    number is only good if the extension opened it. `cp` with `dereference` and `preserveTimestamps` copies as Node does, but files
    over 128 MiB are refused as everywhere. `util.types.isProxy` is always `false`.
- 2027-01-02 · `packages/extensions/crypto.blood`, **`node:crypto`'s hashes and random values**, written after FIPS 180-4, FIPS 198-1 and
  RFC 1321. `fixtures/node_hashes.txt` is what Node 24 says, `fixtures/node_text_bytes.txt` the same for `TextEncoder` and `TextDecoder`.
  Random bytes come from the system. There are no ciphers, signatures or keys.
- 2027-01-01 · `packages/extensions/drawing.blood`, **rows of the chat that extensions draw**, from pi's `ToolExecutionComponent`,
  `CustomMessageComponent`, `CustomEntryComponent` in `modes/interactive/components/` and `resolveToolRenderers` in
  `core/extensions/runner.ts` at `65caf26a5a`: `renderCall`, `renderResult`, `renderShell`, `pi.registerToolRenderer()`,
  `registerMessageRenderer()` and `registerEntryRenderer()`. The same extension gives the same rows in pi 1.12.0.
  - Different: a component that fails while it's drawn is left out, and Serum draws that part. pi ends.
  - Different: for a built-in tool, `next()` in `registerToolRenderer` gives an empty renderer, because Serum draws that tool itself.
    pi has its own renderers there. Either way, one that only fills in for tools without a renderer leaves it alone.
  - In the chat (`chat_custom_tests.blood`) a tool has pi's box around what the extension draws, and a message or entry is drawn again
    only when it looks different: folded, in other colors, or with another `outputPad`. Two extensions with 11 tools and 9 kinds of
    messages and entries ran in the terminal of pi 1.12.0 and of Serum: live, unfolded and in a conversation that was opened again.
    What the extensions drew was the same, and so were the tools in the exported page. Serum's own tools have words of their own.
- 2027-01-01 · `packages/extensions/drawing.blood` and `packages/serum/chat_rows.blood`, **extensions rewrite Markdown before it's
  shown**, from pi's `modes/interactive/components/markdown-transform.ts` and `registerMarkdownTransformer` in
  `core/extensions/loader.ts` at `65caf26a5a`. Two extensions ran in the terminal of pi 1.12.0 and of Serum: with a reply that comes in
  word by word, a message, one that throws, one that gives back a number, one that begins later, and a conversation that was opened
  again. The screen was the same, and so was all that they were told about each text.
  - The chat doesn't wait for them. What they made of the text before stays until they have answered, so nothing flickers.
- 2027-01-01 · `packages/extensions/runtime.blood` and `packages/serum/terminal_chat.blood`, **shortcuts of extensions**, from
  `getShortcuts` in pi's `core/extensions/runner.ts` and `setupExtensionShortcuts` in `modes/interactive/interactive-mode.ts` at
  `65caf26a5a`. Two extensions with ten shortcuts ran in the terminal of pi 1.12.0 and of Serum, with a `keybindings.json` that moves two
  actions. The warnings are word for word the same, without pi's heading and paths above each. So is what every key does to a draft,
  from an extension's own prompt too, and a shortcut that is registered later waits for the next start or `/reload` in both.
  - Different: pi takes a shortcut on Ctrl+Shift+D and never calls it, because its debug log is on that key. Serum says that the
    key is taken.
  - Different: pi ends when a handler throws before its first `await`. Serum shows the error, as both do for one that throws later.
- 2027-01-01 · `packages/ai/anthropic.blood` and `claude.blood`, **Claude is told of a changed prompt, tool or thinking level
  where it changed**, from pi's `api/anthropic-messages.ts` and `catalog/families/anthropic.ts` at `65caf26a5a`.
  `test_data/pi_claude_later.jsonl` has 44 conversations and what pi's code sends, picked from 4,500 at random that all matched.
  Which models take it is the same for all 459 that pi lists for this API, and for GitHub Copilot's since it's here. Different from pi: a model of
  your own with `supportsMidConvoEffort` but without `forceAdaptiveThinking` thinks as hard as you chose. pi asks for `high`.
- 2027-01-02 · `packages/ai/copilot.blood`, **GitHub Copilot with a token**, from pi's `catalog/providers/github-copilot.ts`,
  `providers/github-copilot.ts` and `api/github-copilot-headers.ts` at `65caf26a5a`. From the same models.dev list, pi's catalog code
  makes the same 38 models (`test_data/pi_copilot_models.txt`), and 300 requests over five conversations are those of real pi 1.12.0,
  headers too. So are its two decision models.
  - Signing in to it is in `packages/mcp/copilot_sign_in.blood`, see there.
- 2027-01-01 · `packages/ai/claude.blood` and `anthropic.blood`, **another Claude model answers when one refuses** (`fallbacks`), from pi's
  `api/anthropic-messages.ts` and `catalog/providers/anthropic.ts` at `65caf26a5a`. 180 requests and replies are pi's, with the price of
  the model that answered. Anthropic's own list has it for the two models that pi has it for.
  - Anthropic's documentation allows more pairs by now, such as Opus 5.5 to Opus 5. Serum has pi's.
  - As in pi, a reply in which another model takes over after the first words is an error.
- 2027-01-01 · `packages/ai/threads.blood`, **a conversation with Claude goes on in its thread** (`supportsMessageThreads`), from
  `prepareThreadRequest`, `sendThreadRequest` and `recordThreadReply` in pi's `api/anthropic-messages.ts` at `65caf26a5a`.
  `packages/ai/test_data/pi_claude_threads.jsonl` has 48 sessions, picked from 400 at random that all matched: what pi's code sends,
  sends again when Anthropic refuses, and notes on the reply. The conversation keeps its place, not the library, so a program that
  uses `serum.ai` hands `AssistantMessage.thread` to its next request. It isn't saved.
  - An argument such as `1.50` stays as the model wrote it. pi's turns into `1.5`.
- 2027-01-01 · `packages/serum/leaving.blood`, **extensions hear of moves in the tree**: `session_before_tree` and `session_tree`, from pi's
  `navigateTree` in `core/agent-session.ts` and `collectEntriesForBranchSummary` in `core/compaction/branch-summarization.ts` at
  `65caf26a5a`. Twelve moves (without a summary, with the model's, with an extension's, to the first question, cancelled, with a
  handler that throws, with other instructions, with labels) told an extension the same in pi 1.12.0 and Serum, left the same
  conversation and asked the model the same.
  - Not there yet: a reply that `session_tree` asks for starts with your next prompt.
- 2027-01-01 · `packages/extensions/runtime.blood` and `packages/serum/talk.blood`, **a command goes elsewhere in the tree**
  (`ctx.navigateTree`), from pi's `navigateTree` in `core/agent-session.ts` and `modes/interactive/interactive-mode.ts` at `65caf26a5a`.
  Compared with pi 1.12.0 over RPC in 12 cases: what the extension hears and in which order, where the conversation is then, and the
  entries of the session. To a question, a reply, the place it's at and one that doesn't exist, with a label, a summary and other
  instructions, refused by a handler, twice at once, after a summary, and while a prompt of the command waits.
  - Different: after `ctx.compact()` a move is refused until the summary is there. pi makes the move first if it's asked for right after.
  - Different: once its command is over, or while `session_tree` is heard, a `ctx` that was kept can't move any more.
- 2027-01-01 · `packages/extensions/runtime.blood`, **the system prompt outside of `before_agent_start`**, from pi's
  `getSystemPrompt`, `getSystemPromptOptions` and `_baseSystemPromptOptions` in `core/agent-session.ts` at `65caf26a5a`: the
  prompt of the run that goes on, or else of the next one. Compared with pi 1.12.0 at every event, with a prompt that stays, one
  that changes, one that is replaced and one whose tools change, and after a command changed its parts.
  - Different: the parts don't list `powershell`, which Serum doesn't have, and they name `SERUM_*` variables.
- 2027-01-01 · `packages/extensions/runtime.blood`, **whether a run goes on, and how an extension stops it or ends the program** (`isIdle`,
  `abort`, `hasPendingMessages`, `shutdown` and `scopedModels` of `ctx`, `pi.sendUserMessage` during a run), from pi's
  `core/agent-session.ts`, `modes/interactive/interactive-mode.ts` and `modes/rpc/rpc-mode.ts` at `65caf26a5a`. Compared with pi 1.12.0
  at every event of a run with a tool, stopped at seven of them; while it waits to try again; for a compaction and a move in the tree;
  for a request before it's sent, a summary's too; and for ending `rpc` at once, later, after the answer and with a prompt that waits.
  - As in pi, when a message of an extension starts another run after this one, that one's reply decides how `serum run` ends.
  - Different: a stopped run ends with "Request was aborted", pi's with "This operation was aborted". It was that way before.
  - 2027-01-01 · A reply stopped halfway keeps the text, the tokens and the cost it had, and the next prompt goes on without it
    (pi `abort.test.ts`, `tokens.test.ts`). Both programs were stopped at 43 points of replies from the six APIs, over RPC. Only the
    words of the stop differ: Serum always says "Request was aborted", pi also what its libraries say.
- 2027-01-01 · `packages/extensions/runtime.blood` and `packages/serum/talk.blood`, **a command waits for the answers to its prompts**
  (`ctx.waitForIdle`), from pi's `core/agent-session.ts` at `65caf26a5a`. What a command sends is answered while the command goes on,
  and a command that a command sends runs at once. `packages/extensions/fixtures/sends.ts` ran in pi 1.12.0 over RPC and here: one
  prompt, several in a loop, a second one before and during the answer, a summary in between, `ctx.abort()`, commands that send
  commands, and prompts from the event bus, `agent_end` and `agent_settled`. The order and the number of requests agree.
  - As in pi, the last reply decides how `serum run` ends. Before, any reply that was cut off did.
  - Different: `ctx.waitForIdle()` also waits for what was asked for just before. In pi it returns at once then, because nothing has
    begun yet, and an extension has to wait for `agent_start` first. That works here too. `ctx.isIdle()` is `false` from the moment a
    prompt is sent, and in pi a little later.
  - Different: what goes wrong in a command is shown when it's over, in pi at once.
  - Different: a command is over when those that it sent are, too. In pi it doesn't wait for them, and they go on.
  - Different: when the user stops the answer, the command that waits for it is stopped too.
  - Not there yet: a prompt that a timer sends while nothing goes on.
- 2027-01-01 · `packages/serum/queued.blood`, **messages that wait in the queue** (`steer`, `follow_up`, `clear_queue`, `queue_update`),
  from pi's `_queueUserInput` and `clearQueue` in `core/agent-session.ts` and `modes/rpc/rpc-mode.ts` at `65caf26a5a`. Compared with pi
  1.12.0 in 29 conversations: while the model answers, during a tool, idle, one and all at a time, cleared, stopped, refused, as the
  answer ends, and from extensions. The model is asked the same, and the client hears the same of each message.
  `Interrupt.hear` takes what somebody types beside an answer, so a screen can use it too.
  - Different: of several sent at once, each is dealt with before the next. In pi their events mix.
  - Different: of prompts that a command sends one after the other, `input` handlers hear how the later ones are to wait. In pi they
    don't, as no answer goes on yet.
  - Different: `input` handlers don't see a prompt that is refused because the answer is being stopped. In pi they do.
  - Different: a message that isn't text is refused in other words.
- 2027-01-01 · `packages/serum/rpc_reads.blood`, **looking at the conversation over RPC** (`get_state`, `get_messages`, `get_entries`,
  `get_tree`, `get_fork_messages`, `get_last_assistant_text`, `get_commands`, `set_session_name`), from pi's
  `modes/rpc/rpc-mode.ts` and `core/agent-session.ts` at `65caf26a5a`. Compared with pi 1.12.0 in 13 conversations: unsaved and
  saved, before the first prompt, after an answer, while the model answers, during a tool, with messages that wait, with branches
  and labels, back at the start, after a refusal, and with names. The answers are the same but for what follows. Like in pi, these
  and the two queue modes don't wait for an answer that goes on.
  - 2027-01-01: `get_session_stats` too, from `getSessionStats` and `getContextUsage`. It's the same text for the 73 sessions in
    `sessions/test_data/pi_totals.jsonl`. That was the last of pi's requests that Serum didn't know.
  - Different: a `name` that isn't text is refused in our words. In pi that's an error of JavaScript.
  - Different: `get_commands` has no `llama` and `mcp`, which are extensions that come with pi.
  - 2027-01-01: a reply has its `durationMs`, in all modes and in the session's file. `ReplyTimer` in `packages/serum/run.blood` measures
    it as `AssistantMessageEventStream` in pi's `utils/event-stream.ts` does. One that an extension took from elsewhere, and that began
    before it was asked for, has none.
- 2027-01-01 · `packages/serum/rpc.blood` (`rpc_compact`, `change_setting`) and `Talk.lend` in `packages/serum/queued.blood`,
  **`compact`, `set_auto_compaction`, `set_auto_retry` and `abort_retry` over RPC**, from pi's `modes/rpc/rpc-mode.ts` and
  `core/agent-session.ts` at `65caf26a5a`. Compared with pi 1.12.0 in 19 cases: with and without words of the client's own, twice,
  with nothing to sum up, beside an answer and its queue, stopped, two at once, refused by the provider, with other requests
  meanwhile, and with the switches set during a wait. Events and replies are the same but for what follows. While the conversation
  is summed up or a wait goes on, also without having been asked to, its `Talk` is lent without the record, and answers what a
  client asks.
  - Different: `enabled` has to be true or false. Pi saves whatever it gets.
  - Different: when a second `compact` stops the first, the first one's reply comes before the second begins. In pi it comes after.
  - Different: the reply to `abort_retry` comes before `auto_retry_end`, not after. The wait is over within 50 ms.
  - Not there yet: while Serum sums up the conversation, or waits before it asks again, a request is answered when that's over, so
    `isCompacting` is always `false`. In pi it's answered at once.
  - Not there yet: a reply has no `durationMs`. While Serum sums up the conversation, or waits before it asks again, a request is
    answered when that's over, so `isCompacting` is always `false`. In pi it's answered at once.
- 2027-01-01 · `packages/serum/rpc_sessions.blood`, and `run_rpc` in `packages/serum/rpc.blood`, **changing to another session over RPC**
  (`new_session`, `switch_session`, `fork` and `clone`, with the events `session_before_switch` and `session_before_fork`), from pi's
  `core/agent-session-runtime.ts` and `modes/rpc/rpc-mode.ts` at `65caf26a5a`. Compared with pi 1.12.0 in 24 conversations: first
  thing and later, twice, with a parent, while the model answers, during a tool, beside a command and a shell command, with messages
  that wait, kept by an extension, with changed settings, to the same file, to broken and missing ones, with settings that
  make no sense any more, back to the first message, and without saving. What the client and extensions hear, and what the files have, is the same but for what follows.
  - Different: when the other session can't be opened, the client is back in the one before in both. Extensions begin anew there, with
    `session_start` and its reason `resume`. In pi theirs is over by then, so their handlers fail from there on.
  - Different: what a client asks before the reply to these is for the session it comes to. Pi takes it in the old one and then stops it.
  - Different: `parentSession`, `sessionPath` and `entryId` have to be text, which is checked before extensions are asked. Pi asks
    them first, and then takes any `parentSession` or fails with an error of JavaScript.
  - Different: a file that can't be read, or isn't a session, is refused in our words.
  - Different: without a file, `session_start` has no `previousSessionFile`. In pi it has one that is `undefined`.
  - Not there yet: `/new`, `/fork` and `/clone` in `serum chat`, and the same for commands of extensions.
- 2027-01-01 · `packages/serum/rpc_bash.blood`, `packages/serum/tools/user_shell.blood` and `user_bash` in
  `packages/extensions/runtime.blood`, **shell commands of the user** (`bash` and `abort_bash` over RPC, and the event `user_bash`), from
  pi's `core/bash-executor.ts`, `core/agent-session.ts`, `core/extensions/runner.ts`, `utils/ansi.ts`, `utils/shell.ts` and
  `modes/rpc/rpc-mode.ts` at `65caf26a5a`. Compared with pi 1.12.0 in 29 conversations: output with colours, control characters and
  broken text, long output, exit codes, a command that is killed or leaves another one running, `shellCommandPrefix` and
  `shellPath`, beside an answer, a tool, a summary and other commands, stopped, when Serum ends, left out of the context, and with an
  extension that knows the result, runs it in its own way, breaks or returns something else. What the client hears, what is saved
  and what the model gets are the same but for what follows.
  - Different: `command` has to be text, and `excludeFromContext` true or false. pi runs `undefined` when there is no command.
  - Different: a long output that is short once its control characters are gone has no `fullOutputPath`. In pi it does, though
    nothing is missing from the reply.
  - Different: `PI_*` variables aren't set. The model's own commands have `SERUM_*`, and these have neither.
  - Different: what an extension saves or prints while it's asked may be told after the command's reply.
  - Not there yet: `createLocalBashOperations` for extensions.
- 2027-01-01 · `packages/serum/chat_shell.blood`, **`!` and `!!` in the chat**, from pi's
  `modes/interactive/interactive-mode.ts` and `modes/interactive/components/bash-execution.ts` at `65caf26a5a`. The same commands were
  typed into pi 1.12.0 in a real terminal: one that fails, a long one, a stopped one, one the model doesn't hear of, a `!` alone,
  and what the chat was started with, which goes to the model even when it begins with `!`. The model got the same.
  - Different: no lines around a command and no colours. Below the prompt it says what Enter will do, where pi colours the lines.
  - Different: for a long output pi counts one line more than there are, the empty one after the last.
  - 2027-01-02: `chat_beside.blood`, **a command while an answer is being given**. As in pi, it runs at once, stands below the answer
    until that is done, and the model hears of it with the next prompt. Alt+Enter sends the text to the model instead.
  - Different: that a command is already running is said below the prompt, where pi puts a warning into the conversation.
  - Different: a command typed when nothing is being answered still holds back the next prompt until it ends. In pi it doesn't.
  - Different: with `-c`, what extensions say at the start stands below the saved conversation, as after `/reload`. pi puts a
    notification above it, out of sight.
- 2027-01-01 · `packages/serum/queued.blood` (`Said`, `Talk.fitted`) and `packages/serum/tools/image.blood` (`prompt_blocks`), **images in
  prompts** (`prompt`, `steer` and `follow_up` over RPC, `pi.sendUserMessage`, and the events `input` and `before_agent_start`), from
  pi's `core/agent-session.ts` at `65caf26a5a`. Compared with pi 1.12.0 in 23 conversations. As there, images are made to fit when the
  model gets them, not when they are queued, and notes about that go below the text.
  - Different: a large image is sent as PNG when that is smaller, as with `read`. Blood's PNGs are smaller than pi's.
  - Different: when a prompt has an empty list of images, or a handler leaves none, `before_agent_start` has no `images`. In pi it has an
    empty list, and so has `input` when the client sent one.
  - Different: something else in place of images is refused before extensions hear of it, and in other words.
- 2027-01-01 · `packages/extensions/extensions.blood` (`Failure`) and `packages/serum/rpc.blood`, **`extension_error` over RPC**, from
  pi's `core/extensions/runner.ts` and `modes/rpc/rpc-mode.ts` at `65caf26a5a`. Compared with pi 1.12.0 through an extension in which
  everything throws, in nine conversations: the same paths, events and words.
  - Different: some come at another moment. `prepare_loadout` is also asked when a session starts, and a tool's `directCallError` after
    the events of its call.
  - Different: a second `sendUserMessage` without `deliverAs` is refused before `input` handlers see it.
  - What goes wrong beside an event, in a listener on the event bus say, is told at once, whatever command still runs.
  - Different: an error that a timer throws itself goes to stderr. It ends pi.
- 2027-01-01 · `packages/extensions/runtime.blood` and `packages/serum/rpc.blood`, **what extensions ask and show over RPC**
  (`extension_ui_request` and `extension_ui_response`), and the events `ui_prompt_start` and `ui_prompt_end`, from pi's
  `modes/rpc/rpc-mode.ts` and `withUIPrompt` in `core/extensions/runner.ts` at `65caf26a5a`. Compared with pi 1.12.0 in 36 uses of
  `ctx.ui`, 14 situations for the events, and 17 in which an extension asks while sessions change, during an answer and at the end.
  As in pi, the reply to a prompt comes after `before_agent_start`.
  - Different: when the client hangs up, what it was asked counts as not answered, and extensions go on from there. Pi ends at once.
  - Different: an extension can ask while the first session starts. Pi doesn't read answers yet, and ends without a word.
  - Different: `abort` also takes back what a tool is asking. In pi the tool goes on waiting, and `abort` with it, unless the
    extension passes its `signal`.
  - Different: commands that come in while a new session starts wait for it, where pi answers some of them with the old one.
- 2027-01-01 · `packages/serum/rpc.blood` and `packages/extensions/runtime.blood`, **commands of extensions run beside each other and
  beside an answer over RPC**, from pi's `modes/rpc/rpc-mode.ts` and `core/agent-session.ts` at `65caf26a5a`. One task reads what the
  client sends, one works on the conversation, and each command has its own. Compared with pi 1.12.0 in 19 orders of commands,
  prompts, levels and stops, which all agree, and in 10 cases of queued prompts, templates, skills and a server that refuses.
  - Different: `abort` right after a prompt stops that prompt. pi answers `abort` first, and then goes on with the prompt.
  - Different: what isn't a prompt, a command, `abort` or for the queue waits until the answer is over.
  - Different: when the client hangs up, Serum still finishes the answer and the commands that can go on. One that nothing can wake
    is ended, with a message. pi leaves all of them.
  - In `serum run` and the chat, commands still run one at a time.
- 2027-01-01 · **events and the queue, compared again**: 22 conversations over RPC with pi 1.12.0 about partial results, entries,
  summaries that are retried, stopped or fail, request ids, messages that extensions queue, and a client that hangs up. They agree but
  for what's listed elsewhere here, and these:
  - Different: a provider's error reads `HTTP 503 from the provider: no`, and in pi `503 no`.
  - Different: the cost of a summary has no `totalFromProvider` when it's false.
- 2027-01-01 · `packages/extensions/runtime.blood` and `packages/serum/talk.blood`, **an extension has the conversation summed up**
  (`ctx.compact`), from pi's `compact` in `core/agent-session.ts` at `65caf26a5a`. Compared with pi 1.12.0 over RPC in 14 cases: what the
  extension hears and in which order, the entries of the session and the number of requests. In a command that waits for it, one that
  doesn't, without options, with an `onComplete` that throws or that sends a prompt, stopped, and at six points of a run.
  - Different: of two that are asked for at once, the first is done and the second hears "Already compacted". In pi the first fails with
    "Cannot read properties of undefined (reading 'signal')".
  - Different: `serum run` finishes the summary before it ends or takes the next prompt. `pi -p` cancels it at the end.
  - Different: outside of a command, a handler that waits for the summary is given up with an error, and hears of it afterwards.
  - Not there yet: one that a timer asks for while nothing goes on is done before the next prompt.
- 2027-01-01 · `packages/extensions/runtime.blood` and `packages/serum/model_switch.blood`, **extensions change the model and how much it
  thinks** (`pi.setModel`, `pi.setThinkingLevel`), from pi's `setModel` and `setThinkingLevel` in `core/agent-session.ts` at
  `65caf26a5a`. Compared with pi 1.12.0 in a command and at five events of a run with a tool, and with `--mode json`: to a model that
  thinks, one that doesn't, one without a key and one of another provider with its own level in the settings. What the
  extension hears and when, the entries of the session, the system prompts and the requests agree.
  - Different: a model that Serum doesn't know is refused with an error. pi takes any object that looks like one.
  - Different: image limits and the options of `tools` stay those of the model that a run began with, until the next prompt.
  - Not there yet: `abort()` in a chat leaves waiting messages where they are, and pi puts them back into the prompt.
    `pi.sendUserMessage` outside of a command and a run, or with `expandPromptTemplates` during a run.
- 2027-01-01 · `packages/ai/responses.blood`, **the namespace of a tool call** (`AssistantContent.ToolCall.family`, `namespace` in a saved
  session), from pi's `packages/ai/src/api/openai-responses-shared.ts` at `65caf26a5a`. It goes back to the model that made the call and to
  no other. `packages/ai/test_data/pi_namespaces.jsonl` has 16 conversations as pi sends and reads them.
  - Different: while the call is still streaming, the namespace isn't there yet (`packages/ai/assistant_fold.blood`). pi has it from
    the first event.
- 2027-01-01 · `mcp_call_lines` in `packages/serum/terminal_chat.blood`: **the chat names a call of an MCP tool as pi does**, from
  `createMcpToolRenderers` in pi's `src/extensions/mcp/tools.ts`, with the words of the exported page.
  - Not there yet: pi's opened row (`Ctrl+O`) has each argument on a line of its own, and its closed one cuts a long result.
- 2027-01-01 · `packages/serum/export_page.blood`, `export_ansi.blood`, `export_template.blood` and `packages/sessions/export.blood`, **a
  conversation as a page or as JSONL** (`/export`, `export_html` in RPC), from pi's `core/export-html`, `core/session-export.ts` and
  `createMcpToolRenderers` at `65caf26a5a`. The page is pi's own, put together by `packages/serum/vendor/export/bundle_export.mjs`. The paths after
  `/export`, and some hostile cases of the tests, are adapted from [pi-blood](https://github.com/arhen/pi-blood) at `29ad5c4`: `export.blood`. Its
  page isn't: it has no script, so no tree to walk. Made from the same sessions, the page has the data and elements of pi's.
  - Different: Serum escapes a few more values than pi's script does, so the script isn't embedded unchanged.
  - Different: the page has pi's dark and light colors and follows the system. pi writes the colors of the active theme, and the chat has none yet.
  - Different: `/export` refuses the open session's own file as its target. pi writes the branch over it, and the other branches are gone.
  - Different: results of MCP tools, and calls of built-in tools besides bash, read, write, edit and ls, are drawn by the page, not as in the chat.
  - During a run, `export_html` is answered when the run ends, as other commands are.
- 2027-01-01 · Chat prompt deletion, kill ring and yank in `packages/serum/prompt_kills.blood` (T60–63, T66–67, T95, T229).
  Compared with Pi's `packages/tui/src/components/editor.ts` and `kill-ring.ts` at `65caf26a5a`.
  Checked the key mappings and empty-draft exit against pi-blood's `src/editor.blood`, `src/keybindings.blood`
  and `src/tui.blood` at `29ad5c4`. Serum uses Blood's text input for movement and range edits.
  The PTY comparison covers default shortcuts. Unicode word segmentation remains open under T231.
- 2027-01-01 · `packages/themes`, **themes**, from pi's `modes/interactive/theme/{theme,theme-schema,theme-tokens,
  system-theme}.ts`, `dark.json`, `light.json` and `packages/tui/src/{colors,oklab}.ts` at `65caf26a5a`. Adapted from
  [pi-blood](https://github.com/arhen/pi-blood) at `29ad5c4`: the color math, the `system` theme and the reading of theme
  files. `test_data/` has what Pi's own code gives for its two themes, 150 terminals and 677 colors. All of 2,000 terminals and 4,289
  colors, compared locally, came out the same.
  - Different: a theme gives colors, not escape codes. Blood's `tui` writes those and picks the nearest of 256 itself.
  - Different: what's wrong with a field of a theme file is said in the words of `serum.schema`, like everywhere in Serum.
    The list of missing colors is Pi's.
  - Different: pi-blood's own `blood` themes stay out, and its `thinkingMax` is red again, as in Pi.
  - As in Pi, a red panel near middle gray can fall below 4.5:1 under text: 4.16 on `#767676`.
  - Not there yet: the chat doesn't use themes, so no row in `docs/parity/tui.md` is `matched`. What's missing for that is
    the `theme` setting, `--use-theme`, asking the terminal for its colors, and drawing the chat with them.
- 2027-01-01 · Prompt history and cursor motion in `packages/serum/prompt_navigation.blood` (T46–47, T50–51, T224).
  Adapted the Up and Down decisions from pi-blood's `src/editor.blood` and `src/parity/editor_tests.blood`
  at `29ad5c4` to Serum's existing prompt history. Compared with Pi's `packages/tui/test/editor.test.ts`
  at `65caf26a5a`. Blood's text input uses logical lines. Wrapped-line movement remains open in T230.
- 2027-01-01 · Word motion and grouped undo in `packages/serum/prompt_navigation.blood` and `prompt_undo.blood`.
  Compared with Pi's editor and undo-stack tests at `65caf26a5a` and pi-blood's `src/words.blood` and
  `src/editor.blood` at `29ad5c4`. Serum steps by grapheme and splits punctuation from words.
  Dictionary-based segmentation remains open under T231. Windows and WSL shortcuts remain under T68.
- 2027-01-01 · Chat completion (T1, T30, T71, T228, T237–240). Adapted pi-blood's
  `src/autocomplete.blood` and `src/words.blood` at `29ad5c4` (MIT) in `packages/serum/completion.blood`.
  Compared Pi's `autocomplete.test.ts` and `autocomplete-skill-slash.test.ts` at `65caf26a5a`.
  Serum uses Blood's fuzzy matcher and walk package. The synchronous file search visits at most 4,096
  entries per query and follows at most 31 additional symlink targets. Deep search parity is still open
  in T237. The menu uses the commands registered when extensions load. Live registration changes,
  extension argument providers and the session picker's Tab action remain separate work.
- 2027-01-01 · Chat editor and completion keys in `packages/serum/editor_bindings.blood` (T34–35, T37, T48–49, C410).
  Adapted defaults from pi-blood's `src/keybindings.blood` at `29ad5c4`. Compared with Pi's keybindings and
  editor-history-keybindings tests at `65caf26a5a`. Serum maps decoded terminal events to the editor's actions.
  This slice loads user bindings when chat opens and on `/reload`. Legacy migration, platform defaults and other
  application contexts remain open.
- 2027-01-01 · `packages/serum/trust.blood`, **project trust**, from pi's `core/trust-manager.ts` and `core/project-trust.ts` at
  `65caf26a5a`. Adapted from [pi-blood](https://github.com/arhen/pi-blood)'s `src/trust.blood` at `29ad5c4`.
  A project's settings, MCP servers, skills, prompts and prompt files count once it's trusted. `trust_tests` replays 150
  changes recorded from pi's own code.
  - Different: the chat asks with a numbered list before its screen opens, where pi has a selector. `trust.json` keeps the
    order of the answers, where pi sorts it. A `trust.json` that can't be read means no trust and a warning, where pi stops.
  - Remembered while the chat runs: an answer that isn't saved, and every answer when an extension listens for `project_trust`. Each conversation that opens looks at the project and
    at `trust.json` again. pi remembers every decision it made about a project with files to trust.
  - Not there yet: `/trust`.
- 2027-01-01 · `packages/serum/resources/found.blood`, **packages that bring what Serum brings** (C476), from
  `collectExtensionPackageWarnings` in pi's `core/resource-loader.ts`. The same packages count, and like pi it says nothing
  about those of `--extension`. The words are Serum's own.
- 2027-01-01 · `packages/extensions/extensions.blood`, **an extension that's a folder**. pi hands the folder to jiti, which takes
  the `main` of its `package.json`, or else its `index` (`.js` before `.ts`). Found with real pi 1.12.0 and 13 folders.
  - Different: a `package.json` that starts with a byte order mark still names the `main`. Pi passes over it and runs the `index`.
- 2027-01-01 · `packages/serum/opening.blood`, **extensions that decide about a project** (W280, W320), from pi's
  `core/project-trust.ts`, `core/resource-loader.ts` and `core/extensions/runner.ts` (`emitProjectTrustEvent`) at `65caf26a5a`.
  The user's extensions and those of `-e` load first and get `project_trust`. Then the project's own join them, in pi's order.
  37 projects, with other answers, saved answers, settings, flags and modes, went through pi 1.12.0 and Serum: the same
  extensions load, hear the same and decide the same.
  - Different: when the project's extension and the user's have a tool of the same name, Serum names them the other way
    round. The run ends in both.
  - Different: over RPC every new session loads the extensions afresh, where pi keeps what it loaded. Both ask about a folder once.
  - Different: until the chat has its screen, `ctx.ui.select`, `confirm` and `input` ask with plain lines.
  - Different: inside `project_trust`, a part of `ctx.ui` that isn't there is refused in Serum's own words.
- 2027-01-01 · `packages/serum/startup_notes.blood`: **warnings at the start of the chat are rows of the conversation**, each once
  until Serum ends, from pi's `showRuntimeDiagnostics` and `core/settings-diagnostics.ts` at `65caf26a5a`.
  - Different: outside the chat a warning starts with `serum:` on stderr, where pi writes `Warning:`.
  - Different: settings that broke since the last conversation opened stay as they were for the next one, in the chat and over RPC,
    with what was saved from Serum in the meantime.
    pi keeps them only when it reads them again within a session, and starts the next one without them.
- 2027-01-01 · Interactive editor preferences (T2, C26, C366, C368, C402). The first
  settings panel covers skill commands, padding and completion menu height. It follows
  Pi’s settings-selector.ts at 65caf26a5a and uses pi-blood’s settings_screen.blood
  (29ad5c4) as a reference. Other preferences and submenus remain open.
- 2027-01-01 · `packages/markdown` and `packages/highlight`, **Markdown, formulas and code colors**, from pi's
  `packages/tui/src/{components/markdown,latex,utils}.ts` and `packages/coding-agent/src/utils/syntax-highlight.ts` at
  `65caf26a5a`. Adapted from [pi-blood](https://github.com/arhen/pi-blood) at `29ad5c4`: the drawing, wrapping, widths,
  formulas, and the reader and grammars of highlight.js 10.7.3. New here: the block and inline readers, which port
  `marked` 18.0.11 and `marked-cjk-friendly` 0.1.2 rule by rule, since those decide what pi shows for unusual text.
  `test_data/` has what pi's own code gives for every text of its tests, and for random pages, formulas and broken code.
  Compared locally as well: 45,464 pages, 6,000 formulas and 18,000 pieces of code in the 21 languages that pi loads at its
  start. All came out the same, but for one piece of code with HTML inside, which pi's bundle for extensions can't color.
  The other languages are checked with highlight.js's own samples, 188 of them.
  - Different: all languages are there from the start, where pi loads all but 21 a moment later.
- 2027-01-01 · `packages/serum/{frame_pace,start_size,redraw_tests}.blood`, **how rows are measured and redrawn**, from pi's
  `packages/tui/src/{tui,terminal,utils}.ts` at `65caf26a5a`:
  - Different: the chat's own rows are as wide as Blood's grid draws them. That differs from pi for 1,307 rare characters, such
    as single Hangul vowels and the newest emoji. Markdown and extensions measure as pi does. Of 15,000 random mixes of 14
    scripts, 3 still differ, all with a mark that has no letter before it.
  - Different: a frame is one screen at most, so it's sent in one piece. Pi splits large ones.
  - Different: another height draws everything again in Termux, too. Pi leaves that out on its main screen, which Serum lacks.
  - A frame's cost is the time it takes to build it. Blood lays it out and sends it, which isn't counted.
- 2027-01-01 · Editor pages (T58–59). Adapted row breaks and column accounting from
  pi-blood’s editor.blood and words.blood at 29ad5c4. Page targets use Pi’s visual rows
  and terminal height. The Blood text field still scrolls long lines horizontally.
- 2027-01-01 · `install.sh` and `packages/serum/update.blood`, **installs and updates** (C1, C4, C124, C127, C147, C152–C154, C156, C430),
  from pi's `package-manager-cli.ts` and `utils/version-check.ts` at `65caf26a5a` and its installer's layout: releases side by
  side under `<agent>/install/releases`, a marker file, a lock, and a try of the new one before the switch.
  - Different: a release is one program, so pi's npm step is a download with a SHA-256. `bin/serum` is a link, where pi has a
    launcher script and a `current-version` file. `serum update` runs the `install.sh` of its own release, so there's one
    implementation. The newest version comes from the address that GitHub's `releases/latest` leads to, not from a service
    of ours, so a release has no note to show.
  - Different: the installer asks nothing and edits no shell profile. It prints the line to add. A chat looks for a new
    version only in an install: a serum built from source is usually newer than any release.
  - Not there yet: Windows, `SERUM_SELF_UPDATE_COMMAND` and `selfUpdateCommand` (C155), and everything about packages.
- 2027-01-01 · Legacy keybindings (T41). The 59 aliases from pi-blood’s
  keybindings_migration.blood at 29ad5c4 agree with Pi’s core/keybindings.ts at
  65caf26a5a. Serum keeps the file’s key order and indentation when migrating
  to minimize diffs. Pi sorts known actions first and indents with two spaces.
  Renaming an action does not imply its handler is implemented (T34).
- 2027-01-01 · T233. Blood’s decoder already buffers split bracketed input. Adapted normalization
  and path separation from pi-blood editor.blood at 29ad5c4.
- 2027-01-01 · `packages/packages`, `packages/serum/resources/{patterns,found,store}.blood` and
  `packages/serum/packages_command.blood`, **packages: `serum install`, `remove` and `list`**, from pi's
  `packages/coding-agent/src/{package-manager-cli,core/package-manager,core/pi-manifest,utils/git}.ts` at `65caf26a5a`.
  Adapted from [pi-blood](https://github.com/arhen/pi-blood) at `29ad5c4`. How a source is read follows npm's
  `hosted-git-info`, and version ranges follow npm's `semver` 7.8.6, which pi uses for them.
  `test_data/` has what pi's own code did: 503 sources, 400 version ranges, 150 projects with random folders and settings, and
  220 random installs, updates and removals with a pretend npm and git. Compared locally as well: 30,000 sources, 15,000
  ranges, 7,500 projects and 6,000 jobs. All came out the same: the files found, the commands run, messages, files and
  settings. Ignore files were left out of that comparison. For updates, pi was given each package once, as the next line says.
  - Different: a package that one settings file names twice is updated once, as the entry that loads: the user's first, or the
    project's last. pi updates it twice, for git in the same folder at the same time. npm and git can write to the terminal, but they
    don't read what's typed to Serum; git and ssh ask for passwords at the terminal itself. Serum doesn't tell Dropbox and iCloud to
    leave the npm folder alone. Names say `serum` where pi's say `pi`, such as `serum-extensions` in the npm folder's
    `package.json`.
  - Different: pi installs from an address with a password or token in it, keeps it in settings and prints it. Serum refuses
    it, for https also a name alone, which can be a token. What's in settings already is shown without it.
  - A package that can't be installed when a run starts is a warning, and the run goes on.
- 2027-01-01 · T226. Pi and pi-blood count UTF-16 units and prefer the line count for multiline markers.
  Serum tracks real marker ranges so typing a lookalike cannot expand a stored paste.
  Drafts and undo records share immutable payloads until the prompt is submitted.
- 2027-01-01 · T227. Applied pi-blood’s marker boundaries and insertion-order numbering to the draft.
  Cuts keep expanded text so a subsequent yank still works after the draft is submitted.
  The kill ring restores that text inline.
- 2027-01-01 · T230. Share the pi-blood visual row calculation between arrows and page keys.
  Keep the preferred UTF-16 column when the target cannot accommodate it.
- 2027-01-01 · T231. Use pi-blood words.blood script classes and Blood graphemes. Pi uses Intl.Segmenter.
  Serum keeps runs within a script together where a locale dictionary might split them.
- 2027-01-01 · T232. Adapt pi-blood scroll borders and Pi viewport sizing to the chat layout.
  On short terminals the prompt also leaves room for the header, footer and status.
- 2027-01-01 · `packages/serum/talk.blood`, **extensions from packages, settings and folders**, from pi's
  `core/resource-loader.ts` at `65caf26a5a`. The ones of `-e` come first, then the project's, the user's and those of packages.
  They load after the question whether the project is trusted, so nothing of an untrusted one runs.
  - Different: extensions aren't asked whether a project is trusted (pi's `project_trust` event).
  - Not there yet: `-e npm:` and `-e git:`.
- 2027-01-01 · `packages/serum/built_ins.blood`, **Serum's own parts by name** (`-builtin:mcp`, `-e builtin:mcp`), from pi's
  `core/package-manager.ts`, `omitReplacedExtensions` in `core/resource-loader.ts` and `extensions/index.ts` at `65caf26a5a`. In pi
  they are extensions, in Serum they are switches. `packages/serum/test_data/pi_built_ins.jsonl` has what pi's own package manager
  says for 357 pairs of user and project settings.
  - Different: the word about a part that made room for an extension is shorter than pi's. For a tool it doesn't name the
    extension's file.
  - Different: `serum auth` still knows `llama.cpp` when it's off.
  - Different: `serum update --models` asks the llama.cpp server too, unless the part is off. Pi's command loads no extensions
    and so never asks it.
- 2027-01-01 · `packages/serum/update.blood` and `resources/store.blood`, **`serum update` for packages**, from pi's
  `package-manager-cli.ts` and `core/package-manager.ts` at `65caf26a5a`, the store's part adapted from pi-blood at `29ad5c4`.
  A project's packages are updated only after a saved yes or with `--approve`, and nobody is asked.
  - Different: `serum update --force` is refused before anything changes, unless Serum has an update command of the
    user's own. pi updates packages first, or only them without a word about the flag.
  - Different: unknown options and missing values are reported by Blood's `cli`, in its words.
  - Not there yet: `--models`.
- 2027-01-01 · T154. Adapt pi-blood search to UTF-8 byte ranges over Serum render spans.
  Use the header for the field and arrows to avoid covering transcript rows. The initial
  selection depends on the first visible row, which can differ from Pi with a different footer.
- 2027-01-01 · T148. Serum routes OSC 8 clicks through its existing web launcher, which accepts
  HTTP and HTTPS only. Pi passes the target to the platform opener. Extension results may
  contain untrusted text, so a link in them cannot launch a local file or custom protocol.
- 2027-01-01 · `packages/serum/chat_theme.blood` and `chat_rows.blood`, **Markdown and themes in the chat**, from pi's
  `modes/interactive/theme/theme-controller.ts`, `getMarkdownTheme` in `theme.ts`, and `components/{assistant-message,user-message,
  tool-execution}.ts` at `65caf26a5a`. It asks with OSC 10, 11 and 4, and again when the terminal says that it turned light or dark.
  - Different: pi waits up to 100 ms for the answers before it draws. Serum draws at once in plain colors, and again when they come.
  - What was drawn stays until its text, the width or the theme changes.
  - 2027-01-01 · T171. The active user theme reloads after a save. Serum checks its file stamp every 250 ms
    in a background task, adapted from pi-blood `Ui.theme_edited`. Pi watches the directory and waits 100 ms.
    Themes outside the user theme directory still need `/reload`.
  - Not there yet: themes of packages and of the `themes` setting, and theme colors for
    the editor, the footer, the scrollbar and search.
- 2027-01-01 · `packages/mermaid`, and `packages/markdown/code_blocks.blood`: **Mermaid diagrams** (C380, T273), from pi's
  `packages/coding-agent/src/modes/interactive/components/mermaid.ts`, `settings-manager.ts` and `settings-selector.ts` at
  `65caf26a5a`, and the package that pi draws with, `lovely-mermaid` 0.3.3. Adapted from the `mermaid*.blood` files of
  [pi-blood](https://github.com/arhen/pi-blood) at `29ad5c4`, and corrected with lovely-mermaid's source where the two differed.
  Blood's own `mermaid` package makes SVG only. `test_data/` has 366 sources with what lovely-mermaid draws and 323 messages with
  what pi's Markdown shows; `scripts/drawings.mjs` makes them. All come out the same. Compared locally as well: 22,304 random
  and damaged diagrams and 6,531 messages, all the same.
  - Different: columns are counted as everywhere in Serum and in pi-tui. lovely-mermaid has its own table, which disagrees
    for 1,088 characters on their own, such as the vowel signs of Indic scripts, Yijing signs and lone flag letters. Its boxes
    are crooked there, and Serum's are straight. The files above have none of these.
  - Different: "Mermaid diagrams" comes after "Notices" in `/settings`, which has fewer rows than pi's, in another order.
  - Not there yet: pi draws diagrams in summaries of the conversation too. Serum's chat doesn't show summaries (T292).
- 2027-01-01 · `packages/markdown/draw.blood`, `packages/serum/chat_rows.blood`: **Only changed blocks are drawn again** (T277),
  from `packages/tui/src/components/markdown.ts` at `65caf26a5a`. While a reply comes in, its blocks before the first change
  stay as they were drawn.
  - Different: pi finds a drawn block by its text wherever it stands. Serum reuses the blocks from the first one up to the
    first change, which is the same while a text grows. The text is still split into blocks anew each time.
- 2027-01-01 · `packages/serum/theme_menu.blood`, **the theme in `/settings`**, from `ThemeSubmenu` in pi's
  `components/settings-selector.ts` at `65caf26a5a`.
  - Different: `/settings` covers the chat in Serum, so the menu shows a few sample lines in the theme under the cursor.
- 2027-01-01 · `packages/serum/command_line.blood`, `run.blood`, `terminal_chat.blood`: **one command, as in pi**, from pi's
  `cli/args.ts`, `main.ts`, `cli/initial-message.ts` and `cli/file-processor.ts` at `65caf26a5a`. Plain `serum` is the chat,
  messages and `@files` follow it, and `-p`, a pipe or `--mode json` answer without one. `chat`, `run`, `rpc` and
  `list-models` were commands in 0.1.0. They still work as the first word, where pi would take them for a message.
  - Different: no prompt at all is an error with a hint. pi ends without a word. The commands such as `serum install` keep
    the messages and exit status 2 of Blood's `cli`.
  - As text only the last reply is printed, when all is done. In JSON mode a failed reply is an event, the messages after it
    are sent, and the exit status is 0. Both as in pi 1.12.0, side by side.
  - Different: as text the messages after one that failed aren't sent. pi sends them.
  - Different: a cut-off reply that was taken back to make room is still an error with status 1. pi ends without a word.
  - Different: `--mode rpc` refuses messages and `--resume` needs a terminal. pi ignores the messages.
- 2027-01-01 · `packages/serum/chat_goodbye.blood`: **leaving the chat prints the conversation** to the terminal's own screen,
  as it was drawn last, or only the command that resumes it (`fullscreenExitOutput`), from pi's `tui-alt-screen.ts` and
  `interactive-mode.ts`. It isn't printed when the chat goes on with another session.
- 2027-01-01 · `packages/serum/session_picker.blood` and `session_search.blood`: **the list of `-r` and `/resume`**, from pi's
  `session-selector.ts`, `session-selector-search.ts` and `tui/fuzzy.ts` in the npm packages of 1.12.0.
  - Different: a message such as "Session deleted" stays until the next key. In pi it goes after some seconds.
  - Different: key names in the hints start with a capital, as elsewhere in Serum. pi writes `ctrl+s` there.
  - Different: forks that name each other as parents are still in the list. pi leaves them out.
  - Not there yet: sessions that appear while others are still being read.
  - 2027-01-02: the rows here and in `terminal_tree.blood` have the theme's colors, from `session-selector.ts` and `tree-selector.ts`.
- 2027-01-01 · T149. Use Pi SelectList mouse gestures in the session, tree and scoped model
  pickers. Pi 1.12.0 uses custom lists there. Serum maps a click to the existing Enter action
  and retains its own paging and filtering.
- 2027-01-01 · T149. Apply the same press and release gestures to extension choices and
  confirmations. Serum keeps No as the default and requires the Yes label to be visible
  before a mouse click can accept it. Hidden answer fields expose no cursor targets.
- 2027-01-01 · `packages/serum/bug_report.blood`, `redaction.blood` and `crash_log.blood`: **`/bug` and the crash log**, adapted
  from `bug.blood` and `crash.blood` of pi-blood at `29ad5c4`, and from pi's `core/bug-report.ts`, `core/crash-log.ts` and
  `modes/interactive/bug-report.ts` at `65caf26a5a`.
  - Different: pi can upload a report to its developers. Serum saves a zip file, which only its owner can read, and sends nothing.
  - Different: a Blood program can't catch its own crash. Each chat holds the lock of a file in `open/` of the agent folder, and
    the next start takes a file that nobody holds for a chat that crashed or was killed. So a power cut counts too, and there's
    no stack and no extension to name.
  - Different: the crash log is emptied once a report with it is saved.
  - Different: without the transcript a report leaves out the words of errors, and the folder and session of a crash, since a
    provider can quote the conversation in them. Pi includes them.
  - Different: when a model wrote the summary, Serum says at the end too that the conversation was sent to it.
- 2027-01-01 · `packages/serum/debug_log.blood`: **the debug log of `/debug`, and why everything is drawn again**, from pi's
  `handleDebugCommand` and `tui-main-screen.ts` at `65caf26a5a`.
  - Different: `/debug` writes `serum-debug.log`, which only its owner can read. Its rows are plain text, where pi's have their color
    codes. The messages come from the session's file, so an unsaved session has none there.
  - Different: pi also notes redraws for lines that changed above the screen. Serum has the whole screen to itself, so only the first
    drawing and a new size count. Rows can't be too wide either (pi's crash dump), since the grid of cells cuts them.
  - Not there yet: `PI_TUI_WRITE_LOG`. Blood's `tui` writes to the terminal itself and gives nobody a copy.
- 2027-01-01 · `packages/serum/changelog.blood`: **`/changelog` and the news after an update**, adapted from `changelog.blood` of
  pi-blood at `29ad5c4`, and from pi's `utils/changelog.ts` and `modes/interactive/interactive-mode.ts` at `65caf26a5a`.
  - Different: Serum reads the changelog that lies next to an installed release. Built from source it has none: `/changelog` gives
    the address, and the settings aren't touched.
  - Different: a saved session without messages counts as resumed and shows no news. pi only looks for messages.
  - Different: the keys in `extensionChangelogVersions` are `user` or `project` and the package, without a password in its address.
- 2027-01-01 · **No warning when the installation changes under an open chat**, where pi has `detectInstallChange` in `config.ts`
  at `65caf26a5a`. pi loads code on demand, which fails once an update replaced it. Serum has everything in one file, and pi's
  own single-file version doesn't warn either. What an update takes away is the changelog next to the program, for `/changelog`.
- 2027-01-01 · `packages/serum/start_listing.blood`: **what was loaded, above the first message**, with `quietStartup` and
  `--verbose`, adapted from `listing.blood` of pi-blood at `29ad5c4`, and from pi's `showLoadedResources` and
  `getModelScopeNotice` in `modes/interactive/interactive-mode.ts` at `65caf26a5a`. The same files give the same list in pi 1.12.0.
  - Different: the header is the line with Serum's name and the model. With `quietStartup: true` that line stays empty.
  - Different: what's wrong with skills, prompt files and extensions comes as the chat's usual warnings, whatever
    `quietStartup` says, and not in parts of this list.
  - Different: a wrong `quietStartup` is a warning. pi takes it for `false`.
  - Not there yet: the logo, version and keys of pi's header.
- 2027-01-01 · `packages/serum/clipboard.blood` and `clipboard_paste.blood`: **copying to and pasting from the clipboard**,
  from pi's `utils/clipboard.ts`, `clipboard-command.ts`, `clipboard-image.ts`, `wsl.ts`, `components/auth-url.ts` and
  `handleClipboardPaste` at `65caf26a5a`, by way of pi-blood's `clipboard.blood`, `images.blood` and `tui.blood` at
  `29ad5c4` (MIT). `parity/reconcile_clipboard.py` compares both in terminals, on a pasteboard of its own, and
  `parity/reconcile_clipboard_linux.py` on an X server of its own.
  - Different: macOS is asked through `osascript` and `pbcopy`. pi has a module in C for it. A paste takes about 0.2
    seconds, and the keys work meanwhile.
  - Different: the file with a pasted picture is `serum-clipboard-*`, and only you can read it. pi's is `pi-clipboard-*`
    with the usual permissions.
  - Different: when a prompt is sent, cleared or replaced before the clipboard answers, nothing is pasted. pi puts it
    into the next one.
  - Different: the hint at a sign-in says "to copy the address", next to what the other keys do.
  - Different: where pi reads X11 through a module in C and `libxcb`, `x11_clipboard.blood` speaks the protocol itself. The
    types, the two seconds and the 50 MiB are pi's. Like pi, it only reads: a copy still needs `xclip` or `xsel`.
  - 2027-01-02 · On native Windows, Serum uses Windows PowerShell in an STA thread as in pi-blood instead of
    Pi's native module. It asks for PNG, then a bitmap, then Unicode text. The helper has 15 seconds to answer.
    Tests simulate its replies. Right-click paste on Windows remains open.
  - Not there yet: Ctrl+V while an answer is being written, since the prompt is closed then. The sign-ins that
    extensions bring don't show their address, so there is nothing to copy.
  - Not tried: real WSL and Termux. The tests have their programs answer from a list.
- 2027-01-01 · `packages/serum/export_colors.blood`, **exported pages in the theme's colors**, from `generateThemeVars` in pi's
  `core/export-html/index.ts` at `65caf26a5a`. `pi_page_colors.jsonl` has what pi gives its own themes, made-up terminals and made-up files.
  - Different: without a theme and a word of the terminal about its colors, as in `serum rpc`, pi's page is
    gray. Serum's has both of pi's themes and is light or dark as the reader's system is.
  - Different: pi puts what `export` in a theme file says into the page as it is. Serum puts in only what is a color.
- 2027-01-01 · `packages/serum/terminal_abilities.blood`: **what the terminal can show**, from pi's `tui/terminal-image.ts` at
  `65caf26a5a`. Adapted from [pi-blood's `term_image.blood`](https://github.com/arhen/pi-blood/blob/29ad5c4/src/term_image.blood) at
  `29ad5c4`. It decides on links instead of Blood's `terminal` package, so `FORCE_HYPERLINK` no longer counts.
  - Different: a terminal that answers that it has all colors gets them, also if its variables don't say so, such as over SSH.
    pi only goes by the variables. `terminal.trueColor` and `PI_TRUE_COLOR` still turn them off.
  - Different: `NO_COLOR` and `TERM=dumb` stay without colors.
- 2027-01-01 · `packages/serum/terminal_pictures.blood` and `chat_pictures.blood`: **pictures in the results of tools**, from
  pi's `tui/src/terminal-image.ts`, `components/image.ts`, `tui-alt-screen.ts` and the images of `tool-execution.ts` at
  `65caf26a5a`, adapted from pi-blood's `term_image.blood` and `screen_image.blood` at `29ad5c4`. Kitty's protocol in the
  chat, as in pi's fullscreen, and the line `[Image: [image/png] 200x100]` elsewhere. Kitty and iTerm2 both get the
  pictures when the chat is left and the conversation is printed.
  - Different: Blood's renderer knows only text, so pictures follow in a write of their own right after the frame, and are
    placed once more after the next one. pi writes both at once.
  - Different: pi cuts a picture where a menu or panel begins. Serum's panels take the whole screen, so it hides it.
  - Different: data that isn't base64 of a picture that can be read never reaches the terminal. Of what an extension's `Image`
    writes only size and data are taken, and other Kitty commands are dropped. What the file holds counts, not its type.
  - Different: the size of a cell is asked again after the window changed.
  - iTerm2 draws them between the text in the regular mode only, as in pi. It gets the file as it is.
  - Different: what an extension draws stays a line of text when a fullscreen chat in iTerm2 is left. pi asks the extension again.
  - Not there yet: pictures that aren't PNG in an extension's own `Image`. Those are a line of text.
- 2027-01-01 · `packages/environ`: `--agent-dir` and `--offline`, from pi's `cli/agent-dir-arg.ts` and `main.ts` in 1.12.0. Like
  in pi they set environment variables, so the programs that Serum starts follow them. Blood can't set one, so a few lines
  of C call `setenv` before anything else runs.
  - Different: `--agent-dir=folder` works too, as for the other options. pi knows only the form with a space.
- 2027-01-01 · T3. Keep Serum's existing `/model provider/id:level` shorthand after checking
  for a literal model ID. Pi 1.12.0 searches when the full name has no exact match.
  The model picker also supports the same mouse gestures as Serum's other pickers.
- 2027-01-01 · `packages/serum/extension_themes.blood`, **the chat's theme for extensions**, from `ctx.ui` in pi's
  `modes/interactive/interactive-mode.ts` and `theme/theme-controller.ts` at `65caf26a5a`: `theme`, `getAllThemes()`, `getTheme()` and
  `setTheme()`. Pi's own `Theme` does the styling. `pi_extension_themes.jsonl` has what pi gives 12 themes, in all colors and in 256.
  - Different: `dark` and `light` have no `path` in `getAllThemes()`, as they're part of the program.
  - Different: a theme that an extension made has its exact colors in the chat, but `sourceInfo` isn't kept.
- 2027-01-01 · `packages/serum/program_status.blood`: **what the terminal is told**, from pi's `program-status-reporter.ts`, and
  `program-status.ts` and `terminal.ts` of its `tui`, at `65caf26a5a`. Adapted from
  [pi-blood's `program.blood`](https://github.com/arhen/pi-blood/blob/29ad5c4/src/program.blood) at `29ad5c4`. Blood's `terminal`
  package writes the reports.
  - Different: the app is `serum`, and the title begins with `Serum`.
  - Different: an answer to the support query counts however late it comes. pi ignores it once the terminal has said what it is.
  - Different: what is asked before the chat starts, such as whether to trust a project, is only told with
    `PI_PROGRAM_STATUS=1`. It's typed as a line, and the terminal's answer to the query would end up in it.
- 2027-01-01 · `packages/serum/config_screen.blood` and `packages/serum/resources/switches.blood`: **`serum config`**, from pi's
  `cli/config-selector.ts` and `components/config-selector.ts` in the npm package of 1.12.0. `pi_config.json` is what pi shows and
  writes when each file of fourteen lists is changed three times.
  - Different: a change for the user shows at once in the project's list. pi shows it there when it's opened again.
  - Different: another program's changes to the same settings in the meantime stay. A file of settings that isn't JSON is left alone.
  - Different: in a package whose list is empty (`"extensions": []`, so none is on), turning one file on leaves the others off.
    pi writes only that file, which turns the others on too. Serum writes `"!**"` before it.
  - Different: clicks and the wheel work, without a terminal it's refused, and there are no lines above and below.
  - Not there yet: built-in extensions in the list. What pi has as those (MCP, code mode, tool search and llama.cpp) is part of Serum.
- 2027-01-01 · `packages/serum/program_resume.blood`: **how a terminal brings a session back**, from pi's
  `program-resume-reporter.ts`, the `resumeFlags` of `cli/args.ts` and `program-resume.ts` of its `tui`, at `65caf26a5a`. Adapted
  from [pi-blood's `program.blood`](https://github.com/arhen/pi-blood/blob/29ad5c4/src/program.blood) at `29ad5c4`.
  - Different: flags are also repeated when they're typed as `--tools=read`, `-tread` or `-ct read`, which pi doesn't take.
  - Not there yet: telling it again after Ctrl+Z.
- 2027-01-01 · `packages/serum/terminal_keys.blood`, `terminal_cursor.blood`: **keys and the terminal's own cursor**, from pi's
  `terminal.ts`, `keys.ts` and `tui-alt-screen.ts` of its `tui`, at `65caf26a5a`. Blood's `tui` already has the Kitty protocol, puts
  split sequences together and restores the terminal on every way out.
  - Different: a sequence that arrives in pieces is waited for longer than pi's 50 ms, so less of it is ever typed.
  - Different: in tmux, Zellij and screen all mouse moves are asked for first, and only those with a button right after.
  - Not there yet: the terminal's own cursor in lists and questions, which keep the drawn one. In the prompt it's there.
  - Shift+Enter in Apple's Terminal: `packages/keyboard` asks macOS whether Shift is held, as pi's `native/darwin` does.
  - Not there yet: the same on Windows.
- 2027-01-01 · `packages/serum/extension_options.blood` and `registerFlag` in `packages/extensions/runtime.blood`: **options that
  extensions add to the command line**, from pi's `cli/args.ts`, `core/agent-session-services.ts` and `core/extensions/loader.ts`
  in the npm package of 1.12.0. The tests want what pi answers to the same extension and words.
  - Different: a word after an option that takes no value is an error. pi drops it without a word, also when it was the prompt.
  - Different: of two extensions with the same option the second doesn't load, as with tools. pi loads both, and stops as well.
  - Different: an option's default that changed in the file counts after the extensions load again. pi keeps the earlier one.
  - Different: `-p --help` prints on stdout. pi prints that on stderr too, as both do with `--mode json`.
- 2027-01-01 · `packages/serum/resources/themes.blood`: **themes from packages, settings, extensions and `--theme`**, from pi's
  `core/resource-loader.ts` and `modes/interactive/theme/theme.ts` at `65caf26a5a`. `pi_found_themes.jsonl` is what pi's
  `DefaultResourceLoader` finds in twelve setups, before and after an extension adds paths.
  - Different: `--no-themes` also leaves out the user's own folder, as pi's documentation has it. pi still offers those.
  - Different: a chosen theme that an extension brings is put on once it's there. pi says at the start that it's missing, and
    uses `system` until the next conversation.
  - Different: pages of `--mode rpc` can have these themes too. pi only knows the user's own folder there.
- 2027-01-01 · `Store.fetch_for_run` in `packages/serum/resources/store.blood`: **packages for one run** (`-e npm:…`, `-e git:…`),
  from pi's `core/package-manager.ts` at `65caf26a5a`. `pi_run_packages.jsonl` is what pi's own package manager ran, left
  behind and found in sixty setups, with a pretend npm and git.
  - Different: an address with a password or token in it is refused, as `serum install` does.
  - Different: pi lets nobody else read `tmp/extensions`. Here it has the usual rights of a new folder.
- 2027-01-01 · `packages/serum/chat_queue.blood`: **typing while an answer is being given**, from `handleFollowUp`, `handleDequeue`,
  `updatePendingMessagesDisplay` and `restoreQueuedMessagesToEditor` in pi's `modes/interactive/interactive-mode.ts` at
  `65caf26a5a`. It uses the queue that `--mode rpc` has. `parity/reconcile_queue.py` types the same into both.
  - Different: Ctrl+C with an empty prompt stops the answer, as it did before. In pi only Esc does.
  - Different: no more than six lines of what waits are shown, and none in a low window, so that the conversation stays in sight.
  - Not there yet: the chat's commands, those of extensions and the model keys during an answer. pi runs them beside
    it. Here the command stays in the prompt, and the chat says that it has to wait.
  - Not there yet: most of the chat's commands, those of extensions and the model keys during an answer. pi runs them
    beside it. Here the command stays in the prompt, and the chat says that it has to wait. `/tree` and `/compact` don't wait.
- 2027-01-02 · `packages/serum/chat_crossing.blood`: **`/tree` and `/compact` while an answer is being given**, from
  `showTreeSelector`, `handleCompactCommand`, `queueCompactionMessage` and `flushCompactionQueue` in pi's
  `modes/interactive/interactive-mode.ts` at `65caf26a5a`.
  - Different: Ctrl+C with an empty prompt stops a summary. In pi only Esc does. Both still send the messages that waited for it.
  - Different: the question about a summary of the branch comes before the answer is stopped, and not after.
- 2027-01-02 · **Serum is a program, not a TypeScript library.** Pi's packages can also be imported by other programs: its SDK
  (`createAgentSession` and what goes with it), `RpcClient`, and the library sides of `pi-ai`, `pi-agent-core`, `pi-mcp` and
  `pi-codemode`. Eric chose to leave that out for now.
  - Different: 47 rows that are only about importing Pi. C247 to C249, C304 to C323, M84, M114, M117, M383, M395, M396, M470 to
    M473, M475, M542, W98, W99, W101, W164, W260, W274, W452, W454 to W457 and W459. Each says what Serum has in its
    place.
  - Another program drives Serum with `--mode rpc`, and extensions in TypeScript work as in Pi. What extensions can import from
    Pi's packages is still on the checklist.
- 2027-01-02 · `packages/serum/row_style.blood` and `packages/markdown/targets.blood`: **margin, code block indent and links of
  the conversation**, from pi's `outputPad` and `markdown` settings and `resolveLinkUrl` in `utils/paths.ts` at `65caf26a5a`.
  - Different: a file's link is there once the reply is complete. pi looks for the file each time it draws.
  - Different: where Serum gets the click itself, it opens web pages only. Opening a file could start a program.
- 2027-01-02 · **The commands that change the session.** `/new`, `/clone`, `/fork`, `/name`, `/import` and the question about a folder
  that is gone, from pi's `interactive-mode.ts`, `agent-session-runtime.ts` and `session-cwd.ts`.
  - Different: when an extension keeps the session open, the chat says so. pi says nothing for most of them.
  - Different: the list of `/fork` has a number before each message, and doesn't go from the last one around to the first.
  - Different: `/resume` reads all sessions before it shows the list, so there is no selection to keep while they load (W142).
- 2027-01-02 · `packages/serum/self_update.blood`: **a command of your own for `serum update`**, from pi's
  `getConfiguredSelfUpdateArgv` and `runConfiguredSelfUpdate` at `65caf26a5a`.
  - Different: the variable is `SERUM_SELF_UPDATE_COMMAND`. A command meant for pi would install pi.
  - Different: the chat tells of a new version only when Serum can be updated, by the installer or such a command.
- 2027-01-02 · `packages/serum/llama_command.blood`, `llama_page.blood`, `llama_router.blood` and `llama_hub.blood`: **`/llama` and
  `/login llama.cpp`**, from pi's `extensions/llama/` (`index.ts`, `ui.ts`, `client.ts`, `huggingface.ts`, `provider.ts`) at `65caf26a5a`.
  - Different: what was done ("Loaded …") is said on the list and once more in the conversation after closing. In pi it's a notice.
  - Different: the pages stand where Serum asks its other questions, and the keys at their end are the ones in `keybindings.json`.
  - Different: a saved `!command` for the key isn't run. Serum says so, and a `$NAME` works.
  - Different: a saved server without a key doesn't get `LLAMA_API_KEY`, unless that is for the same server.
  - Different: an address of Hugging Face that leads to another site isn't followed, so the token stays there.
- 2027-01-02 · **Leaving the terminal for a while.** Ctrl+G, Ctrl+Z, double Escape and a terminal that is gone, from pi's
  `external-editor.ts` and `interactive-mode.ts` at `65caf26a5a`. Parts of the editor are adapted from
  [pi-blood's `app.blood`](https://github.com/arhen/pi-blood/blob/29ad5c4/src/app.blood) at `29ad5c4`.
  `parity/reconcile_step_out.py` does the same in both.
- 2027-01-01 · `packages/serum/hotkeys.blood` and `prompt_completion.blood`: **`/hotkeys`, and what the menu after `/` says**, from
  `handleHotkeysCommand` and `createBaseAutocompleteProvider` in pi's `interactive-mode.ts`. The list is the same. An extension suggests arguments for its commands with `getArgumentCompletions`, in its own VM,
  and only those commands are asked. Only what an extension completes waits 20 ms while the user types on: Serum's own search is over
  before the next key. `/bug` says that it makes a report, not that it sends one.
  - Escape doesn't close Serum any more when nothing is being answered. It did until now, and pi never did. Ctrl+D and Ctrl+C
    twice still do.
  - The temporary folder is called `serum-editor-…`.
- 2027-01-02 · Small behaviors next to pi 1.12.0, in `parity/reconcile_rest.py`.
  - Different: a write that was stopped while it waited, and finished all the same, is reported as written (W75). pi says
    `Operation aborted`, though the file has the text.
  - M448, W93 and W95 join the rows about Pi as a library above. Serum's print mode, JSON mode, RPC and chat share sessions as pi's do.
- 2027-01-02 · A client over RPC that stops reading (C237), in `parity/reconcile_rest.py`, next to pi 1.12.0.
  - Different: a `bash` command of the client waits once nobody takes its output, and goes on when the client reads again. pi
    lets it run to its end. The client gets the same lines either way.
- 2027-01-02 · Leaving a terminal that has stopped reading (C123), in `parity/reconcile_rest.py`, next to Pi 1.12.0 on macOS.
  With PTY reads paused after redraw requests, both programs were still running 12 seconds after Ctrl+D in chat or Esc
  in the session picker. Both exited with code 0 after reads resumed, and the capture contained a cursor-show sequence.
  After SIGTERM, Pi showed the same behavior. Serum exited before reads resumed, within three seconds, and the capture
  contained no cursor-show sequence. The fixture measures exit timing and cursor-show output.
- 2027-01-02 · Login and logout in a single chat (M37).
  - Different: Pi 1.12.0 queues credential operations by provider. Serum uses one command loop per chat
    (`serve_chat` in `terminal_chat.blood`) so only one command uses the interactive prompt at a time.
    The lock on `auth.json` protects concurrent writes. It gives no ordering guarantee for entire login flows across callers.
- 2027-01-02 · `FirstArgs.apply` in `packages/serum/command_line.blood`: **programs that Serum starts can tell**, from `setupCli` in pi's
  `cli/setup.ts` at 1.12.0.
  - Different: the names are Serum's own, `AI_AGENT=serum` and `SERUM_CODING_AGENT=true`.
- 2027-01-02 · `packages/serum/settings_lines.blood`: **seventeen more lines of `/settings`**, from pi's `settings-selector.ts` at
  `65caf26a5a`, by way of [pi-blood's `settings_screen.blood`](https://github.com/arhen/pi-blood/blob/29ad5c4/src/settings_screen.blood)
  at `29ad5c4`. They have pi's names and values, and the file has the same in it afterwards.
  - Different: they stand below the lines that were there before, and not in pi's order.
  - Different: the conversation hears of them once the panel is closed, and nothing is said about it. pi has a line about the
    HTTP idle timeout.
- 2027-01-02 · `packages/serum/background_lists.blood` and `packages/ai/shared_work.blood`: **newer model lists in the background**, from
  pi's `model-catalog-refresh.ts` and `interactive-mode.ts` at `65caf26a5a`. The chat starts with the saved lists and has 15 seconds to
  fetch those older than four hours. `/model` and `/scoped-models` open with what is saved and share requests that are on their way.
  - Different: when the model that was asked for isn't in a saved list, the chat fetches the lists before it starts. pi has a catalog built in.
  - Different: what is shared is each request, not the whole refresh. When whoever sent one is stopped, the next who waits sends it again.
    A search that an extension starts by itself is never shared. It ends an earlier one, as before.
  - Different: changes in `/scoped-models` count once it's closed or saved, as before. pi applies each at once.
  - Different: nothing is asked of pi.dev (M151, C128). It serves pi's own catalog, picked by the version in pi's user agent, and
    Serum doesn't pass for pi. models.dev and the providers say the same things first hand.
- 2027-01-02 · `packages/tui/main_screen.blood` and `packages/serum/regular_mode.blood`: **the regular screen mode**, from pi's
  `tui-main-screen.ts` and `interactive-mode.ts` at `65caf26a5a`. What writes only the changed lines is adapted from
  [pi-blood's `screen_main.blood`](https://github.com/arhen/pi-blood/blob/29ad5c4/src/screen_main.blood) at `29ad5c4`.
  `parity/reconcile_regular_mode.py` does the same in both.
  - The chat is drawn on a page that nobody sees, by the same code as in fullscreen. The conversation goes above that page's prompt.
    Blood's `tui` only reads the keys meanwhile. It has one empty row, where the cursor is.
  - Different: a picture is as far in as the text around it. pi starts it at the edge.
  - Different: when something other than Serum's own Ctrl+Z stops the program, the screen isn't written again after `fg`, only the part from
    the cursor on. Blood doesn't tell that apart from a new size.
- 2027-01-02 · **How Pi is packaged** is left out (C2, C3, C5–C7, C157, C428, C458–C462, C471, T325). Serum is one native program from
  `install.sh`, with everything in it. So there's no npm package, Nix flake, Bun workaround, `piConfig`, package folder or module in C
  to find. The images for Docker Sandboxes and OpenShell have Pi in them, the Gondolin example needs Node.js, and the gallery is
  Pi's website.
  - In plain Docker it runs like pi does (C457, docs/USING.md).
- 2027-01-02 · Shifted symbols without a Kitty alternate key (T38).
  - Different: Blood decodes Kitty `CSI 43;6u` and xterm `CSI 27;6;43~` to identical key events. The chat receives
    the input bytes for a whole batch, so it cannot reliably attribute a report to an individual key. Serum keeps
    xterm compatibility and accepts both `ctrl++` and `ctrl+shift++` for either event. Pi 1.12.0 requires
    `ctrl+shift++` for this Kitty report. Kitty `CSI 61:43;6u` still carries the physical key and the shifted symbol.
- 2027-01-02 · Questions outside the chat (C132), from pi's `utils/terminal-question.ts` and `cli/auth-terminal.ts` at `65caf26a5a`.
  - Different: Ctrl+D cancels at a key as well. pi takes no notice of it there, and waits on.
  - Different: after Ctrl+C `serum mcp login` exits with 130, as Serum does elsewhere. pi exits with 1.
- 2027-01-02 · **No warning about paid Anthropic usage.** pi warns once that a Claude plan's login is billed per token
  (`maybeWarnAboutAnthropicSubscriptionAuth` in `interactive-mode.ts` at `65caf26a5a`), and `warnings.anthropicExtraUsage` turns
  that off.
  - Different: Serum refuses a plan's tokens before anything is sent. So there is nothing to warn about, no such setting, and no
    "Warnings" in `/settings`.
- 2027-01-02 · `packages/extensions/web.blood` and `packages/serum/extension_web.blood`, **`fetch` for extensions**, which pi has from
  Node. Written against the standards and Node 24. Requests go out through `serum.proxy.open`, so proxies and certificates count as
  for Serum's own. `parity/reconcile_fetch.py` runs the same extension in pi 1.12.0 and Serum.
  - Any address is allowed, also `http://` and private ones, as in pi. Serum's own requests need `--allow-http` or `--allow-private` for
    those. An extension that names the address of a provider has the same freedom (`own_streams.blood`).
  - Different: Blood's HTTP client adds `content-type: application/octet-stream` to bytes that have no type, and refuses header
    values with characters past ASCII.
  - Different: `statusText` has the usual words for a status, not those the server said. Compressed answers aren't asked for.
  - Different: a `ReadableStream` as a request's body is read to its end before anything is sent. Node sends each part as it comes.
  - Different: at most 4 MB of an answer wait for an extension that doesn't read them.
  - Not here yet: `data:` and `blob:` addresses, `FormData`, `Blob`, `TransformStream` and `WebSocket`.
- 2027-01-02 · `packages/serum/easter_eggs.blood`: **`/arminsayshi` and `/dementedelves`**, from pi's `components/armin.ts` and
  `components/earendil-announcement.ts` at `65caf26a5a`. Like pi, Serum doesn't list them anywhere.
  - Different: in fullscreen, pi plays Armin in 3D (`easter-egg-3d.ts`, 1,768 lines). Serum always shows the flat picture that pi
    has on its regular screen, with the same seven effects.
  - Different: its rain stops once nothing falls any more. pi's goes on counting for ever, with nothing to see.
  - Different: the announcement has no picture (539 KB).
- 2027-01-02 · **Two things around Radius that Serum leaves out.**
  - Different: the animation that turns pi's logo into Radius's (`easter-egg-radius.ts`). pi 1.12.0 has it switched off, in
    `RADIUS_INTRO_ENABLED`, and sends `/radius` to the model as a message. So does Serum.
  - Different: there's no `PI_RADIUS_GATEWAY`. In pi it changes where `/bug` uploads a report. Serum's `/bug` uploads nothing.
- 2027-01-02 · **Experimental features** are on with `SERUM_EXPERIMENTAL=1` (pi `PI_EXPERIMENTAL`), and the footer says `xp` then.
  - Not there yet: the only feature behind it in pi, the question about analytics at the first start (C131, T257).
- 2027-01-02 · `packages/serum/chat_status.blood`: **what the chat says while it waits to ask again, or sums something up**, from
  pi's `components/status-indicator.ts` at `65caf26a5a`. The words and the countdown are pi's.
  - Different: it stands on the row below the prompt, where "Running" is, and not in the prompt's upper border. It has no spinner.
  - Different: the prompt is away while a branch is summed up, as during every move in the tree. pi leaves it there.
  - Different: a retry that the user stopped ends with "Cancelled". pi says "Retry failed after 2 attempts: Retry cancelled".
- 2027-01-02 · `packages/ai/codex.blood`: **the API of a ChatGPT plan**, `openai-codex-responses`, from pi's
  `api/openai-codex-responses.ts` at `65caf26a5a`. The address, the account in the token and the words for a used-up plan come from
  [pi-blood's `codex.blood`](https://github.com/arhen/pi-blood/blob/29ad5c4/src/codex.blood) at `29ad5c4`.
  - Different: Serum says it's `serum` in `originator`, where pi says `pi`.
  - Different: a request that was turned down is sent again by the rules for every provider (`patience.blood`). pi has its own for
    this API: a second at first, not half a second, and never for a quota that is used up.
  - Different: broken JSON in an answer is "Invalid Codex SSE JSON", without the words of the JSON parser behind it.
  - It was only tried against a local server with a made-up token.
  - Not there yet: `endTurn` in saved replies, which pi only writes down, and the options `serviceTier`, `textVerbosity` and
    `reasoningSummary` of an extension's own requests.
  - Different: nothing is behind it in Serum. In pi it's the question about usage analytics at the first start. Serum has no
    analytics and never asks, and `enableAnalytics` does nothing (C131, C406, T257).
- 2027-01-02 · `packages/serum/resources/source_info.blood`: **where each extension, skill and prompt came from** (`sourceInfo`),
  from pi's `core/source-info.ts` and `findSourceInfoForPath` in `core/resource-loader.ts` at `65caf26a5a`. The same folders,
  lists and packages in pi 1.12.0 and Serum: 30 files with the same `source`, `scope`, `origin`, `baseDir` and `changelogPath`.
  - Different: a `Theme` that an extension gets has no `sourceInfo`.
- 2027-01-02 · From reading pi: nothing in Serum for the **worker file of codemode** (`codemode-worker-config`), for what the **Bun
  binary** does to the environment of its commands, and for **types of arguments from TypeBox** (W450, W43, W100). Serum has no
  worker file and no Bun, and runs TypeScript without checking types.
- 2027-01-02 · Ctrl+C twice while Serum works, in `parity/reconcile_closing.py` next to pi 1.12.0.
  - Different: with `"app.interrupt": "ctrl+c"` two Ctrl+C leave the chat if the first one stopped something. In pi the key is then
    only Escape, and Ctrl+C never leaves.
- 2027-01-02 · `packages/mcp/code_sign_in.blood`, `device_code.blood` and `app_ids.blood`: **signing in to xAI and Kimi Code with a
  code**, from pi's `ai/src/auth/oauth/xai.ts`, `kimi-coding.ts` and `device-code.ts` at `65caf26a5a`. Renewals are in
  `packages/serum/account_tokens.blood`, with ChatGPT's.
  - The app IDs are pi's until Serum has its own. All of them are in `app_ids.blood`, and nowhere else.
  - Different: Serum tells xAI that it's `serum` in `referrer`, where pi says `pi`.
  - Different: a login only goes to `https://api.x.ai` or `https://api.kimi.com`, as ChatGPT's only goes to OpenAI.
  - Different: what a service answers is never printed whole. pi shows the body of Kimi's answer, which can have tokens in it.
  - Different: a Kimi address from `KIMI_CODE_OAUTH_HOST` has to have TLS, unless it's this machine. It is kept with the login as
    `oauthHost`, and the login is renewed there. pi looks at the variable again each time.
- 2027-01-02 · From pi's `tui/src/terminal.ts`: nothing for `PI_TUI_WRITE_LOG`, a file with all that the chat writes to the terminal.
  Blood's `terminal` writes by itself, and nobody can listen. `script`, which macOS and Linux have, records the same bytes
  ([how](USING.md#when-it-goes-wrong)).
- 2027-01-02 · Also in `code_sign_in.blood`: **signing in to Meta**, from pi's `ai/src/auth/oauth/meta.ts` at `65caf26a5a`. In 48
  sign-ins and 5 renewals against a pretend Meta, Serum asks for the same at the same moment as pi 1.12.0, shows the same page and
  ends with the same login or with none (`parity/record_meta_login.mjs`, `meta_cases_tests.blood`).
  - The app ID is pi's until Serum has its own. It is the one of Meta's Muse Code.
  - Different: the key only goes to `https://api.meta.ai`, and the sign-in itself only to where Meta gives out keys.
  - Different: what Meta answers is never printed whole. pi shows the body when it makes no sense.
- 2027-01-02 · `packages/mcp/codex_sign_in.blood`: **signing in to OpenAI Codex**, from pi's `ai/src/auth/oauth/openai-codex.ts` at
  `65caf26a5a`, in the browser or with a code, and the provider `openai-codex` with its 11 models from
  `ai/catalog/providers/openai-codex.ts` (`codex_models` in `packages/ai/gpt.blood`). `parity/record_codex_login.py` writes down what
  pi 1.12.0 asks for, and the tests hold Serum to it.
  - The app ID is pi's until Serum has its own (`app_ids.blood`).
  - Different: Serum tells OpenAI that it's `serum` in `originator`, where pi says `pi`.
  - Different: what OpenAI answers is never printed whole, since it can have tokens in it. pi shows the body.
  - Different: the login only goes to `https://chatgpt.com`.
  - Different: the sign-in in the browser ends after five minutes, as Serum's others do. pi waits for as long as one likes.
- 2027-01-02 · `packages/mcp/copilot_sign_in.blood`: **signing in to GitHub Copilot**, from pi's `ai/src/auth/oauth/github-copilot.ts` at
  `65caf26a5a`. In 21 sign-ins and 4 renewals against a pretend GitHub, Serum asks for the same as pi 1.12.0, with the same headers
  and waits, and ends with the same login or the same error (`copilot_cases_tests.blood`, `test_data/pi_copilot_renewals.jsonl`).
  - Where requests go is put in with the token, just before they're sent, so a model's `baseUrl` stays the usual one. In pi it changes.
  - Different: an address in the token that can't be a host is passed over.
  - Different: pi says "Enabling models..." while it turns them on. Serum says nothing until that's done.
  - Different: with a plan that has no models at all, `--model` finds none. pi sends the request, and Copilot says no.
- 2027-01-02 · `packages/ai/codex_socket.blood` and `packages/ai/sockets.blood`: **a ChatGPT plan's API over a WebSocket**, from
  pi's `api/openai-codex-responses.ts` at `65caf26a5a`. One connection for each session and account, only what is new once the
  server has the rest, and HTTP for the rest of a session whose connection failed. How connections are kept and what a closed
  one is called come from [pi-blood's `codex_ws.blood`](https://github.com/arhen/pi-blood/blob/29ad5c4/src/codex_ws.blood) at
  `29ad5c4`. Next to pi 1.12.0 on a local server, 14 situations gave the same messages on the same connections, and the same
  replies.
  - Different: a connection that is cut without a word is "WebSocket closed 1006", and one that can't be opened says why. pi says
    "WebSocket error" for both. The note on the reply has no `name`, `stack` or `code` of a JavaScript error.
  - Different: a connection is only used again for the same address, sign-in and headers, and a failure counts for one address.
    pi goes by the session and the account alone.
  - Different: a connection that nobody uses for five minutes is closed at the next request or at the end, not by a timer.
  - Different: messages aren't compressed, which pi's runtime offers the server.
  - Not there yet: the setting `transport`. Until then it's always what pi does with `auto`.
- 2027-01-02 — `serum.tools` (`packages/serum/tools/{search,file_search,grep,find}.blood`): **searching with Blood itself**. pi runs
  ripgrep and fd, and downloads them when they're missing (C129, W67). Serum needs neither and downloads nothing: `grep` and `find`
  are made of Blood's own packages `walk` and `regex`. Next to ripgrep 15.2.0 and fd 10.5.2, called as pi calls them, 8,000 searches
  gave the same files and lines: 250 patterns, 130 file globs, ignore files of every kind, hidden files, links, UTF-16, broken UTF-8,
  long lines and files with NULs. Where they differ:
  - Results come in the order of their names. ripgrep's and fd's order changes from run to run.
  - A pattern that `regex` doesn't read is an error that says what is wrong with it. ripgrep refuses the same ones, such as
    `(?<=a)`, `(a)\1` and `\Z`. Only an unknown class like `[[:foo:]]` is refused here and read as plain characters there.
    `(?!a)`, for one character, and `\p{^L}` work here and not there.
  - A file that can't be read is named below the matches. With ripgrep it makes the whole search fail in pi.
  - In a file that is named and has NULs in it, lines count as in any other file. ripgrep takes each NUL for a line's end.
    Whether a folder's file with a NUL far inside still shows its first matches can change from run to run there. Here it doesn't.
  - A glob's `[[:upper:]]` works, and `grep`'s glob `#a` is a name and not a comment.
  - Files whose name isn't UTF-8 are left out. `read` couldn't open them either.
