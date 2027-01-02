# Tools and sessions

Owner: Aoi. Built-in tools, agent loop, sessions, compaction, skills, prompt files, extensions and codemode.

See [README.md](README.md) for how to read and update a row.

## Tool read

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W1 | different | The read tool takes `path` plus optional 1-indexed `offset` and `limit` lines and returns file text | - | ca/tools | `limit` must not be negative; pi slices with it. Serum: `offset and limit pick lines and say how to continue` |
| W2 | matched | Read output is cut from the head at 2000 lines or 50KB, whichever comes first, and ends with `[Showing lines A-B of N. Use offset=X to continue.]` | extensions.md:2482 | ca/tools | byte cuts add `(50.0KB limit)`. Serum: `tools/read_tests.blood`, and 3,000 random reads against pi |
| W3 | matched | When the caller's own `limit` stops the read early, the result ends with `[N more lines in file. Use offset=X to continue.]` | - | ca/tools | Serum: `offset and limit pick lines and say how to continue` |
| W4 | matched | If the first selected line alone is over 50KB, read returns no text but a notice with its size and a bash `sed \| head -c` command to use instead | - | ca/tools | Serum: `tools/read_tests.blood` |
| W5 | matched | An `offset` past the end fails with `Offset N is beyond end of file (T lines total)` | - | ca/tools | Serum: `tools/read_tests.blood` |
| W6 | matched | Read streams large text files with bounded memory instead of loading the whole file | - | ca/read-streaming | Serum: `tools/read_tests.blood`; a 200MB file reads in under 3MB |
| W7 | matched | Read detects jpg, png, gif, webp and bmp by file content, not extension, and returns the image as an attachment | - | ca/tools | bmp is converted to png. Serum: `tools/image_tests.blood`, `tools/read_tests.blood`, 40,000 file headers and 119 pictures against pi |
| W8 | matched | Read resizes images to the current model's inline limits (2000x2000 by default) unless `images.autoResize` is off | - | ca/image-resize-callers, ca/image-process, ca/image-processing, ca/tools, ca/image-resize-worker-teardown | serum/tools image_tests; serum/settings_start_tests "pictures are sent smaller, as they are, or not at all" |
| W9 | different | Read returns a text note instead of an image when the image cannot be processed | - | ca/tools, ca/image-process | Serum also leaves out some damaged files that pi sends on. Serum: `a damaged image is left out with a note` |
| W10 | different | With `images.blockImages` on, images are replaced before they reach the model | - | ca/block-images | serum/settings_start_tests "pictures are sent smaller, as they are, or not at all", "with pictures blocked, an extension can't send one either"; pi sends one that an extension puts into the finished request |
| W11 | todo | Aborting a read rejects it with `Operation aborted` | - | ca/read-streaming | from src/core/tools/read.ts |
| W12 | todo | The read call display shows the requested line range next to the path | - | ca/read-line-range-display | terminal rendering |

## Tool write

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W13 | matched | The write tool takes `path` and `content`, creates missing parent folders, overwrites any existing file and answers `Successfully wrote to PATH` | - | ca/tools | `write creates the file and its folders, and replaces what was there` |
| W14 | matched | Write uses the path exactly as given and never falls back to an alternative spelling of an existing file | - | ca/path-utils, ca/tools | `write never lands on a file with a similar name` |

## Tool edit

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W15 | matched | The edit tool takes `path` and an `edits` list of `oldText`/`newText` pairs and applies them all in one call | - | ca/tools | `edits all match the file as it was, and the rest keeps its bytes` |
| W16 | matched | Every edit is matched against the original file, not against the result of earlier edits in the same call | - | ca/tools | `edits all match the file as it was, and the rest keeps its bytes` |
| W17 | matched | Edit is all-or-nothing: if any edit fails, the file is left unchanged | - | ca/tools | `an edit that can't be made says why`; the file is written once, after every edit matched |
| W18 | matched | Edit fails with a specific message when `oldText` is missing from the file, occurs more than once, is empty, overlaps another edit, or changes nothing | - | ca/tools | `an edit that can't be made says why` |
| W19 | different | Edit fails with `Could not edit file: PATH` and the error code when the file is missing or not accessible | - | ca/tools, ca/edit-tool-diff-before-write | `a file that can't be edited is left alone, with the reason`; also refuses files that aren't UTF-8, see CLONE-MAP |
| W20 | matched | When no exact match exists, edit retries with fuzzy matching that ignores trailing whitespace, smart quotes, dash variants, Unicode spaces and compatibility forms | - | ca/tools | `text that is only nearly there is found, and only its lines change` |
| W21 | matched | Edit keeps a byte order mark and the file's CRLF or LF line endings | - | ca/tools | `edits all match the file as it was, and the rest keeps its bytes`; `the edit tool changes the file, keeps its byte order mark and reports the diff` |
| W22 | matched | Edit still accepts old call shapes: top-level `oldText`/`newText`, a single edit object, or `edits` as a JSON string | - | ca/edit-tool-legacy-input, ca/tools | `other shapes models send become a list of edits` |
| W23 | matched | A successful edit answers `Successfully replaced N block(s) in PATH.` and carries a display diff, a unified patch and the first changed line in details | - | ca/tools, ca/edit-diff-window | `the edit tool changes the file, keeps its byte order mark and reports the diff` |
| W24 | matched | The edit diff is computed before the file is written | - | ca/edit-tool-diff-before-write | the diff is made before the write in `edit_file` |
| W25 | todo | The edit display shows a diff preview while arguments stream and does not force a full screen redraw when the result arrives | - | ca/edit-tool-no-full-redraw, ca/tool-execution-component | terminal rendering |
| W26 | matched | Edit diffs show changed lines with limited surrounding context and stay correct in large files | - | ca/edit-diff-window, ca/diff | `the diff shows changes with four lines around them, and one mark for lines left out` |

## Tool bash

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W27 | matched | The bash tool runs `command` in the session folder and returns stdout and stderr combined in arrival order | - | ca/tools | `bash returns what a command printed, and how it ended` |
| W28 | matched | Bash has no default timeout; the optional `timeout` in seconds must be a finite number above 0 and at most 2147483.647 | - | ca/tools | upper limit is the JavaScript timer range; `bash says why it could not run a command` |
| W29 | different | Bash output is cut from the tail at 2000 lines or 50KB and the notice names a temp file with the full output | extensions.md:2482 | ca/tools | temp file name starts with `pi-bash`; `long output keeps its end for the model and all of it in a private file` |
| W30 | matched | If the full output cannot be saved, bash still returns the truncated output and says why saving failed | - | ca/output-file-failures | `output that can't be saved is still shown, with the reason` |
| W31 | matched | A command that prints nothing returns `(no output)` | - | ca/tools | `bash returns what a command printed, and how it ended` |
| W32 | matched | A non-zero exit returns an error result with the output and `Command exited with code N` | - | ca/tools | `bash returns what a command printed, and how it ended` |
| W33 | matched | A timeout kills the command and reports `Command timed out after N seconds` with the output so far | - | ca/tools, ca/suite/regressions/11613-bash-timeout-after-shell-exit | `a timeout kills everything the command started and keeps its output` |
| W34 | matched | If the shell exited but background processes kept output open until the timeout, bash reports the shell's exit as well as the timeout | - | ca/suite/regressions/11613-bash-timeout-after-shell-exit, ca/suite/regressions/11613-bash-shell-exit-time | `background processes don't hold a finished command, unless they keep writing` |
| W35 | matched | Bash returns shortly after the shell exits even if background children hold the output open, keeps output that arrives in that short wait and ignores anything later | - | ca/suite/regressions/5303-bash-output-truncation, ca/suite/regressions/5208-late-bash-output, ca/bash-close-hang-windows | bash-close-hang-windows runs on Windows only; `background processes don't hold a finished command, unless they keep writing` |
| W36 | matched | Aborting bash kills the whole process tree and reports `Command aborted` | - | ca/tools, ca/shell-kill-process-tree | `cancelling kills everything the command started, and nothing after it runs` |
| W37 | matched | A missing working folder fails with a clear error instead of a spawn error | - | ca/tools | `bash says why it could not run a command` |
| W38 | matched | Bash streams partial output while it runs, throttled so large output does not flood the interface | - | ca/tools | `partial results show the output so far, a few times a second` |
| W39 | matched | Bash decodes multi-byte characters correctly when they are split across output chunks | - | ca/tools, ca/suite/agent-session-bash-persistence | `bash returns what a command printed, and how it ended` |
| W40 | matched | A `commandPrefix` setting is prepended to every bash command | - | ca/tools | serum/settings_start_tests "commands get the shell and the first line of the file"; serum/tools bash_tests |
| W41 | matched | Bash finds the shell from the `shellPath` setting, then the platform default, and reports a custom path that does not exist | - | ca/shell-path-exists, ca/shell-config-cache, ca/windows-shell-config | As C393 and T367: serum/tools/bash_tests "bash uses the shell and the prefix from the settings", with a path that isn't there. Git Bash on Windows is T365 |
| W42 | todo | On Windows, Pi kills process trees with `taskkill` and survives `taskkill` being missing | - | ca/suite/regressions/6596-taskkill-enoent | Windows only |
| W43 | todo | Commands started by the packaged Bun binary get the user's original environment back | - | ca/restore-sandbox-env | only for the Bun binary under a sandbox |
| W44 | different | Bash commands receive PI_SESSION_ID, PI_SESSION_FILE, PI_PROVIDER, PI_MODEL and PI_REASONING_LEVEL | extensions.md:2387 | ca/tools | `exposeSessionEnvironment: false` turns this off. Serum's are `SERUM_*`: `a command can see which session and model it's part of` |
| W45 | todo | Bash output is wrapped to the display width and shortened in the collapsed view | - | ca/bash-execution-width, ca/truncate-to-width | terminal rendering |
| W46 | matched | User `!` commands run through the same executor, which strips colour codes and keeps only the last 50KB of output with a temp file for the rest | - | ca/bash-executor-truncation | Pi 1.12.0 and Serum side by side. serum/tools/user_shell_tests, serum/rpc_bash_tests |
| W47 | matched | User `!` command results are saved in the session, and those run during a response are held until the turn can accept them | session-format.md:43 | ca/suite/agent-session-bash-persistence | Pi 1.12.0 and Serum side by side: over RPC in 29 conversations, also during an answer, and with `!` and `!!` in a real terminal. serum/rpc_bash_tests, serum/chat_shell_tests |

## Tool powershell

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W48 | todo | The powershell tool has the same parameters, truncation, timeout and error behaviour as bash | - | ca/powershell-tool | opt-in tool, mainly for Windows |
| W49 | todo | Powershell uses PowerShell 7 when found, otherwise Windows PowerShell, and bypasses the execution policy | - | ca/powershell-config, ca/powershell-tool | needs PowerShell installed |
| W50 | todo | Powershell commands run with UTF-8 output and report the exit code of native commands | - | ca/powershell-tool | Windows PowerShell 5.1 needs an exit-code suffix |

## Tool grep

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W51 | matched | The grep tool takes `pattern` with optional `path`, `glob`, `ignoreCase`, `literal`, `context` and `limit` | - | ca/tools | runs ripgrep; not in the default set, `all_tools()` has it; `grep takes the pattern as text or as a regular expression, never as an option` |
| W52 | matched | Grep searches hidden files, respects .gitignore and ignores the user's ripgrep config | - | ca/tools | `grep looks in hidden files, leaves out ignored ones, and matches globs from the searched folder` |
| W53 | matched | Grep prints matches as `file:line: text` and context lines as `file-line- text` | - | ca/tools | `grep shows matches and the lines around them` |
| W54 | matched | Grep stops at 100 matches by default and tells the model to raise `limit` or refine the pattern | - | ca/tools | minimum limit is 1; `grep shows matches and the lines around them` |
| W55 | matched | Grep cuts lines longer than 500 characters and output larger than 50KB, and says so | extensions.md:2482 | ca/tools, ca/truncate-surrogates | `grep cuts long lines and long output, and counts what it left out` |
| W56 | matched | Grep answers `No matches found` when nothing matches and fails with `Path not found` for a missing path | - | ca/tools | `grep says why it can't search` |
| W57 | matched | Patterns that look like command flags are searched as text, not passed to ripgrep as options | - | ca/tools | `grep takes the pattern as text or as a regular expression, never as an option` |
| W58 | matched | Grep aborted before it starts never launches ripgrep | - | ca/grep-abort-before-spawn | `a cancelled grep doesn't start, or stops` |
| W59 | todo | Grep can use custom operations to read context lines from another file system | extensions.md:2420 | ca/grep-operations | SDK option |

## Tool find

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W60 | matched | The find tool takes a glob `pattern` with optional `path` and `limit` and returns paths relative to the search folder with `/` separators | - | ca/tools, ca/suite/regressions/6104-find-root-relativization | runs fd; not in the default set, `all_tools()` has it; `find matches names at any depth, and paths from the searched folder` |
| W61 | matched | Find marks folders with a trailing `/` and includes hidden files | - | ca/tools | `find matches names at any depth, and paths from the searched folder` |
| W62 | matched | Find respects .gitignore files only within their own folders and handles nested repositories | - | ca/suite/regressions/3303-find-nested-gitignore, ca/tools | `find leaves out what a .gitignore names, each in its own folder` |
| W63 | matched | Glob patterns containing a folder part match relative to the search folder, even when a parent folder's name also matches | - | ca/suite/regressions/3302-find-path-glob, ca/suite/regressions/12066-find-ancestor-glob | `find matches names at any depth, and paths from the searched folder` |
| W64 | matched | Find returns at most 1000 results by default and adds a notice only when more exist | - | ca/tools | minimum limit is 1; output also capped at 50KB; `find says when there is more` |
| W65 | matched | Find answers `No files found matching pattern` when nothing matches | - | ca/tools | `find matches names at any depth, and paths from the searched folder` |
| W66 | matched | Find aborted before it starts never launches fd | - | ca/find-abort-before-spawn | `a cancelled find or ls doesn't start` |
| W67 | todo | Pi uses fd and ripgrep from its own folder or the PATH, and otherwise downloads them on first use unless offline | - | ca/tools-manager | downloads from GitHub releases; per-platform assets; `grep` and `find` use `rg` and `fd` from the PATH so far |

