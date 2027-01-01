# Terminal UI

Owner: Yua. Editor, transcript, pickers, themes, key bindings and slash-command screens.

See [README.md](README.md) for how to read and update a row.

## Slash commands

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T1 | todo | Typing `/` in the editor opens a searchable menu of every command available in the session: built-ins, extension commands, prompt templates and skills. | slash-commands.md:55 | tui/autocomplete-skill-slash, tui/autocomplete | Chat startup commands, extension names, templates and enabled skills. See `completion_tests.blood`, `prompt_completion_tests.blood` and paired PTYs for Tab, exact /plan with and without Backspace, and a slash after a newline. Post-start registrations are not refreshed yet. |
| T2 | matched | `/settings` opens the settings screen. | slash-commands.md:7 | ca/settings-selector | Paired /settings PTYs in parity/reconcile_terminal.py open and search the editor rows. Broader settings tracked under C26. |
| T3 | matched | `/model [provider/model]` opens the model selector, or selects directly on an exact match from cached models; other text becomes the initial search term. | slash-commands.md:7 | ca/model-selector, ca/suite/regressions/7443-model-command-cached-match, ca/suite/regressions/6999-models-json-hot-reload | `model_selector_tests.blood`. Paired Pi and Serum terminals switched on an exact cached name, continued a partial query and saw models.json edits on reopen. Serum also accepts its existing thinking suffix (CLONE-MAP). |
| T4 | matched | `/thinking [level]` sets the thinking level, or opens a selector without an argument. | slash-commands.md:7 | ca/thinking-selector | Paired terminals set medium by name and opened the selector. See `checked_picker_tests.blood` for invalid levels. |
| T5 | matched | `/scoped-models` opens the screen that enables, disables and orders the models used by the cycle keys. | slash-commands.md:7 | ca/scoped-models-selector, ca/suite/regressions/3217-scoped-model-order, ca/suite/regressions/6949-unavailable-scoped-model, ca/suite/regressions/7153-scoped-models-refresh | Pi 1.12.0 selector and Serum produced the same toggle, reorder and save lists; unavailable and background refresh remain separate rows |
| T6 | matched | `/login [provider]` adds provider authentication, with a provider picker when no provider is given. | slash-commands.md:7 | ca/oauth-selector, ca/suite/regressions/7027-credential-refresh-hang, ca/login-dialog-device-code | `serum/chat_login_tests.blood` |
| T7 | matched | `/logout` opens a picker to remove stored provider authentication. | slash-commands.md:7 | - | `serum/chat_login_tests.blood` "the chat asks who to log in to and how, saves the key for its owner only, and forgets it again" |
| T8 | todo | `/llama` manages models on the configured llama.cpp router: list, search Hugging Face, download, load. | slash-commands.md:7 | ca/llama-extension, ca/llama-ui | provided by a bundled extension, not the built-in command table; needs a llama.cpp router |
| T9 | todo | `/new` starts a new session. | slash-commands.md:19 | - | tests cover session replacement, not the command |
| T10 | matched | `/resume` opens the session picker to resume another session. | slash-commands.md:19 | ca/session-selector-selection, ca/session-selector-rename, ca/interactive-mode-resume-missing-cwd | Pi 1.12.0 and Serum 0647003 in a real PTY, `parity/reconcile_terminal.py`: the picker opens without a model request, and the next prompt uses the selected history. |
| T11 | todo | `/name [name]` sets the session display name, or shows the current one when omitted. | slash-commands.md:19 | ca/suite/regressions/5996-session-name-newlines | newlines are stripped from names |
| T12 | matched | `/session` shows current session information and statistics (tokens, cost, context use). | slash-commands.md:19 | ca/agent-session-stats | test covers the statistics, not the screen. serum/footer_tests |
| T13 | matched | `/tree` opens the session tree navigator. | slash-commands.md:19 | ca/tree-selector, ca/interactive-mode-tree-navigation | - |
| T14 | todo | `/fork` lists earlier user messages and creates a new session from the chosen one. | slash-commands.md:19 | ca/agent-session-branching | test covers the fork, not the picker |
| T15 | todo | `/clone` duplicates the current session at its current position; with nothing to clone it shows "Nothing to clone yet". | slash-commands.md:19 | ca/interactive-mode-clone-command | - |
| T16 | todo | `/compact [instructions]` compacts the context, optionally with custom instructions; during a response it aborts and saves the response first. | slash-commands.md:19 | ca/suite/regressions/7253-manual-compact-during-response, ca/interactive-mode-compaction | Available between responses. Submitting it during a response is pending. |
| T17 | todo | `/import <path>` imports a JSONL session and keeps its ID and working directory; quoted paths are accepted and a missing file is a non-fatal error. | slash-commands.md:19 | ca/interactive-mode-import-command | - |
| T18 | matched | `/copy` copies the last assistant message to the clipboard, skipping an aborted or failed reply. | slash-commands.md:33 | ca/suite/regressions/12119-copy-after-abort-or-error, ca/interactive-tui | `reply_copy_tests.blood` covers #12119 and key overrides. Paired Pi and Serum PTYs copied the same text using a stub clipboard and kept the draft on Ctrl+X. |
| T19 | different | `/export [path]` exports the session as HTML (default) or JSONL, chosen by the file extension. | slash-commands.md:33 | ca/suite/regressions/5596-missing-theme-export, ca/interactive-mode-import-command | As C36: `serum/export_page_tests.blood`. It won't write over the open session's own file, which pi does |
| T20 | todo | `/share` uploads the session and returns a viewer link. | slash-commands.md:33 | ca/session-share | destination is Radius or a GitHub gist; needs an account |
| T21 | different | `/bug [description]` prepares a private bug report for the Pi developers, with secrets redacted. | slash-commands.md:33 | ca/bug-report | serum/bug_report_tests. Saves a zip file, and sends nothing |
| T22 | matched | `/trust` opens a selector to save a project trust decision for future Pi processes. | slash-commands.md:44 | ca/trust-selector | Paired terminals kept the session trusted after saving untrusted. `checked_picker_tests.blood` covers parent and inherited decisions. |
| T23 | matched | `/mcp` manages MCP servers: sign in, reconnect, enable or disable, change exposure. | slash-commands.md:44 | ca/mcp-manager-view, ca/suite/agent-session-mcp-oauth, ca/config-schemas | `serum/mcp_menu_tests.blood`, `serum/mcp_chat_tests.blood`, as in M365 to M368 |
| T24 | todo | `/reload` reloads keybindings, extensions, skills, templates, themes and context files; it is refused while a tool or other session operation is active. | slash-commands.md:44, slash-commands.md:55, keybindings.md:7, themes.md:59 | ca/suite/regressions/9221-reload-during-tool, ca/suite/regressions/5943-session-start-notify, ca/suite/regressions/2753-reload-stale-resource-settings | editor input is blocked until the reload ends |
| T25 | todo | `/hotkeys` prints the active shortcuts, including shortcuts registered by extensions. | slash-commands.md:44, terminal-setup.md:7 | - | - |
| T26 | todo | `/changelog` shows changelog entries. | slash-commands.md:44 | ca/changelog | test covers parsing and link rewriting, not the command |
| T27 | matched | `/quit` quits Pi. | slash-commands.md:44 | ca/suite/regressions/5080-signal-shutdown-extension-cleanup | Pi 1.12.0 and Serum: `/quit` exits 0 in a PTY without a model request; Serum `quit closes the chat without sending a model prompt` checks dispatch. |
| T28 | todo | Extensions register commands with their own arguments and argument completion. | slash-commands.md:55 | tui/editor, ca/interactive-mode-status | invalid completion results are ignored |
| T29 | matched | Each prompt template is a command under its template name. | slash-commands.md:55 | - | Pi 1.12.0 and Serum 0647003 in a real PTY, `parity/reconcile_terminal.py`: a named prompt template expands to the same provider input. |
| T30 | matched | Skills are commands as `/skill:name` when skill commands are enabled; typing part of the skill name alone also finds it. | slash-commands.md:55 | tui/autocomplete-skill-slash | Bare skill names and full names in `completion_tests.blood`. `prompt_completion_tests.blood` checks acceptance and indentation. |
| T31 | different | Undocumented `/debug` (also Shift+Ctrl+D anywhere) writes every rendered line with its width plus the agent messages to a debug log file. | - | - | As C34, also while a reply is running, with Shift+Ctrl+D |
| T32 | todo | Undocumented easter-egg commands `/arminsayshi` and `/dementedelves` play an animation or print an announcement. | - | ca/easter-egg-radius | source only; the test covers the related Radius animation, whose `/radius` command is switched off |
| T33 | todo | `/model` and `/login` complete their arguments: models match in either provider/model order, providers match by id or name. | - | ca/interactive-mode-status, tui/editor | - |

## Keybindings

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T34 | todo | `<agent-dir>/keybindings.json` maps each action id to one key or a list of keys; a value replaces that action's defaults. | keybindings.md:7 | tui/keybindings, ca/keybindings, ca/config-schemas | Editor and completion menu actions in `editor_bindings_tests.blood` and `parity/reconcile_terminal.py`. Other application actions pending. |
| T35 | matched | An empty list disables an action's keybindings. | keybindings.md:7 | - | Empty cursorRight list in Pi and Serum PTYs in `parity/reconcile_terminal.py`. Scope is the editor and completion menu. |
| T36 | todo | `/reload` applies an edited keybindings.json to the active session. | keybindings.md:7 | ca/keybindings | test covers the manager's reload |
| T37 | matched | An invalid keybindings.json is reported with its path and the defaults are used. | - | ca/keybindings | `editor_bindings_tests.blood` verifies the path and fallback for malformed JSON and non-object roots. |
| T38 | todo | Keys are written `modifier+key` with `ctrl`, `shift`, `alt` and `super`, freely combined, over letters, digits, named keys, F1-F12 and symbols. | keybindings.md:31 | tui/keys, ca/config-schemas | - |
| T39 | todo | `super` bindings work only in terminals that report that modifier (Kitty keyboard protocol). | keybindings.md:31 | tui/keys | - |
| T40 | todo | One key may serve several actions in different contexts; rebinding one action never removes another action's defaults, and direct conflicts between user bindings are detectable. | - | tui/keybindings | - |
| T41 | matched | Old un-namespaced action names in keybindings.json (e.g. `expandTools`) are accepted and rewritten to the new ids; the new id wins when both exist. | - | ca/keybindings-migration | All 59 names checked against Pi 1.12.0. `keybindings_migration_tests.blood` covers both orders, in-memory use and unchanged files. `parity/reconcile_terminal.py` checks the rewrite and effective shortcuts. Action coverage tracked separately under T34. |
| T42 | todo | Native Windows and WSL get their own default shortcuts; WT_SESSION alone does not trigger them. | keybindings.md:45, keybindings.md:120, terminal-setup.md:168, windows.md:96 | ca/keybindings, ca/wsl | - |
| T43 | matched | The `pi config` selector also honours the user's keybindings.json. | - | ca/config-selector-keybindings | `config_screen` loads the same `EditorBindings` as the chat, and serum/config_screen_tests "serum config: the keys of keybindings.json count" |
| T44 | todo | On-screen hints (dialogs, tool output, settings, bash) name the user's configured keys, and extension renderers receive the same key text. | - | ca/extension-keybinding-hints, ca/extension-editor, ca/settings-submenu, tui/settings-list, ca/bash-execution-width, ca/session-selector-rename | - |
| T45 | todo | Extension shortcuts that collide with a reserved built-in action are blocked with a warning; collisions with other built-ins are allowed with a warning. | - | ca/extensions-runner | reserved keys follow the user's rebinding |

