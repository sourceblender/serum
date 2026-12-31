<p align="center">
  <img src="assets/tui.png" alt="Terminal UI: we could have ported 21,000 lines. We did not." width="100%">
</p>

# Terminal UI: adapter or port?

**the short version:** Pi's terminal UI is about 21,000 lines of TypeScript. Blood already ships the hard
half, the part that draws without flickering. so we use Blood's, and only write what makes it feel like
Pi: the editor and the transcript.

the long version is the evaluation as we wrote it on 2026-12-31. it's a record, so it stays as it was.
for what works today, see the [terminal checklist](parity/tui.md).

Question (CLONE-MAP): pi's `tui` is ~21k LOC of TS. Should Serum `packages/tui` port it, or
adapt Blood's own terminal stack? Findings from `blood pkg search`, `blood guide ui`, the
cached `pkg/tui` + `pkg/terminal` sources, and a structural read of pi's
`packages/tui/src`.

## (a) What Blood ships today

- **`terminal`** (~40k LOC incl. tests) — the low-level half, and the biggest surprise:
  packed 16-byte cell grid, **damaged-row diff frame encoder**, **scroll-band detection**,
  persistent `Screen`, streaming **Kitty-protocol/CSI/mouse/paste input decoder**, escape
  sanitizer, capability probing, cross-thread wake pipes, raw-mode host with abnormal-exit
  cleanup (zero POSIX C on macOS/Linux; Win32 Console on Windows). `Screen.present(rev)`
  returns 0 bytes when nothing changed — diffing is already incremental, like pi's.
- **`tui`** (~26k LOC incl. tests) — retained-frame widget toolkit over `terminal`:
  declarative `View<Msg>` builder (`v.col/row/scroll/overlay/rich`), whole-cell integer
  flex layout, focus/hover/mouse, `VList` (Fenwick-tree **virtualized variable-height
  list with tail-follow** — ready-made for a scrollback transcript), `text_input` over
  `ui.doc` (multiline `Document` with **undo/redo history**, caret, `EditorSession`),
  `tui.kit` themed widgets (panel/card/status_bar/tabs/modal/toast/table), command chords
  + fuzzy palette, canvas, `tui.TestApp` headless test driver, `rt.render` → encoded delta
  → `rt.flush`.
- **Supporting**: `ui.doc` (document model + history), `ui.tokens` (width/wrap/fit, themes),
  `ansi` (control-sequence scan), `md` (Markdown/GFM → **terminal text**), `fuzzy`,
  `image` (decode/resize/encode), `vt` (headless terminal emulator — only needed if Serum
  embeds a sub-program's tty), `pty`.
- Gaps vs pi: no full-featured editor widget (kill-ring, word nav, autocomplete providers,
  input history), no Markdown *themed* renderer with token styling, no alt-screen transcript
  widget with prompt jumps, no terminal-image protocol paint.

## (b) What pi's tui is made of (~21k LOC)

- **Renderer**: `tui.ts` `Component` interface (`render(width): string[]`), `TuiBase`,
  `TuiMainScreen` (line-identity diffing + row reuse + scrollback on the main screen) and
  `TuiAltScreen` (fullscreen viewport, prompt jumps); `terminal.ts`/`stdin-buffer.ts` raw
  input; `keys.ts` + `keybindings.ts` decode/config.
- **Widgets** (`components/`): `Editor` (2.6k) + kill-ring/undo-stack/word-navigation/
  autocomplete/fuzzy (~1.3k support), `Markdown` (1.3k, marked-based, themed),
  `ScrollView`, `SelectList`, `SettingsList`, `Input`, stack/box/spacer, `Image`
  (+848-line terminal-image protocol), loader.
- **Theme/colors**: oklch/oklab mixing, color-mode probing.
- Rough split: renderer+input ~5.7k, editor+support ~4k, markdown/latex/image ~3.6k,
  widgets ~2k, keys/colors/utils ~4k.

## (c) What Serum phase 3 actually needs

Interactive mode = pi's `modes/interactive` (~8.6k) minus extensions/easter-eggs:
1. **Chat transcript** — streamed assistant markdown, tool-call blocks, user messages,
   incremental append while streaming, scrollback + tail-follow.
2. **Input editor** — multiline, history, `@file` + `/command` autocomplete, kill-ring/undo.
3. **Selectors/status** — model picker, spinner during generation, key hints, theme.
4. Both main-screen (scrollable transcript) and a fullscreen mode are nice-to-have.

## (d) Recommendation: **adapter** (adapter + selective widget ports)

- Blood's `terminal`+`tui` already cover pi's *renderer* half (diffing, raw mode, kitty
  input, layout, focus, virtualized scrollback, headless tests) with the same architecture
  (retained frame → delta) — porting `TuiBase`/screens/keys would re-translate ~6k LOC
  Blood already solved, in a pre-alpha API that churns.
- What's genuinely missing is **Serum widget behavior**, not infrastructure: port pi's
  *editor semantics* (kill-ring 46 LOC, undo via `ui.doc` history, word nav, autocomplete
  provider protocol) and a *markdown transcript renderer* (`md` for parsing + `ui.tokens`
  for theming) as Blood widgets in `packages/tui`.
- Effort: adapter wiring + transcript/editor/selector widgets ≈ **3–5k LOC Blood**, versus
  ~8–12k for a full port plus permanent re-sync against pi behavior. `TestApp` gives
  phase-3 testability for free.
- Later/optional: `vt` only if we embed sub-program ttys; terminal-image paint (protocol
  writer over `terminal`) when images matter.

### Consequences / next steps

- `packages/tui/package.blood` needs `caps: [.Env]` + `ffi: Ffi {}` and a
  `Dep/Grant` for `tui` (which pulls `terminal`, `ui.tokens`, `ui.doc`, `fuzzy`); the
  current `[.Tty, .Stdio]` ceiling rejects `blood pkg add tui` today.
- Replace the `frame()` placeholder with a real `tui.run` wiring slice when phase 3 starts;
  log this decision in CLONE-MAP's divergence log ("adapter, not port").