## Tool ls

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W68 | matched | The ls tool lists a folder (default: the session folder) sorted case-insensitively, including dotfiles, with `/` after folders | - | ca/tools | `ls lists files and folders by name, dotfiles too` |
| W69 | matched | Ls returns at most 500 entries by default, is capped at 50KB, and says how to see more | - | ca/tools | `ls says when there is more` |
| W70 | matched | Ls answers `(empty directory)` for an empty folder and fails with `Path not found` or `Not a directory` | - | ca/tools | `ls says why there is nothing to list` |

## Tools common

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W71 | matched | Without other settings the model gets read, bash, edit and write; grep, find, ls, powershell, codemode and tool_search must be named to become active | - | ca/default-tools-setting, ca/suite/agent-session-tool-orchestration, ca/sdk-skills | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py` |
| W72 | matched | Tool paths may be relative to the session folder, start with `~`, or be `file://` URLs | - | ca/path-utils | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. serum/tools paths_tests "a path is placed as written, except for ~ and file URLs" |
| W73 | matched | When a path does not exist, read, edit, grep, find and ls try macOS spellings (narrow no-break space before AM/PM, decomposed accents, curly apostrophe) | - | ca/path-utils, ca/tools | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. All five tools, three spellings. serum/tools paths_tests "every spelling is tried in pi's order, without repeats" |
| W74 | different | Writes and edits to the same file run one after another, even through symlinks, while different files run in parallel | extensions.md:2211 | ca/file-mutation-queue | `calls that change a file in common run in order, and others alongside them`; differences in CLONE-MAP; extension tools still to come |
| W75 | todo | A write or edit aborted mid-way keeps the file queue locked until the running operation finishes | - | ca/file-mutation-queue | - |
| W76 | matched | Truncated text never splits a Unicode character | extensions.md:2482 | ca/truncate-surrogates, ca/tools | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. serum/tools truncate_tests "truncate_line does not cut an emoji in half at the limit" |
| W77 | matched | Built-in tools ask the provider for strict schema-following arguments where supported | extensions.md:2251 | ca/builtin-tool-strict-mode | provider-dependent; `packages/serum/strict_tools_tests.blood`, and run beside pi 1.12.0 |
| W78 | matched | Active tools add one-line snippets and guidelines to the system prompt | extensions.md:2251 | ca/tool-system-prompt-contributions, ca/system-prompt | Serum: `the prompt and its changes are pi's`, and 3,000 random prompts against pi |
| W79 | matched | `--tools` limits both built-in and extension tools to the named ones | extensions.md:2387 | ca/suite/regressions/2835-tools-allowlist-filters-extension-tools | Serum: `extension_events_tests`, `the command line chooses among the tools of extensions as among Serum's own`, and the same runs side by side with pi 1.12.0 |
| W80 | matched | `--no-builtin-tools` turns off built-in tools but keeps extension tools | extensions.md:2387 | ca/suite/regressions/3592-no-builtin-tools-keeps-extension-tools | Serum: `extension_events_tests`, `the command line chooses among the tools of extensions as among Serum's own`, and the same runs side by side with pi 1.12.0 |
| W81 | matched | `--exclude-tools` removes named tools, including extension tools | - | ca/suite/regressions/5109-exclude-tools | Serum: `extension_events_tests`, `the command line chooses among the tools of extensions as among Serum's own`, and the same runs side by side with pi 1.12.0 |
| W82 | matched | Tool results may carry images; they are shown in terminals that support it and sent to the model | - | ca/tool-result-images, ca/suite/agent-session-tool-result-images, ca/tool-execution-component | Shown: side by side with Pi 1.12.0 in `parity/reconcile_pictures.py`. The request after it has the same picture as Pi's. |
| W83 | todo | Toggling thinking display while a tool is running keeps the pending tool and its output on screen | - | ca/suite/regressions/4167-thinking-toggle-pending-tool-render, ca/suite/regressions/8611-thinking-toggle-pending-bash-output | terminal rendering |

## Agent loop

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W84 | matched | The agent runs model turns and tool calls until a response has no tool calls | - | agent/agent-loop, agent/e2e, ca/test-harness | Pi 1.12.0 and Serum 0647003, `parity/reconcile_core.py`: a read followed by a final answer. |
| W85 | matched | Tool calls in one response run in parallel by default, and results are returned in the order the model asked for them | extensions.md:971 | agent/agent-loop, ca/nested-tool-calls, ca/suite/regressions/8935-parallel-preflight-abort | `agent/agent_loop_tests` "should emit tool_execution_end in completion order but persist tool results in source order" |
| W86 | matched | Tool execution can be set to sequential for the whole agent or for one tool | extensions.md:2251 | agent/agent-loop, ca/nested-tool-calls | `agent/agent_loop_tests` "should force sequential execution when a tool has executionMode=sequential", "answers every tool call of a sequential batch aborted mid-batch" |
| W87 | matched | Tool arguments are validated and coerced before execution, and failures go back to the model as error results | extensions.md:172 | agent/agent-loop | Pi 1.12.0 and Serum 0647003, `parity/reconcile_core.py`: invalid and coerced read arguments. |
| W88 | matched | Calling an unknown tool returns an error result instead of stopping the run | - | agent/agent-loop, ca/suite/agent-session-tool-orchestration | Pi 1.12.0 and Serum 0647003, `parity/reconcile_core.py`: unknown tool returns an error and the next turn runs. |
| W89 | matched | Tool calls in a response cut off by the output limit are not executed and return an error | - | agent/agent-loop | Pi 1.12.0 and Serum 0647003, `parity/reconcile_core.py`: a successful write creates a file, a length-stopped write does not, and the error goes back to the model. Tool-name quoting differs. |
| W90 | matched | A run ends after a tool batch only when every tool result in it asks to terminate | extensions.md:2251 | agent/agent-loop, ca/suite/regressions/5998-blocked-tool-terminate | `agent/agent_loop_tests` "should stop after a tool batch when every tool result sets terminate=true", "should continue after parallel tool calls when not all tool results terminate" |
| W91 | matched | Aborting stops the current response, marks it aborted, and settles running tools | - | agent/agent, agent/e2e, ca/agent-session-concurrent, ca/suite/regressions/8409-aborted-tool-auth-setup | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. The next prompt goes on from there. agent/agent_loop_tests "answers every tool call of a sequential batch aborted mid-batch" |
| W92 | matched | A second prompt while the agent is running is refused unless it is queued | - | agent/agent, ca/agent-session-concurrent | `agent/agent_tests` "should reject prompt while streaming"; over RPC as in C251 |
| W93 | todo | SDK users can drive an `Agent` with `prompt`, `continue`, `abort`, `waitForIdle` and `reset` | - | agent/agent, agent/e2e | packages/agent/README.md |
| W94 | matched | `continue` resumes from existing context without a new message and refuses an empty context or a final assistant message with nothing queued | - | agent/agent, agent/agent-loop, agent/e2e | packages/agent/README.md. `agent/agent_loop_tests` "agentLoopContinue should continue from existing context without emitting user message events" and the two that fail; `agent/agent_tests` "continue() should process queued follow-up messages after an assistant turn" |
| W95 | todo | Agent subscribers receive every event in order and are awaited before the run is considered settled | - | agent/agent | packages/agent/README.md |
| W96 | matched | `beforeToolCall` can block a call and `afterToolCall` can replace its result | - | agent/agent-loop | packages/agent/README.md. `agent/agent_loop_tests` "runToolCall validates, runs the hooks, and reports failures as error outcomes", "should allow afterToolCall to mark a tool batch as terminating" |
| W97 | matched | `finishTurn` can end the run or force another turn after each turn | - | agent/agent-loop | packages/agent/README.md. `agent/agent_loop_tests` "action:end skips queue polling and next-turn preparation", "makes exactly one context-only request when no natural request satisfies continuation" |
| W98 | todo | `transformContext` and `convertToLlm` rewrite the conversation just before each request without changing stored messages | - | agent/agent-loop | packages/agent/README.md |
| W99 | todo | Applications can add their own message types and decide how they are converted for the model | - | agent/agent-loop | TypeScript declaration merging; packages/agent/README.md |
| W100 | todo | Tool definitions infer their argument types from a TypeBox schema | - | agent/agent-tool-typebox | compile-time TypeScript feature |
| W101 | todo | `streamProxy` sends model requests through an application's own HTTP server and rebuilds the stream locally | - | agent/proxy | packages/agent/README.md |
| W102 | matched | `runToolCall` executes one tool call through the same validation and hooks as the loop | - | agent/agent-loop | packages/agent/README.md. `agent/agent_loop_tests` "runToolCall validates, runs the hooks, and reports failures as error outcomes" and the four after it |
| W103 | matched | Tool results record how long the tool ran | extensions.md:613 | agent/agent-loop | Pi 1.12.0 and Serum 0647003, `parity/reconcile_core.py`: successful read records durationMs. |
| W104 | todo | The agent sends session and client identity headers with requests when configured | - | agent/agent, ca/sdk-stream-options | packages/agent/README.md |
| W105 | matched | Changes to the active tools or system prompt mid-session are sent as system message updates instead of rewriting the start of the conversation | session-format.md:78 | ca/system-prompt-updates, ca/agent-session-dynamic-tools, agent/agent-loop | side by side with pi; `run_session_tests`, `tool_switch_tests` |
| W106 | matched | Closing a session while a tool runs saves the aborted turn before disconnecting | - | ca/suite/regressions/9124-runtime-dispose-tool-settlement | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. As C126 |
| W107 | matched | The first prompt combines piped stdin, `@file` contents and the first command-line message | - | ca/initial-message | As C52: serum/command_line_tests |
| W108 | matched | Print mode exits with an error code when the model fails or its answer was cut off | - | ca/print-mode | serum/run_tests "run: text mode preserves truncated output and exits nonzero"; an error as C183. Pi 1.12.0 exits with 0 after an answer that was cut off |
| W109 | matched | Warnings are reported once, not again after each session replacement | - | ca/agent-session-runtime-diagnostics | As C139: serum/startup_notes_tests |
| W110 | todo | Text typed before startup finishes is kept and sent as the first prompt | - | ca/interactive-mode-startup-input | interactive mode only |

## Queueing

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W111 | matched | Messages sent while the agent works can be queued as steering (delivered after the current tool calls) or follow-up (delivered when the agent would stop) | extensions.md:1651 | ca/suite/agent-session-queue, agent/agent, ca/agent-session-concurrent | Pi 1.12.0 and Serum side by side in 27 conversations: the model is asked the same in each. serum/queued_tests. Over RPC; the keys for it in the chat are C18 and C19 |
| W112 | matched | Steering and follow-up queues each deliver one message at a time by default, or all at once | - | agent/agent, ca/suite/agent-session-queue | "messages that wait go one by one, or all at once"; by `steeringMode` and `followUpMode` |
| W113 | matched | Queued messages can be listed and cleared, and clearing returns their text | - | ca/suite/agent-session-queue, agent/agent | As C206 and C257: serum/queued_tests "what waits in the queue goes into the run that is going on, and can be taken back" |
| W114 | matched | Queued messages keep their attached images | - | ca/agent-session-queued-images | Pi 1.12.0 and Serum side by side, also for the same text twice: serum/queued_tests, `RPC: a prompt can have images` |
| W115 | matched | A prompt template or skill command queued during a run is expanded; an extension command cannot be queued | - | ca/suite/agent-session-queue, ca/suite/agent-session-prompt | Pi 1.12.0 and Serum side by side over RPC. serum/rpc_beside_tests 'templates and skills are filled in, also in the queue', serum/queued_tests 'handled by an extension, and a command' |
| W116 | matched | A slash command that an extension queues as a follow-up is sent as plain text, not run | - | ca/suite/regressions/2023-queued-slash-command-followup | Pi 1.12.0 and Serum side by side over RPC: a command, a template and an unknown one. serum/queued_tests 'a command from an extension' |
| W117 | todo | Messages queued during automatic compaction are delivered after it | - | ca/agent-session-auto-compaction-queue, ca/suite/agent-session-compaction | - |
| W118 | todo | A prompt sent while manual compaction runs is rejected | - | ca/suite/regressions/7150-rpc-prompt-during-compaction, ca/suite/agent-session-prompt | - |

## Retry

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W119 | matched | Pi retries transient provider and network errors automatically, 3 times by default with growing delays from 2 seconds up to 60 | - | ca/agent-session-retry, ca/suite/agent-session-retry-events | `retry` settings are in the settings lane; `ai/retry_tests "retry: each wait is twice the last, up to a limit"`, `retries_tests "retry: it gives up after three, and says why"` |
| W120 | matched | Dropped connections, DNS failures, websocket connection limits and provider messages asking for a retry count as retryable | - | ca/suite/regressions/3317-network-connection-lost-retry, ca/suite/regressions/6904-dns-transport-retry, ca/suite/regressions/12124-websocket-connection-limit-retry, ca/suite/regressions/6019-explicit-provider-retry-message | `ai/retry_tests "retry: errors that may pass are worth another request"`, with pi's texts |
| W121 | matched | Aborting cancels a pending retry | - | ca/agent-session-retry, ca/suite/agent-session-retry-events | `retries_tests "retry: a signal ends the wait"` |
| W122 | matched | Retry settings from global and project files merge field by field | - | ca/suite/regressions/7572-provider-retry-settings-merge | serum/trust_tests "a project's settings go before the user's, all the way down" |
| W123 | matched | Failed attempts are left out of the retried request, together with tool results that depended on them | - | ca/suite/regressions/11227-recovery-omits-tool-results, ca/suite/agent-session-retry-events | `retries_tests "retry: a reply that broke off is asked for again, and the failed one isn't sent back"`, `shortening_tests "a cut off tool call in a resumed conversation goes, and so does its result"` |
| W124 | matched | An oversized request is treated as an overflow: Pi compacts and retries instead of repeating it | compaction.md:85 | ca/suite/regressions/request-size-overflow | `shortening_tests "a request with too many bytes is shortened too, and not sent again as it is"` |