## Keybinding actions

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T46 | matched | `tui.editor.cursorUp` (`up`) moves the cursor up, and browses older prompt history from the top. | keybindings.md:47 | tui/editor | Up recalls older prompts, including after /resume and --continue. Pi and Serum PTYs in `parity/reconcile_terminal.py`, multiline tests in `prompt_navigation_tests.blood`. Logical lines only, wrapping tracked in T230. |
| T47 | matched | `tui.editor.cursorDown` (`down`) moves the cursor down, and browses newer prompt history from the bottom. | keybindings.md:47 | tui/editor | Down restores the draft and cursor in `parity/reconcile_terminal.py` and `prompt_navigation_tests.blood`. Wrapping tracked in T230. |
| T48 | matched | `tui.editor.historyPrevious` (unbound) selects the previous prompt from history wherever the cursor is, ahead of application actions on the same key. | keybindings.md:47 | tui/editor-history-keybindings, tui/keybindings, ca/custom-editor-keybindings | Ctrl+P from inside a draft in `parity/reconcile_terminal.py`. Handled before model cycling. |
| T49 | matched | `tui.editor.historyNext` (unbound) selects the next prompt from history wherever the cursor is, ahead of application actions on the same key. | keybindings.md:47 | tui/editor-history-keybindings, tui/keybindings, ca/custom-editor-keybindings | Ctrl+N restores draft text and cursor in paired PTYs in `parity/reconcile_terminal.py`. |
| T50 | matched | `tui.editor.cursorLeft` (`left`, `ctrl+b`) moves the cursor left. | keybindings.md:47 | tui/editor, tui/keybindings | Arrow and Ctrl+B in `parity/reconcile_terminal.py`, Unicode movement in `prompt_navigation_tests.blood`. |
| T51 | matched | `tui.editor.cursorRight` (`right`, `ctrl+f`) moves the cursor right. | keybindings.md:47 | tui/editor | Arrow and Ctrl+F in `parity/reconcile_terminal.py`, Unicode movement in `prompt_navigation_tests.blood`. |
| T52 | matched | `tui.editor.cursorWordLeft` (`alt+left`, `ctrl+left`, `alt+b`) moves one word left. | keybindings.md:47 | tui/editor, tui/word-navigation | Alt+B, Alt+Left and Ctrl+Left in paired PTYs in `parity/reconcile_terminal.py`. Newlines and punctuation in `prompt_undo_tests.blood`. T231 tracks Unicode segmentation. |
| T53 | matched | `tui.editor.cursorWordRight` (`alt+right`, `ctrl+right`, `alt+f`) moves one word right. | keybindings.md:47 | tui/editor, tui/word-navigation | Alt+F, Alt+Right and Ctrl+Right in paired PTYs in `parity/reconcile_terminal.py`. T231 tracks Unicode segmentation. |
| T54 | matched | `tui.editor.cursorLineStart` (`home`, `ctrl+a`) moves to the line start. | keybindings.md:47 | tui/editor, tui/keybindings | Pi 1.12.0 and Serum 0647003 in a real PTY, `parity/reconcile_terminal.py`: Home and Ctrl+A move to the current line start, including in multiline input. |
| T55 | matched | `tui.editor.cursorLineEnd` (`end`, `ctrl+e`) moves to the line end. | keybindings.md:47 | tui/editor, tui/keybindings | Pi 1.12.0 and Serum 0647003 in a real PTY, `parity/reconcile_terminal.py`: End and Ctrl+E move to the current line end, including in multiline input. |
| T56 | matched | `tui.editor.jumpForward` (`ctrl+]`) waits for a character and jumps forward to it, across lines, case-sensitively; pressing it again or Escape cancels. | keybindings.md:47 | tui/editor | Paired Pi 1.12.0 and Serum PTYs in `parity/reconcile_terminal.py` cover repeated jumps, misses, cancellation and mixed DEL/Kitty Backspace. Unicode, Escape and remapping in `prompt_navigation_tests.blood`. |
| T57 | matched | `tui.editor.jumpBackward` (`ctrl+alt+]`) waits for a character and jumps backward to it. | keybindings.md:47 | tui/editor | Backward jumps across lines and Kitty key events in `parity/reconcile_terminal.py`, plus `prompt_navigation_tests.blood`. |
| T58 | matched | `tui.editor.pageUp` (`pageUp`, `ctrl+pageUp`) scrolls the editor up by a page. | keybindings.md:47 | tui/keybindings | Ctrl+Page Up moves by visual rows in the draft. Plain Page Up scrolls the fullscreen transcript. Paired Pi 1.12.0 PTYs in `parity/reconcile_terminal.py` include a wrapped row. |
| T59 | matched | `tui.editor.pageDown` (`pageDown`, `ctrl+pageDown`) scrolls the editor down by a page. | keybindings.md:47 | tui/keybindings | Ctrl+Page Down moves by visual rows in the draft. Plain Page Down scrolls the fullscreen transcript. See `parity/reconcile_terminal.py` and `prompt_pages_tests.blood`. |
| T60 | matched | `tui.editor.deleteCharBackward` (`backspace`, `shift+backspace`) deletes the character before the cursor. | keybindings.md:47 | tui/editor, tui/input | Plain and shifted Backspace. Pi 1.12.0 and Serum PTYs in `parity/reconcile_terminal.py`, plus `prompt_kills_tests.blood`. |
| T61 | matched | `tui.editor.deleteCharForward` (`delete`, `shift+delete`, `ctrl+d`) deletes the character after the cursor. | keybindings.md:47 | tui/editor, tui/input | Delete, Shift+Delete and Ctrl+D inside a draft. Ctrl+D exits on empty. Pi 1.12.0 and Serum PTYs in `parity/reconcile_terminal.py`, plus `prompt_kills_tests.blood`. |
| T62 | matched | `tui.editor.deleteWordBackward` (`ctrl+w`, `alt+backspace`) deletes the word before the cursor. | keybindings.md:47 | tui/editor, tui/input | Ctrl+W and Alt+Backspace. Unicode word boundaries tracked in T231. Pi 1.12.0 and Serum PTYs in `parity/reconcile_terminal.py`, plus `prompt_kills_tests.blood`. |
| T63 | matched | `tui.editor.deleteWordForward` (`alt+d`, `alt+delete`) deletes the word after the cursor; at a line end it deletes the newline. | keybindings.md:47 | tui/editor, tui/input | Alt+D and Alt+Delete. Line-end join tested in Blood. Unicode boundaries tracked in T231. Pi 1.12.0 and Serum PTYs in `parity/reconcile_terminal.py`, plus `prompt_kills_tests.blood`. |
| T64 | matched | `tui.editor.deleteToLineStart` (`ctrl+u`) deletes to the line start. | keybindings.md:47 | tui/editor, tui/input | Pi 1.12.0 and Serum 0647003 in a real PTY, `parity/reconcile_terminal.py`: Ctrl+U removes only the text before the cursor on the current line. |
| T65 | matched | `tui.editor.deleteToLineEnd` (`ctrl+k`) deletes to the line end; at the end it deletes the newline. | keybindings.md:47 | tui/editor, tui/input | Pi 1.12.0 and Serum 0647003 in a real PTY, `parity/reconcile_terminal.py`: Ctrl+K deletes to the line end and joins with the next line when already at the end. |
| T66 | matched | `tui.editor.yank` (`ctrl+y`) pastes the most recently deleted text. | keybindings.md:47 | tui/editor, tui/input | Ctrl+Y restores killed text, including multiple lines. Pi 1.12.0 and Serum PTYs in `parity/reconcile_terminal.py`, plus `prompt_kills_tests.blood`. |
| T67 | matched | `tui.editor.yankPop` (`alt+y`) right after a yank cycles through older deleted text. | keybindings.md:47 | tui/editor, tui/input | Alt+Y cycles after yank. Typing ends the chain. Pi 1.12.0 and Serum PTYs in `parity/reconcile_terminal.py`, plus `prompt_kills_tests.blood`. |
| T68 | todo | `tui.editor.undo` (`ctrl+-`; `ctrl+z` on Windows; `alt+z` on WSL) undoes the last edit. | keybindings.md:47 | tui/editor, tui/input, ca/keybindings | Ctrl+- and undo after paste verified in paired PTYs. WSL and Windows bindings still need verification. |
| T69 | matched | `tui.input.newLine` (`shift+enter`, `ctrl+j`) inserts a new line. | keybindings.md:47, tmux.md:35, terminal-setup.md:199 | tui/keybindings | - |
| T70 | matched | `tui.input.submit` (`enter`) submits the input. | keybindings.md:47, tmux.md:35 | tui/editor, tui/input | - |
| T71 | todo | `tui.input.tab` (`tab`) accepts or opens autocomplete. | keybindings.md:47 | tui/editor, tui/autocomplete, ca/session-selector-path-delete | In the session list it switches between this folder and all sessions: serum/session_picker_tests "the session list goes to every folder, renames and deletes". Autocomplete is open |
| T72 | todo | `tui.input.copy` (`ctrl+c`) is the copy-selection key. | keybindings.md:47 | - | in source the editor only passes this key on to the app (clear or exit); no copy was found behind it |
| T73 | todo | `tui.select.up` (`up`) moves a list selection up. | keybindings.md:47 | ca/config-selector-keybindings, ca/model-selector | - |
| T74 | todo | `tui.select.down` (`down`) moves a list selection down. | keybindings.md:47 | ca/config-selector-keybindings, ca/model-selector | - |
| T75 | todo | `tui.select.pageUp` (`pageUp`) moves a list selection up by one visible page. | keybindings.md:47 | tui/select-list, tui/settings-list, ca/model-selector, ca/settings-selector | - |
| T76 | todo | `tui.select.pageDown` (`pageDown`) moves a list selection down by one visible page. | keybindings.md:47 | tui/select-list, tui/settings-list, ca/model-selector, ca/settings-selector, ca/custom-editor-keybindings | wins over an app action on the same key while a list is open |
| T77 | todo | `tui.select.confirm` (`enter`) confirms the selection. | keybindings.md:47 | tui/keybindings, tui/settings-list, ca/trust-selector | Paired PTYs verify F2 confirms a template without submitting and Enter submits an unchanged @ query. Other selectors pending. |
| T78 | todo | `tui.select.cancel` (`escape`, `ctrl+c`) cancels the selection. | keybindings.md:47 | tui/settings-list, ca/settings-submenu | tests check the shown key |
| T79 | matched | `tui.altScreen.pageUp` (`pageUp`) scrolls the transcript up one page, keeping four rows of overlap. | keybindings.md:47 | tui/tui-alt-screen, tui/keybindings | Fullscreen `prompt_pages_tests.blood` mirrors Pi viewport steps, four-row overlap, bounds and editor focus. |
| T80 | matched | `tui.altScreen.pageDown` (`pageDown`) scrolls the transcript down one page, keeping four rows of overlap. | keybindings.md:47 | tui/tui-alt-screen, tui/keybindings | Fullscreen `prompt_pages_tests.blood` mirrors Pi viewport steps, four-row overlap, bounds and editor focus. |
| T81 | matched | `tui.altScreen.halfPageUp` (unbound) scrolls the transcript up half a page. | keybindings.md:47 | tui/tui-alt-screen, tui/keybindings | Fullscreen `prompt_pages_tests.blood` mirrors Pi viewport steps, four-row overlap, bounds and editor focus. |
| T82 | matched | `tui.altScreen.halfPageDown` (unbound) scrolls the transcript down half a page. | keybindings.md:47 | tui/tui-alt-screen, tui/keybindings | Fullscreen `prompt_pages_tests.blood` mirrors Pi viewport steps, four-row overlap, bounds and editor focus. |
| T83 | matched | `tui.altScreen.lineUp` (unbound) scrolls the transcript up one line. | keybindings.md:47 | tui/tui-alt-screen, tui/keybindings | Fullscreen `prompt_pages_tests.blood` mirrors Pi viewport steps, four-row overlap, bounds and editor focus. |
| T84 | matched | `tui.altScreen.lineDown` (unbound) scrolls the transcript down one line. | keybindings.md:47 | tui/tui-alt-screen, tui/keybindings | Fullscreen `prompt_pages_tests.blood` mirrors Pi viewport steps, four-row overlap, bounds and editor focus. |
| T85 | matched | `tui.altScreen.previousPrompt` (`ctrl+shift+up`, `ctrl+up`; only `ctrl+up` on Windows and WSL) jumps to the previous marked message. | keybindings.md:47 | tui/tui-alt-screen, tui/keybindings, ca/keybindings | `transcript_prompts_tests.blood` mirrors Pi OSC 133 jumps. Internal row offsets mark visible user messages and replies without tool calls. |
| T86 | matched | `tui.altScreen.nextPrompt` (`ctrl+shift+down`, `ctrl+down`; only `ctrl+down` on Windows and WSL) jumps to the next marked message. | keybindings.md:47 | tui/tui-alt-screen, tui/keybindings, ca/keybindings | `transcript_prompts_tests.blood` mirrors Pi OSC 133 jumps. Internal row offsets mark visible user messages and replies without tool calls. |
| T87 | matched | `tui.altScreen.search` (`ctrl+shift+f`; `ctrl+f` on Windows and WSL) opens or closes search over the rendered transcript. | keybindings.md:47 | tui/tui-alt-screen, tui/keybindings, ca/keybindings | `transcript_search_tests.blood` covers wrapped Unicode, links, navigation, clicks and focus. Paired Pi PTYs matched 45 hits and draft restoration. Platform defaults tracked in T42. |
| T88 | matched | `tui.altScreen.searchNext` (`enter`, `ctrl+g`) selects the next match while searching. | keybindings.md:47 | tui/tui-alt-screen, tui/keybindings | `transcript_search_tests.blood` covers wrapped Unicode, links, navigation, clicks and focus. Paired Pi PTYs matched 45 hits and draft restoration. Platform defaults tracked in T42. |
| T89 | matched | `tui.altScreen.searchPrevious` (`shift+enter`, `ctrl+shift+g`) selects the previous match while searching. | keybindings.md:47 | tui/tui-alt-screen, tui/keybindings | `transcript_search_tests.blood` covers wrapped Unicode, links, navigation, clicks and focus. Paired Pi PTYs matched 45 hits and draft restoration. Platform defaults tracked in T42. |
| T90 | matched | `tui.altScreen.searchClose` (`escape`) closes transcript search and returns focus to the editor. | keybindings.md:47 | tui/tui-alt-screen, tui/keybindings | `transcript_search_tests.blood` covers wrapped Unicode, links, navigation, clicks and focus. Paired Pi PTYs matched 45 hits and draft restoration. Platform defaults tracked in T42. |
| T91 | matched | `tui.altScreen.top` (`ctrl+home`) scrolls to the start of the transcript. | keybindings.md:47 | tui/tui-alt-screen, tui/keybindings | Fullscreen `prompt_pages_tests.blood` mirrors Pi viewport steps, four-row overlap, bounds and editor focus. |
| T92 | matched | `tui.altScreen.bottom` (`ctrl+end`) scrolls to the end and follows new output again. | keybindings.md:47 | tui/tui-alt-screen, tui/keybindings, ca/interactive-tui | Fullscreen `prompt_pages_tests.blood` mirrors Pi viewport steps, four-row overlap, bounds and editor focus. |
| T93 | todo | `app.interrupt` (`escape`) aborts the response or running bash command; queued messages return to the editor. | keybindings.md:120 | ca/interactive-mode-compaction, ca/bash-execution-width | Escape aborts the active prompt. Returning queued messages is pending. |
| T94 | matched | `app.clear` (`ctrl+c`) clears the editor, and exits when pressed again within 500 ms. | keybindings.md:120 | - | 500 ms comes from source |
| T95 | matched | `app.exit` (`ctrl+d`) exits when the editor is empty. | keybindings.md:120 | ca/keybindings | Default Ctrl+D exits only with an empty prompt. Pi 1.12.0 and Serum PTYs in `parity/reconcile_terminal.py`, plus `prompt_kills_tests.blood`. |
| T96 | todo | `app.suspend` (`ctrl+z`) suspends Pi to the background and restores the screen on `fg`. | keybindings.md:120 | ca/interactive-mode-suspend, tui/suspend-signal | Unix job control; also reacts to an external SIGTSTP |
| T97 | todo | On native Windows `app.suspend` has no default key and only shows a status message when bound. | keybindings.md:120 | ca/interactive-mode-suspend | Windows only |
| T98 | todo | `app.editor.external` (`ctrl+g`) opens the prompt in `externalEditor`, `$VISUAL`, `$EDITOR`, then Notepad on Windows or `nano` elsewhere, and loads the result back. | keybindings.md:120 | ca/external-editor, ca/settings-manager, ca/interactive-tui | a failing editor keeps the original text |
| T99 | todo | `app.clipboard.pasteImage` (`ctrl+v`; `alt+v` or `ctrl+v` on Windows and WSL) pastes copied files on macOS, else an image, else text. | keybindings.md:120 | ca/clipboard-paste-file-paths, ca/clipboard-image-native-errors, ca/keybindings | Files, a picture or text on macOS, side by side with Pi 1.12.0 in `parity/reconcile_clipboard.py`; moving the key in `clipboard_paste_tests.blood`. `alt+v` on Windows and WSL is missing. |
| T100 | todo | `app.session.new` (unbound) starts a new session. | keybindings.md:133 | - | - |
| T101 | todo | `app.session.tree` (unbound) opens the session tree. | keybindings.md:133 | - | - |
| T102 | todo | `app.session.fork` (unbound) opens the fork picker. | keybindings.md:133 | - | - |
| T103 | todo | `app.session.resume` (unbound) opens the resume picker. | keybindings.md:133 | - | - |
| T104 | matched | `app.session.togglePath` (`ctrl+p`) toggles path display in the session picker. | keybindings.md:133 | - | serum/session_picker_tests "the session list shows ages, folders, paths and only named sessions" |
| T105 | matched | `app.session.toggleSort` (`ctrl+s`) switches the sort mode in the session picker. | keybindings.md:133 | ca/session-selector-search | serum/session_picker_tests "the session list threads forks and sorts threads by their latest activity" |
| T106 | matched | `app.session.toggleNamedFilter` (`ctrl+n`) shows only named sessions in the picker. | keybindings.md:133 | ca/session-selector-search | serum/session_picker_tests "the session list shows ages, folders, paths and only named sessions" |
| T107 | matched | `app.session.rename` (`ctrl+r`) renames the selected session. | keybindings.md:133 | ca/session-selector-rename | serum/session_picker_tests "the session list goes to every folder, renames and deletes". The hint is hidden in the `serum --resume` list, and the key does nothing there |
| T108 | matched | `app.session.delete` (`ctrl+d`) asks for confirmation, then deletes the selected session. | keybindings.md:133 | ca/session-selector-path-delete | serum/session_picker_tests "the session list goes to every folder, renames and deletes" |
| T109 | matched | `app.session.deleteNoninvasive` (`ctrl+backspace`) deletes the selected session only when the search box is empty. | keybindings.md:133 | ca/session-selector-path-delete | serum/session_picker_tests "the session list goes to every folder, renames and deletes" |
| T110 | matched | `app.model.select` (`ctrl+l`) opens the model selector. | keybindings.md:148 | - | `model_selector_tests.blood`. Paired terminals kept a draft across Ctrl+L and opened the picker with a remapped F2. |
| T111 | matched | `app.model.cycleForward` (`ctrl+p`) switches to the next model, within the scoped models when set. | keybindings.md:148 | ca/suite/agent-session-model-extension | serum/model_switch_tests and serum/terminal_chat model key test; session-only; Serum accepts the key between replies, while Pi also accepts it during a reply |
| T112 | todo | `app.model.cycleBackward` (`shift+ctrl+p`; `alt+p` on Windows and WSL) switches to the previous model. | keybindings.md:148 | ca/suite/agent-session-model-extension, ca/keybindings | session-only |
| T113 | matched | `app.models.save` (`ctrl+s`) saves the selected default model or the scoped-model set to settings. | keybindings.md:148 | ca/model-selector, ca/suite/regressions/6949-unavailable-scoped-model | `model_selector_tests.blood`. `scope_keys_tests.blood` covers scoped saves. Paired terminals saved the default and extended an existing scope with F3. Enter left settings alone. Removing a key before Ctrl+S preserves the session and default. |
| T114 | matched | `app.thinking.cycle` (`shift+tab`) cycles the thinking levels the model supports. | keybindings.md:148 | ca/suite/agent-session-model-extension | serum/model_switch_tests and serum/terminal_chat model key test; session-only; Serum accepts the key between replies, while Pi also accepts it during a reply |
| T115 | matched | `app.thinking.save` (`ctrl+s`) saves the chosen thinking level to settings. | keybindings.md:148 | ca/thinking-selector | Paired terminals saved high with Ctrl+S, then kept it after a session-only change to low. `checked_picker_tests.blood` covers remapping. |
| T116 | todo | `app.thinking.toggle` (`ctrl+t`) collapses or expands thinking blocks without losing running tool output. | keybindings.md:148 | ca/suite/regressions/8611-thinking-toggle-pending-bash-output, ca/suite/regressions/4167-thinking-toggle-pending-tool-render | - |
| T117 | todo | `app.tools.expand` (`ctrl+o`) collapses or expands tool output, bash output, header and resource listing together. | keybindings.md:160 | ca/interactive-mode-status | Migrated and disabled tool expansion keys verified during active replies in `parity/reconcile_terminal.py` and `keybindings_migration_tests.blood`. Header and resource expansion still pending. |
| T118 | matched | `app.message.copy` (`ctrl+x`) copies the last assistant message. | keybindings.md:160 | ca/interactive-tui | `reply_copy_tests.blood` covers #12119 and key overrides. Paired Pi and Serum PTYs copied the same text using a stub clipboard and kept the draft on Ctrl+X. |
| T119 | matched | `ctrl+x` in `/tree` copies the full selected message. | keybindings.md:160 | ca/tree-selector | Side by side with Pi 1.12.0 in `parity/reconcile_clipboard.py`. |
| T120 | matched | `ctrl+x` in fullscreen copies the active selection when `fullscreenCopyOnSelect` is false. | keybindings.md:160 | ca/interactive-tui, tui/tui-alt-screen | `transcript_selection_tests.blood`. Manual mode copies the selection on Ctrl+X and keeps /copy for the reply. |
| T121 | matched | `ctrl+x` on an OAuth sign-in screen copies the sign-in URL. | keybindings.md:160 | ca/auth-url-copy | OpenRouter's sign-in side by side with Pi 1.12.0 in `parity/reconcile_clipboard.py`; an MCP server's in `clipboard_paste_tests.blood`. |
| T122 | todo | `app.message.followUp` (`alt+enter`; `ctrl+q` on Windows and WSL) queues the message as a follow-up. | keybindings.md:160, tmux.md:35, terminal-setup.md:187 | ca/custom-editor-keybindings, ca/keybindings | accepts an open slash-command suggestion first |
| T123 | todo | `app.message.dequeue` (`alt+up`; `alt+q` on Windows and WSL) moves queued messages back to the editor, above the draft. | keybindings.md:160 | ca/interactive-mode-paste, ca/keybindings | - |
| T124 | matched | `app.tree.foldOrUp` (`ctrl+left`, `alt+left`) folds the branch segment or jumps to the previous segment start. | keybindings.md:169 | ca/tree-selector | - |
| T125 | matched | `app.tree.unfoldOrDown` (`ctrl+right`, `alt+right`) unfolds the segment or jumps to the next segment start or branch end. | keybindings.md:169 | ca/tree-selector | - |
| T126 | matched | `app.tree.editLabel` (`shift+l`) edits the selected node's label. | keybindings.md:169 | ca/tree-selector | - |
| T127 | matched | `app.tree.toggleLabelTimestamp` (`shift+t`) toggles label timestamps. | keybindings.md:169 | ca/tree-selector | - |
| T128 | matched | `app.tree.filter.default` (`ctrl+d`) returns to the default view. | keybindings.md:169 | ca/tree-selector | - |
| T129 | matched | `app.tree.filter.noTools` (`ctrl+t`) toggles hiding tool results. | keybindings.md:169 | - | - |
| T130 | matched | `app.tree.filter.userOnly` (`ctrl+u`) toggles showing only user messages. | keybindings.md:169 | ca/tree-selector | - |
| T131 | matched | `app.tree.filter.labeledOnly` (`ctrl+l`) toggles showing only labelled entries. | keybindings.md:169 | ca/tree-selector | - |
| T132 | matched | `app.tree.filter.all` (`ctrl+a`) toggles showing all entries, including context edits. | keybindings.md:169 | ca/tree-selector | test covers the view, not the key |
| T133 | matched | `app.tree.filter.cycleForward` (`ctrl+o`) cycles the tree filters forward. | keybindings.md:169 | - | - |
| T134 | matched | `app.tree.filter.cycleBackward` (`shift+ctrl+o`) cycles the tree filters backward. | keybindings.md:169 | - | - |
| T135 | matched | `app.models.enableAll` (`ctrl+a`) enables all models, or all matching the search. | keybindings.md:185 | ca/scoped-models-selector | `scope_keys_tests.blood`. Filtered enable, all-enabled markers and re-enabling the final model. |
| T136 | matched | `app.models.clearAll` (`ctrl+x`) clears all models, or all matching the search. | keybindings.md:185 | ca/scoped-models-selector | `scope_keys_tests.blood`. Clear matching rows or all rows, then enable just one. Empty bindings disable the action. |
| T137 | matched | `app.models.toggleProvider` (`ctrl+p`) toggles every model of the current provider. | keybindings.md:185 | - | `scope_keys_tests.blood`. Provider toggle includes hidden siblings and leaves the other provider untouched. |
| T138 | matched | `app.models.reorderUp` (`alt+up`) moves the selected model up in the cycle order. | keybindings.md:185 | - | `scope_keys_tests.blood`. Moves step one visible row even across hidden siblings. Invalid moves leave the scope unchanged. |
| T139 | matched | `app.models.reorderDown` (`alt+down`) moves the selected model down in the cycle order. | keybindings.md:185 | ca/suite/regressions/3217-scoped-model-order, ca/suite/regressions/6949-unavailable-scoped-model | `scope_keys_tests.blood`. Paired PTYs saved the same reordered list using remapped keys. |