## Usage

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W125 | matched | Session statistics count messages, tool calls, tokens and cost, including compaction and extension usage | sessions.md:5, session-format.md:113 | ca/agent-session-stats, ca/usage-totals, ca/suite/agent-session-extension-usage | As W137: sessions/session_tests "totals: sessions are counted as pi counts them", serum/usage_tests, serum/footer_tests |
| W126 | todo | Pi can keep the provider prompt cache warm while idle with small paid requests, recorded as usage | session-format.md:113 | ca/cache-warmer | provider-dependent; `cacheWarming` defaults to `idle` |

## Sessions

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W127 | matched | Every conversation is saved automatically unless Pi runs with `--no-session` | sessions.md:5 | ca/session-manager/file-operations, ca/sdk-session-manager | Pi 1.12.0 and Serum 0647003, `parity/reconcile_core.py`: automatic save and an ephemeral --no-session run. |
| W128 | matched | `--continue` reopens the most recent session of the current folder | sessions.md:5 | ca/session-manager/file-operations | Pi 1.12.0 and Serum 0647003, `parity/reconcile_core.py`: most recent session in same folder, with an older local session and a newer one in another folder. |
| W129 | matched | `--resume` and `/resume` open a picker of saved sessions | sessions.md:5 | ca/session-selector-search | serum/picker_mouse_tests "a resume search press inserts inside the query and activates the filtered session" and serum/session_picker_tests |
| W130 | todo | `/new` starts a fresh session | sessions.md:5 | ca/suite/agent-session-runtime | - |
| W131 | matched | `--session` opens a session by file path or ID, and `--fork` copies one into a new session in the current folder | sessions.md:5 | ca/session-manager/custom-session-id | Pi 1.12.0 and Serum 0647003, `parity/reconcile_core.py`: path and ID resume, and fork preserves the source file. |
| W132 | todo | A session keeps the folder it was started in; resuming or importing it works in that folder | sessions.md:5 | ca/session-cwd, ca/suite/agent-session-runtime | Resuming by path: `run_session_tests "a session opened by its path works in its own folder, and not at all when that is gone"`. There is no `/import` yet |
| W133 | todo | If a session's folder is gone, interactive mode offers to continue here, fork here or cancel | sessions.md:5 | ca/interactive-mode-resume-missing-cwd, ca/session-cwd | continuing does not save the new folder |
| W134 | matched | If a session's folder is gone in print or RPC mode, Pi exits with an error | sessions.md:5 | ca/session-cwd | `run_session_tests "a session opened by its path works in its own folder, and not at all when that is gone"`; RPC opens sessions the same way |
| W135 | matched | Starting Pi in a folder that has been deleted prints a clear error and exits with code 1 | - | ca/deleted-cwd | `main "a deleted working folder is noticed, and another error isn't taken for one"`, `main "in a deleted folder nothing starts but auth, and help and version don't either"`, and every command tried in one, `--help` and `--version` too |
| W136 | todo | `/name` and `--name` set the session's display name, with line breaks turned into spaces | sessions.md:5 | ca/startup-session-name, ca/session-manager/session-name, ca/suite/regressions/5996-session-name-newlines | - |
| W137 | matched | `/session` shows the file, ID, message counts, tokens and cost | sessions.md:5 | ca/agent-session-stats | serum/footer_tests; 40 sessions as in pi |
| W138 | matched | The session picker searches by words, quoted phrases and regular expressions | sessions.md:5 | ca/session-selector-search | serum/session_picker_tests "the session search takes words, phrases and patterns" |
| W139 | matched | The session picker can sort, show paths and show only named sessions | sessions.md:5 | ca/session-selector-search, ca/session-selector-path-delete | serum/session_picker_tests "the session list threads forks and sorts threads by their latest activity" and "the session list shows ages, folders, paths and only named sessions" |
| W140 | matched | Sessions can be renamed in the picker | sessions.md:5 | ca/session-selector-rename | serum/session_picker_tests "the session list goes to every folder, renames and deletes" |
| W141 | matched | Sessions can be deleted in the picker after confirmation, using the `trash` command when available | sessions.md:5, session-format.md:16 | ca/session-selector-path-delete | serum/session_picker_tests "the session list goes to every folder, renames and deletes" |
| W142 | todo | The picker keeps its selection as sessions load | - | ca/session-selector-selection | Sessions are read in one go, so the list waits for them |
| W143 | matched | The picker orders sessions by the last user or assistant message, not file modification time | - | ca/session-info-modified-timestamp | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. A newer file with an older conversation stays below |
| W144 | matched | On exit Pi prints the command that resumes the session | - | ca/format-resume-command | As C117: serum/terminal_resume. Flags are left out there, as in pi (T354) |
| W145 | different | `/export` writes the session as HTML or JSONL | sessions.md:72 | ca/export-jsonl-share, ca/export-html-system-messages | As C36: `serum/export_page_tests.blood`. It won't write over the open session's own file, which pi does |
| W146 | matched | HTML exports show system messages, skills, tool output with colours and links, and total cost | sessions.md:72 | ca/export-html-system-messages, ca/export-html-skill-block, ca/export-html-ansi-links, ca/export-html-whitespace, ca/export-html-cost, ca/export-html-cjk, ca/suite/regressions/10285-mcp-tool-renderers | `serum/export_page_tests.blood`, `serum/export_ansi_tests.blood`, as in C39 to C47 |
| W147 | matched | HTML exports escape session text and allow only safe link and image schemes | - | ca/export-html-xss, ca/export-html-embedded-scripts | `serum/export_page_tests.blood` "nothing that was said becomes part of the page", "only links with schemes that are fine stay links" |
| W148 | matched | HTML export handles very long sessions without running out of stack | - | ca/export-html-deep-tree | `serum/export_page_tests.blood` "a conversation deeper than the call stack" |
| W149 | todo | `/import` copies a JSONL session in and opens it | sessions.md:5 | ca/interactive-mode-import-command, ca/suite/agent-session-runtime | - |
| W150 | todo | `/share` uploads the session as a Radius artifact when logged in, otherwise as a private GitHub gist | sessions.md:72 | ca/session-share, ca/export-jsonl-share | needs an account; `sessionShareDestination` forces one |
| W151 | different | `/bug` builds a report with the transcript included, omitted or summarized, and uploads it or saves a zip | sessions.md:78 | ca/bug-report | serum/bug_report_tests. Only the zip file |
| W152 | matched | Bug reports redact credentials, URL passwords and secret query parameters | sessions.md:78 | ca/bug-report | As C136: serum/redaction_tests |
| W153 | matched | `/copy` works after an aborted or failed response by using the last one with text | - | ca/suite/regressions/12119-copy-after-abort-or-error | `reply_copy_tests` "copy skips empty interrupted replies and joins only assistant text", as in T18 |

## Session storage

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W154 | matched | Sessions are JSONL files under `~/.pi/agent/sessions/`, grouped in a folder named after the working folder | sessions.md:64, session-format.md:8 | ca/session-manager/file-operations | path separators and `:` become `-`. `sessions/file_tests.blood`; `run_session_tests "a run is saved, and --continue sends it back with the new prompt"` |
| W155 | matched | `--session-dir` wins over PI_CODING_AGENT_SESSION_DIR, which wins over the `sessionDir` setting | sessions.md:64 | ca/session-manager/file-operations | serum/settings_start_tests "conversations are kept where the file says" |
| W156 | matched | A custom session folder is flat, and listings still show only the current folder's sessions | sessions.md:64 | ca/session-manager/file-operations | `sessions/list_tests.blood` "a folder of one's own lists only this working folder's sessions"; `sessions/file_tests.blood` |
| W157 | matched | The session file is created when the first user message is saved, so a session with only setup entries leaves no file | - | ca/session-manager/file-operations | `sessions/file_tests.blood` "the file appears with the first message and only grows" |
| W158 | matched | Session IDs are UUIDs by default, or a caller-chosen valid ID with `--session-id` | session-format.md:8 | ca/session-manager/custom-session-id | `sessions/session_tests.blood` "chosen session IDs"; the flag is C75 |
| W159 | matched | `--session-id` reopens the session with exactly that ID in the current folder, or creates it when missing | session-format.md:8 | ca/session-id-readonly | an existing ID is rejected as a fork target. `run_session_tests "a session is opened by the start of its ID, and a fork leaves the first one alone"` |
| W160 | matched | Malformed lines are skipped when loading, and a last line without a newline is completed before appending | session-format.md:250 | ca/session-manager/file-operations | `loading skips damaged lines and closes an unfinished one` |
| W161 | matched | Opening a file that is not a Pi session fails without overwriting it | - | ca/session-manager/file-operations, ca/session-file-invalid | `an empty file becomes a session, and any other file that is not one is left alone` |
| W162 | matched | Very large session files load without hitting string size limits | - | ca/session-manager/file-operations | `a session file of a gigabyte opens` |
| W163 | matched | Session discovery follows symlinked session folders | - | ca/suite/regressions/7497-session-discovery-symlink | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. `--continue` and `--session` with an ID |
| W164 | todo | SDK users can keep a session in memory only | - | ca/session-manager/load-entries, ca/sdk-session-manager, ca/suite/regressions/8724-in-memory-fork-active-tool | The store does this. The fork during a tool call (W172) is pending |
| W165 | matched | SDK users can list sessions for one folder or for all folders | extensions.md:1428 | ca/session-manager/file-operations, ca/suite/regressions/7497-session-discovery-symlink | `SessionManager.list` and `listAll`. `list_sessions` and `list_all_sessions`; `the working folder's sessions come first, and an exact ID beats the start of one` |

## Session tree

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W166 | matched | `/tree` shows the session as a tree and moves to any earlier entry in the same file | sessions.md:36, session-format.md:209 | ca/tree-selector, ca/agent-session-tree-navigation, ca/session-manager/tree-traversal | As T13 and T251: sessions/session_tests "the tree has the current branch first, and each branch under where it starts", "going back starts a branch" |
| W167 | matched | Selecting a user message in `/tree` puts its text back in the editor; selecting anything else continues after it with an empty editor | sessions.md:36 | ca/agent-session-tree-navigation, ca/interactive-mode-tree-navigation | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. sessions/branches_tests "the user's own message is left too, and can be written again" |
| W168 | matched | Leaving a branch through `/tree` can add a summary of it, with optional custom instructions | sessions.md:36, compaction.md:169 | ca/agent-session-tree-navigation, ca/suite/regressions/12576-tree-summary-selected-user-message | serum/leaving_tests "a branch is summed up when the user goes back", "the user can say what a branch summary is about" |
| W169 | todo | `/fork` starts a new session from before an earlier user message | sessions.md:36 | ca/agent-session-branching, ca/suite/agent-session-runtime | works in memory with `--no-session` |
| W170 | todo | `/clone` copies the current branch into a new session | sessions.md:36 | ca/interactive-mode-clone-command, ca/suite/agent-session-runtime | reports when there is nothing to clone |
| W171 | matched | A forked or cloned session holds only the entries on its branch, keeps their labels and usage, and records its parent session | session-format.md:64, session-format.md:209 | ca/session-manager/tree-traversal, ca/session-manager/labels, ca/session-manager/custom-session-id | `splitting off a branch`, `a fork copies the whole history into the new folder` |
| W172 | matched | Forking during a tool call in an in-memory session does not carry the aborted turn over | - | ca/suite/regressions/8724-in-memory-fork-active-tool | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. A copy, over RPC |
| W173 | matched | Forking keeps the compacted context intact when the first kept entry was a label that the fork drops | - | ca/suite/regressions/8989-fork-compaction-label-boundary | `splitting off a branch` |
| W174 | matched | The tree view filters entries, searches, folds branches and shows labels with optional times | sessions.md:36, session-format.md:189 | ca/tree-selector | As T124 to T134: sessions/session_tests "the tree folds a branch and finds entries by their words", "labels" |
| W175 | todo | In interactive mode, choosing a tree entry while a response is streaming stops the response, then moves | - | ca/interactive-mode-tree-navigation | - |
| W176 | todo | The SDK call that moves in the tree is refused while a response is streaming | - | ca/suite/regressions/tree-during-streaming | - |
| W177 | todo | Tree navigation is refused while compaction runs, and prompts are refused while a branch summary runs | - | ca/suite/regressions/9178-tree-during-compaction, ca/suite/regressions/9154-prompt-during-tree-navigation | - |
| W178 | matched | Cancelling a branch summary or tree navigation leaves the session at its old position | - | ca/agent-session-tree-navigation, ca/suite/regressions/3688-tree-cancel-compacting | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. Escape during the summary, and in the tree |
| W179 | matched | Moving in the tree restores the branch's tools and thinking level | session-format.md:105 | ca/default-tools-setting, ca/suite/regressions/11451-thinking-level-after-tree-navigation | Serum: `switching tools: a conversation goes on with those of its branch, and --tools changes them`, `a level from another branch is noted`. As in pi the level itself stays, and is noted on the branch |
| W180 | matched | A session may have several roots, for example after navigating before the first message | session-format.md:209 | ca/session-manager/tree-traversal, ca/tree-selector | `going back starts a branch` |

## Session format

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W181 | matched | The first line is a `session` header with version, ID, timestamp, working folder and optional parent session | session-format.md:64 | ca/session-manager/custom-session-id, ca/session-manager/file-operations | `a fork copies the whole history into the new folder` |
| W182 | matched | Every other line is an entry with `type`, `id`, `parentId` and an ISO `timestamp` | session-format.md:49, session-format.md:62 | ca/session-manager/tree-traversal | `each entry follows the one before it`; IDs are 8 hex characters, message timestamps are milliseconds |
| W183 | matched | Version 1 and 2 session files are migrated to version 3 when loaded | session-format.md:22 | ca/session-manager/migration, ca/session-manager/load-entries | `an old session is brought up to date in its file` |
| W184 | matched | Message entries store system, user, assistant, tool result, bash execution, custom and summary messages | session-format.md:43, session-format.md:78 | ca/suite/agent-session-bash-persistence, ca/session-manager/tree-traversal | serum/run_session_tests "messages come back from their saved form as they were", "summaries, commands and extension messages reach the model in pi's words" |
| W185 | matched | System messages store the prompt in named sections; later ones patch single sections and list tools added or removed | session-format.md:78 | ca/system-prompt-updates, ca/suite/agent-session-compaction | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. serum/run_session_tests "the prompt goes out once, and later only what changed"; a null section in serum/jsonl_tests |
| W186 | matched | Model changes are saved as `model_change` entries and restored on resume | session-format.md:97 | ca/session-manager/tree-traversal, ca/session-manager/build-context, ca/suite/agent-session-runtime | `a resumed conversation keeps its model and level unless told otherwise` |
| W187 | matched | Thinking level changes are saved as `thinking_level_change` entries and restored on resume | session-format.md:105 | ca/session-manager/tree-traversal, ca/session-manager/build-context, ca/suite/regressions/11451-thinking-level-after-tree-navigation | `a resumed conversation keeps its model and level unless told otherwise` |
| W188 | todo | `usage` entries record paid requests that are not replies; they count in totals and are hidden from the tree | session-format.md:113 | ca/usage-totals, ca/suite/agent-session-extension-usage, ca/cache-warmer | `kind` is free text |
| W189 | matched | `compaction` entries store the summary, tokens before, first kept entry, system state, usage and details | session-format.md:123, compaction.md:140 | ca/session-manager/tree-traversal, ca/session-manager/build-context, ca/suite/agent-session-compaction | `a compaction carries the system prompt and tools`; pointing at itself keeps no earlier entries |
| W190 | matched | `context_edit` entries replace or omit an earlier entry's content for the model only, on that branch, and the latest edit wins | session-format.md:139 | ca/session-context-edit | `an edit changes what the model sees and nothing else` |
| W191 | matched | `branch_summary` entries store a summary of the abandoned branch and the entry it came from | session-format.md:149, compaction.md:206 | ca/session-manager/tree-traversal, ca/session-manager/build-context | `a summary of the branch that was left` |
| W192 | matched | `custom` entries store extension data that the model never sees | session-format.md:164 | ca/session-manager/save-entry, ca/session-manager/tree-traversal | `each entry follows the one before it` |
| W193 | matched | `custom_message` entries store extension messages the model sees; `display` controls whether the user sees them | session-format.md:176 | ca/compaction, ca/suite/agent-session-prompt | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. As C230. `details` is not sent to the model |
| W194 | matched | `label` entries bookmark another entry; an empty label clears it | session-format.md:189 | ca/session-manager/labels | `labels` |
| W195 | matched | `session_info` entries store the display name; the latest one wins | session-format.md:199 | ca/session-manager/session-name | `the name is the last one given` |
| W196 | matched | The model's context is built from the current leaf to the root, using only the latest compaction plus the entries it kept | session-format.md:224 | ca/session-manager/build-context, ca/compaction, ca/session-context-edit | `a summary replaces what came before the entries that were kept`, `each branch has its own context` |
| W197 | matched | Session files can be read line by line by outside tools, switching on the `type` field | session-format.md:250 | ca/session-manager/file-operations | `the file appears with the first message and only grows` |
| W198 | matched | Messages with missing or null content from old files or extensions are repaired on load | - | ca/suite/lax-message-content | serum/lax_content_tests "lax content: a session with broken messages goes on as in pi" |
| W199 | matched | Custom messages sent during tool calls are stored after the turn's tool results, never between a call and its result | - | ca/suite/regressions/8537-custom-message-tool-result-ordering | serum/extension_events_tests "extensions: each message they send arrives when pi delivers it" |

## Compaction

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W200 | different | Pi compacts automatically when context use exceeds the model's window minus `reserveTokens` (16384) | compaction.md:14, compaction.md:25, compaction.md:27, sessions.md:52 | ca/compaction, ca/suite/agent-session-compaction | an input limit below the window counts instead. Serum: `a conversation that is nearly full is shortened after the reply` |
| W201 | matched | Compaction keeps about the last 20000 tokens (`keepRecentTokens`) and replaces older messages with a summary | compaction.md:43 | ca/compaction | `the latest part of about the wanted size is kept`, and 30,000 random conversations against pi |
| W202 | matched | Pi checks the threshold before a prompt and between turns of a running task | compaction.md:27 | ca/suite/agent-session-compaction, ca/suite/regressions/pre-prompt-compaction-no-continue, ca/agent-session-auto-compaction-queue | no check after a terminating tool batch with an empty queue. Serum: `a conversation is shortened between two tool calls` |
| W203 | matched | `/compact [instructions]` compacts on demand, even when automatic compaction is off | sessions.md:52, compaction.md:27 | ca/agent-session-compaction, ca/suite/agent-session-compaction | `/compact sums up the conversation when the user says so` |
| W204 | todo | Running `/compact` during a response stops the response, saves it, then compacts | - | ca/suite/regressions/7253-manual-compact-during-response | - |
| W205 | matched | The footer shows how full the context window is | sessions.md:52 | ca/agent-session-stats | serum/footer_tests |
| W206 | matched | On context overflow Pi drops the failed response from context, compacts and retries once | compaction.md:85 | ca/suite/agent-session-compaction, ca/suite/agent-session-boundaries | `a request that was too long is made again with a shorter conversation`, `a request that stays too long is given up` |
| W207 | matched | A response cut off early by a nearly full window is also compacted and retried once | compaction.md:85 | ca/suite/agent-session-compaction, ca/suite/agent-session-boundaries | not when the model hit its own output limit. Serum: `a reply cut short for want of room is asked for again` |
| W208 | matched | If recovery compaction fails, the omissions stay and Pi does not retry | compaction.md:85 | ca/suite/agent-session-boundaries | `a refused request isn't made again when there is no summary` |
| W209 | matched | Cut points are user, assistant, bash and custom messages, never tool results | compaction.md:128 | ca/compaction | `a tool result stays with its call, and touched files are listed`, and 30,000 random conversations against pi |
| W210 | matched | If one turn is larger than the kept range, Pi splits it and summarizes the turn's start separately | compaction.md:100 | ca/compaction, ca/compaction-summary-reasoning | `the latest part of about the wanted size is kept`, and 6,000 random summaries against pi |
| W211 | matched | Compacting again passes the previous summary along and starts from the entries kept last time | compaction.md:43 | ca/compaction, ca/session-context-edit | `a second compaction goes on from the first` |
| W212 | matched | Summaries have fixed sections: goal, constraints, progress, decisions, next steps and critical context | compaction.md:234, compaction.md:241, compaction.md:244, compaction.md:247, compaction.md:248, compaction.md:251, compaction.md:254, compaction.md:257, compaction.md:260, compaction.md:263 | ca/compaction | prompt text; model output varies. Serum: 6,000 random summary requests against pi |
| W213 | matched | Summaries end with lists of files read and modified, carried across compactions and including nested tool calls | compaction.md:200, compaction.md:234 | ca/compaction-nested-calls | not carried from extension-written summaries. Serum: `a tool result stays with its call, and touched files are listed`, and 6,000 random summaries against pi |
| W214 | matched | For summarizing, the conversation is written as labelled text, thinking is left out and tool results are cut to 2000 characters | compaction.md:276 | ca/compaction-serialization | 6,000 random summary requests against pi |
| W215 | matched | A summary cut off by the output limit, or one that calls tools, is rejected and nothing is saved | - | ca/suite/regressions/7048-compaction-truncated-summary, ca/compaction-summary-reasoning, ca/branch-summarization | `without a summary the conversation stays as it was` |
| W216 | matched | Summary requests use the current thinking level on reasoning models and do not write the prompt cache | compaction.md:43 | ca/compaction-summary-reasoning | `messages: a one-off request isn't kept by the provider` |
| W217 | matched | Temporary failures while summarizing are retried under the normal retry settings | - | ca/suite/regressions/6647-compaction-retries-transient-stream-drop | `a summary is asked for again when the provider has a moment` |
| W218 | matched | Summaries use the same login and base URL as normal requests, including OAuth and ambient credentials | - | ca/suite/regressions/11520-sdk-summary-oauth-auth, ca/suite/regressions/6324-branch-summary-ambient-auth, ca/suite/regressions/6768-copilot-compaction-base-url | serum/summary_way_tests "a summary goes to the model in use, with its key, address, headers and limit", "a summary is asked for with the login of the provider's extension, renewed when it has to be" |
| W219 | matched | Escape cancels a running compaction, automatic or manual | - | ca/suite/regressions/9340-9777-auto-compaction-cancellation, ca/suite/agent-session-compaction, ca/interactive-mode-compaction | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. Both kinds |
| W220 | matched | Token use is taken from the last valid response and estimated for newer messages, ignoring zero, aborted or pre-compaction usage | compaction.md:27 | ca/compaction, ca/suite/regressions/8328-zero-usage-auto-compaction, ca/suite/agent-session-compaction | `the size is the last count and a guess for what came after it`, and 30,000 random conversations against pi |
| W221 | matched | A compaction can store its usage and cost, which count in session totals | session-format.md:123 | ca/suite/agent-session-compaction, ca/usage-totals | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. The entry and the totals are the same |
| W222 | matched | The chat keeps showing retained messages after a compaction and can show its cost | - | ca/interactive-mode-compaction, ca/collapsible-message-components | `serum/notices_tests.blood` checks retained messages and optional summary costs both live and after reopening. Summary content and expansion are tracked in T292. |
| W223 | different | `compaction.enabled`, `reserveTokens` and `keepRecentTokens` configure compaction; invalid values are reported | compaction.md:417 | ca/settings-manager-compaction | serum/settings_tests "every file means what it means to pi", "a long conversation is shortened when the file says"; a wrong value is named at the start and counts as left out |
| W224 | matched | `compaction.modelOverrides` sets the token values per exact `provider/model`, each field falling back separately | compaction.md:439 | ca/settings-manager-compaction, ca/suite/agent-session-compaction-model-overrides | serum/settings_tests "a long conversation is shortened when the file says", "every file means what it means to pi" |
| W225 | todo | SDK users can call the summary and conversation-to-text functions directly | compaction.md:293 | ca/compaction-summary-reasoning, ca/compaction-serialization | `generateSummary`, `serializeConversation`, `convertToLlm` |

## Branch summaries

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W226 | matched | Pi offers a branch summary when `/tree` moves to another branch | compaction.md:171 | ca/agent-session-tree-navigation | `branchSummary.skipPrompt` turns the question off. serum/terminal_tree "the tree asks about a summary, unless the settings say not to" |
| W227 | matched | The summary covers entries from the old position back to the common ancestor, newest first within the token budget | compaction.md:175 | ca/suite/regressions/12576-tree-summary-selected-user-message, ca/branch-summarization | `the latest part of a branch is summed up when not all of it fits`, and 5,960 random trees against pi |
| W228 | matched | A summarized branch also includes the selected user message, since it leaves the context | - | ca/suite/regressions/12576-tree-summary-selected-user-message | `the user's own message is left too, and can be written again`, and 5,960 random trees against pi |
| W229 | matched | Extensions can supply the branch summary and its usage | compaction.md:385 | ca/branch-summary-extensions | `extensions: they hear of every move, can stop it, and can write the summary`, compared with pi 1.12.0 |

## Skills

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W230 | matched | A skill is a folder with a `SKILL.md` that has `name` and `description` frontmatter | skills.md:9 | ca/skills | the folder name is used when `name` is missing. Serum: `a skill needs a description, and an odd name is only a warning`, and 6,000 random folder trees against pi |
| W231 | matched | Only skill names, descriptions and paths go into the system prompt; the model reads the file when needed | skills.md:41 | ca/skills, ca/system-prompt | the read or bash tool must be active. Serum: `the model is told of skills it can read, and not of hidden ones`, `a run tells the model of the user's skills, and a prompt file replaces its name`, and 6,000 random folder trees against pi |
| W232 | matched | `/skill:name [arguments]` loads a skill into the prompt with the arguments added as the request | skills.md:41 | ca/suite/agent-session-prompt | Serum: `/skill:name puts the skill in the prompt`, and 6,000 random folder trees against pi |
| W233 | matched | `disable-model-invocation: true` hides a skill from the model but keeps its command | skills.md:41, skills.md:67 | ca/skills | Serum: `/skill:name puts the skill in the prompt`, `the model is told of skills it can read, and not of hidden ones`, and 6,000 random folder trees against pi |
| W234 | matched | `enableSkillCommands: false` hides skill commands from suggestions only | skills.md:41 | - | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. In the chat the skill isn't suggested, and still runs when typed |
| W235 | matched | Pi finds skills in the user and trusted project skill folders, recursively, and in `.agents/skills` from the current folder up to the repository root | skills.md:57 | ca/skills, ca/resource-loader, ca/sdk-skills | also `~/.agents/skills`. serum.resources/resources_tests "skills come from the user's folders, and from the project's once it's trusted"; serum/trust_tests "a conversation has the project's files only with it" |
| W236 | different | Skill discovery skips dot folders, `node_modules` and ignored files, and stops at a folder's own `SKILL.md` | skills.md:57 | ca/skills, ca/resource-loader | from src/core/skills.ts. Serum: links that loop are followed once, and an escaped `\\!` in an ignore file is a name, as in git. `ignored, hidden and installed folders have no skills`, and 6,000 random folder trees against pi |
| W237 | matched | `--skill` and settings add skill paths, and `--no-skills` turns discovery off but keeps explicit paths | skills.md:57 | ca/skills, ca/resource-loader | `resources_tests`, `resources/found_tests`; the flags are C96 and C97 |
| W238 | matched | Skill names over 64 characters or with other than lowercase letters, digits and single hyphens cause a warning but still load | skills.md:67, skills.md:87 | ca/skills | descriptions over 1024 characters also warn. Serum: `a skill needs a description, and an odd name is only a warning`, and 6,000 random folder trees against pi |
| W239 | matched | A skill with no description or broken frontmatter is not loaded | skills.md:87 | ca/skills | Serum: `a skill needs a description, and an odd name is only a warning`, and 6,000 random folder trees against pi |
| W240 | matched | Unknown frontmatter fields, and `license`, `compatibility`, `metadata` and `allowed-tools`, are accepted without effect | skills.md:67 | ca/skills | Serum: `a skill needs a description, and an odd name is only a warning`, and 6,000 random folder trees against pi |
| W241 | matched | On a name collision the first skill wins with a warning; project beats user, and user beats package | skills.md:87 | ca/skills, ca/suite/regressions/2781-skill-collision-precedence | `resources_tests` "the first skill of a name wins, and the user's own comes before a named one", "what a trusted project brings goes before the user's of the same name", "packages bring skills and prompt files after all others, and settings choose among them" |
| W242 | matched | `/reload` picks up changed skills | skills.md:57 | ca/suite/regressions/2753-reload-stale-resource-settings | `session_commands_tests`; side by side with pi 1.12.0 |