## Fullscreen

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T140 | matched | While an overlay, open autocomplete or a scrollable list has focus, scroll and prompt-jump keys go to it instead of the transcript; search keys keep working. | keybindings.md:47 | tui/tui-alt-screen, ca/mcp-manager-view | Autocomplete takes page keys and defers transcript jumps in `transcript_prompts_tests.blood`. Search takes priority and restores focus in `transcript_search_tests.blood`. |
| T141 | todo | Fullscreen is the default screen mode; `tuiMode` "regular" (or `--tui-mode regular`) uses the terminal's own scrollback. | windows.md:100 | ca/settings-manager, ca/interactive-tui, ca/args | unsupported values fall back to fullscreen |
| T142 | todo | The screen mode can be switched while Pi runs without losing content or focus. | - | ca/interactive-tui | - |
| T143 | matched | The transcript scrolls while the editor and footer stay fixed; it follows new output only while at the end. | - | tui/tui-alt-screen, tui/layout | `transcript_anchor_tests.blood` mirrors Pi layout reflow and temporary fit. `terminal_chat.blood` tests manual scroll and following output. |
| T144 | matched | The wheel scrolls the view under the pointer; Alt moves five times as far. | tui.md:58 | tui/tui-alt-screen | `transcript_wheel_tests.blood` mirrors Pi speed, direction, bounds, Alt and pointer routing. Paired terminals verify title and footer fallback in `reconcile_terminal.py`. |
| T145 | matched | Automatic wheel speed moves one line per event on local macOS and up to six on fast spins elsewhere; a fixed line count can be set. | - | tui/wheel-scroll, tui/tui-alt-screen | `transcript_wheel_tests.blood` mirrors Pi speed, direction, bounds, Alt and pointer routing. Paired terminals verify title and footer fallback in `reconcile_terminal.py`. |
| T146 | matched | Dragging selects text, double-click a word, triple-click a line, and holding a drag at the edge scrolls. | tui.md:58 | tui/tui-alt-screen, tui/mouse-components | `transcript_selection_tests.blood`. Paired terminal edge drags, word drags past line ends, whole paths, CJK, emoji and combining characters. |
| T147 | matched | A selection is copied automatically unless copy on select is off, with a flash message for success or failure. | - | tui/tui-alt-screen, ca/interactive-tui | `transcript_selection_tests.blood`. Pi and Serum PTYs copied transcript and prompt selections on release and in manual mode. `prompt_mouse_tests.blood` covers reverse multiline drags and draft changes. |
| T148 | different | Clicking an OSC 8 link opens it, ahead of an enclosing click region, but dragging over it does not. | tui.md:58, terminal-setup.md:66 | tui/tui-alt-screen | `transcript_links_tests.blood` checks both release codes, emoji and drag cancellation. Paired PTYs launched the same HTTP URL via stubs. Only HTTP(S) targets are opened. |
| T149 | matched | Clicking places the cursor in inputs and the editor, and activates list, settings and autocomplete rows. | tui.md:58 | tui/mouse-components | `prompt_mouse_tests.blood` and paired PTYs cover multiline editor placement and completion clicks. `editor_settings_tests.blood` covers search cursor placement, wheel selection and filtered settings clicks. `picker_mouse_tests.blood` covers session and model rows, tree recentering, summary choices and search fields. `dialog_mouse_tests.blood` covers wrapped choices, confirmation clicks, extension inputs and branch text fields. Pi and Serum PTYs returned the same extension answers. Hidden answers stay masked and ignore clicks. |
| T150 | todo | Clicking a tool result, thinking run, compaction summary, branch summary or skill invocation expands or collapses it. | - | ca/tool-execution-component, ca/assistant-message, ca/collapsible-message-components | - |
| T151 | todo | Regular mode leaves the mouse to the terminal, so every mouse action also has a keyboard path. | tui.md:58 | ca/interactive-tui | test covers the mode split only |
| T152 | matched | A scrollbar can be auto-hidden, always shown or hidden; it can be dragged and its track clicked. | - | tui/tui-alt-screen, tui/layout, ca/chat-viewport | `transcript_bar_tests.blood` covers first-press reveal, track clicks, dragging, auto-hide, narrow widths, shortcut labels and returning to live output. Paired Pi PTY click check. |
| T153 | matched | While scrolled up, a clickable "Jump to latest message" label shows with its shortcut. | - | tui/tui-alt-screen, ca/interactive-tui | `transcript_bar_tests.blood` covers track clicks, dragging, auto-hide, narrow widths, shortcut labels and returning to live output. Paired Pi PTY click and Ctrl+End resize checks. See also `transcript_anchor_tests.blood`. |
| T154 | matched | Transcript search finds text across wrapped rows, shows a match count, highlights matches and has clickable arrows. | - | tui/tui-alt-screen | `transcript_search_tests.blood` covers wrapped Unicode, links, navigation, clicks and focus. Paired Pi PTYs matched 45 hits and draft restoration. Platform defaults tracked in T42. |
| T155 | matched | Resizing keeps the message at the top of the view in place. | - | tui/layout | `transcript_anchor_tests.blood` mirrors Pi layout reflow and temporary fit. `terminal_chat.blood` tests manual scroll and following output. |
| T156 | matched | Leaving fullscreen prints the full transcript to the normal screen, or only a resume hint, by setting. | - | tui/tui-alt-screen, ca/interactive-tui | serum/chat_goodbye "goodbye: the whole conversation is printed, in its colors, and nothing in it controls the terminal" |
| T157 | todo | Right-click pastes clipboard text on Windows, except in terminals that already paste on right-click. | - | tui/tui-alt-screen, ca/interactive-tui | Windows only; VS Code and Tabby excluded |