## Prompt templates

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W243 | matched | A Markdown file in a prompts folder becomes a slash command named after the file | prompt-templates.md:7 | ca/prompt-templates, ca/resource-loader | only direct `.md` files, not subfolders. Serum: `a prompt file is a command with its arguments filled in`, and 6,000 random folder trees against pi |
| W244 | matched | The template's description comes from frontmatter or its first non-empty line | prompt-templates.md:7 | ca/prompt-templates | Serum: `a prompt file is a command with its arguments filled in`, and 6,000 random folder trees against pi |
| W245 | todo | `argument-hint` shows expected arguments in autocomplete | prompt-templates.md:7 | ca/prompt-templates | Read from the file, and not shown in the chat's menu yet |
| W246 | matched | `$1`, `$2` and so on insert single arguments; `$@` and `$ARGUMENTS` insert all | prompt-templates.md:27 | ca/prompt-templates | Serum: `placeholders take arguments, defaults and slices`, and 6,000 random folder trees against pi |
| W247 | matched | `${1:-default}` and `${@:-default}` give a fallback for missing or empty arguments | prompt-templates.md:27 | ca/prompt-templates | Serum: `placeholders take arguments, defaults and slices`, and 6,000 random folder trees against pi |
| W248 | matched | `${@:N}` and `${@:N:L}` insert a slice of the arguments | prompt-templates.md:27 | ca/prompt-templates | Serum: `placeholders take arguments, defaults and slices`, and 6,000 random folder trees against pi |
| W249 | matched | Inserted argument text is not expanded again | prompt-templates.md:27 | ca/prompt-templates | Serum: `placeholders take arguments, defaults and slices`, and 6,000 random folder trees against pi |
| W250 | matched | Arguments split on spaces with shell-like quotes; apostrophes inside words and unclosed quotes are plain text | prompt-templates.md:27 | ca/prompt-templates | Serum: `arguments split like a shell's, and a lone quote is text`, and 6,000 random folder trees against pi |
| W251 | matched | Extensions see the raw command before templates expand | prompt-templates.md:27 | ca/extensions-input-event, ca/suite/agent-session-prompt | Side by side with pi 1.12.0: the handler hears `/name args`, the model gets the file's text |
| W252 | matched | Templates load from user, trusted project, settings, package and `--prompt-template` paths | prompt-templates.md:53 | ca/prompt-templates, ca/resource-loader, ca/suite/regressions/2753-reload-stale-resource-settings | `resources_tests` "a prompt file is a command with its arguments filled in", "packages bring skills and prompt files after all others, and settings choose among them"; `resources/found_tests`; the flag is C98 |
| W253 | matched | A template with invalid frontmatter is reported and the others still load | prompt-templates.md:7 | ca/prompt-templates, ca/resource-loader | Serum: `a prompt file is a command with its arguments filled in`, and 6,000 random folder trees against pi |

## Resource loading

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W254 | matched | Project resources override user resources of the same name | - | ca/resource-loader | Skills and prompt files: `resources_tests "what a trusted project brings goes before the user's of the same name"`. Themes: `resources/themes_tests` |
| W255 | matched | Project skills, prompts, extensions and settings load only when the project is trusted | skills.md:57, prompt-templates.md:53, extensions.md:123 | ca/resource-loader, ca/project-trust-saved-decision | `trust_tests "a conversation has the project's files only with it"`; `talk_args_tests "extensions come from packages, settings and folders, and a project's only once it's trusted"` |
| W256 | matched | `/reload` rereads settings, skills, prompts, themes, extensions and context files | extensions.md:1514 | ca/suite/regressions/2753-reload-stale-resource-settings, ca/resource-loader, ca/suite/regressions/3616-settings-inmemory-reload | `session_commands_tests`; side by side with pi 1.12.0. Settings that only live in memory belong to pi's SDK |
| W257 | todo | Each resource records where it came from: user, project, package or temporary | extensions.md:1789 | ca/source-info, ca/resource-loader | `sourceInfo` is there, but every prompt and skill is `local` and `temporary` in it |
| W258 | matched | Broken resource fields in a package manifest are ignored while valid ones still load | - | ca/suite/regressions/7187-malformed-package-manifest, ca/resource-loader | `resources/found_tests`: pi's answers for manifests with wrong fields |
| W259 | matched | Frontmatter and settings files with a byte order mark or CRLF load normally | - | ca/suite/regressions/8337-utf8-bom-parsing, ca/frontmatter | `resources_tests "a skill needs a description, and an odd name is only a warning"`, `settings_save_tests`, and mcp.json, trust.json and auth.json tried with the built program |
| W260 | todo | SDK users can replace the resource loader or filter each resource kind | - | ca/resource-loader, ca/sdk-skills | - |
| W261 | todo | Themes load through the resource loader and are watched for changes | - | ca/resource-loader-theme | They load as in pi (`resources/themes_tests`), but aren't watched yet |

## Extension loading

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W262 | matched | Pi loads extensions from the user and trusted project `extensions` folders: single `.ts`/`.js` files, `index` files or a `package.json` with a `pi` field | extensions.md:123 | ca/extensions-discovery | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. The `package.json` of a folder, for the user and for a trusted project only. Files and `index` files: `resources/found_tests` |
| W263 | matched | `-e` loads an extension for one run, and settings add extension or package paths | extensions.md:123 | ca/extensions-discovery, ca/resource-loader | `talk_args_tests "extensions come from packages, settings and folders, and a project's only once it's trusted"` |
| W264 | matched | Built-in extensions such as codemode can be named as `builtin:<name>` in settings | extensions.md:123 | - | `built_ins_tests "settings turn them on and off as in pi"`, `built_ins_tests "a conversation has those that are on, and makes room for an extension's"` |
| W265 | matched | An extension reached through several paths or symlinks loads once | - | ca/extensions-discovery, ca/resource-loader | Serum: `talk_args_tests`, `extensions come from packages, settings and folders, and a project's only once it's trusted`, and side by side with pi 1.12.0 (named twice, and through a link) |
| W266 | matched | An extension is a file whose default export receives the `pi` API | extensions.md:68, extensions.md:186 | ca/extensions-discovery | Serum: `pi's hello.ts loads as it is, and its tool answers` |
| W267 | matched | TypeScript extensions run without a build step | extensions.md:68, extensions.md:155 | ca/extensions-discovery, ca/suite/regressions/9540-extension-loader-lazy, ca/suite/regressions/8237-node-sea-extension-loading | Sucrase in QuickJS, without Node. Serum: `pi's hello.ts loads as it is, and its tool answers` |
| W268 | todo | Extensions may be one file, a folder, or a package with its own dependencies | extensions.md:258 | ca/extensions-discovery, ca/suite/regressions/8092-extension-realpath-jiti | Files and folders work. A package's own dependencies can't be imported yet |
| W269 | todo | Extensions can import Pi's own packages and TypeBox without installing them, also under their old names | extensions.md:155 | ca/extensions-discovery, ca/suite/regressions/11156-pi-ai-models-virtual-module | `pi-agent-core` and some names of the others are missing. The old names and TypeBox work |
| W270 | matched | An async extension function is awaited before the session starts, so it can fetch model lists | extensions.md:215 | ca/agent-session-dynamic-provider, ca/extensions-discovery | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. Also for `--list-models` |
| W271 | todo | Timers and connections should start in `session_start` and stop in `session_shutdown`, because extension functions can run without a session | extensions.md:252 | - | advice; Pi does not enforce it |
| W272 | todo | Extension modules are cached for repeated loads in one folder until a reload, while the extension function runs again each time | - | ca/suite/regressions/extension-factory-cache | Serum runs the module again for each session |
| W273 | matched | An extension that fails to load is reported, its registrations are undone, and the others still load | extensions.md:3293 | ca/extensions-discovery, ca/suite/regressions/8423-extension-factory-failure | Serum: `one that can't load says why, and the others still do`. As in pi, the program then stops with code 1 |
| W274 | todo | SDK users can pass extension functions directly, with an optional display name | - | ca/suite/regressions/6260-inline-extension-naming | - |
| W275 | matched | Installed extension packages can show their changelog after an update | extensions.md:1826 | ca/interactive-mode-extension-changelog | As T301 |
| W276 | todo | The bundled example extensions load and work | extensions.md:3316 | ca/git-merge-and-resolve-extension, ca/input-transform-streaming-example, ca/plan-mode-extension, ca/plan-mode-utils, ca/subagent-extension, ca/suite/regressions/8261-subagent-project-trust, ca/jev-router-example, ca/tool-renderer-examples, ca/trigger-compact-extension, ca/compaction-extensions-example | examples are TypeScript |

## Extension events

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W277 | matched | Extensions subscribe to events across startup, prompts, turns, tools and shutdown in a fixed order | extensions.md:307, extensions.md:311 | ca/extensions-runner, ca/suite/print-mode-session-start-events | `request_events_tests.blood` "all of them come in the order that pi has" replays ten runs of `fixtures/every_event.ts` recorded from pi 1.12.0; 15 runs compared side by side, startup to shutdown, the same 700 lines |
| W278 | matched | Handlers run in load order, then registration order, and changes made during an event apply from the next one | extensions.md:412 | ca/extensions-runner | Serum: `each handler sees what the one before it changed, and one that throws is only reported` |
| W279 | matched | Each handler sees earlier handlers' changes, and an ordinary handler error is reported without stopping Pi | extensions.md:412, extensions.md:3293 | ca/extensions-runner, ca/extensions-input-event, ca/compaction-extensions | Serum: `each handler sees what the one before it changed, and one that throws is only reported` |
| W280 | matched | `project_trust` lets user extensions decide whether to trust a project; the first yes or no wins | extensions.md:427 | ca/extensions-runner, ca/resource-loader | Serum: `opening_tests`, `trust: an extension decides about a project before its own extensions load` and those after it. 37 projects side by side with pi 1.12.0 |
| W281 | matched | `resources_discover` lets an extension add skill, prompt and theme paths at startup and reload | extensions.md:446 | ca/resource-loader | Side by side with pi 1.12.0, at startup and after a reload (`session_commands_tests`) |
| W282 | matched | `mcp_servers_change` fires when registered MCP servers change | extensions.md:446 | - | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py` |
| W283 | matched | `session_start` fires with reason startup, reload, new, resume or fork, and the previous session file | extensions.md:469 | ca/agent-session-runtime-events, ca/suite/agent-session-runtime, ca/suite/regressions/10470-rpc-session-replacement-start-once, ca/suite/regressions/startup-session-rebind-duplicate-subscription | `session_commands_tests`, `rpc_sessions_tests`; the recorded runs cover all five reasons |
| W284 | matched | `session_info_changed` fires when the session name changes | extensions.md:469 | ca/suite/regressions/3686-session-name-event | Serum: `chat: an extension can keep a session open, and one that fails can't` and side by side with pi 1.12.0 |
| W285 | todo | `session_before_switch` can cancel `/new` and `/resume` | extensions.md:469 | ca/agent-session-runtime-events, ca/suite/agent-session-runtime | - |
| W286 | todo | `session_before_fork` can cancel `/fork` and `/clone` | extensions.md:469 | ca/agent-session-runtime-events, ca/suite/agent-session-runtime | - |
| W287 | matched | `session_before_compact` can cancel compaction or supply the summary | extensions.md:469, compaction.md:293, compaction.md:297 | ca/compaction-extensions, ca/compaction-extensions-example, ca/suite/agent-session-compaction | Side by side with pi 1.12.0. Serum: `extensions: one can write the summary, refuse it, or hear how it went` |
| W288 | matched | `session_compact` fires after compaction is saved, with reason manual, threshold or overflow | extensions.md:469 | ca/compaction-extensions, ca/suite/regressions/5217-compaction-reason | Side by side with pi 1.12.0. Serum: `extensions: one can write the summary, refuse it, or hear how it went` |
| W289 | matched | `session_compact_failed` fires when compaction fails or is cancelled | extensions.md:469, compaction.md:370 | ca/suite/agent-session-compaction | Side by side with pi 1.12.0. Serum: `extensions: one can write the summary, refuse it, or hear how it went` |
| W290 | matched | `session_before_tree` can cancel tree navigation or supply the branch summary and instructions | extensions.md:469, compaction.md:385 | ca/branch-summary-extensions, ca/suite/regressions/3688-tree-cancel-compacting | same test: twelve moves, compared with pi 1.12.0 |
| W291 | matched | `session_tree` fires after tree navigation | extensions.md:469 | ca/suite/regressions/9154-prompt-during-tree-navigation | same test |
| W292 | matched | `session_shutdown` fires before exit, reload or replacement, with the reason and target session file | extensions.md:469 | ca/print-mode, ca/agent-session-runtime-events, ca/suite/regressions/5080-signal-shutdown-extension-cleanup | `session_commands_tests`, `rpc_sessions_tests`; SIGTERM and SIGHUP side by side with pi 1.12.0 |
| W293 | matched | `before_agent_start` can add messages and replace the system prompt for the run | extensions.md:613 | ca/suite/agent-session-model-extension, ca/extensions-runner, ca/suite/agent-session-prompt | Side by side with pi 1.12.0. Serum: `extensions: what the model is told changes for one run, and the tools stay as they were set` |
| W294 | matched | `agent_start` and `agent_end` fire around each run | extensions.md:613 | ca/suite/agent-session-retry-events, ca/suite/agent-session-prompt | Serum: `every event comes in pi's order, and changes reach the tool and the model`, and side by side with pi 1.12.0 |
| W295 | matched | `agent_before_settle` can add entries and ask for one more turn before the agent goes idle | extensions.md:613 | ca/suite/agent-session-boundaries, ca/extensions-runner | Side by side with pi 1.12.0 in 78 runs and a replay of 38 recorded ones. Serum: `boundaries: extensions add to a conversation when a turn or the run ends, and ask for one more reply, as in pi`. |
| W296 | matched | `agent_settled` fires once when no retry, compaction or queued message is left | extensions.md:613 | ca/suite/regressions/6363-agent-settled-event, ca/suite/agent-session-boundaries | `request_events_tests.blood` "all of them come in the order that pi has" replays ten runs of `fixtures/every_event.ts` recorded from pi 1.12.0: after a retry, compaction and queued messages it comes once, with `aborted` set when the run was stopped |
| W297 | todo | `ui_prompt_start` and `ui_prompt_end` fire while Pi waits for the user in a dialog | extensions.md:613 | - | kinds: select, confirm, input, editor, custom |
| W298 | matched | `turn_start` and `turn_end` fire around each model response and its tools; `turn_end` can add entries and request another turn | extensions.md:613 | ca/suite/agent-session-boundaries | Side by side with pi 1.12.0 in 78 runs and a replay of 38 recorded ones. Serum: `boundaries: extensions add to a conversation when a turn or the run ends, and ask for one more reply, as in pi`. |
| W299 | matched | `message_start`, `message_update` and `message_end` follow each message; `message_end` can replace it with one of the same role | extensions.md:613 | ca/suite/agent-session-runtime, ca/suite/regressions/3982-message-end-cost-override, ca/suite/regressions/1717-2113-agent-session-event-settlement, ca/suite/agent-session-retry-events | `message_end_tests.blood`: nineteen runs recorded from pi 1.12.0 (replaced, changed in place, wrong role, thrown, null content, tool calls and results, retries, system and custom messages); the order is in `extension_events_tests.blood` |
| W300 | matched | `tool_execution_start`, `tool_execution_update` and `tool_execution_end` follow each tool, with its duration and the parent call of nested tools | extensions.md:613 | ca/suite/agent-session-tool-orchestration, ca/nested-tool-calls, ca/suite/agent-session-retry-events | `parentToolCallId` |
| W301 | matched | `context` can change the messages sent to the model, without seeing system messages | extensions.md:613 | ca/suite/agent-session-model-extension, ca/suite/regressions/9789-context-handler-system-messages | Serum: `every event comes in pi's order, and changes reach the tool and the model`, and side by side with pi 1.12.0 |
| W302 | matched | `context_with_system` can change the whole request transcript, including system messages | extensions.md:613 | ca/suite/regressions/9789-context-handler-system-messages | `request_events_tests.blood` "a handler has the last word on the transcript, system messages included": ten ways a handler can answer, as `fixtures/request_events.ts` had them in pi 1.12.0; a dropped first system message is reported and honoured |
| W303 | matched | `before_provider_headers` can add, change or remove request headers | extensions.md:613 | ca/extensions-runner, ca/sdk-stream-options | Serum: `one can see and change what is sent to the provider, and hear the answer`, `a header they set replaces ours, one they set to null goes, and a key stays hidden`, and side by side with pi 1.12.0; a null value removes a header |
| W304 | matched | `before_provider_request` can inspect or replace the request body | extensions.md:613 | - | Serum: `one can see and change what is sent to the provider, and hear the answer`, and side by side with pi 1.12.0; body format depends on the provider |
| W305 | matched | `after_provider_response` reports the status and headers of each HTTP response | extensions.md:613 | - | Serum: `one can see and change what is sent to the provider, and hear the answer`, and side by side with pi 1.12.0; not for websocket responses |
| W306 | matched | `provider_stream_event` passes raw provider stream events | extensions.md:613 | ca/sdk-stream-options, agent/agent | Serum: `one can see and change what is sent to the provider, and hear the answer`, and side by side with pi 1.12.0 |
| W307 | todo | `cache_warming_decision` can force or stop a cache-warming request; the last answer wins | extensions.md:613 | ca/cache-warmer | - |
| W308 | matched | `model_select` fires when the model is set or cycled | extensions.md:931 | ca/suite/agent-session-model-extension | Serum: `chat: extensions hear of a changed model and thinking level, and not of the same one`, and for `pi.setModel()` `extensions: they change the model and its level, and the next request goes by it`. Side by side with pi 1.12.0; not on session restore |
| W309 | matched | `thinking_level_select` fires when the thinking level changes | extensions.md:931 | - | Serum: `chat: extensions hear of a changed model and thinking level, and not of the same one` and side by side with pi 1.12.0 |
| W310 | matched | `tool_call` can change a tool's arguments, block it with a reason, or end the run | extensions.md:971 | ca/suite/agent-session-model-extension, ca/suite/regressions/5998-blocked-tool-terminate, ca/suite/regressions/1717-2113-agent-session-event-settlement | Serum: `every event comes in pi's order, and changes reach the tool and the model`, and side by side with pi 1.12.0. Serum: `pi's permission-gate.ts keeps the model's sudo from running` |
| W311 | matched | If a `tool_call` handler throws, the tool is blocked | extensions.md:971, extensions.md:3293 | - | Serum: `each handler sees what the one before it changed, and one that throws is only reported` |
| W312 | matched | `tool_result` can change a tool's content, details or error state, field by field | extensions.md:971 | ca/extensions-runner, ca/suite/agent-session-model-extension, ca/suite/agent-session-codemode | Serum: `each handler sees what the one before it changed, and one that throws is only reported` |
| W313 | matched | `user_bash` can run a user's `!` command elsewhere or supply its result | extensions.md:1076 | ca/extensions-runner, ca/suite/regressions/9068-user-bash-fail-closed | Pi 1.12.0 and Serum side by side in 29 conversations. serum/rpc_bash_tests. Over RPC; `!` in the chat is T234 |
| W314 | matched | If a `user_bash` handler throws or returns an invalid result, the command does not run | extensions.md:1076 | ca/suite/regressions/9068-user-bash-fail-closed, ca/extensions-runner | Pi 1.12.0 and Serum side by side in 29 conversations. serum/rpc_bash_tests. Over RPC; `!` in the chat is T234 |
| W315 | matched | `input` can pass on, rewrite or fully handle user input before commands and templates expand | extensions.md:1110 | ca/extensions-input-event, ca/suite/agent-session-model-extension, ca/input-transform-streaming-example | Side by side with pi 1.12.0, also with images. Serum: `extensions: what the user typed can be changed or dealt with before the model sees it`, `RPC: a prompt can have images` |

## Extension context

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W316 | matched | `ctx.ui` gives access to dialogs, status and editor functions | extensions.md:1167 | ca/extensions-runner | In the chat: `terminal_chat_tests "questions: the answer comes back as pi gives it"`, `"status: extensions keep texts at the bottom, by key, until they take them away"` and `"extras: the title, the prompt and the words while it works"`. Components and the prompt: `stage_tests` |
| W317 | matched | `ctx.mode` says whether Pi runs as `tui`, `rpc`, `json` or `print` | extensions.md:1171, extensions.md:3303 | ca/extensions-runner | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. `print`, `json` and `rpc`; `tui` in serum/opening_tests "trust: an extension can ask whoever is at the terminal" |
| W318 | todo | `ctx.hasUI` is true only in interactive and RPC mode | extensions.md:1175 | ca/extensions-runner | Serum: true in `serum chat`, `rpc` is missing |
| W319 | matched | `ctx.cwd` is the session's working folder | extensions.md:1179 | ca/tools | Serum: `each handler sees what the one before it changed, and one that throws is only reported` |
| W320 | matched | `ctx.isProjectTrusted()` reports the trust decision in effect | extensions.md:1197 | ca/extensions-runner, ca/project-trust-saved-decision | Serum: `opening_tests`, `trust: extensions hear what was decided`, and side by side with pi 1.12.0 |
| W321 | matched | `ctx.sessionManager` gives read-only access to entries, the branch, the leaf and the session file | extensions.md:1163, extensions.md:1203 | - | Serum: `history: extensions see what Serum shows them, and what they added themselves` and side by side with pi 1.12.0; `exports_tests` |
| W322 | matched | `ctx.modelRegistry` finds models, resolves their login, and makes text, classifier and image requests | extensions.md:1216 | ca/compaction-extensions-example | `extension_models_tests.blood`; `getProvider` and `isUsingOAuth` come with the logins of W363 |
| W323 | matched | `ctx.model`, `ctx.thinkingLevel` and `ctx.scopedModels` report the current model choices | extensions.md:1216 | ca/extensions-runner | Pi 1.12.0 and Serum with four choices of `--models`, the same; "they see the model, its level" in serum/stop_tests |
| W324 | matched | `ctx.signal` is the abort signal of the current run | extensions.md:1230 | ca/extensions-runner | Serum: `a tool hears that the run was stopped` |
| W325 | matched | `ctx.isIdle()`, `ctx.abort()` and `ctx.hasPendingMessages()` report and stop activity | extensions.md:1255 | ca/suite/regressions/6363-agent-settled-event, ca/suite/agent-session-boundaries, ca/suite/regressions/8935-parallel-preflight-abort | Pi 1.12.0 and Serum at every event, stopped at seven, and while it waits to try again; "they know whether a run goes on" in serum/stop_tests, and a compaction in extension_events_tests |
| W326 | matched | `ctx.shutdown()` asks Pi to exit once it is idle; it does nothing in print mode | extensions.md:1259 | ca/rpc-prompt-response-semantics | "an extension ends it" in serum/terminal_chat_tests, "RPC ends when an extension wants it" in rpc_tests; RPC run in Pi 1.12.0 and Serum, the same |
| W327 | matched | `ctx.getContextUsage()` returns used tokens and share of the window | extensions.md:1277 | ca/agent-session-stats, ca/trigger-compact-extension | side by side with pi 1.12.0, at every event of a run and after `--continue`; `exports_tests` |
| W328 | matched | `ctx.compact()` starts compaction with optional instructions and result callbacks | extensions.md:1288 | ca/trigger-compact-extension | Pi 1.12.0 and Serum over RPC in 14 cases; "they have the conversation summed up, and hear how it went" in serum/shorten_ask_tests |
| W329 | matched | `ctx.getSystemPrompt()` returns the current system prompt with earlier handlers' changes | extensions.md:1304 | ca/extensions-runner, ca/suite/regressions/6162-extension-active-tools-next-turn | side by side with pi 1.12.0, at every event of a run and after a command changed them; `shown_prompt_tests` |

## Extension command context

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W330 | matched | Command handlers get extra session controls that event handlers do not have | extensions.md:1320 | ca/extensions-runner | `session_commands_tests`, `rpc_sessions_tests` |
| W331 | matched | `ctx.getSystemPromptOptions()` returns the inputs used to build the system prompt | extensions.md:1324 | ca/suite/agent-session-model-extension | side by side with pi 1.12.0, at every event of a run and after a command changed them; `shown_prompt_tests` |
| W332 | matched | `ctx.waitForIdle()` waits until the agent is fully settled | extensions.md:1337 | ca/suite/regressions/6363-agent-settled-event | Pi 1.12.0 and Serum in 14 cases, `what they send is answered beside the command, which can wait for it`; differences in CLONE-MAP |
| W333 | matched | `ctx.newSession()` starts a new session, optionally with a parent and starting entries | extensions.md:1350 | ca/agent-session-runtime-events, ca/suite/print-mode-session-start-events, ca/suite/regressions/2860-replaced-session-context | `session_commands_tests` replays 21 runs recorded from pi 1.12.0; 28 more compared side by side |
| W334 | matched | `ctx.fork()` forks before or at an entry | extensions.md:1383 | ca/extensions-runner, ca/agent-session-runtime-events, ca/suite/regressions/2860-replaced-session-context | `session_commands_tests` replays 21 runs recorded from pi 1.12.0; 28 more compared side by side |
| W335 | matched | `ctx.navigateTree()` moves in the tree with optional summary, instructions and label | extensions.md:1409 | ca/suite/regressions/9154-prompt-during-tree-navigation, ca/agent-session-tree-navigation | Pi 1.12.0 and Serum over RPC in 12 cases; "a command goes elsewhere in the tree, and hears where it is" in serum/move_ask_tests |
| W336 | matched | `ctx.switchSession()` opens another session file | extensions.md:1428 | ca/agent-session-runtime-events, ca/suite/regressions/2860-replaced-session-context | `session_commands_tests` replays 21 runs recorded from pi 1.12.0; 28 more compared side by side |
| W337 | matched | `ctx.reload()` reloads extensions and resources | extensions.md:1514 | ca/agent-session-runtime-events, ca/suite/regressions/9221-reload-during-tool | `session_commands_tests`, `rpc_sessions_tests`; side by side with pi 1.12.0, one-shot and over RPC. Of two at once the second is refused |
| W338 | matched | After a session is replaced, the old `pi` and `ctx` throw; follow-up work belongs in `withSession` | extensions.md:1471 | ca/suite/regressions/2860-replaced-session-context | `stale` and `twice` in `session_commands_tests`, the same as in pi 1.12.0 |

## Extension api

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W339 | matched | `pi.on()` subscribes to an event and returns a function that unsubscribes | extensions.md:1567, extensions.md:1569 | ca/extensions-runner | "heard once" in Pi 1.12.0 and in serum/stop_tests |
| W340 | matched | `pi.registerTool()` adds a tool at load time or later, active from the next request | extensions.md:1582 | ca/agent-session-dynamic-tools, ca/extensions-runner | Serum: `serum/late_tools_tests.blood`; 23 conversations compared with pi 1.12.0, and its `dynamic-tools.ts` runs unchanged |
| W341 | matched | `pi.sendMessage()` adds a custom message now, as steering, as follow-up or with the next prompt, and can start a turn | extensions.md:1627 | ca/suite/agent-session-queue, ca/suite/agent-session-prompt, ca/suite/agent-session-boundaries | Serum: `extensions: each message they send arrives when pi delivers it`, `extensions: messages that a command sends are answered in one run`, and seven cases side by side with pi 1.12.0 |
| W342 | different | `pi.sendUserMessage()` sends text or images as the user; while streaming it needs a queue mode | extensions.md:1651 | ca/suite/agent-session-prompt, ca/suite/agent-session-queue | Text, images and queue modes as in Pi 1.12.0: serum/queued_tests. Different: it works in a command or a run, not from a timer, and not with `expandPromptTemplates` during a run |
| W343 | matched | `pi.appendEntry()` saves extension data in the session | extensions.md:1683 | ca/suite/print-mode-session-start-events, ca/session-manager/save-entry | Serum: `extensions: what they note is in the conversation where pi has it` and side by side with pi 1.12.0 |
| W344 | matched | `pi.appendUsage()` adds an outside cost to the session totals | extensions.md:1701 | ca/suite/agent-session-extension-usage | Serum: `serum/usage_tests`, `sessions/totals_tests`; 250 sessions counted as pi 1.12.0 does |
| W345 | matched | `pi.setSessionName()` names the session | extensions.md:1718 | ca/suite/regressions/3686-session-name-event, ca/suite/regressions/5996-session-name-newlines | Side by side with pi 1.12.0 |
| W346 | matched | `pi.getSessionName()` returns the session name | extensions.md:1726 | ca/session-manager/session-name | Serum: `history: extensions see what Serum shows them, and what they added themselves` and side by side with pi 1.12.0 |
| W347 | matched | `pi.setLabel()` sets or clears an entry's label | extensions.md:1737 | ca/session-manager/labels | Side by side with pi 1.12.0 |
| W348 | todo | `pi.registerCommand()` adds a slash command with optional argument completion | extensions.md:1754 | ca/extensions-discovery, ca/extensions-runner | Serum: `commands: the last of one extension counts, and those of two are numbered` and side by side with pi 1.12.0. `getArgumentCompletions` waits for `serum chat` |
| W349 | matched | Extension commands with the same name all stay available with a number suffix such as `:1` | extensions.md:1754 | ca/extensions-runner, ca/resource-loader | Serum: `commands: the last of one extension counts, and those of two are numbered` |
| W350 | different | `pi.getCommands()` lists extension commands, templates and skills with their source | extensions.md:1789 | - | Serum: `commands: the last of one extension counts, and those of two are numbered`. For prompts and skills, `sourceInfo` always says `local` and `temporary` |
| W351 | todo | `pi.registerMessageRenderer()` draws custom messages in the chat | extensions.md:1822, extensions.md:3209 | ca/extensions-runner, ca/custom-message | Extensions can register one (`drawing_tests`), but the chat shows the plain text and doesn't ask it yet |
| W352 | todo | `pi.registerMarkdownTransformer()` rewrites Markdown for display only, by message type | extensions.md:1826 | ca/extensions-runner, ca/assistant-message, ca/user-message, ca/collapsible-message-components, ca/custom-message | stored messages stay unchanged |
| W353 | todo | `pi.registerEntryRenderer()` draws custom session entries in the chat | extensions.md:1862, extensions.md:3209 | ca/extensions-runner, ca/extensions-discovery | Extensions can register one (`drawing_tests`), but the chat doesn't show these entries yet |
| W354 | todo | `pi.registerShortcut()` adds a keyboard shortcut; reserved keys are refused and other conflicts warn | extensions.md:1882 | ca/extensions-runner, ca/extensions-discovery | terminal only |
| W355 | matched | `pi.registerFlag()` adds a boolean or text command-line flag with a default | extensions.md:1895 | ca/extensions-runner, ca/extensions-discovery | extensions/extensions_tests "an option gets its value, and the options go with their extension", serum/opening_tests. The second of two with one name doesn't load |
| W356 | different | `pi.exec()` runs a program with timeout, abort, folder and an output cap of 256 MiB | extensions.md:1914 | ca/exec, ca/exec-runtime-limit, ca/exec-utf8-chunks | Serum keeps 32 MiB at most, because the output has to fit into the extensions' memory. The rest is as pi: `exec: runs a program as pi does, and says how it ended`, and side by side with pi 1.12.0 |
| W357 | matched | `pi.getActiveTools()` and `pi.getAllTools()` list tools with their exposure and source | extensions.md:1925 | ca/agent-session-dynamic-tools, ca/suite/agent-session-tool-orchestration | Serum: `serum/tool_switch_tests.blood`; thirteen conversations compared with pi 1.12.0. `powershell` isn't there yet (T370) |
| W358 | matched | `pi.setActiveTools()` changes the active tools from the next request, ignoring unknown names | extensions.md:1925 | ca/suite/regressions/6162-extension-active-tools-next-turn, ca/system-prompt-updates | Serum: `serum/tool_switch_tests.blood`; thirteen conversations compared with pi 1.12.0 |
| W359 | matched | `pi.registerPendingNamespace()` announces tools that are still connecting, and `getPendingNamespaces()` lists them | extensions.md:1957 | ca/suite/agent-session-codemode, ca/suite/agent-session-mcp | scripts wait up to a minute |
| W360 | matched | `pi.setModel()` switches the session's model and returns false without a login | extensions.md:1971 | ca/suite/agent-session-model-extension, ca/suite/agent-session-prompt | Serum: `extensions: they change the model and its level, and the next request goes by it`. Side by side with pi 1.12.0 in a command and at five events of a run; the saved default stays |
| W361 | matched | `pi.getThinkingLevel()` and `pi.setThinkingLevel()` read and set the level, limited to what the model supports | extensions.md:1985 | ca/suite/agent-session-model-extension | Serum: `extensions: they change the model and its level, and the next request goes by it`. Side by side with pi 1.12.0, limited to what the model can |
| W362 | matched | `pi.events` lets extensions send each other events; listeners go away on reload | extensions.md:1996 | ca/suite/regressions/7193-event-bus-lifecycle, ca/suite/regressions/11264-pi-events-handler-errors | `event_bus_tests`. A reload gives extensions a new VM, so no listener is left |
| W363 | matched | `pi.registerProvider()` adds or overrides a model provider, including its login and streaming code | extensions.md:2005 | ca/agent-session-dynamic-provider, ca/extensions-runner, ca/suite/regressions/8964-extension-provider-streaming | `extension_providers_tests.blood`, `own_streams_tests.blood`, `brought_logins_tests.blood` |
| W364 | matched | Extension provider logins can ask for input and show links in the login dialog | extensions.md:2005 | ca/suite/regressions/5433-extension-oauth-prompt-input | `brought_logins_tests.blood` |
| W365 | matched | `pi.unregisterProvider()` removes a provider and restores overridden built-in models | extensions.md:2131 | ca/extensions-runner | `extension_providers_tests.blood`, side by side with pi |
| W366 | matched | `pi.registerVirtualModel()` adds a model that picks a real model for each request; `unregisterVirtualModel()` removes it | extensions.md:2146 | ca/virtual-models, ca/suite/virtual-models, ca/jev-router-example | `virtual_models_tests.blood`, side by side with pi |
| W367 | matched | A virtual model stays selected across resume, and its router can keep state on the branch | extensions.md:2146 | ca/virtual-models, ca/suite/virtual-models | `virtual_models_tests.blood`, side by side with pi |
| W368 | matched | `pi.registerMcpServer()`, `unregisterMcpServer()` and `getMcpServers()` manage MCP servers for the session only | extensions.md:2150, extensions.md:2831 | ca/suite/agent-session-mcp | side by side with pi 1.12.0; `brought_servers_tests`, `fleet_tests` |
| W369 | todo | `pi.registerToolRenderer()` draws tools that have no renderer of their own, each able to pass to the next | extensions.md:2154 | ca/extensions-runner, ca/suite/regressions/10285-mcp-tool-renderers | Done in the chat, side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. The exported page doesn't use it |
| W370 | matched | `pi.getSettings()` returns a copy of the merged settings | extensions.md:2165 | - | `event_bus_tests.blood`. As the file is written |
| W371 | matched | Extension state kept in tool result details follows the branch when rebuilt from the session | extensions.md:2171 | - | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. A count goes on over three runs |

## Extension tools

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W372 | matched | A custom tool returns content for the model and details for display, and can report cost | extensions.md:2211, extensions.md:2251 | ca/agent-session-dynamic-tools, ca/nested-tool-calls | tools without a schema are rejected; Serum: `serum/usage_tests`, `serum/late_tools_tests` |
| W373 | matched | Tool parameters use TypeBox or JSON Schema; near-miss values such as `"5"` for 5 are converted | extensions.md:172 | agent/agent-loop, agent/agent-tool-typebox | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. "5" and "true" |
| W374 | matched | A tool reports failure by throwing or returning `isError` | extensions.md:2251, extensions.md:3293 | agent/agent-loop | Serum: `a tool's updates, errors and endless recursion stay with that call` |
| W375 | matched | A tool can declare an output schema and return structured content for scripts | extensions.md:2251 | ca/suite/agent-session-codemode, agent/agent-loop | Serum: `serum/tool_exposure_tests.blood`; refused and failed results in `codemode_tests.blood` |
| W376 | matched | A tool can adjust raw arguments before validation, for example to accept an old format | extensions.md:2251 | agent/agent-loop, ca/edit-tool-legacy-input | `event_bus_tests.blood`: a tool takes its old form |
| W377 | matched | A tool can stream progress updates, which are ignored after it settles | extensions.md:2251 | agent/agent | `partial results arrive while tools run, and a cancelled call ends once with nothing after it` |
| W378 | matched | One extension can register several tools that share state | extensions.md:2534 | ca/extensions-discovery | `event_bus_tests.blood`: two tools share a count |
| W379 | matched | Registering a tool with a built-in's name replaces it, keeping the built-in drawing where none is given | extensions.md:2387 | ca/tool-execution-component | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. The model gets the new description and result, and the chat still names the file |
| W380 | todo | Built-in tools accept replacement file and process operations, so they can work over SSH or in containers | extensions.md:2420 | ca/tools, ca/grep-operations, ca/suite/agent-session-bash-persistence | SDK and extension option |
| W381 | todo | A bash spawn hook can change the command, folder or environment before it runs | extensions.md:2420 | - | - |
| W382 | matched | Truncation helpers cut text by lines and bytes from the head or tail; tools should stay under 50KB and 2000 lines | extensions.md:2482 | ca/truncate-surrogates | side by side with pi 1.12.0; `exports_tests` |
| W383 | todo | Tools can draw their own call and result, with state, elapsed time and configured keys | extensions.md:2554 | ca/tool-execution-component, ca/extension-keybinding-hints | terminal only |
| W384 | matched | If a tool renderer is missing or fails, Pi shows the tool's name and text output | extensions.md:2554 | ca/tool-execution-component | Side by side with Pi 1.12.0 in `parity/reconcile_rest.py`. Drawing that fails leaves the name and the text |
| W385 | matched | Tools can be loaded during a session without breaking the prompt cache | extensions.md:2682 | ca/agent-session-dynamic-tools, ca/system-prompt-updates | the example of pi's docs side by side, also after `--continue`; `late_tools_tests`, `tool_switch_tests` |
| W386 | matched | The optional `tool_search` tool finds undeclared tools by keyword and loads up to 8 matches for the next call | extensions.md:2682 | ca/suite/agent-session-mcp, ca/suite/agent-session-tool-orchestration | inactive by default. Serum: `serum/tool_search_tests.blood` |
| W387 | matched | A tool's exposure decides who can call it: `direct`, `model-only`, `codemode`, `deferred` or `hidden` | extensions.md:2789 | ca/suite/agent-session-tool-orchestration, ca/suite/agent-session-codemode, ca/suite/agent-session-mcp | Serum: `serum/tool_exposure_tests.blood`; 17 conversations compared with pi 1.12.0 |
| W388 | matched | Tools can be grouped in a namespace with a description and instructions | extensions.md:2789 | ca/suite/agent-session-codemode, codemode/discovery | Serum: `serum/tool_exposure_tests.blood` |
| W389 | matched | Tools can carry hints such as read-only or destructive | extensions.md:2251 | ca/suite/agent-session-mcp | Serum: `serum/tool_exposure_tests.blood`; for servers `tool_switch_tests.blood` |
| W390 | matched | A tool can call other tools through `ctx.executeTool()`, with the same validation and hooks | extensions.md:2821 | ca/suite/agent-session-tool-orchestration, ca/nested-tool-calls | failures return as error results; a call left behind is stopped |
| W391 | matched | Nested calls are recorded on the parent result, limited to 256 calls, 8 KiB of arguments each and 32 KiB in total | extensions.md:2821 | ca/nested-tool-calls, ca/suite/agent-session-tool-orchestration | `packages/serum/nested_calls.blood` |
| W392 | matched | A tool can rewrite tool descriptions, hide declarations and explain how to reach a tool the model called directly | extensions.md:2821 | ca/suite/agent-session-tool-orchestration | the order of hooks is that of the tools that are on, and so is who answers first |