## Themes

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T158 | matched | Three themes are built in: `system` (default), `dark` and `light`. | themes.md:5, themes.md:26 | ca/system-theme, ca/theme-controller | `themes/theme_tests "pi's own themes have the colors pi gives them"`, `chat_theme_tests "the system theme is made of what the terminal says, its 16 colors only once all are there"` |
| T159 | matched | `system` builds Pi's colors from the terminal's reported foreground, background and 16 ANSI colors, taking hues from the palette. | themes.md:5 | ca/system-theme, tui/terminal-colors | `chat_theme_tests "the system theme is made of what the terminal says, its 16 colors only once all are there"`, `"the terminal is asked once, for two colors and the sixteen"`. Queried with OSC 10, 11 and 4 |
| T160 | matched | `system` keeps body text at 4.5:1 WCAG contrast or better on the background and every panel. | themes.md:5 | ca/system-theme | `themes/system_theme_tests "body text is readable on the background and its panels"` |
| T161 | matched | When only the background is reported, `system` uses Pi's own hues placed for that background. | themes.md:5 | - | `themes/system_theme_tests "the system theme is the one pi makes"` |
| T162 | matched | When the terminal reports no colors, `system` uses ANSI color indices, faint secondary text and no panel backgrounds. | themes.md:5 | ca/system-theme, ca/theme-controller | `themes/system_theme_tests "a terminal that tells nothing gets its own numbers and faint text"` |
| T163 | different | Startup waits at most 100 ms for terminal colors; late replies are still applied and never typed into the editor. | themes.md:5 | ca/theme-controller, tui/terminal-colors | `chat_theme_tests "the system theme is made of what the terminal says, its 16 colors only once all are there"`. Serum doesn't wait: it draws in plain colors at once, and again when the answers come. They never reach the editor |
| T164 | matched | Colors are queried again and the theme rebuilt when the terminal switches between light and dark. | themes.md:5, themes.md:26 | ca/theme-controller, tui/terminal-colors | `chat_theme_tests "a theme with a name of its own doesn't follow the terminal, and a pair does"` |
| T165 | matched | `system` is a reserved name: a custom theme called that is ignored. | themes.md:5, themes.md:70 | - | `themes/library_tests "a file can't take the name system"` |
| T166 | matched | The theme is chosen in `/settings` > Theme, with live preview while browsing, and saved as the `theme` setting. | themes.md:26 | ca/settings-selector, ca/settings-manager, ca/theme-controller | `theme_menu_tests "settings: a theme colors the chat while browsing, and Enter saves it"`, `"theme menu: a pair opens on its two themes, and each has its own mark"` |
| T167 | matched | `"theme": "light/dark"` follows the terminal appearance, light theme first, dark theme second. | themes.md:26 | ca/theme-detection, ca/theme-controller, ca/settings-manager | `chat_theme_tests "a theme with a name of its own doesn't follow the terminal, and a pair does"` |
| T168 | matched | Terminal appearance is decided from the reported background and foreground, then the light/dark notification, then `COLORFGBG`, then dark. | themes.md:26 | ca/theme-detection, ca/theme-controller | `themes/appearance_tests "the background counts first, then the report, then COLORFGBG, then dark"` |
| T169 | matched | `--use-theme <name>` or `<light>/<dark>` sets the theme for one run without saving it. | themes.md:26 | ca/args, ca/theme-controller | `chat_theme_tests "the theme is the one of --use-theme, or else of the settings"` |
| T170 | matched | A custom theme is a JSON file at `<agent-dir>/themes/<name>.json`, listed by its `name` field rather than the filename. | themes.md:59 | ca/theme-picker, ca/config-schemas | `themes/library_tests "themes from files are listed by the name inside, after system"`, `chat_theme_tests "theme files of a project count only when it's trusted, and win over the user's"` |
| T171 | todo | The active user theme hot-reloads when its file changes, and a file-watcher error does not crash Pi. | themes.md:59 | ca/suite/regressions/2791-fswatch-error-crash | only from `<agent-dir>/themes/<name>.json`; others need `/reload`; test covers the watcher error only |
| T172 | matched | Theme files are strict: `name` and `colors` are required, and unknown top-level fields or color tokens are rejected. | themes.md:70 | ca/resource-loader-theme, ca/config-schemas, ca/theme-style | `themes/theme_tests "a theme file is refused for what pi refuses it for"` |
| T173 | matched | `appearance` may declare `dark` or `light`; otherwise it is detected from the theme colors. | themes.md:70 | ca/theme-style | `themes/theme_tests "the appearance is the declared one, or the one the colors show"` |
| T174 | matched | `vars` defines reusable colors that may reference other vars; a missing or circular reference makes the theme invalid. | themes.md:70 | ca/theme-export, ca/theme-style | `themes/theme_tests "oklch and okhsl colors are read, also through variables"`, `"a theme file is refused for what pi refuses it for"` |
| T175 | matched | Colors may be `#rgb`/`#rrggbb`, `oklch()`, `okhsl()`, a 0-255 index, a var name, or `""` for the terminal default. | themes.md:70 | tui/colors, ca/theme-style | `themes/theme_tests "oklch and okhsl colors are read, also through variables"`, `"an empty color is the terminal's own"` |
| T176 | matched | Colors render as truecolor when available, otherwise as the nearest of 256 colors; OKLCH is gamut-mapped to sRGB. | themes.md:70 | ca/theme-detection, tui/colors | themes/color_tests "a color finds the same one among 256 as in pi", "colors are read, converted and mixed as in pi"; serum/chat_theme_tests "with true color turned off, a theme only uses the terminal's 256 colors" |
| T177 | matched | `export` overrides page and panel backgrounds in HTML exports, with OKHSL converted to hex; when omitted they derive from `userMessageBg`. | themes.md:70, themes.md:102 | ca/theme-export | `export_colors_tests "export colors: a page has the ones that pi gives it"`, `"export colors: a theme file brings nothing but colors into the page"` |
| T178 | todo | Invalid theme files are reported at startup and on `/reload`. | themes.md:70 | ca/resource-loader-theme | Reported when the chat opens (`chat_theme_tests`). There's no `/reload` yet |
| T179 | todo | Color tokens cover interface, selection and fullscreen, messages, tools, Markdown, diffs, syntax, editor modes and HTML export. | themes.md:102 | ca/config-schemas, ca/syntax-highlight, ca/scrollbar-theme | Messages, tools, Markdown and syntax use them. The editor, selection, scrollbar and search don't yet |
| T180 | todo | `scrollbarTrack` falls back to `muted` and `scrollbarThumb` to `text`. | themes.md:102 | ca/scrollbar-theme | `packages/themes` does it; nothing in the chat shows it yet |
| T181 | todo | `searchMatchBg` falls back to `selectedBg` and `searchMatchText` to `text`. | themes.md:102 | ca/scrollbar-theme | `packages/themes` does it; nothing in the chat shows it yet |
| T182 | todo | `thinkingMax` falls back to `thinkingXhigh`. | themes.md:102 | ca/max-thinking | `packages/themes` does it; nothing in the chat shows it yet |
| T183 | matched | Project themes load from `.pi/themes/` only after the project is trusted. | themes.md:132 | ca/resource-loader | `chat_theme_tests "theme files of a project count only when it's trusted, and win over the user's"` |
| T184 | todo | Themes also load from the `themes` setting and from Pi packages. | themes.md:132 | ca/resource-loader, ca/package-manager | - |
| T185 | matched | Duplicate theme names are reported as collisions; the project theme wins over the user theme. | themes.md:132 | ca/resource-loader | `themes/library_tests "the first theme of a name counts, and the others are reported"`, `chat_theme_tests "theme files of a project count only when it's trusted, and win over the user's"` |
| T186 | matched | A missing configured theme falls back to the active default when exporting HTML. | - | ca/suite/regressions/5596-missing-theme-export | `export_colors_tests "export colors: without a theme and a word of the terminal, the page follows its reader"` |
| T187 | matched | Extensions can switch the theme; a valid change is saved and an unknown name fails without saving. | - | ca/interactive-mode-status | `serum/extension_themes_tests "an extension lists the themes, and chooses one"`, `serum/extension_themes_tests "the chat keeps a theme that an extension chose, but not one that it made"` |