## Extension ui

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W393 | matched | `ctx.ui.select()` asks the user to pick from a list | extensions.md:2846, extensions.md:2852 | ca/extension-selector, ca/interactive-mode-extension-dialogs | Serum: `questions: the answer comes back as pi gives it` |
| W394 | different | `ctx.ui.confirm()` asks a yes or no question | extensions.md:2852 | ca/interactive-mode-extension-dialogs | Serum: `questions: the answer comes back as pi gives it`. It starts on No, in pi on Yes |
| W395 | matched | `ctx.ui.input()` asks for one line of text | extensions.md:2852 | ca/startup-ui-program-status | Serum: `questions: the answer comes back as pi gives it` |
| W396 | matched | `ctx.ui.editor()` asks for multi-line text | extensions.md:2852 | ca/extension-editor | Serum: `several lines are edited from what the extension gave, and the next question starts fresh` |
| W397 | different | `ctx.ui.notify()` shows a message without waiting | extensions.md:2852 | ca/suite/regressions/5943-session-start-notify | levels: info, warning, error. Serum: `questions: without a screen nobody is asked, and notices are shown in a chat`. Each notice stays; in pi an `info` one takes the place of the last |
| W398 | matched | Dialogs can time out with a visible countdown or be closed by a signal, returning no answer or false | extensions.md:2852 | ca/interactive-mode-extension-dialogs | `questions: a time limit, the extension and the end of the run take them back`, `stage: a question with a time limit says what is left of it, every second` and `the title of a question counts down` |
| W399 | matched | Dialogs report Pi as blocked on a question, permission or login to the terminal | extensions.md:2852 | ca/interactive-mode-extension-dialogs, ca/startup-ui-program-status | As T347: serum/program_status_tests "status: the question on the screen, and what is beneath once it's answered", "status: the line has the state, the app, the kind and the message" |
| W400 | matched | Several dialogs opened at once are stacked and all get answered | - | ca/interactive-mode-extension-dialogs | As T192 |
| W401 | matched | `ctx.ui.setStatus()` shows a keyed text in the footer | extensions.md:2932 | - | Serum: `status: extensions keep texts at the bottom, by key, until they take them away` |
| W402 | matched | `ctx.ui.setWorkingMessage()` changes the text shown while the agent works | extensions.md:2932 | - | Serum: `extras: the title, the prompt and the words while it works` |
| W403 | matched | `ctx.ui.setWorkingVisible()` hides or shows the working row | extensions.md:2932 | - | Serum: `widgets: the words of an extension while it works` |
| W404 | different | `ctx.ui.setWorkingIndicator()` changes or removes the working animation | extensions.md:2932 | - | `extras: what moves while it works`. Nothing moves until an extension asks for it |
| W405 | todo | `ctx.ui.setHiddenThinkingLabel()` changes the label for hidden thinking | extensions.md:2932 | ca/assistant-message | - |
| W406 | matched | `ctx.ui.setWidget()` shows lines or a component above or below the editor | extensions.md:2932 | ca/plan-mode-extension | `widgets: lines stay above and below the prompt, ten of each at most` for lines, `stage: a header, a footer and widgets are drawn again when something changes` for components |
| W407 | matched | `ctx.ui.setFooter()` replaces the footer | extensions.md:2932 | - | `stage: a header, a footer and widgets are drawn again when something changes`, with the branch, statuses and number of providers from Serum |
| W408 | matched | `ctx.ui.setHeader()` replaces the startup header | extensions.md:2932 | - | `stage: a header, a footer and widgets are drawn again when something changes`. It scrolls with the conversation, as in pi |
| W409 | matched | `ctx.ui.setTitle()` sets the terminal title | extensions.md:2932 | - | Serum: `extras: the title, the prompt and the words while it works` |
| W410 | matched | `ctx.ui.setEditorText()` and `getEditorText()` write and read the prompt editor | extensions.md:2932 | - | `extras: the title, the prompt and the words while it works` and `stage: what is in the prompt and whether tools are shown in full` |
| W411 | matched | `ctx.ui.pasteToEditor()` inserts text as a paste | extensions.md:2932 | - | Serum: `extras: the title, the prompt and the words while it works` |
| W412 | matched | `ctx.ui.onTerminalInput()` sees raw key input and can consume or change it | extensions.md:2932 | - | `stage_tests "stage: an extension that listens to keys can keep them, change them and let them pass"`, `terminal_stage_tests "stage: a key goes to extensions that listen, and is typed when it comes back"` |
| W413 | matched | `ctx.ui.getToolsExpanded()` and `setToolsExpanded()` read and set whether tool output is expanded | extensions.md:2932 | ca/interactive-mode-status | `stage: what is in the prompt and whether tools are shown in full`, and back in `stage: extensions hear what changed on the screen, once` |
| W414 | matched | `ctx.ui.addAutocompleteProvider()` wraps editor suggestions and can add trigger characters | extensions.md:3044 | ca/interactive-mode-status | As T223 |
| W415 | different | `ctx.ui.custom()` shows a component with keyboard focus until it calls `done` | extensions.md:3091 | ca/interactive-mode-status, ca/interactive-mode-extension-dialogs | As T211. Without a screen it returns undefined at once |
| W416 | matched | Custom components can be shown as overlays with position, size and a handle to hide them | extensions.md:3091 | ca/interactive-mode-status, ca/interactive-mode-extension-dialogs | `stage: overlays say where they are, and the one on top has the keys` and `stage: an overlay hides only what is below it` |
| W417 | matched | `ctx.ui.setEditorComponent()` replaces the prompt editor and `getEditorComponent()` returns the current one | extensions.md:3157 | ca/interactive-mode-extension-dialogs, ca/custom-editor-keybindings | As T209, and `stage_tests "stage: an extension's own prompt edits what Serum has, and gives back what it leaves to Serum"` |
| W418 | matched | `ctx.ui.theme` styles text with theme colours, bold, italic, underline and strikethrough | extensions.md:3252 | - | `serum/extension_themes_tests "an extension gets the colors that pi gives it"` |
| W419 | matched | `ctx.ui.getAllThemes()` and `getTheme()` list and load themes | extensions.md:3252 | - | `serum/extension_themes_tests "an extension lists the themes, and chooses one"` |
| W420 | matched | `ctx.ui.setTheme()` switches the theme and saves the choice if it is valid | extensions.md:3252 | ca/interactive-mode-status | `serum/extension_themes_tests "an extension lists the themes, and chooses one"`, `serum/extension_themes_tests "the chat keeps a theme that an extension chose, but not one that it made"` |
| W421 | todo | In RPC mode dialogs go to the client and component functions are ignored; in print and JSON mode all UI calls do nothing | extensions.md:3303 | ca/extensions-runner | - |
| W422 | todo | Extensions that replace terminal methods still work together with Pi's own renderer | - | ca/suite/regressions/7731-tui-method-wrapping | JavaScript method wrapping |

## Codemode

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W423 | matched | The optional `codemode` tool runs a JavaScript script that can call other tools and returns only what the script outputs | codemode.md:5 | ca/suite/agent-session-codemode | inactive by default; `--tools +codemode` |
| W424 | matched | The script is the body of an async function and may start with a `// @options:` line | codemode.md:5 | codemode/source, ca/suite/agent-session-codemode | - |
| W425 | matched | `max_output_tokens` (default 10000) limits output, keeping start and end and saving the full text to a temp file | codemode.md:5, codemode.md:248 | ca/suite/agent-session-codemode | - |
| W426 | matched | `timeout_ms` stops a script after a set time; there is no default timeout | codemode.md:5, codemode.md:248 | ca/suite/agent-session-codemode, codemode/sandbox | - |
| W427 | matched | Invalid options are rejected before the script runs | codemode.md:5 | codemode/source, ca/suite/agent-session-codemode | - |
| W428 | matched | A failing script returns `Script error:` with the output so far and the calls that ran | codemode.md:5 | ca/suite/agent-session-codemode | - |
| W429 | matched | Tool calls still running when the script ends are cancelled | codemode.md:5 | codemode/sandbox | - |
| W430 | matched | `text()`, `image()`, `console` and `return` produce output; `exit()` ends the script early | codemode.md:20 | codemode/sandbox, ca/suite/agent-session-codemode | - |
| W431 | matched | Scripts have no file system, network, process or module access of their own | codemode.md:20 | codemode/sandbox | runs in the QuickJS engine; 77 scripts recorded from pi's sandbox |
| W432 | matched | Scripts call tools as `tools.name(args)`, in parallel if wanted, with names that tolerate case and punctuation | codemode.md:38 | ca/suite/agent-session-codemode, codemode/declarations, ca/suite/agent-session-mcp | 77 scripts recorded from pi's sandbox |
| W433 | matched | Bash calls from scripts resolve to output, exit code, truncation and run time, and do not fail on a non-zero exit | codemode.md:38 | ca/suite/agent-session-codemode, ca/tools | output up to 1 MiB |
| W434 | matched | Read calls from scripts resolve to text or an image block | codemode.md:38 | ca/suite/agent-session-codemode | - |
| W435 | matched | Failed tool calls reject inside the script and can be caught | codemode.md:38 | codemode/sandbox, ca/suite/agent-session-codemode | - |
| W436 | matched | Script tool calls pass through extension hooks like normal calls | codemode.md:38 | ca/suite/agent-session-codemode | - |
| W437 | matched | Scripts can look up tools with `api()`, `ALL_TOOLS`, `searchTools()`, `describeTool()` and `describeNamespace()` | codemode.md:51 | codemode/discovery, ca/suite/agent-session-mcp | 191 lookups recorded from pi, and 15 scripts side by side with pi 1.12.0 |
| W438 | different | Tool search ranks by keyword relevance, splits compound names and handles non-English text | codemode.md:51 | codemode/ranking | BM25; returns 8 results by default. Serum: each Chinese, Japanese, Thai, Lao or Khmer character is a word |
| W439 | matched | The system prompt lists script tools within `codemode.inlineBudget`, by default names only | codemode.md:51 | codemode/discovery, ca/suite/agent-session-codemode | Serum: `serum/codemode_only_tests.blood`; four budgets side by side with pi 1.12.0 |
| W440 | matched | Calls to tools of a server that is still connecting wait for it, up to a minute | codemode.md:51 | ca/suite/agent-session-codemode, ca/suite/agent-session-mcp | Serum: `a script waits for a server that is still starting, and the first prompt doesn't`; 9 scripts side by side with pi 1.12.0 |
| W441 | matched | `codemode.mode` `only` lets the model reach other tools through scripts alone | codemode.md:38 | ca/suite/agent-session-codemode | Serum: `serum/codemode_only_tests.blood`; ten conversations compared with pi 1.12.0 |
| W442 | matched | `store()` and `load()` keep JSON values between scripts of a session, per branch, saved only when the script succeeds | codemode.md:67 | ca/suite/agent-session-codemode, codemode/sandbox | 256 KiB per value, 1 MiB in total |
| W443 | matched | `models` lists available models and lets scripts call them, at most 4 requests at once | codemode.md:73 | ca/suite/agent-session-codemode | chat models only of providers with a key |
| W444 | matched | `models.classify()` answers choice, score and yes/no questions about text or images | codemode.md:110 | ca/suite/agent-session-codemode | same answers as pi for the same scripts |
| W445 | matched | `models.generateImages()` creates images that the script shows with `image()` | codemode.md:201 | ca/suite/agent-session-codemode | same requests and results as pi |
| W446 | matched | Provider errors come back as results, wrong arguments throw, and the cost is added to the session | codemode.md:73, codemode.md:110, codemode.md:201 | ca/suite/agent-session-codemode | 52 mistakes say the same as in pi |
| W447 | matched | Scripts are limited to 256 MB of memory | codemode.md:248 | ca/suite/agent-session-codemode, codemode/sandbox | - |
| W448 | matched | At most two scripts run at once per process, and others wait up to 60 seconds | codemode.md:248 | ca/codemode-worker-admission | `SERUM_CODEMODE_MAX_WORKERS` changes the limit |
| W449 | matched | A script waiting on something that can never finish fails at once | codemode.md:248 | codemode/sandbox | - |
| W450 | todo | Codemode finds its worker file in source, bundled and binary installs | - | ca/codemode-worker-config | packaging detail of the JavaScript build |
| W451 | todo | The chat shows a script's output, running time and model cost, shortened until expanded | - | ca/codemode-renderer | Serum shows the script, nested calls, output and running/final time; Ctrl+O expands. Model cost still needs `models.*`. |

## Codemode library

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| W452 | todo | `CodemodeSandbox` runs scripts with an application's own tools and globals in a worker | - | codemode/sandbox | packages/codemode/README.md |
| W453 | todo | Results separate script, timeout, abort and sandbox errors and list every call as ok, failed or cancelled | - | codemode/sandbox | packages/codemode/README.md |
| W454 | todo | An application can limit how many workers live at once, and a stopped worker lets the process exit promptly | - | codemode/worker-lifetime | packages/codemode/README.md; Bun may exit later |
| W455 | todo | `InlineCodemodeSandbox` runs scripts without a worker, bounded by an interrupt budget | - | codemode/portable | packages/codemode/README.md |
| W456 | todo | `RemoteCodemodeSandbox` runs the script on a remote host and the tools at the caller | - | codemode/portable | packages/codemode/README.md; built for Cloudflare |
| W457 | todo | `sandbox.start()` runs a script deterministically from a fixed clock and seed, so it can be replayed | - | codemode/deterministic | packages/codemode/README.md |
| W458 | matched | JSON Schemas are turned into readable TypeScript signatures for the model | - | codemode/declarations | packages/codemode/README.md. Serum: `a lookup answers what pi answers` |
| W459 | todo | `parseCodemodeSource` and a grammar for script input are exported | - | codemode/source | packages/codemode/README.md |