## Tui components

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T188 | todo | Extensions can use built-in select, confirm, input and multi-line editor dialogs. | tui.md:7 | ca/interactive-mode-extension-dialogs, ca/extension-selector, ca/extension-editor | extension API relies on running TypeScript |
| T189 | todo | Extensions can show notifications, footer status text and persistent widgets around the editor. | tui.md:7, tui.md:188 | ca/suite/regressions/5943-session-start-notify | test covers notify only |
| T190 | todo | Extensions can replace the header, footer or editor and restore the default later. | tui.md:7, tui.md:46, tui.md:188 | ca/interactive-mode-paste, ca/interactive-mode-extension-dialogs | tests cover the editor only |
| T191 | todo | Extensions can render their own tool calls, tool results, messages and session entries. | tui.md:7, tui.md:180 | ca/tool-execution-component, ca/extension-keybinding-hints, ca/custom-message, ca/tool-renderer-examples | - |
| T192 | todo | Several open extension dialogs stack: answering the newest shows the earlier one again, and an aborted dialog is removed. | - | ca/interactive-mode-extension-dialogs | - |
| T193 | matched | A component renders an array of lines for a width, and unchanged arrays are reused without re-rendering. | tui.md:20, tui.md:180 | tui/container, tui/text, tui/tui-render, ca/themed-text | `components_tests "components: containers keep their lines until something in them changes"`, and the cases for text and drawing next to it, which are pi's own |
| T194 | different | A rendered line wider than the terminal is an error; Pi writes a crash dump and names the width problem. | tui.md:20 | tui/tui-render | No row can be wider: Blood's `tui` draws on a grid of cells and cuts what is past its edge, so there is nothing to report (CLONE-MAP) |
| T195 | todo | Styles and hyperlinks are reset after every rendered line. | tui.md:20 | tui/tui-render | - |
| T196 | todo | Render requests are coalesced, keyboard input renders at once, and expensive frames are spaced out. | tui.md:20 | tui/tui-render | - |
| T197 | matched | `Text` shows wrapped multi-line text with padding and an optional background. | tui.md:32 | tui/text, tui/wrap-ansi | `components_tests "components: text wraps, and is cut to one line"`, and padding and background in `what pi's own tests leave out` |
| T198 | matched | `TruncatedText` shows only the first line, cut and padded to the width. | tui.md:32 | tui/truncated-text | `components_tests "components: text wraps, and is cut to one line"` |
| T199 | matched | `Container`, `Box` and `Spacer` group, pad and space child components. | tui.md:32 | tui/container | `components_tests "components: containers keep their lines until something in them changes"`, and `Box` and `Spacer` in `what pi's own tests leave out` |
| T200 | todo | `VStack` and `HStack` split a fixed-height screen using basis, grow, shrink, minimum and maximum sizes, gaps and visibility. | tui.md:32 | tui/layout | fullscreen only |
| T201 | todo | `ScrollView` gives a bounded scrollable area that can follow the end and passes unused scroll to its parent. | tui.md:32 | tui/layout, tui/tui-alt-screen | fullscreen only |
| T202 | different | `Input` is a single-line field with horizontal scrolling, placeholder, kill ring and undo. | tui.md:32 | tui/input | `components_tests "components: the input edits one line"`. Chinese, Japanese and Thai words need a dictionary, so Ctrl+W and Alt+D take one character of them at a time |
| T203 | matched | `SelectList` is a filterable list with aligned descriptions and paging. | tui.md:32 | tui/select-list, ca/extension-selector | `components_tests "components: lists of choices and of settings"`, and filtering in `what pi's own tests leave out` |
| T204 | matched | `SettingsList` cycles values or opens submenus with Enter or Space, and filters by typing. | tui.md:32 | tui/settings-list | `components_tests "components: lists of choices and of settings"`, and submenus in `what pi's own tests leave out`. Space edits the query once a search is active |
| T205 | matched | `Loader` shows an animated spinner; `CancellableLoader` adds Escape and an abort signal. | tui.md:32, tui.md:188 | - | `components_tests "components: what pi's own tests leave out"`, on pi's own component. Pi has no test for it |
| T206 | todo | `MouseRegion` adds click behaviour to any component. | tui.md:32 | tui/tui-alt-screen | - |
| T207 | matched | `matchesKey()` and `Key` recognise legacy, xterm modifyOtherKeys and Kitty key sequences. | tui.md:46 | tui/keys | `components_tests "components: keys are told apart in every way terminals send them"` |
| T208 | todo | A focused component marks its text cursor so the terminal cursor and IME window land there; `renderFakeCursor()` draws it in reverse video. | tui.md:46 | tui/tui-render, ca/tree-selector | containers must pass focus to nested inputs |
| T209 | todo | A custom editor extends `CustomEditor` and keeps application shortcuts and agent controls. | tui.md:46, tui.md:188 | ca/custom-editor-keybindings | - |
| T210 | todo | Mouse handlers can mark an event handled, capture a drag, take focus or request a render. | tui.md:58 | tui/tui-alt-screen, tui/mouse-components, tui/container | fullscreen only |
| T211 | todo | `ctx.ui.custom()` gives one component control of the interactive area and resolves when it calls `done()`. | tui.md:66, tui.md:70 | ca/interactive-mode-status, ca/interactive-mode-extension-dialogs, ca/interactive-mode-paste | - |
| T212 | todo | A custom component can report Pi as waiting with `blocked: {kind, message}`, kind being question, permission or auth. | tui.md:70 | ca/interactive-mode-extension-dialogs | - |
| T213 | todo | `overlay: true` draws above existing content with size, anchor, offset, margin, percentage and responsive options. | tui.md:70 | tui/overlay-options, tui/overlay-short-content | README default: centred, at most 80 columns |
| T214 | todo | An overlay handle can hide, show, focus and unfocus; a focused overlay keeps input across renders. | tui.md:70 | tui/overlay-non-capturing, ca/interactive-mode-status | - |
| T215 | todo | Overlays can be shown without taking focus (`nonCapturing`), and focusing one brings it to the front. | - | tui/overlay-non-capturing | README: packages/tui/README.md Overlays |
| T216 | todo | Overlays cut wide characters and styles cleanly at their edges. | - | tui/regression-overlay-cjk-boundary, tui/tui-overlay-style-leak, tui/overlay-options, tui/tab-width | - |
| T217 | matched | `theme.fg()`, `theme.bg()` and `theme.style()` apply semantic tokens or concrete colors plus text attributes. | tui.md:152 | ca/theme-style | `serum/extension_themes_tests "an extension gets the colors that pi gives it"`. Pi's own `Theme` rejects wrong tokens |
| T218 | matched | `theme.colors`, `theme.appearance` and `mixColors()` give concrete colors for color math. | tui.md:152 | ca/theme-style, tui/colors | `serum/extension_themes_tests "an extension gets the colors that pi gives it"` |
| T219 | matched | Themed content rebuilds with the new colors after a theme change. | tui.md:152 | ca/themed-text, ca/assistant-message | `serum/extension_themes_tests "what was drawn before is drawn again in the new colors"` |
| T220 | todo | `PI_TUI_WRITE_LOG=<file>` captures the raw ANSI output stream. | tui.md:180 | - | Blood's `tui` writes to the terminal itself and lets nobody listen. Until it does, `script` records the same |
| T221 | different | Redraw debug logs can be written to the configured log directory. | - | tui/tui-render | serum/debug_log_tests "redraws are noted with their reason when PI_TUI_DEBUG_REDRAW is 1": the first one, and a new width or height (CLONE-MAP) |
| T222 | todo | Extensions may wrap methods of the TUI object and the wrappers survive a switch between regular and fullscreen. | - | ca/suite/regressions/7731-tui-method-wrapping | - |
| T223 | todo | Extensions can stack autocomplete providers over the built-in one and add trigger characters. | - | ca/interactive-mode-status, tui/editor | - |

## Editor

After the [six chat editor PRs](../../CHANGELOG.md#unreleased) merged, [CI on `cb66632`](https://github.com/sourceblender/serum/actions/runs/53174924176)
passed all 1,171 workspace tests, `blood check` and `blood lint`. The editor comparisons with
Pi 1.12.0 are in [the terminal harness](../../parity/reconcile_terminal.py).

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T224 | matched | Prompt history keeps the last 100 prompts, skips empty ones and moves repeats to the newest place. | - | tui/editor | `prompt_history_tests.blood` checks blanks, duplicate ordering and the 100-entry limit. `prompt_navigation_tests.blood` checks that only user messages seed history and live built-ins are skipped. `parity/reconcile_terminal.py` checks /resume, --continue and /model. |
| T225 | matched | Typing `\` then Enter inserts a new line, for terminals without Shift+Enter. | - | tui/editor | Backslash then Enter submits a multiline prompt and undo restores the text without the backslash in Pi and Serum PTYs in `parity/reconcile_terminal.py`. |
| T226 | matched | A paste of more than 10 lines or 1000 characters collapses to a marker like `[paste #1 +50 lines]` and is sent in full. | - | tui/editor | Thresholds, UTF-16 counts, literal labels and two-step newline undo before markers in `prompt_paste_tests.blood`. `parity/reconcile_terminal.py` checks labels and exact submitted text against Pi 1.12.0. |
| T227 | todo | Paste markers move, delete and undo as one unit, and their content survives an editor swap, a custom screen or restored queued messages. | - | tui/editor, ca/interactive-mode-paste, tui/word-navigation | `prompt_paste_tests.blood` and paired `parity/reconcile_terminal.py` cases cover movement, deletion, numbering, undo, history and yank. Extension editor swaps, custom screens and queued-message restoration still need integration under T190, T211 and T123. |
| T228 | matched | Undo groups consecutive typing by word and restores deletions, pastes and accepted completions; at most 1000 steps are kept. | - | tui/editor, tui/undo-stack | 1,000-step cap, spaces and multiline changes in `prompt_undo_tests.blood`. Paired PTYs cover clearing, paste, deletion and undo after Tab completion. |
| T229 | matched | Deleted text goes to a kill ring; consecutive deletions join into one entry. | - | tui/editor, tui/input | Repeated Ctrl+W restores all three words. A no-op Ctrl+W at the start keeps the chain for Alt+D and Ctrl+Y (boundary kill). Forward and backward line kills include newlines. Pi 1.12.0 and Serum PTYs in `parity/reconcile_terminal.py`, plus `prompt_kills_tests.blood`. |
| T230 | matched | Vertical movement remembers the column through shorter and wrapped lines. | - | tui/editor | Vertical arrow and page movement share wrapped rows. Short rows, resets and markers in `prompt_navigation_tests.blood` and five paired Pi PTYs in `parity/reconcile_terminal.py`. |
| T231 | matched | Editing, wrapping and word movement treat emoji, combining marks and CJK as whole characters and stop at CJK punctuation. | - | tui/editor, tui/input, tui/word-navigation | Mirrored Pi mixed-script word steps and grapheme wrap tests in `prompt_navigation_tests.blood`. Six paired PTYs cover arrows, deletion, word movement and wrapping. No dictionary splits inside a script run. |
| T232 | matched | Long prompts scroll inside the editor with indicators in the border. | - | tui/editor | `prompt_scroll_tests.blood` mirrors Pi centered and truncated borders, scrolling and shrinking. `parity/reconcile_terminal.py` checks both counts and the submitted draft in paired terminals. |
| T233 | matched | Bracketed paste arrives as one paste, even split across reads, without triggering autocomplete. | - | tui/stdin-buffer, tui/editor | `prompt_paste_tests.blood` exercises every chunk size. Paired Pi and Serum PTYs in `parity/reconcile_terminal.py` verify empty pastes, split terminators, no @ completion, one undo, paths and CSI-u. |
| T234 | matched | A prompt starting with `!` runs a bash command and `!!` runs it without adding it to the context. | windows.md:35 | ca/suite/regressions/9068-user-bash-fail-closed | Typed into Pi 1.12.0 and Serum in a real terminal; the model got the same. serum/chat_shell_tests. While an answer runs the chat has no prompt yet |
| T235 | todo | A prompt submitted during startup is kept: restored to the editor with a notice, or queued. | - | ca/interactive-mode-startup-input | - |
| T236 | todo | Double Escape in an empty editor opens `/tree`, `/fork` or nothing, by the `doubleEscapeAction` setting. | - | - | documented in settings.md; within 500 ms per source |

## Autocomplete

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T237 | todo | `@` starts a fuzzy file search that respects regex characters literally, includes hidden paths but not `.git`, follows symlinks and ranks directories first. | - | tui/autocomplete | needs `fd`; README: packages/tui/README.md CombinedAutocompleteProvider |
| T238 | matched | Accepting an `@` item inserts the plain path without `@`, quoting paths with spaces, and keeps searching inside a chosen directory. | - | tui/editor, tui/autocomplete | Paired PTYs in `parity/reconcile_terminal.py` check @two and a quoted filename. Directory continuation in `prompt_completion_tests.blood`. |
| T239 | matched | Tab completes file paths, including `./`, absolute, quoted and wrapped ones; a single match is applied at once. | - | tui/autocomplete, tui/editor | Paired PTYs check Enter after typed paths and Tab-completed folders. Unit tests check filtering after Tab. Absolute, quoted and wrapped paths in `completion_tests.blood` and `prompt_completion_tests.blood`. |
| T240 | matched | Autocomplete works after CJK punctuation and ignores email addresses. | - | tui/autocomplete, tui/editor | CJK punctuation and email cases in `completion_tests.blood`. Paired PTYs check file suggestions. |
| T241 | todo | Suggestions are debounced and an outdated lookup is aborted when typing continues. | - | tui/editor | - |
| T242 | matched | Fuzzy matching prefers exact, contiguous and word-start matches and accepts swapped letters and digits. | - | tui/fuzzy | `picker_rank_tests.blood`, `session_picker_tests.blood` and `completion_tests.blood`. Pi 1.12.0 returned the same command order for /skill and /codex52. Pasted queries and word starts use JavaScript whitespace, including nonbreaking spaces. |

## Pickers

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T243 | matched | Every searchable picker selects the best match when the query changes and keeps the selection when only the cursor moves. | - | ca/model-selector, ca/scoped-models-selector, ca/session-selector-selection, ca/oauth-selector, ca/config-selector, ca/settings-submenu, ca/suite/regressions/7209-model-selector-filter-resets-selection | `model_selector_tests.blood`, `session_picker_tests.blood` and `picker_rank_tests.blood` cover model, session, scoped model and editor settings searches. Paired terminals kept the highlighted scoped model on Left. `provider_picker_tests.blood` (#281) covers login and logout, including the eight-row page step. `config_screen_tests.blood` and paired terminals kept tool-b on Left and Home. `level_settings_tests.blood` covers the searchable submenu and Page Down. |
| T244 | matched | Selectors keep a check mark on the current value while another row is highlighted. | - | ca/model-selector, ca/thinking-selector, ca/settings-selector, ca/trust-selector | `model_selector_tests.blood` covers the current model check mark. Scoped model checks also stay on enabled rows while browsing. `checked_picker_tests.blood` and paired terminals kept medium marked on high and Trust marked on the parent row. `theme_menu_tests.blood` covers single and automatic themes. `level_settings_tests.blood` and paired terminals kept the model override on medium while browsing high. Clearing it restored low, the global default. A trusted project supplied high as the default and medium as the override. Saving left the project file unchanged. |
| T245 | matched | The model selector shows labels and differing names, ranks results, and has All and Scoped tabs. | - | ca/model-selector, ca/model-search, ca/suite/regressions/7209-model-selector-filter-resets-selection, ca/suite/regressions/3217-scoped-model-order | `model_selector_tests.blood`. Paired terminals showed the configured order and switched to All with Tab. Tests cover rank, labels, names and default markers. |
| T246 | matched | The model selector shows cached models at once, keeps the selection when the refresh lands, and lists catalogs that failed. | - | ca/model-selector, ca/model-catalog-refresh | `model_selector_tests.blood`. Paired terminals showed cached rows before a delayed provider returned and identified the failed provider. Tests cover selection across inserts and removal. |
| T247 | matched | The scoped-models screen shows unavailable enabled models so they can be removed. | - | ca/suite/regressions/6949-unavailable-scoped-model, ca/scoped-models-selector | `scope_missing_tests.blood`. Pi and Serum showed both missing IDs and saved just the second after Enter and remapped save. Selecting all available models clears the session scope while keeping missing IDs for saving. |
| T248 | matched | Session search supports plain fuzzy words, `"exact phrase"` and `re:<regex>`; an invalid regex returns nothing. | - | ca/session-selector-search | serum/session_picker_tests "the session search takes words, phrases and patterns" and "letters found in order score as in Pi" |
| T249 | matched | The session picker threads forked sessions under their parents and sorts threads by latest activity. | - | ca/session-selector-path-delete | serum/session_picker_tests "the session list threads forks and sorts threads by their latest activity" |
| T250 | todo | Resuming a session whose folder is gone offers to fork it into, or continue it from, the current folder. | - | ca/interactive-mode-resume-missing-cwd | - |
| T251 | matched | The tree screen starts at the nearest visible ancestor of the current point, searches by typing, and resets folds on search or filter change. | - | ca/tree-selector | - |
| T252 | todo | Navigating the tree to a user message puts its text back in the editor; navigation is refused during compaction and aborts an active response first. | - | ca/interactive-mode-tree-navigation, ca/agent-session-tree-navigation, ca/suite/regressions/9178-tree-during-compaction | Prompt restoration works. The picker is available between responses. |
| T253 | todo | The provider sign-in picker shows whether each provider is configured by stored key, environment, models.json or OAuth, with preferred partners first. | - | ca/oauth-selector | - |
| T254 | todo | Device-code sign-in opens the verification page and copies the code after confirmation, and still works by hand if both fail. | - | ca/login-dialog-device-code | needs a provider account |
| T255 | todo | Sign-in dialogs keep earlier answers and instructions visible when a later prompt appears. | - | ca/suite/regressions/5433-extension-oauth-prompt-input | - |
| T256 | todo | The Hugging Face search in `/llama` keeps the browsed model selected and accepts a typed owner/repository. | - | ca/llama-ui | - |
| T257 | todo | First-run setup asks for the analytics opt-in and can be cancelled with Escape. | - | ca/first-time-setup, ca/first-time-setup-fork | only with experimental features, default agent dir and no settings.json |

## Settings screen

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T258 | matched | `/settings` changes fullscreen exit output, scrollbar, copy on select and wheel lines. | - | ca/settings-selector, ca/settings-manager, ca/chat-viewport | `fullscreen_settings_tests.blood` covers live updates and failed saves. Paired Pi and Serum terminals persisted the same four settings, including cycling from 7 to 10 to auto and back through 1, 2, 3, 5 and 7. |
| T259 | todo | `/settings` cycles the share destination between auto, gist and radius. | - | ca/settings-selector | - |
| T260 | todo | `/settings` toggles individual notices: cache misses, cache warming, compaction costs and reasoning drops. | - | ca/settings-selector, ca/settings-manager | - |

## Rendering

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T261 | todo | Only changed rows are rewritten, and large updates are split without changing the output. | - | tui/tui-render, ca/edit-tool-no-full-redraw | README: updates are wrapped in synchronized output (CSI 2026) |
| T262 | todo | Content that shrinks or empties leaves no stale rows. | - | tui/tui-render, tui/tui-shrink | - |
| T263 | todo | A changed terminal width or height triggers a full redraw; in Termux height changes do not. | - | tui/tui-render | - |
| T264 | todo | Width measuring handles ANSI, tabs (3 columns), emoji, flags, CJK, Thai, Lao, Indic and Myanmar text. | tui.md:20 | tui/visible-width, tui/truncate-to-width, tui/tab-width, tui/regression-regional-indicator-width, tui/slice-graphemes | - |
| T265 | todo | Truncating and slicing keep styles, close links and never split a character. | tui.md:20 | tui/truncate-to-width, ca/truncate-to-width, tui/slice-graphemes, tui/regression-slice-by-column-ansi-order, ca/truncate-surrogates | - |
| T266 | todo | Wrapping keeps colors, backgrounds and OSC 8 links across line breaks. | tui.md:20 | tui/wrap-ansi | - |
| T267 | todo | Terminal size falls back to `COLUMNS` and `LINES`, and refreshing it after resume tolerates refused signals. | - | tui/terminal, tui/regression-sigwinch-kill-eacces | - |
| T268 | todo | Tool output is stripped of ANSI control sequences, including ones split across chunks. | - | ca/ansi-utils | - |

## Markdown

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T269 | matched | Replies render headings, emphasis, strikethrough (`~~` only), quotes, nested and task lists, code and dividers. | - | tui/markdown | `packages/markdown/draw_tests "Markdown looks as it does in pi"`, `chat_theme_tests "Markdown, prompts and tools are drawn in the colors of the theme"` |
| T270 | matched | Tables render with borders and alignment and wrap cells to fit the width. | - | tui/markdown | `packages/markdown/draw_tests "Markdown looks as it does in pi"` |
| T271 | matched | LaTeX math renders as Unicode, inline and display; unsupported or too-wide math stays as source. | - | tui/latex, tui/markdown | `packages/markdown/latex_tests "formulas look as they do in pi"`, `packages/markdown/draw_tests "Markdown looks as it does in pi"`. Currency and shell `$` are not treated as math |
| T272 | matched | Fenced code is syntax highlighted by language in theme colors, with common languages loaded at startup and the rest on demand. | - | ca/syntax-highlight, ca/code-highlighter, tui/markdown | `packages/highlight/highlight_tests "colors the samples of every language as highlight.js does"`, `chat_theme_tests "Markdown, prompts and tools are drawn in the colors of the theme"`. All languages are there from the start |
| T273 | todo | Mermaid blocks render as Unicode diagrams, also while streaming; unsupported or oversized ones stay as code with a warning. | - | ca/mermaid, ca/settings-manager | rendering mode is a setting, default streaming |
| T274 | todo | Links are clickable where the terminal supports it, otherwise the URL is printed; `showLinkUrls` prints it always. | - | tui/markdown, ca/paths | Done except for `showLinkUrls` and file paths, which resolve against the working folder in pi |
| T275 | matched | HTML comments are hidden and other HTML tags show as text. | - | tui/markdown | `packages/markdown/draw_tests "Markdown looks as it does in pi"` |
| T276 | matched | Emphasis and bare URLs next to CJK punctuation render correctly. | - | tui/markdown | `packages/markdown/draw_tests "Markdown looks as it does in pi"` |
| T277 | todo | Streaming Markdown re-renders only changed blocks and matches a fresh render at every step. | - | tui/markdown, ca/assistant-message | - |
| T278 | todo | Extensions can transform Markdown for user, assistant, custom, summary, skill and changelog text; a failing transformer is skipped. | - | ca/assistant-message, ca/user-message, ca/custom-message, ca/collapsible-message-components, ca/interactive-mode-extension-changelog | - |

## Transcript

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T279 | todo | Thinking shows inline or as one hidden label, and single runs can be collapsed. | - | ca/assistant-message | - |
| T280 | matched | User messages and assistant replies without tool calls carry OSC 133 zone markers for prompt jumping. | - | ca/assistant-message, ca/user-message, tui/tui-render, tui/tui-alt-screen | `transcript_prompts_tests.blood` mirrors Pi OSC 133 jumps. Internal row offsets mark visible user messages and replies without tool calls. |
| T281 | todo | `outputPad` sets 0 or 1 column of horizontal padding on all transcript blocks. | - | ca/output-pad, ca/assistant-message, ca/settings-manager | default 1 |
| T282 | todo | A reply cut off by the output limit shows a neutral truncation note. | - | ca/assistant-message | - |
| T283 | todo | Tool results are collapsed to a preview until expanded; tools without a renderer show arguments and text. | tui.md:180 | ca/tool-execution-component | Bash command and read, write, and edit paths appear on live and restored tool rows. Collapsing and other argument displays are pending. |
| T284 | todo | Tool calls render while their arguments are still streaming. | tui.md:180 | ca/tool-execution-component, ca/code-highlighter | - |
| T285 | todo | The bash tool shows live output, running time and final duration. | - | ca/tool-execution-component | - |
| T286 | todo | The read tool shows its line range, and reads of skills, AGENTS.md and Pi docs are compact. | - | ca/tool-execution-component, ca/read-line-range-display | - |
| T287 | todo | The edit tool previews the diff before the result, with changed words marked and no false highlight on indentation. | - | ca/edit-tool-no-full-redraw, ca/diff | - |
| T288 | todo | Codemode calls show the script, output, elapsed time and model-call cost. | - | ca/codemode-renderer | Serum shows script, calls, output and live/final time. Model cost remains. |
| T289 | matched | MCP tool calls keep their rendering even when the tool is no longer registered. | - | ca/suite/regressions/10285-mcp-tool-renderers | serum/mcp_rows_tests "mcp rows: a saved call has its server's name and its arguments, without the server"; the same session in pi 1.12.0 and Serum in a terminal |
| T290 | todo | Extensions can override a built-in tool's renderer and inherit the parts they leave out. | - | ca/tool-execution-component, ca/tool-renderer-examples | - |
| T291 | todo | User bash output shows a preview that expands, wraps to the width and names the cancel key; when run during a response it moves into the chat afterwards. | - | ca/bash-execution-width, ca/interactive-mode-status | preview is 20 lines per source |
| T292 | todo | Compaction and branch summaries appear in the transcript with an optional cost line. | - | ca/interactive-mode-compaction, ca/collapsible-message-components | - |
| T293 | todo | Notices tell when a provider dropped thinking or reasoning blocks. | - | ca/interactive-mode-assistant-diagnostics | can be switched off |
| T294 | different | Unexpected errors and crashes suggest `/bug` and name the extension at fault; retryable errors and cancellations do not. | - | ca/interactive-mode-bug-report-hint, ca/crash-log | serum/bug_report_tests, serum/crash_log_tests. Doesn't name an extension, as C134 |
| T295 | todo | Pi warns once when Anthropic subscription sign-in is used, unless the warning is off. | - | ca/interactive-mode-anthropic-warning | - |
| T296 | todo | Resumed or reloaded sessions redraw without duplicate or stale entries, and running tools stay live. | - | ca/suite/regressions/5943-session-start-notify, ca/suite/regressions/4167-thinking-toggle-pending-tool-render, ca/suite/regressions/startup-session-rebind-duplicate-subscription | - |

## Startup screen

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T297 | todo | Startup lists loaded context files, skills, prompts, extensions and themes compactly, expandable, with short unique names. | - | ca/interactive-mode-status | - |
| T298 | todo | `quietStartup` hides the header and listing, or with "header" only the listing; diagnostics still show. | - | ca/interactive-mode-status, ca/interactive-mode-model-scope | - |
| T299 | todo | The header shows the active model scope and the cycle key. | - | ca/interactive-mode-model-scope | - |
| T300 | matched | Startup warnings such as invalid settings appear inside the transcript. | - | ca/suite/regressions/7829-invalid-settings-warning, ca/settings-diagnostics | serum/startup_notes_tests "a warning is a row of the conversation once, and not again with the next session" |
| T301 | todo | After an update, new changelog entries for Pi and extension packages are shown once; first launch and resumed sessions skip them. | - | ca/interactive-mode-extension-changelog, ca/changelog | - |
| T302 | matched | Starting in a deleted folder prints an actionable error and exits 1. | - | ca/deleted-cwd | As W135: `main "a deleted working folder is noticed, and another error isn't taken for one"`, and every command tried in one |

## Footer and status

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T303 | matched | The footer shows the folder (home as `~`), git branch and session name, cut to the width. | - | ca/footer-width, ca/footer-data-provider | serum/footer_tests |
| T304 | todo | The git branch updates live, including reftable repositories and worktrees, and survives watcher errors. | windows.md:60 | ca/footer-data-provider | WSL polls extra under /mnt/<drive>; polling not seen in tests |
| T305 | matched | The footer shows token totals, cache hit rate, cost, context use, model and thinking level. | - | ca/footer-width | cost includes summaries and tool results. serum/footer_tests |
| T306 | todo | The footer marks subscription, pay-as-you-go or estimated billing, and the physical model behind a virtual model. | - | ca/footer-width | - |
| T307 | todo | Consecutive status messages replace each other instead of piling up. | - | ca/interactive-mode-status | - |
| T308 | todo | Working, compaction, summary and retry indicators show in the editor border or on their own row without moving the layout. | - | ca/status-indicator, ca/interactive-tui, ca/interactive-mode-compaction | - |
| T309 | matched | Terminal tab progress (OSC 9;4) can be shown while a turn runs. | - | tui/terminal | serum/program_status_tests "progress: shown while a turn or a summary runs, again each second, for who wants it", and run in a real terminal |
| T310 | matched | The terminal title is set with control characters removed. | - | tui/terminal | serum/program_status_tests "title: the session's name and the folder, without control characters", and run in a real terminal |
| T311 | todo | Notices report prompt cache misses with idle time or model switch as the likely cause. | - | ca/cache-stats | - |

## Images

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T312 | todo | Images render inline with the Kitty protocol or iTerm2 protocol, and as a text placeholder with a file link elsewhere. | terminal-setup.md:210, tui.md:32 | tui/terminal-image, tui/bug-regression-isimageline-startswith-bug | Kitty pictures and the line of text elsewhere: side by side with Pi 1.12.0 in `parity/reconcile_pictures.py`. iTerm2 gets its pictures when the chat is left. Not there yet: iTerm2 pictures in the conversation, which Pi has in regular mode (T141), and the file link. |
| T313 | matched | Images keep their proportions within the width and height limits. | - | tui/terminal-image | Side by side with Pi 1.12.0 in `parity/reconcile_pictures.py`; `terminal_pictures_tests.blood`. |
| T314 | matched | Non-PNG images are converted to PNG for Kitty terminals. | - | tui/terminal-image, ca/tool-execution-component, ca/image-processing | A JPEG in the result of a tool, side by side with Pi 1.12.0 in `parity/reconcile_pictures.py`; `chat_pictures_tests.blood`. An extension's own `Image` shows PNG only. |
| T315 | matched | In fullscreen, Kitty images are cropped at the view edge and reused while scrolling; iTerm2 shows a placeholder. | - | tui/tui-alt-screen, tui/layout | Side by side with Pi 1.12.0 in `parity/reconcile_pictures.py`: cut at both edges, sent once, and a line of text for iTerm2. |
| T316 | matched | Images under an overlay are hidden and drawn again when it closes. | - | tui/overlay-terminal-image, tui/tui-render | `/settings` over a picture, side by side with Pi 1.12.0 in `parity/reconcile_pictures.py`; `chat_pictures_tests.blood`. Serum's panels take the whole screen, so nothing is cut around them. |
| T317 | matched | Moved, changed or removed images are cleaned up without leftovers. | - | tui/tui-render, tui/tui-alt-screen | Scrolled away, after a resize and when leaving, side by side with Pi 1.12.0 in `parity/reconcile_pictures.py`; `chat_pictures_tests.blood`. |

## Clipboard

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T318 | todo | Copy uses the native clipboard, then command-line tools (pbcopy, wl-copy, xclip, xsel), and OSC 52 over SSH or without a display. | - | ca/clipboard, ca/clipboard-command, tui/native-platform | macOS, SSH and no clipboard program side by side with Pi 1.12.0 in `parity/reconcile_clipboard.py`; Serum asks `pbcopy` instead of a module in C. The Linux programs answer from a list in `clipboard_tests.blood`; not tried on Linux. |
| T319 | todo | Oversized OSC 52 copies are not sent, and an unverified copy on local Linux is reported as failed. | - | ca/clipboard | The size limit side by side with Pi 1.12.0 in `parity/reconcile_clipboard.py`. The failure on local Linux only in `clipboard_tests.blood`; not tried on Linux. |
| T320 | matched | Paste reads text, images and copied files; copied macOS files insert their original paths, shell-quoted in bash mode. | - | ca/clipboard-paste-file-paths, ca/clipboard-image, ca/clipboard | Text, pictures, files, files in a `!` command and paths with control characters side by side with Pi 1.12.0 on macOS in `parity/reconcile_clipboard.py`; also `clipboard_paste_tests.blood`. |
| T321 | matched | Pasted BMP images are converted to PNG. | - | ca/clipboard-image-bmp-conversion, ca/image-process | Side by side with Pi 1.12.0 on macOS in `parity/reconcile_clipboard.py`; `image/bmp` as Linux gives it in `clipboard_tests.blood`. |
| T322 | matched | A clipboard read error is shown and leaves the editor unchanged. | - | ca/clipboard-image-native-errors, ca/clipboard-paste-file-paths | A damaged picture side by side with Pi 1.12.0 in `parity/reconcile_clipboard.py`; `clipboard_paste_tests.blood`. |
| T323 | todo | On X11, large and slow clipboard transfers are bounded and time out without freezing Pi. | - | tui/native-clipboard-linux, tui/native-platform | Linux native helper written in C |
| T324 | todo | On WSL the clipboard goes through Windows (PowerShell or OSC 52) when no Linux display is available. | - | ca/clipboard, ca/clipboard-image | The code is there, with made-up answers in `clipboard_tests.blood`. Not tried on WSL. |
| T325 | todo | Native helpers are found both in an npm install and in a standalone binary. | - | tui/native-module-path | - |

## Terminal setup

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T326 | todo | Pi asks the terminal for the Kitty keyboard protocol and falls back to xterm modifyOtherKeys. | terminal-setup.md:22, terminal-setup.md:7, tmux.md:13, tmux.md:45 | tui/terminal, tui/keys, tui/stdin-buffer | Kitty needs no configuration |
| T327 | todo | In Apple Terminal, Return with Shift held counts as `Shift+Enter`, read from the local macOS modifier state. | terminal-setup.md:42 | tui/terminal | macOS native helper; not over SSH |
| T328 | todo | Ghostty: `Alt+Backspace` works once forwarded as ESC DEL; a `shift+enter=text:\n` mapping looks like `Ctrl+J`. | terminal-setup.md:48 | tui/editor, tui/keybindings | user configuration |
| T329 | todo | iTerm2 regular mode works without configuration; slow fullscreen trackpad scrolling is fixed by an iTerm2 setting. | terminal-setup.md:26, terminal-setup.md:30 | - | user configuration |
| T330 | todo | WezTerm: `Shift+Enter` works through xterm extended keys, or the Kitty protocol when enabled. | terminal-setup.md:70 | tui/keys | user configuration |
| T331 | todo | WezTerm and Alacritty on macOS: `Option+Enter` queues a follow-up once forwarded as `\x1b[13;3u`. | terminal-setup.md:81, terminal-setup.md:119 | - | user configuration |
| T332 | todo | `PI_HARDWARE_CURSOR=1` or `showHardwareCursor: true` shows the terminal cursor so IME windows follow it. | terminal-setup.md:108, terminal-setup.md:199 | tui/tui-render | test covers the option, not the variable |
| T333 | todo | VS Code 1.109.5+ works by default; older versions and Zed need `\x1b[13;2u` forwarded for `Shift+Enter`. | terminal-setup.md:132, terminal-setup.md:153 | - | user configuration |
| T334 | todo | On native Windows, Return with Shift held counts as `Shift+Enter`; not in WSL or over SSH. | terminal-setup.md:172 | tui/terminal | Windows only |
| T335 | todo | `Alt+Enter` can replace `Ctrl+Q` for follow-ups on Windows by forwarding it and rebinding `app.message.followUp`. | terminal-setup.md:187 | - | user configuration |
| T336 | todo | xfce4-terminal, Terminator and IntelliJ cannot report modified Enter; `Ctrl+J` still inserts a new line. | terminal-setup.md:193, terminal-setup.md:199 | tui/keybindings | terminal limits |
| T337 | todo | Shortcuts work on non-Latin keyboard layouts and on keypads. | - | tui/keys, tui/stdin-buffer | needs the Kitty protocol |
| T338 | todo | Split or delayed escape sequences and terminal replies are never typed as text. | - | tui/stdin-buffer, tui/tui-cell-size-input, tui/terminal-colors, tui/terminal | - |
| T339 | todo | A lone Escape is recognised after 10 ms, or 100 ms over SSH; `PI_TUI_ESC_TIMEOUT` changes it. | - | tui/terminal, tui/stdin-buffer | - |
| T340 | matched | Hyperlink, image and truecolor support is detected per terminal, including through tmux. | terminal-setup.md:210 | tui/terminal-image, ca/theme-detection | serum/terminal_abilities_tests has Pi's cases. Serum in a real terminal and in tmux with and without links, next to what Pi's code finds for the same variables. |
| T341 | matched | `PI_HYPERLINKS=1\|0\|auto` or `terminal.hyperlinks` overrides hyperlink detection. | terminal-setup.md:210 | tui/terminal-image, ca/settings-manager | serum/terminal_abilities_tests "abilities: the variables have the say over what is found out", "abilities: the settings have the say over the variables", and run in a real terminal. The setting wins over the variable |
| T342 | matched | `PI_IMAGE_PROTOCOL=kitty\|iterm2\|none\|auto` or `terminal.images` overrides image detection. | terminal-setup.md:210 | tui/terminal-image, ca/settings-manager | 12 combinations of both, side by side with Pi 1.12.0 in `parity/reconcile_pictures.py`; the setting wins. |
| T343 | matched | `PI_TRUE_COLOR=1\|0\|auto` or `terminal.trueColor` overrides truecolor detection. | terminal-setup.md:210 | tui/terminal-image, ca/settings-manager, ca/resource-loader-theme | serum/terminal_abilities_tests, serum/chat_theme_tests "with true color turned off, a theme only uses the terminal's 256 colors", themes/color_tests "a color finds the same one among 256 as in pi", and run in a real terminal. The setting wins over the variable |
| T344 | matched | Under GNU screen (`TERM` starts with `screen`) Pi uses 256 colors and no hyperlinks. | terminal-setup.md:210 | tui/terminal-image | serum/terminal_abilities_tests "abilities: GNU screen gets 256 colors and no links", and run with `TERM=screen-256color` |
| T345 | todo | Pi restores terminal modes on exit, even when the process exits without a clean stop. | terminal-setup.md:226 | tui/exit-restore, tui/tui-alt-screen | not after `kill -9`; docs give a reset sequence |
| T346 | todo | Losing the terminal or getting SIGTERM/SIGHUP runs session cleanup with a time limit; a lost terminal exits 129. | - | ca/suite/regressions/5080-signal-shutdown-extension-cleanup, ca/suite/regressions/5724-sigterm-signal-exit | - |

## Program status

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T347 | matched | Pi reports `working`, `blocked`, `done`, `error` and `idle` to the terminal with OSC 7501, with the session name, dialog title or first error line as message. | terminal-setup.md:250 | tui/program-status, ca/program-status-reporter, ca/startup-ui-program-status, ca/interactive-mode-extension-dialogs | serum/program_status_tests "status: …", and run in a real terminal. Questions before the chat starts are only told with `PI_PROGRAM_STATUS=1` |
| T348 | matched | Status is sent only after the terminal answers the support query; `PI_PROGRAM_STATUS=1` forces it and `0` turns it off. | terminal-setup.md:250 | tui/terminal, tui/program-status | serum/program_status_tests "status: it's told once the terminal answers, each one once, and taken back at the end", "status: a variable forces it or turns it off", and run in a real terminal |

## Program resume

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T349 | matched | When `OSC7577_TOKEN` is set, Pi tells the terminal the command that brings the session back. | terminal-setup.md:264 | tui/program-resume, ca/program-resume-reporter | serum/program_resume_tests "resume: the line is the one in the spec", and run in a real terminal |
| T350 | matched | The reported command holds the session ID or path, non-default folders, and the restriction and resource flags as typed. | terminal-setup.md:264 | ca/format-resume-command, ca/args | serum/program_resume_tests "resume: the command has the session and the flags, in the session's folder", "resume: flags for tools, resources and instructions are repeated as typed, and no others", and run in a real terminal. `--theme` and `--no-themes` are in the list for when Serum takes them (C100, C102) |
| T351 | matched | The command is updated on start, resume, fork and first message, and cleared for an empty session or on quit. | terminal-setup.md:264 | ca/program-resume-reporter | serum/program_resume_tests "resume: each command is told once, and taken back once", and run in a real terminal: a first message, `/resume`, an empty session, leaving, and a signal. The chat has no `/fork` yet, and `--fork` starts like any other session |
| T352 | matched | With flags typed, no command is reported for a session from another folder. | terminal-setup.md:264 | ca/format-resume-command | serum/program_resume_tests "resume: the command has the session and the flags, in the session's folder" |
| T353 | matched | `OSC7577_TOKEN` is removed from Pi's environment so child processes cannot use it. | terminal-setup.md:264 | tui/program-resume | serum/program_resume_tests "resume: the token is taken out of the environment", and run in a real terminal: neither an extension nor a command sees it |
| T354 | matched | Quitting prints a resume command for saved sessions, without the repeated flags; not when stopped by a signal. | terminal-setup.md:264 | ca/format-resume-command, ca/suite/regressions/5080-signal-shutdown-extension-cleanup | As C117: serum/terminal_resume "resume command: names the session by its ID, or by its file when that is elsewhere", and run in a real terminal: printed after `/quit` without the flags, not after SIGTERM |

## Tmux

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T355 | todo | In tmux 3.5+ with `extended-keys on` and `csi-u`, `Shift+Enter`, `Enter` and `Alt+Enter` are told apart. | tmux.md:5, tmux.md:13, tmux.md:35 | tui/keys | user configuration; restart the tmux server |
| T356 | todo | In tmux 3.2-3.4 with `extended-keys on`, Pi reads the xterm modifyOtherKeys format. | tmux.md:45 | tui/keys | user configuration |
| T357 | todo | Inside tmux, Zellij or screen, fullscreen asks only for button-motion mouse reports. | - | tui/tui-alt-screen | - |
| T358 | todo | tmux 3.6 can type text such as `c0c/0c0c/0c0c` into the editor at startup; the remedy is upgrading tmux. | tmux.md:57 | - | tmux bug |

## Termux

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T359 | todo | Pi installs on Android in Termux through npm (`nodejs`, `git`, `--ignore-scripts`) and runs with text input, file tools and shell. | termux.md:5, termux.md:11 | - | Android only; relies on Node |
| T360 | todo | Copy uses `termux-clipboard-set` and paste uses `termux-clipboard-get`, text only. | termux.md:58, termux.md:5 | ca/clipboard, ca/clipboard-image | The code is there, with made-up answers in `clipboard_tests.blood`. Not tried in Termux; needs the Termux:API app and package. |
| T361 | todo | A failed Termux copy names the Termux:API requirement. | termux.md:95 | ca/clipboard | The code is there, with made-up answers in `clipboard_tests.blood`. Not tried in Termux. |
| T362 | todo | Pi detects that it runs in Termux; Android instructions go in `~/.pi/agent/AGENTS.md`. | termux.md:77 | tui/tui-render, ca/clipboard | - |
| T363 | todo | After `termux-setup-storage`, Pi's tools can use shared storage under `/storage/emulated/0`. | termux.md:46, termux.md:104 | - | Android permission, not Pi code |

## Windows

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| T364 | todo | Native Windows runs the `bash` tool and `!` commands in Git Bash; WSL uses Linux Bash. | windows.md:7, windows.md:15 | ca/windows-shell-config | - |
| T365 | todo | Bash is looked up in order: `shellPath`, Git Bash in Program Files, Program Files (x86), the Git on `PATH`, then `bash.exe` on `PATH`. | windows.md:15 | ca/windows-shell-config, ca/shell-path-exists | Git on PATH needs Git 2.47+ |
| T366 | todo | When no Bash is found, Pi reports the locations it checked. | windows.md:15 | - | - |
| T367 | matched | `shellPath` selects a custom Bash executable, and a path that does not exist is rejected. | windows.md:66 | ca/shell-path-exists, ca/settings-manager | As C393: serum/tools/bash_tests, serum/settings_start_tests "commands get the shell and the first line of the file". `~` is expanded |
| T368 | todo | The optional `powershell` tool runs model commands with `-NoProfile -NonInteractive -ExecutionPolicy Bypass`. | windows.md:35 | ca/powershell-tool | native Windows only |
| T369 | todo | PowerShell is looked up as `pwsh.exe` on `PATH`, PowerShell 7 in Program Files, `powershell.exe` on `PATH`, then the System32 copy. | windows.md:35 | ca/powershell-config | - |
| T370 | todo | `defaultTools` with `["-bash", "+powershell"]` or a full list replaces `bash` with `powershell` for the model. | windows.md:35 | ca/settings-manager, ca/default-tools-setting | restart needed; `!` keeps using Bash |
| T371 | todo | `/mnt/<drive>` paths are converted on Windows; custom mount roots are not. | windows.md:60 | ca/paths | - |
| T372 | todo | The legacy WSL `bash.exe` launcher gets commands over stdin. | windows.md:60 | ca/windows-shell-config, ca/tools | - |
| T373 | todo | The found shell is remembered until it disappears, and Microsoft Store shell aliases are accepted. | - | ca/shell-config-cache, ca/shell-path-exists | - |
| T374 | matched | A command finishes when its shell exits even if background processes hold its output open. | - | ca/bash-close-hang-windows | As W35: serum/tools/bash_tests "background processes don't hold a finished command, unless they keep writing" |
| T375 | todo | Ctrl+Break shuts Pi down cleanly. | - | ca/suite/regressions/12133-sigbreak-shutdown | Windows only |
| T376 | todo | Windows Terminal is recommended; terminals on the old built-in conhost have known problems. | windows.md:80, windows.md:96 | - | terminal choice, not Pi code |
| T377 | todo | Known conhost problems: crash on leaving fullscreen or `Ctrl+G`, stray color text in the prompt, and a new row per keystroke in regular mode. | windows.md:100 | - | `--tui-mode regular` or fullscreen avoids some of them |
