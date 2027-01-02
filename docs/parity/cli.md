# Command line

Owner: Tama. Print, JSON and RPC modes, flags, settings, project trust, export and sharing, packages, SDK.

See [README.md](README.md) for how to read and update a row.

## Install

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C1 | different | Installs on macOS and Linux with `curl -fsSL https://pi.dev/install.sh` piped to `sh`, on Windows with the install.ps1 script, with all dependencies pinned and updatable by `pi update`. | quickstart.md:7 | ca/package-command-paths | Installer scripts are outside the CLI; README adds that they can install Node.js; test covers only the managed update side. `scripts/try_install.py`, on macOS and Linux. A release is one program, so there is nothing to pin and no Node.js. No Windows build |
| C2 | todo | Installs from npm with `npm install -g --ignore-scripts @earendil-works/pi-coding-agent` on Node.js 22.19 or newer, needing no dependency lifecycle scripts. | quickstart.md:7 | ca/package-distribution | Transitive dependencies are not pinned on this route; Node-specific |
| C3 | todo | Installs from the Nix flake `github:earendil-works/pi/stable` or a version tag such as v1.0.0, building from source. | quickstart.md:7 | - | Updated with nix profile upgrade; pi update cannot do it |
| C4 | different | Uninstalls through npm uninstall, the installer's `Uninstall Pi` choice, or nix profile remove, always leaving ~/.pi/agent in place. | quickstart.md:120 | - | `scripts/try_install.py`. `install.sh --uninstall`; npm and nix aren't ways to get serum |
| C5 | todo | The published package runs the CLI from a bundled entry point and serves library imports from modular output. | - | ca/package-distribution | Node packaging detail |
| C6 | todo | A packaged Bun binary restores its environment from /proc/self/environ when Bun starts with an empty process.env. | - | ca/restore-sandbox-env | Bun and Linux sandbox workaround |

## Fork and rebrand

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C7 | todo | A source fork changes the app name and config directory through `piConfig.name` and `piConfig.configDir` in package.json, which also changes the banner, paths and derived environment variable names. | cli-integration.md:82 | ca/first-time-setup-fork | The test only proves that a fork skips first-time setup; Google AI Ultra sign-in needs a fork's own OAuth client (README) |

## Interactive use

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C8 | todo | Running `pi` in a folder opens the terminal UI with transcript, editor and a footer showing folder, session, model, context usage and cost. | quickstart.md:41, cli.md:23, cli-integration.md:9 | - | - |
| C9 | todo | Enter sends the prompt, Shift+Enter adds a line, and Ctrl+G opens the prompt in the external editor. | usage.md:11 | ca/external-editor | - |
| C10 | todo | Typing `@` searches files and inserts the chosen file or folder as a plain path, and continues the search inside a selected folder. | usage.md:11, quickstart.md:70 | - | - |
| C11 | todo | Tab completes a path in the editor. | usage.md:11 | - | - |
| C12 | matched | Pasting or dragging an image into a compatible terminal attaches it to the prompt. | usage.md:11 | - | A pasted picture, and the path that a terminal pastes for a dragged one, side by side with Pi 1.12.0 in `parity/reconcile_clipboard.py`. Both put the path in the prompt. |
| C13 | todo | Shows every tool call and result as it runs, without asking for approval first. | quickstart.md:70, usage.md:21 | - | - |
| C14 | todo | Ctrl+O expands or collapses tool output. | usage.md:21 | ca/interactive-mode-status | - |
| C15 | todo | Ctrl+T shows or hides thinking blocks. | usage.md:21 | - | - |
| C16 | matched | The startup header lists loaded instructions and resources, compact by default and full when expanded or with --verbose. | usage.md:21 | ca/interactive-mode-status | As T297 |
| C17 | todo | The editor border shows the current thinking level. | usage.md:21 | - | - |
| C18 | matched | Enter while Pi works queues a steering message delivered after the current response and its tool calls. | usage.md:29 | ca/suite/agent-session-queue | Pi 1.12.0 and Serum side by side, `parity/reconcile_queue.py`: "steer, then follow". `serum/chat_queue_tests.blood` |
| C19 | matched | Alt+Enter while Pi works queues a follow-up delivered after the current task finishes. | usage.md:29 | ca/suite/agent-session-queue | Pi 1.12.0 and Serum side by side, `parity/reconcile_queue.py`: "follow, then steer". `serum/chat_queue_tests.blood`. Windows Terminal reserves some Alt shortcuts |
| C20 | matched | Alt+Up returns queued messages to the editor. | usage.md:29 | - | Pi 1.12.0 and Serum side by side, `parity/reconcile_queue.py`: "taken back and sent as one". `serum/chat_queue_tests.blood` |
| C21 | matched | Escape stops the current task and puts queued messages back in the editor. | usage.md:29 | - | Pi 1.12.0 and Serum side by side, `parity/reconcile_queue.py`: "stopped with Esc". `serum/chat_queue_tests.blood` |
| C22 | todo | Typing `/` searches available commands, including those added by prompt templates, skills and extensions. | usage.md:44 | - | - |
| C23 | matched | `/model` or Ctrl+L opens the model selector. | usage.md:44, quickstart.md:56 | - | As T3 and T110: serum/model_selector_tests |
| C24 | matched | `/thinking` picks a reasoning level and Shift+Tab cycles the supported ones. | usage.md:44 | - | As T4 and T114: serum/checked_picker_tests "thinking accepts a level by name, persists only on save and rejects unknown levels", serum/model_switch_tests |
| C25 | matched | `/login` connects a subscription or stores an API key, and `/logout` removes provider access. | usage.md:44, quickstart.md:56 | - | `serum/chat_login_tests.blood`, and both programs in a real terminal with the same answers. A real account is still to be tried (M41) |
| C26 | todo | `/settings` changes common preferences. | usage.md:44, configuration.md:7 | ca/settings-selector, ca/settings-submenu | Three editor preferences in the paired /settings PTY run. Other settings and submenus remain open. |
| C27 | matched | `/reload` applies manual changes to settings, keybindings, instructions and resources. | configuration.md:7 | ca/settings-manager, ca/suite/regressions/2753-reload-stale-resource-settings | `session_commands_tests`; keys, settings, skills, prompts, themes and context files |
| C28 | todo | `/new`, `/resume`, `/name` and `/session` start, open, name and describe a session. | usage.md:55, quickstart.md:90 | - | - |
| C29 | todo | `/tree`, `/fork`, `/clone` and `/compact` branch, copy or shorten the conversation. | usage.md:55 | - | - |
| C30 | matched | `!command` runs a shell command and adds its output to the conversation. | usage.md:68 | ca/suite/agent-session-bash-persistence | Typed into Pi 1.12.0 and Serum in a real terminal; the model got the same. serum/chat_shell_tests. While an answer runs the chat has no prompt yet |
| C31 | matched | `!!command` runs a shell command without sending its output to the model. | usage.md:68 | - | Typed into Pi 1.12.0 and Serum in a real terminal; the model got the same. serum/chat_shell_tests. While an answer runs the chat has no prompt yet |
| C32 | matched | Ctrl+X or `/copy` copies the last assistant response. | usage.md:78 | ca/suite/regressions/12119-copy-after-abort-or-error, ca/interactive-tui | `reply_copy_tests`, as in T18 and T118 |
| C33 | todo | `/hotkeys` lists the shortcuts active in the session. | usage.md:84 | - | - |
| C34 | different | `/debug` writes the rendered terminal lines and session messages to pi-debug.log in the agent directory. | usage.md:90 | - | serum/debug_log_tests "the debug log has every row of the chat with its width, also those scrolled away, and the messages". Named serum-debug.log, only its owner can read it, and its rows are without colors (CLONE-MAP) |
| C35 | matched | Prompts typed before startup finishes are kept and either queued or restored to the editor. | - | ca/interactive-mode-startup-input | Pi 1.12.0 and Serum side by side, `parity/reconcile_queue.py`: "sent before startup is over". `serum/chat_queue_tests.blood` |

## Export and share

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C36 | different | `/export` saves the session as HTML or JSONL. | usage.md:78 | - | serum/export_page_tests "export: where it goes", "/export in a chat says where the page is, and isn't sent to the model"; both kinds from the built chat next to pi. It won't write over the open session's own file, which pi does |
| C37 | todo | `/share` uploads the session and returns a viewer link, to Radius for the organisation when authenticated and otherwise to a private GitHub gist. | usage.md:78 | ca/session-share, ca/export-jsonl-share | Needs the GitHub CLI or a Radius account |
| C38 | todo | `/import <path>` loads a JSONL session, accepts quoted paths and shows a non-fatal error when the file is missing. | - | ca/interactive-mode-import-command, ca/suite/agent-session-runtime | Imports never overwrite an existing session with the same file name |
| C39 | matched | HTML export renders skill invocations as separate blocks showing the skill name and user message. | - | ca/export-html-skill-block | serum/export_page_tests "export page: what pi's tests look for in its script and styles"; the same page elements as pi in a browser |
| C40 | matched | HTML export converts OSC 8 terminal links to anchors and drops links with unsafe schemes. | - | ca/export-html-ansi-links | serum/export_ansi_tests "export: links of the terminal become links of the page", "export: unsafe links and other codes of the terminal are left out" |
| C41 | matched | HTML export sanitises Markdown links and images by scheme and escapes session, model and image metadata against script injection. | - | ca/export-html-xss | serum/export_page_tests "export page: nothing that was said becomes part of the page", "export page: only links with schemes that are fine stay links"; also in a browser. |
| C42 | matched | HTML export renders CJK emphasis correctly next to CJK punctuation. | - | ca/export-html-cjk | serum/export_page_tests "export page: emphasis next to Chinese and Japanese punctuation" |
| C43 | matched | HTML export shows total cost including tool and summary usage, matching /session. | - | ca/export-html-cost | serum/export_page_tests "export page: the cost is what the provider said, and everything that cost counts" |
| C44 | matched | HTML export handles session trees deeper than the call stack. | - | ca/export-html-deep-tree | serum/export_page_tests "export page: a conversation deeper than the call stack" |
| C45 | different | HTML export is a self-contained page with its scripts embedded unchanged. | - | ca/export-html-embedded-scripts | serum/export_page_tests "export page: everything is in it once, unchanged"; Serum escapes a few more values than pi's script does, so the script isn't embedded unchanged |
| C46 | matched | HTML export shows the system prompt and later system updates the way the model received them. | - | ca/export-html-system-messages | serum/export_page_tests "export page: what the system said is shown the way the model got it" |
| C47 | matched | HTML export preserves whitespace in plain-text tool output. | - | ca/export-html-whitespace | serum/export_ansi_tests; serum/export_page_tests "export page: what pi's tests look for in its script and styles" |
| C48 | matched | HTML export uses the active fallback theme when the configured theme is missing, and resolves theme export colours to CSS. | - | ca/suite/regressions/5596-missing-theme-export, ca/theme-export | serum/export_colors_tests "export colors: a page has the ones that pi gives it", "export colors: without a theme and a word of the terminal, the page follows its reader" |
| C49 | matched | HTML export renders calls to MCP tools that are not registered. | - | ca/suite/regressions/10285-mcp-tool-renderers | serum/export_page_tests "export page: calls of MCP tools have the names of their servers" |

## Command line

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C50 | matched | `pi [options] [--] [@files...] [messages...]` starts with the first message as the initial prompt and accepts several messages. | cli.md:23 | ca/args, ca/initial-message | serum/command_line_tests. Further messages wait for the answer before. A failed or cut off one ends print mode, where Pi sends the rest |
| C51 | matched | `@path` adds a text file or image to the first prompt, resolved from the working directory. | cli.md:23 | ca/args, ca/block-images, ca/image-resize-callers | serum/tools/given_files, serum/command_line_tests |
| C52 | matched | Piped stdin is placed before file text and the first message in one prompt, or becomes the prompt when there is none. | cli.md:23 | ca/initial-message | serum/command_line_tests |
| C53 | matched | `--` ends option parsing so prompts can start with `-`, while `@file` arguments after it still work. | cli.md:23 | ca/suite/regressions/7269-cli-end-of-options, ca/args | serum/command_line_tests |
| C54 | matched | Selects print mode automatically when stdin or stdout is not a terminal and no JSON or RPC mode was chosen. | cli.md:23, cli-integration.md:20 | - | serum/command_line_tests |
| C55 | matched | `-p`, `--print` runs the prompts, prints the final assistant text and exits; it also takes the next argument as a prompt, even one starting with `---`. | cli.md:23, cli-integration.md:20 | ca/args, ca/print-mode | serum/command_line_tests "command line: of several answers only the last is printed, and as JSON all of them" and "when a command deals with the last prompt, the reply before it is printed". The answer to a single prompt is printed as it comes, where Pi waits for its end |
| C56 | matched | `--mode text` selects text output but still opens the terminal UI when both streams are terminals. | cli.md:23 | ca/args | serum/command_line_tests |
| C57 | matched | `--mode json` runs the prompts, writes JSONL events to stdout and exits. | cli.md:23, cli-integration.md:34, json.md:21 | ca/args, ca/print-mode, ca/suite/print-mode-session-start-events | serum/command_line_tests, `parity/reconcile_core.py` |
| C58 | todo | `--mode rpc` reads JSONL commands from stdin and writes responses and events until shutdown. | cli.md:23, cli-integration.md:54, rpc.md:12 | ca/args, ca/rpc | rpc.test.ts needs an Anthropic key and is skipped without one. Prompts, live events, queues and abort work, see the RPC rows below. Shutdown is C242 and C243 |
| C59 | matched | `--mode` with a missing or unknown value reports an error naming text, json and rpc. | - | ca/args | serum/command_line_tests "command line: what makes no sense is refused" |
| C60 | matched | `--mode rpc` rejects `@file` arguments. | cli.md:23, rpc.md:12 | - | As C59. Different: messages are refused too, where Pi ignores them |
| C61 | matched | `--export <input> [output]` converts a session file to HTML and exits, deriving the output path when omitted. | cli.md:23 | ca/args | serum/command_line_tests "export: a session file becomes a page, and anything else is left alone" |
| C62 | matched | `--provider <name>` limits --model lookup to one provider and requires --model. | cli.md:57 | ca/args, ca/model-resolver | serum/run_model_tests "an error says what to do" |
| C63 | matched | `--model <pattern>` selects by exact ID, `provider/id` or fuzzy ID or name, with an optional `:<thinking>` suffix. | cli.md:57 | ca/args, ca/model-resolver | An invalid suffix is kept as part of the model ID. serum/model_choice_tests "a name finds the model pi finds" |
| C64 | matched | When several providers match --model, picks the one with credentials, otherwise asks for --provider. | cli.md:57 | ca/model-resolver | serum/run_model_tests "two providers with the same id need a choice" |
| C65 | matched | `--provider` with an unknown model ID accepts it as a custom model. | - | ca/model-resolver | serum/run_model_tests "--thinking beats the level after a name" |
| C66 | matched | `--api-key <key>` uses a key for this run without saving it, requires --model or --models, and never decides between providers. | cli.md:57 | ca/args, ca/model-resolver, ca/runtime-credentials | serum/run_key_tests "it goes to the provider whose model was named, and to nobody else", serum/talk_args_tests "a prompt, the chat and RPC take the same ones" |
| C67 | matched | `--thinking <level>` accepts off, minimal, low, medium, high, xhigh or max, overrides a --model suffix and is clamped to the model. | cli.md:57 | ca/args, ca/max-thinking, ca/model-resolver | Pi 1.12.0 and Serum side by side, `parity/reconcile_models.py`: thinking, 21 pairs of model and level, and a wrong one |
| C68 | matched | `--models <patterns>` sets a comma-separated scope of IDs, fuzzy names or globs with optional thinking suffixes, adding every matching provider with a warning. | cli.md:57 | ca/args, ca/model-resolver | serum/model_scope_tests. For `run`, `chat` and `rpc` |
| C69 | different | `--list-models [search]` lists available models, optionally fuzzy-filtered, from the cached catalog and exits. | cli.md:57 | ca/stdout-cleanliness, ca/models-json-error-diagnostic | LiteLLM catalog and Blood fuzzy matching. See CLONE-MAP and the model-list flag and filter tests |
| C70 | matched | `-c`, `--continue` resumes the most recent session for the current directory. | cli.md:80, quickstart.md:90, usage.md:55 | ca/args | `a run is saved, and --continue sends it back with the new prompt` |
| C71 | matched | `-r`, `--resume` opens a session picker and resumes the choice in its own directory, with Tab including other directories. | cli.md:80 | ca/args | serum/session_picker_tests "the session list goes to every folder, renames and deletes" and serum/picker_mouse_tests |
| C72 | different | `--session <path or id>` opens a session by path or full or partial ID in its working directory. | cli.md:80 | ca/args, ca/session-file-invalid | `a session is opened by the start of its ID, and a fork leaves the first one alone`. Of two files with one ID, the newest opens |
| C73 | different | `--session` offers to fork into the current directory when the ID only matches sessions of another directory. | cli.md:80 | - | The question goes to stderr. Tried by hand with both answers |
| C74 | todo | `--session` with a file that is not a Pi session prints a friendly error, exits 1 and leaves the file unchanged. | - | ca/session-file-invalid | - |
| C75 | matched | `--session-id <id>` opens the current directory's session with that exact ID or creates it. | cli.md:80 | ca/args, ca/session-id-readonly | IDs use letters, digits, dot, underscore, hyphen and must start and end alphanumeric. `a session is opened by the start of its ID, and a fork leaves the first one alone` |
| C76 | todo | `--session-id` does not write a session for metadata commands such as help. | - | ca/session-id-readonly | - |
| C77 | matched | `--fork <path or id>` copies a session into a new one in the current directory, and --session-id sets the new ID or fails if it exists. | cli.md:80 | ca/args, ca/session-id-readonly | `a session is opened by the start of its ID, and a fork leaves the first one alone` |
| C78 | matched | Rejects --fork with --session, --continue, --resume or --no-session, and --session-id with --session, --continue or --resume. | cli.md:80 | - | serum/command_line_tests, serum/run_session_tests |
| C79 | matched | `--session-dir <dir>` overrides session storage and lookup, above PI_CODING_AGENT_SESSION_DIR and the sessionDir setting. | cli.md:80 | ca/session-id-readonly | serum/settings_start_tests "conversations are kept where the file says" |
| C80 | matched | `--agent-dir <dir>` replaces ~/.pi/agent for this run and its child processes, above PI_CODING_AGENT_DIR, in any position including before subcommands. | cli.md:80 | ca/agent-dir-arg | serum/command_line_tests "command line: the folder for settings and being offline count for every command, wherever they stand". serum/environ "a variable that is set is seen here and by programs started from here" |
| C81 | matched | `--no-session` keeps the session in memory only. | cli.md:80 | ca/args | `--no-session saves nothing` |
| C82 | matched | `-n`, `--name <name>` sets the session display name, trims it and rejects an empty one. | cli.md:80 | ca/args, ca/startup-session-name | `a run is saved, and --continue sends it back with the new prompt` |
| C83 | matched | `-t`, `--tools <list>` replaces the default tools with an allowlist of names or `*` patterns, covering built-in, extension and custom tools. | cli.md:115 | ca/args, ca/default-tools-setting, ca/suite/regressions/2835-tools-allowlist-filters-extension-tools, ca/suite/regressions/5109-exclude-tools | Serum: `an extension's tools are on unless they are left out, and replace built-in ones` |
| C84 | matched | `--tools` with only `+name` and `-name` entries adds to or removes from the defaults, and rejects patterns or a mix with plain names. | cli.md:115 | ca/args, ca/default-tools-setting | Serum tool selection tests and a side-by-side run verify these rules against the built-in defaults. |
| C85 | todo | `--tools` keeps MCP tools unless an entry starts with `mcp__`, and then filters them, resource tools included. | cli.md:115 | - | - |
| C86 | matched | `-xt`, `--exclude-tools <list>` disables names or patterns after every other tool option, MCP tools included. | cli.md:115 | ca/args, ca/suite/regressions/5109-exclude-tools | `tool_selection.blood` "tool selection follows Pi defaults, overrides and patterns" and "an extension's tools are on unless they are left out"; `mcp_talk_tests` "--exclude-tools also keeps tools from scripts" |
| C87 | matched | `-nbt`, `--no-builtin-tools` disables default built-in tools but keeps extension and custom tools. | cli.md:115 | ca/args, ca/suite/regressions/3592-no-builtin-tools-keeps-extension-tools | Serum: `an extension's tools are on unless they are left out, and replace built-in ones` |
| C88 | matched | `-nt`, `--no-tools` starts with every built-in, extension, custom and MCP tool disabled. | cli.md:115 | ca/args, ca/suite/regressions/3592-no-builtin-tools-keeps-extension-tools | `tool_selection.blood` "an extension's tools are on unless they are left out"; `mcp_talk_tests`: no MCP server is even started |
| C89 | todo | Enables read, bash, edit and write by default, with powershell, grep, find and ls available on request. | cli.md:115 | ca/default-tools-setting | powershell is for Windows |
| C90 | todo | `codemode` can be enabled per session with `--tools +codemode` or for all sessions with `"defaultTools": ["+codemode"]`. | cli.md:162 | ca/default-tools-setting | - |
| C91 | todo | codemode runs scripts in a QuickJS sandbox that call other tools through `tools.<name>(args)` and return only the script output to the model. | cli.md:180 | ca/suite/agent-session-codemode | Needs an embedded JavaScript engine |
| C92 | matched | `tool_search` is off by default and, when enabled, finds undeclared tools and declares the matches for the next model call. | cli.md:184 | - | Serum: `serum/tool_search_tests.blood`. Turned on with `--tools` or `defaultTools` (C347) |
| C93 | todo | `-e`, `--extension <path>` loads an extension file, directory, package source or `builtin:<name>`, and can repeat. | cli.md:190, packages.md:7 | ca/args, ca/resource-loader, ca/package-manager | Files, folders and `builtin:<name>`: `talk_args_tests "extensions come from packages, settings and folders, and a project's only once it's trusted"`, `built_ins_tests "a conversation has those that are on, and makes room for an extension's"`; npm and git are missing |
| C94 | matched | `-ne`, `--no-extensions` disables discovered, configured and built-in extensions while explicit -e paths still load. | cli.md:190 | ca/args, ca/resource-loader | `built_ins_tests "the command line goes before settings, and --no-extensions leaves only what it names"`, `built_ins_tests "a conversation has those that are on, and makes room for an extension's"`, `talk_args_tests "extensions come from packages, settings and folders, and a project's only once it's trusted"` |
| C95 | matched | `--no-mcp` turns off built-in MCP for the run: no servers, tools or /mcp. | cli.md:190 | ca/args, ca/resource-loader | Serum: `serum/mcp_talk_tests.blood` |
| C96 | matched | `--skill <path>` loads a skill file or directory and can repeat. | cli.md:190 | ca/args, ca/resource-loader | Serum: `skills come from the user's folders, and from the project's once it's trusted` |
| C97 | matched | `-ns`, `--no-skills` disables discovered and configured skills while --skill paths still load. | cli.md:190 | ca/args, ca/resource-loader | Serum: `skills come from the user's folders, and from the project's once it's trusted` |
| C98 | matched | `--prompt-template <path>` loads a template file or directory and can repeat. | cli.md:190 | ca/args | Pi 1.12.0 and Serum side by side, `parity/reconcile_models.py`: templates |
| C99 | matched | `-np`, `--no-prompt-templates` disables discovered and configured templates while explicit paths still load. | cli.md:190 | ca/args | `resources_tests` "a prompt file is a command with its arguments filled in" has the flag; the ones of settings and packages go the same way, as do skills in C97 |
| C100 | matched | `--theme <path>` loads a theme file or directory and can repeat. | cli.md:190 | ca/args | `resources/themes_tests`; tried in the chat |
| C101 | matched | `--use-theme <name[/name]>` sets the initial interactive theme for this run without saving it. | cli.md:190 | ca/args, ca/theme-controller | As T169: serum/chat_theme_tests "the theme is the one of --use-theme, or else of the settings" |
| C102 | matched | `--no-themes` disables discovered and configured themes while --theme paths still load. | cli.md:190 | ca/args | `resources/themes_tests`. pi still offers the themes in the user's own folder, against its documentation |
| C103 | matched | `-nc`, `--no-context-files` disables AGENTS.md and CLAUDE.md discovery. | cli.md:190 | ca/args, ca/resource-loader | Serum: `context files come from the user's folder and from every folder above the work`, and 600 random folder trees against pi's loader |
| C104 | matched | `--system-prompt <text or path>` replaces the default system prompt with text or a file's contents. | cli.md:225 | ca/args, ca/resource-loader | Serum: `the prompt and what's added to it come from flags, or else from files`, and 600 random folder trees against pi's loader |
| C105 | matched | `--append-system-prompt <text or path>` appends text or a file to the system prompt and can repeat. | cli.md:225 | ca/args, ca/resource-loader | Serum: `the prompt and what's added to it come from flags, or else from files`, and 600 random folder trees against pi's loader |
| C106 | todo | `--tui-mode <mode>` selects fullscreen (default) or regular and rejects other values. | cli.md:225, usage.md:84 | ca/args, ca/interactive-tui | - |
| C107 | matched | `--verbose` shows full startup information, overriding quietStartup. | cli.md:225 | ca/args, ca/interactive-mode-status | As T298 |
| C108 | matched | `-a`, `--approve` trusts project-local configuration and resources for this process. | cli.md:225, security.md:59 | ca/args, ca/package-command-paths | serum/trust_tests "a conversation has the project's files only with it", "the command line says yes or no for one run" |
| C109 | matched | `-na`, `--no-approve` ignores trust-gated project files for this process, even with a saved trust decision. | cli.md:225, security.md:59 | ca/args, ca/package-command-paths | serum/trust_tests "the flag goes first, then the saved answer, then the setting" |
| C110 | matched | `--offline` disables automatic network activity, including catalog refreshes, like PI_OFFLINE=1. | cli.md:225 | ca/args | serum/command_line_tests "command line: the folder for settings and being offline count for every command, wherever they stand" and serum/catalog_tests "offline, no list is asked for" |
| C111 | matched | `-h`, `--help` prints help including flags registered by loaded extensions and exits 0, on stdout normally and stderr in JSON mode. | cli.md:225 | ca/args, ca/stdout-cleanliness | serum/opening_tests "options of extensions: the help has them, and says what's wrong first", serum/command_line_tests |
| C112 | matched | `-v`, `--version` prints the version and exits, ahead of other arguments. | cli.md:225, quickstart.md:7 | ca/args | serum/command_line_tests |
| C113 | matched | Extensions can add long options taking `--flag`, `--flag value` or `--flag=value`. | cli.md:225 | ca/args, ca/extensions-discovery | serum/opening_tests "options of extensions: they get what the command line says, and Serum knows which there are" |
| C114 | matched | Rejects unknown short options with an error. | cli.md:225 | - | As C59 |

## Startup and shutdown

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C115 | matched | Starting in a deleted working directory prints an actionable error and exits 1. | - | ca/deleted-cwd | As W135: `main "a deleted working folder is noticed, and another error isn't taken for one"`, and every command tried in one |
| C116 | todo | Opening a session whose stored working directory is gone gives a controlled error, or in the UI a choice to fork or continue in the current directory. | - | ca/session-cwd, ca/interactive-mode-resume-missing-cwd | - |
| C117 | matched | Leaving an interactive persisted session prints a `pi --session ...` resume command, quoted for the shell and including non-default session or agent directories. | - | ca/format-resume-command, ca/suite/regressions/5080-signal-shutdown-extension-cleanup | serum/terminal_resume "resume command: names the session by its ID, or by its file when that is elsewhere" |
| C118 | todo | The resume command sent to the terminal repeats tool, resource, prompt, trust and model-scope flags as typed and leaves out secrets such as --api-key. | - | ca/args, ca/format-resume-command, ca/program-resume-reporter | OSC 7577; the printed exit hint does not repeat them |
| C119 | todo | SIGTERM and SIGHUP run extension session_shutdown handlers and cleanup before exit in interactive and print modes, and a repeated signal exits at once. | - | ca/suite/regressions/5080-signal-shutdown-extension-cleanup, ca/suite/regressions/5724-sigterm-signal-exit, ca/print-mode | Print mode exits 143 for SIGTERM and 129 for SIGHUP |
| C120 | todo | On Windows, SIGBREAK shuts down the terminal UI cleanly. | - | ca/suite/regressions/12133-sigbreak-shutdown | Windows only |
| C121 | todo | Ctrl+Z suspends Pi and restores the UI on resume, and shows a status message on Windows instead. | - | ca/interactive-mode-suspend | Unix job control |
| C122 | todo | A lost terminal ends Pi with bounded session cleanup instead of a crash. | - | ca/suite/regressions/5080-signal-shutdown-extension-cleanup | - |
| C123 | todo | Queued stdout is written fully before exit, with a timeout when the reader never drains it. | - | ca/flush-stdout | - |
| C124 | matched | An explicit `pi update` retries a transient version check, while the automatic check at start makes one request. | - | ca/version-check, ca/package-command-paths, ca/management-http | `update_tests` |
| C125 | matched | Shutdown waits for a token refresh in progress so the rotated credential is saved. | - | ca/suite/regressions/11692-dispose-waits-for-oauth-refresh | As M15: `account_tokens_tests` "a stop ends the wait for another Serum, and not a renewal" |
| C126 | todo | Shutdown during a tool call saves the aborted tool turn. | - | ca/suite/regressions/9124-runtime-dispose-tool-settlement | - |
| C127 | different | Checks pi.dev once for a newer version on interactive start and announces only newer releases. | environment-variables.md:75 | ca/version-check | Sends a Pi user agent with version, runtime and platform. `update_tests`. Asks GitHub's releases page, and only when the installer put serum there |
| C128 | todo | Sends pi.dev requests with a Pi user agent string. | - | ca/pi-user-agent | - |
| C129 | todo | Downloads missing managed helper tools at startup, showing status, and reports the cause when a download fails. | - | ca/tools-manager | Refuses x86-64 binaries on other architectures |
| C130 | different | Warns in the UI when the installation was changed or removed underneath a running Pi. | - | ca/config, ca/interactive-mode-bug-report-hint | No warning. pi's is for code that it loads on demand, and its own single-file version has none either (`detectInstallChange`). Serum is one file and goes on working without it: seen with the program deleted under an open chat |
| C131 | todo | With PI_EXPERIMENTAL=1, the default agent directory and no settings.json, shows a first-time setup asking for analytics opt-in. | settings.md:170 | ca/first-time-setup, ca/first-time-setup-fork, ca/experimental | Skipped in forks; the settings doc only mentions it in passing |
| C132 | todo | A question asked outside the TUI cleans up the terminal after an answer, end of input, Ctrl+C or cancellation. | - | ca/terminal-question | - |

## Crash and bug reports

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C133 | matched | Records an uncaught crash in crashes.json in the agent directory and tells the user once at the next start, separating a lost terminal from a crash. | - | ca/crash-log, ca/suite/regressions/5080-signal-shutdown-extension-cleanup | serum/crash_log_tests. Blood can't catch its own crash, so the next start finds the chat that ended without a word |
| C134 | different | Names the extensions whose files appear in a crash stack. | - | ca/crash-log, ca/interactive-mode-bug-report-hint | A crash in Blood leaves no stack. Errors of an extension are caught, and name it |
| C135 | matched | Suggests a bug report for unexpected errors but not for retryable provider failures or cancellations. | - | ca/interactive-mode-bug-report-hint | serum/bug_report_tests |
| C136 | different | `/bug` reports keep pasted line breaks and redact URL credentials, secret query parameters and nested secret values. | - | ca/bug-report | serum/bug_report_tests, serum/redaction_tests. Saved as a zip file, and sent nowhere |

## Diagnostics

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C137 | matched | An invalid settings file produces a warning with its path, keeps the previous settings and does not stop Pi. | - | ca/settings-diagnostics, ca/settings-manager, ca/suite/regressions/7829-invalid-settings-warning | serum/startup_notes_tests "a warning is a row of the conversation once, and not again with the next session", "settings that can't be read any more leave the ones from before, the user's and the project's", "the next session opens with the settings from before when the file broke in between", "what the chat saved last counts for the next session, not what it started with" |
| C138 | matched | A broken models.json is reported on stderr once in print, JSON, RPC and --list-models runs. | - | ca/models-json-error-diagnostic | serum/startup_notes_tests "a broken models.json is said once on stderr in every mode, and nothing stops" |
| C139 | matched | Unmatched enabledModels patterns are reported once at startup and not again on a new session. | - | ca/model-scope-session-replacement, ca/rpc-replacement-diagnostics, ca/agent-session-runtime-diagnostics | serum/startup_notes_tests "a model pattern that fits nothing is said once over RPC, though the client begins new sessions"; in the chat "a warning is a row of the conversation once, and not again with the next session" |
| C140 | todo | Shell output still returns its tail, with the reason, when the full-output temp file cannot be written. | rpc-commands.md:449 | ca/output-file-failures, ca/bash-executor-truncation | - |

## Package commands

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C141 | matched | `pi install <source>` installs a package and records it in user settings, exiting non-zero on failure. | cli.md:254, cli.md:262, packages.md:7 | ca/package-command-paths, ca/package-manager | `packages_command_tests`, `resources/store_tests "packages are installed, updated and removed as in pi"` |
| C142 | matched | `-l`, `--local` makes install, remove, uninstall and config use the project's .pi/settings.json. | cli.md:262, packages.md:7 | ca/package-command-paths | Untrusted projects are refused without `--approve`. serum/packages_command_tests for install and remove; serum/config_screen_tests "serum config: each file goes on and off in settings as in pi" has both scopes. Blocked when the project is untrusted, except for initialising fresh project settings |
| C143 | matched | `pi remove <source>`, alias `pi uninstall`, removes a package and its settings entry, matching equivalent path forms. | cli.md:262, cli.md:299, packages.md:7 | ca/package-command-paths, ca/package-manager | `packages_command_tests`, `resources/store_tests "packages are installed, updated and removed as in pi"` |
| C144 | matched | `pi list` shows configured packages, including project ones only when the project is trusted. | cli.md:262, packages.md:7 | ca/package-command-paths | `packages_command_tests` |
| C145 | matched | `pi config` opens a screen to enable or disable package resources and built-in extensions, with Tab switching between user and project scope. | cli.md:262, packages.md:118 | ca/package-command-paths, ca/config-selector, ca/config-selector-keybindings | serum/config_screen_tests "serum config: each file goes on and off in settings as in pi" and "Tab, the search and the ends of the list" |
| C146 | matched | `pi config --local` starts with project overrides and cycles each resource between inherit, on and off. | packages.md:118 | ca/package-command-paths | serum/config_screen_tests "serum config: each file goes on and off in settings as in pi" |
| C147 | different | `pi update`, also `--self`, `self` or `pi`, updates Pi itself through the installer, npm, pnpm, yarn or bun install that owns it. | cli.md:273, cli.md:299 | ca/package-command-paths, ca/config | `update_tests`, `scripts/try_install.py`. Only the installer's own installs update themselves, because there are no others |
| C148 | different | `pi update --extensions` updates every unpinned installed package, batching npm and running git updates in parallel. | cli.md:273, packages.md:7 | ca/package-manager, ca/git-update | `update_tests "update: packages, Serum or both, as the arguments say"`, `resources/store_tests "packages are installed, updated and removed as in pi"`, `packages_command_tests "update: a package that settings name twice is updated once, as the entry that loads"`. Pi updates such a package twice |
| C149 | matched | `pi update <source>`, alias `--extension <source>`, updates one package and suggests the configured name when the npm or git prefix is missing. | cli.md:273, cli.md:299 | ca/package-command-paths, ca/package-manager | `update_tests "update: packages, Serum or both, as the arguments say"`, `resources/store_tests "packages are installed, updated and removed as in pi"` |
| C150 | matched | `pi update --models` refreshes only model catalogs, warns about a stale login, fails on other errors and rejects other targets. | cli.md:273 | ca/package-command-paths | serum/update_tests "update: --models gets every list again, and only those", side by side with pi 1.12.0. no list of ours needs a login that can run out |
| C151 | matched | `pi update --all` updates Pi and all installed packages. | cli.md:273 | - | `update_tests "update: packages, Serum or both, as the arguments say"` |
| C152 | different | `pi update --force` reinstalls Pi when the update includes Pi. | cli.md:273 | - | `update_tests`. Refused, as in C153 |
| C153 | matched | `pi update --force` on an installer-managed install is refused with exit status 1. | - | ca/package-command-paths | Disagrees with cli.md, which states no exception for --force. `update_tests` |
| C154 | matched | Refuses to self-update an install owned by an unknown wrapper such as Nix, or one it cannot write to. | cli.md:273 | ca/config | `update_tests`. An install it can't write to fails in install.sh and keeps the old version |
| C155 | todo | PI_SELF_UPDATE_COMMAND or selfUpdateCommand replaces self-update, filling {packageName}, {version} and {installSpec}, and runs only when a newer release exists. | cli.md:273 | ca/config, ca/package-command-paths | Sub-heading `Custom update command` is level 4 |
| C156 | matched | Installer-managed updates are staged and switched atomically, keep the old release on failure, reject concurrent updates and clean up old releases. | - | ca/package-command-paths | `scripts/try_install.py` |
| C157 | todo | Self-update follows a renamed npm package and warns when the `pi` on PATH does not report the new version. | - | ca/package-command-paths, ca/config | - |
| C158 | matched | `pi update` never asks for project trust and uses only a saved decision. | - | ca/package-command-paths | `update_tests "update: a project's packages need a saved yes, and nobody is asked"` |
| C159 | matched | `-a` and `-na` trust or ignore project files for one package command. | cli.md:299 | ca/package-command-paths | install, remove, update, list and config all go through `store_here`. serum/packages_command_tests |
| C160 | matched | `-h` after a command prints its usage, and unknown options or a missing source give a friendly error. | cli.md:299 | ca/package-command-paths | Messages and exit status 2 are those of Blood's `cli`; `packages_command_tests`, `update_tests "update: packages, Serum or both, as the arguments say"` |

## Credential commands

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C161 | matched | `pi auth login <provider>` signs in through the browser, or asks for an API key when the provider has no account sign-in, and requires an interactive terminal. | cli.md:307 | ca/auth-login, ca/auth-terminal | `auth_login_tests` |
| C162 | matched | `pi auth login --api-key` saves an API key read without echo. | cli.md:307 | ca/auth-login | `auth_login_tests` |
| C163 | todo | `pi auth login --no-browser` uses another sign-in method such as a device code, asks when there are several, and cannot combine with --api-key. | cli.md:307 | ca/auth-login | - |
| C164 | todo | Logging in to Radius adds its MCP server to the global mcp.json once, without touching an occupied name. | cli.md:307 | ca/auth-login | Needs a Radius account |
| C165 | matched | `pi auth logout <provider>` removes stored credentials, leaves environment and models.json untouched, and exits 0 when nothing is stored. | cli.md:307 | ca/auth-logout | `auth_login_tests` |
| C166 | matched | `pi auth check` prints ready, not_ready or invalid and exits 0, 1 or 2. | cli.md:307 | ca/auth-check | `auth_check_tests`; Does not create an auth file |
| C167 | matched | `pi auth print-api-key` prints the resolved API key to stdout. | cli.md:307 | ca/credential-print | `auth_check_tests`; Prints a secret |
| C168 | todo | `pi auth print-bearer-token` prints an OAuth bearer token, refreshing an expired one first. | cli.md:307 | ca/credential-print | Prints a secret |
| C169 | matched | `--provider <provider>` and `--model <model>` choose whose credentials check and print commands resolve, at least one being required. | cli.md:307 | ca/auth-check, ca/credential-print | `auth_check_tests` |
| C170 | matched | `pi auth check --json` writes the result as JSON. | cli.md:307 | ca/auth-check | `auth_check_tests` |
| C171 | matched | `pi auth check --credentials` includes the resolved credential when ready. | cli.md:307 | ca/auth-check | `auth_check_tests`; Prints a secret |
| C172 | todo | `pi auth check --no-refresh` does not refresh expired OAuth credentials. | cli.md:307 | ca/auth-check | - |
| C173 | matched | `pi auth print-bearer-token --min-expiry <duration>` requires remaining lifetime in ms, s, m or h. | cli.md:307 | ca/credential-print | `auth_check_tests` |

## Mcp commands

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C174 | matched | `pi mcp add <server> -- <command> [args]` adds or replaces a stdio server, with repeatable --env and one --cwd. | cli.md:343 | ca/mcp-command | Does not connect. Serum: `serum/mcp_add_tests.blood` |
| C175 | matched | `pi mcp add <server> --url <url>` adds or replaces a streamable HTTP server with --header, --bearer-token-env-var and --oauth-* options. | cli.md:343 | ca/mcp-command | Serum: `serum/mcp_add_tests.blood` |
| C176 | matched | `pi mcp add` takes `--exposure <mode>` and `--description <text>` and rejects invalid input without writing. | cli.md:343 | ca/mcp-command | Serum: `serum/mcp_add_tests.blood` |
| C177 | matched | `pi mcp remove <server>` removes a server but keeps its stored OAuth credentials. | cli.md:343 | ca/mcp-command | Serum: `serum/mcp_add_tests.blood` |
| C178 | matched | `pi mcp list [--json]` connects to every enabled server, prints state, tools and errors, and exits 1 when anything is invalid or not connected. | cli.md:343 | ca/mcp-command | Serum: `serum/mcp_list_tests.blood` |
| C179 | matched | `pi mcp login <server>` signs in through the browser or a pasted redirect URL, limited by --timeout (default 300 seconds). | cli.md:343 | ca/mcp-command | Serum: `serum/mcp_login_tests.blood` |
| C180 | matched | `pi mcp logout <server>` deletes the server's stored OAuth credentials. | cli.md:343 | ca/mcp-command | Serum: `serum/mcp_login_tests.blood` |
| C181 | matched | `-l`, `--local` makes add and remove edit the project's .pi/mcp.json and limits login and logout to project servers. | cli.md:343 | ca/mcp-command | `serum/mcp_add_tests.blood`, "--local means the project's file", and side by side with Pi 1.12.0 |

## Print mode

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C182 | todo | Prints only the final assistant text on stdout and errors on stderr. | cli-integration.md:20 | ca/print-mode | - |
| C183 | todo | Exits non-zero when the final response has stop reason error or aborted. | cli-integration.md:20 | ca/print-mode | The aborted case is not tested by name |
| C184 | matched | A response cut off at the output limit still prints its text, warns on stderr and exits non-zero. | cli-integration.md:20 | ca/print-mode | Serum: `run: text mode preserves truncated output and exits nonzero`. |

## Json mode

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C185 | todo | Writes the session header as the first record, with version, ID, timestamp and working directory. | json.md:21, cli-integration.md:34 | - | RPC mode does not send it |
| C186 | todo | Every record is one JSON object ended by LF, with Unicode line separators left inside strings. | json.md:13, rpc.md:50 | ca/rpc-jsonl | - |
| C187 | todo | Keeps stdout for JSONL and sends diagnostics, help and package chatter to stderr. | json.md:13, cli-integration.md:34 | ca/stdout-cleanliness, ca/models-json-error-diagnostic | - |
| C188 | todo | A failed or aborted response is only visible in the events and does not change the exit status, while a thrown invocation error exits non-zero. | cli-integration.md:34 | - | - |
| C189 | todo | Accepts all prompts at start only and exits when they finish. | cli-integration.md:34, json.md:220 | ca/print-mode | - |
| C190 | todo | Streams entries that extensions append during session_start. | - | ca/suite/print-mode-session-start-events | - |

## Json events

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C191 | matched | `agent_start` marks the start of a low-level run. | json.md:50, json.md:31 | ca/suite/agent-session-retry-events | Pi 1.12.0 and Serum 0647003, `parity/reconcile_core.py`: run start. |
| C192 | matched | `agent_end` carries the run's messages and `willRetry`, and may be followed by retries or queued work. | json.md:50, json.md:31 | ca/suite/agent-session-retry-events, ca/suite/agent-session-boundaries | Serum: `serum/retries_tests.blood` |
| C193 | todo | `agent_settled` carries `aborted` and is sent once when no automatic work remains. | json.md:50, json.md:31 | ca/suite/regressions/6363-agent-settled-event | - |
| C194 | matched | `turn_start` marks the start of one assistant turn. | json.md:50 | ca/suite/agent-session-retry-events | Pi 1.12.0 and Serum 0647003, `parity/reconcile_core.py`: turn boundaries. |
| C195 | matched | `turn_end` carries the assistant message and its tool results. | json.md:50 | ca/suite/agent-session-retry-events | Pi 1.12.0 and Serum 0647003, `parity/reconcile_core.py`: assistant message and ordered tool results. |
| C196 | todo | `message_start` carries the message that began. | json.md:62 | ca/suite/agent-session-retry-events | - |
| C197 | matched | `message_update` carries only a delta plus cumulative usage, never a growing snapshot, so stream size stays linear. | json.md:62, json.md:70, json.md:198 | ca/suite/regressions/7290-json-stream-linear, ca/suite/regressions/7911-json-stream-usage | Pi 1.12.0 and Serum 0647003, `parity/reconcile_core.py`: 64 and 256 deltas produce about 4× the JSON update bytes in each CLI, with cumulative usage and no snapshots; usage can advance on different events. |
| C198 | matched | `message_end` carries the authoritative final message. | json.md:62 | ca/suite/agent-session-retry-events, ca/agent-session-concurrent | Pi 1.12.0 and Serum 0647003, `parity/reconcile_core.py`: final text, thinking, tool call and tool-result messages. |
| C199 | matched | `text_start`, `text_delta` and `text_end` stream a text block by contentIndex, ending with the full content. | json.md:70 | ca/suite/agent-session-retry-events | Pi 1.12.0 and Serum 0647003, `parity/reconcile_core.py`: text block lifecycle and full final text. |
| C200 | matched | `thinking_start`, `thinking_delta` and `thinking_end` stream a thinking block the same way. | json.md:70 | ca/suite/agent-session-retry-events | Pi 1.12.0 and Serum 0647003, `parity/reconcile_core.py`: thinking block lifecycle and full final thinking. |
| C201 | matched | `toolcall_start` carries the call ID and tool name, `toolcall_delta` argument text, and `toolcall_end` the complete call. | json.md:70, json.md:198 | ca/suite/regressions/7925-toolcall-start-metadata, ca/suite/agent-session-retry-events | Pi 1.12.0 and Serum 0647003, `parity/reconcile_core.py`: call ID, name, argument delta and completed call. |
| C202 | matched | Provider-level `start`, `done` and `error` appear as message_start and message_end rather than as message_update. | json.md:70 | - | Pi 1.12.0 and Serum 0647003, `parity/reconcile_core.py`: normal and HTTP error stream lifecycle. |
| C203 | matched | `tool_execution_start` carries the call ID, tool name and arguments. | json.md:101 | ca/suite/agent-session-retry-events | Pi 1.12.0 and Serum 0647003, `parity/reconcile_core.py`: tool call ID, name and arguments. |
| C204 | matched | `tool_execution_update` carries the latest partial result. | json.md:101 | - | Pi 1.12.0 and Serum side by side over RPC: slow, long and silent commands, the same updates but for how much came by each. serum/tools/bash_tests 'partial results show the output so far, a few times a second' |
| C205 | matched | `tool_execution_end` carries the result, isError and durationMs, the latter absent when the tool did not run. | json.md:101 | ca/suite/agent-session-retry-events | Pi 1.12.0 and Serum 0647003, `parity/reconcile_core.py`: successful read and failed or skipped calls; duration appears only on the successful read. |
| C206 | matched | `queue_update` carries the complete steering and follow-up queues. | json.md:117 | ca/rpc-prompt-response-semantics, ca/agent-session-concurrent | Pi 1.12.0 and Serum side by side in 27 conversations. serum/queued_tests |
| C207 | matched | `entry_appended` carries a custom entry added by an extension. | json.md:117 | ca/suite/print-mode-session-start-events, ca/suite/regressions/10470-rpc-session-replacement-start-once | Pi 1.12.0 and Serum side by side over RPC. serum/rpc_sessions_tests: everything that the extension says there is an entry of its own |
| C208 | matched | `session_info_changed` carries the new session name, absent when cleared. | json.md:117 | ca/suite/regressions/3686-session-name-event, ca/suite/regressions/5996-session-name-newlines | Pi 1.12.0 and Serum side by side: named over RPC and by an extension, also during an answer, with line breaks. serum/rpc_reads_tests has a cleared name too |
| C209 | matched | `thinking_level_changed` carries the new level. | json.md:117 | - | serum/model_switch_tests "the models and levels are as in pi, word for word". So far only RPC can change it while JSON lines are written |
| C210 | matched | `compaction_start` carries reason manual, threshold or overflow. | json.md:128 | ca/suite/agent-session-compaction | Pi 1.12.0 and Serum side by side over RPC with all three reasons. serum/shortening_tests and serum/rpc_compact_tests |
| C211 | matched | `compaction_end` carries the result, or aborted, or errorMessage, plus willRetry after overflow recovery. | json.md:128 | ca/suite/regressions/9340-9777-auto-compaction-cancellation, ca/suite/agent-session-compaction | Pi 1.12.0 and Serum side by side over RPC: done, stopped and failed, and willRetry after an overflow. serum/shortening_tests and serum/rpc_compact_tests |
| C212 | matched | `auto_retry_start` carries attempt, maxAttempts, delayMs and errorMessage. | json.md:161 | ca/agent-session-retry, ca/suite/agent-session-retry-events | Serum: `serum/retries_tests.blood` |
| C213 | matched | `auto_retry_end` carries success and attempt, with finalError on final failure. | json.md:161 | ca/agent-session-retry, ca/suite/agent-session-retry-events | Serum: `serum/retries_tests.blood` |
| C214 | matched | `summarization_retry_scheduled` announces a delayed retry of a compaction or branch summary. | json.md:161 | ca/suite/regressions/6647-compaction-retries-transient-stream-drop | Pi 1.12.0 and Serum side by side over RPC, for both kinds of summary. serum/shortening_tests 'a summary is asked for again when the provider has a moment' |
| C215 | matched | `summarization_retry_attempt_start` carries source compaction or branchSummary, and the reason for compactions. | json.md:161 | ca/suite/regressions/6647-compaction-retries-transient-stream-drop | Pi 1.12.0 and Serum side by side over RPC: source, and the reason of a compaction. serum/shortening_tests, as C214, for compaction; serum/leaving_tests "a summary that fails leaves the conversation where it was" for branchSummary |
| C216 | matched | `summarization_retry_finished` closes the summary retry. | json.md:161 | ca/suite/regressions/6647-compaction-retries-transient-stream-drop | Pi 1.12.0 and Serum side by side over RPC, also when the last try fails. serum/shortening_tests, as C214 |
| C217 | matched | `bash_execution_update` streams all output of an RPC bash command, repeating the command ID. | json.md:182, rpc.md:35 | ca/suite/agent-session-bash-persistence | chat_shell_tests, rpc_bash_tests; typed into Pi and Serum |
| C218 | matched | `extension_error` reports the extension path, event and error when a handler throws in RPC mode. | json.md:182 | ca/suite/regressions/9068-user-bash-fail-closed | Pi 1.12.0 and Serum side by side with an extension in which every handler, command and tool hook throws: the same path, event and error each time. serum/rpc_beside_tests "RPC: what goes wrong in an extension is told with its path and the event, as in pi" |

## Message types

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C219 | todo | Text blocks have type text and an opaque optional textSignature. | message-types.md:15 | - | - |
| C220 | todo | Image blocks have type image, base64 data and a mimeType. | message-types.md:27 | ca/suite/agent-session-prompt | - |
| C221 | todo | Thinking blocks keep an opaque thinkingSignature and may be redacted with no visible text. | message-types.md:39 | - | - |
| C222 | todo | Tool calls have id, name, arguments and optional thoughtSignature and namespace. | message-types.md:52 | - | - |
| C223 | todo | Usage reports input, output, cache reads and writes, total tokens and cost per part, with reasoning already included in output. | message-types.md:67 | ca/suite/regressions/7911-json-stream-usage | cacheWrite1h is a subset of cacheWrite |
| C224 | todo | System messages can set or remove named prompt sections and add or remove tools, and replaying them in order gives the current state. | message-types.md:94 | - | - |
| C225 | todo | User messages hold text or text and image blocks. | message-types.md:109 | ca/suite/agent-session-prompt | Timestamps are Unix milliseconds |
| C226 | todo | Assistant messages record api, provider, model, usage and a stopReason of pending, stop, length, toolUse, error, aborted or deferred. | message-types.md:119 | - | pending is never saved to the session file |
| C227 | todo | A deferred assistant message carries a handle with provider, model, ID, expiry and poll delay. | message-types.md:119 | - | - |
| C228 | matched | Tool results carry details, isError, optional nested usage and bounded records of nested tool calls. | message-types.md:161 | ca/agent-session-stats | `packages/serum/nested_calls.blood` |
| C229 | matched | bashExecution messages hold command, output, exit code and truncation details, and become user text unless excludeFromContext is set. | message-types.md:200 | ca/rpc, ca/output-file-failures | chat_shell_tests, rpc_bash_tests |
| C230 | todo | custom messages from extensions reach the model as user content, with `display` controlling rendering and `details` kept local. | message-types.md:221 | - | - |
| C231 | todo | branchSummary messages are built from saved branch_summary entries. | message-types.md:238 | - | - |
| C232 | todo | compactionSummary messages are built from saved compaction entries with tokensBefore. | message-types.md:251 | - | - |
| C233 | todo | The message union has eight roles, and SDK hosts can add more, so clients must tolerate unknown custom roles. | message-types.md:264, message-types.md:196 | - | Extension relies on TypeScript declaration merging |

## Rpc protocol

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C234 | matched | Every command may carry a string `id` that its response repeats, and clients must match by ID rather than order. | rpc.md:35, rpc.md:22, cli-integration.md:54 | ca/rpc-prompt-response-semantics, ca/suite/regressions/5868-rpc-unknown-command-id | Pi 1.12.0 and Serum side by side over RPC with text, a number, null and no id. serum/rpc_tests 'RPC echoes request IDs on both success and error' |
| C235 | different | Input accepts LF or CRLF framing, splits only on LF and handles a last line without LF. | rpc.md:50 | ca/rpc-jsonl | RPC stdio test covers framing. Serum closes on a record over 16 MiB. |
| C236 | matched | A failing line handler does not join that line with the next. | - | ca/rpc-jsonl | Serum RPC stdio test sends valid input after a malformed line. |
| C237 | todo | Keeps stdout for protocol records and honours backpressure, with diagnostics on stderr. | rpc.md:50 | ca/models-json-error-diagnostic, ca/rpc-replacement-diagnostics, ca/model-fallback-diagnostic | Backpressure itself is not tested |
| C238 | matched | A failed command returns one response with success false and an error string. | rpc.md:73 | ca/rpc-prompt-response-semantics | Pi 1.12.0 and Serum side by side over RPC. serum/rpc_tests, as C234. Our own words where pi names a value of JavaScript |
| C239 | matched | An unknown command returns an error that keeps the request ID. | - | ca/suite/regressions/5868-rpc-unknown-command-id | Serum RPC stdio test verifies the ID and error text. |
| C240 | matched | Malformed JSON returns a response with command `parse`, success false and no ID. | rpc.md:73 | - | Serum RPC stdio test verifies the parse envelope. Parser detail differs. |
| C241 | matched | Failures after a prompt is accepted arrive as events and never as a second response. | rpc.md:73, rpc.md:58 | ca/rpc-prompt-response-semantics | Pi 1.12.0 and Serum side by side: a server that refuses, then the next prompt. serum/rpc_beside_tests "RPC: templates and skills are filled in, also in the queue, and a refused request isn't answered twice" |
| C242 | different | Closing stdin shuts down in order, disposing the runtime and killing tracked shells before exit. | rpc.md:91 | ca/rpc-prompt-response-semantics | Shells that go on are killed in both, and extensions hear of the end. Serum finishes the answer that is being given first, and Pi drops it. serum/rpc_beside_tests |
| C243 | todo | SIGTERM and SIGHUP start the same shutdown, one signal plus stdin EOF is safe, and a second signal exits at once. | rpc.md:91 | ca/rpc-prompt-response-semantics | SIGHUP is not tested in RPC mode |
| C244 | matched | An extension can call ctx.shutdown(), which acts at once when idle and otherwise after the current command or run, with the response written first. | rpc.md:91 | ca/rpc-prompt-response-semantics | Pi 1.12.0 and Serum with stdin left open: `/bye`, a later timer and during a run, the same; "RPC ends when an extension wants it" in serum/rpc_tests |
| C245 | matched | A plain client in any language can drive Pi by writing JSON lines and reading until agent_settled. | rpc.md:99, rpc.md:58 | - | Serum RPC text prompt test verifies a live delta before settlement. |
| C246 | matched | Replacing the session over RPC emits session_start to extensions exactly once. | - | ca/suite/regressions/10470-rpc-session-replacement-start-once | Pi 1.12.0 and Serum side by side in 21 conversations. serum/rpc_sessions_tests, where each session hears of its start once |

## Rpc client

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C247 | todo | RpcClient starts a Pi child process, matches responses, offers typed command methods and delivers events. | cli-integration.md:54, rpc.md:136 | ca/rpc, ca/rpc-client-clear-queue, ca/rpc-client-clone | TypeScript helper; needs a path to a runnable CLI |
| C248 | todo | RpcClient.promptAndWait() subscribes before prompting, and waitForIdle() waits for an active run. | cli-integration.md:54, rpc.md:58 | ca/rpc | rpc.test.ts needs an Anthropic key |
| C249 | todo | RpcClient rejects requests in flight when the child process exits. | - | ca/rpc-client-process-exit | - |

## Rpc commands

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C250 | matched | `prompt` sends text with optional images and answers with disposition started, queued or handled. | rpc-commands.md:7, rpc.md:58 | ca/rpc-prompt-response-semantics | Pi 1.12.0 and Serum side by side, with text and with images: serum/rpc_tests, serum/queued_tests |
| C251 | matched | `prompt` during a run needs streamingBehavior steer or followUp, and errors without it. | rpc-commands.md:7 | ca/rpc-prompt-response-semantics, ca/suite/agent-session-prompt, ca/agent-session-concurrent | Pi 1.12.0 and Serum side by side: no word, `steer`, `followUp` and an odd word. serum/rpc_beside_tests "RPC: commands run beside each other and beside an answer", "RPC: templates and skills are filled in". |
| C252 | matched | `prompt` runs extension commands at once, even during a run, and expands skill commands and prompt templates. | rpc-commands.md:7 | ca/rpc-prompt-response-semantics, ca/suite/agent-session-prompt | Pi 1.12.0 and Serum side by side: 19 orders of commands, prompts and stops, all the same. Templates and skills, also in the queue. serum/rpc_beside_tests |
| C253 | matched | `prompt` is rejected while manual compaction is running. | - | ca/suite/regressions/7150-rpc-prompt-during-compaction | Pi 1.12.0 and Serum side by side in 19 cases. serum/rpc_compact_tests |
| C254 | matched | `steer` queues a message, with optional images, for delivery before the next model call, and answers queued or handled. | rpc-commands.md:46 | ca/rpc-prompt-response-semantics, ca/suite/agent-session-queue | Pi 1.12.0 and Serum side by side, with text and with images. Extension commands are refused in the same words: serum/queued_tests |
| C255 | matched | `follow_up` queues a message, with optional images, for when the agent stops, and answers queued or handled. | rpc-commands.md:70 | ca/rpc-prompt-response-semantics, ca/suite/agent-session-queue | Pi 1.12.0 and Serum side by side, with text and with images. Extension commands are refused in the same words: serum/queued_tests |
| C256 | matched | `abort` stops the current operation and answers once the session is idle. A queued prompt is acknowledged before abort and does not run afterward. | rpc-commands.md:94 | - | serum/rpc_tests "RPC abort stops a running answer", "RPC abort while idle", "RPC acknowledges a queued prompt but abort does not run it"; built Pi 1.12.0 and Serum made one request and sent the same replies in order. The queued one waits for the next prompt: serum/queued_tests. |
| C257 | matched | `clear_queue` removes queued messages and returns their text as steering and followUp. | rpc-commands.md:107 | ca/rpc-client-clear-queue, ca/rpc-prompt-response-semantics | Pi 1.12.0 and Serum side by side: while the model answers, during a tool, idle, after a stop and with nothing queued. serum/queued_tests |
| C258 | matched | `new_session` starts a fresh session with an optional parentSession and reports cancelled when an extension blocks it. | rpc-commands.md:130 | ca/rpc, ca/suite/regressions/10470-rpc-session-replacement-start-once, ca/suite/agent-session-runtime | Pi 1.12.0 and Serum side by side in 21 conversations. serum/rpc_sessions_tests |
| C259 | matched | `get_state` returns model, thinking level, streaming and compacting flags, queue modes, session file, ID and name, and message counts. | rpc-commands.md:155 | ca/rpc | Pi 1.12.0 and Serum side by side in 13 conversations, also while the model answers and during a tool. serum/rpc_reads_tests. |
| C260 | matched | `get_messages` returns all messages of the conversation. | rpc-commands.md:188 | - | Pi 1.12.0 and Serum side by side in 13 conversations, also while the model answers and during a tool. serum/rpc_reads_tests |
| C261 | matched | `set_model` switches to provider and modelId and returns the full model, or an error when not found. | rpc-commands.md:210 | - | serum/model_switch_tests "the models and levels are as in pi, word for word", "a wrong model or level is said and changes nothing" and "the next prompt goes to the model that was set, and the session remembers it" |
| C262 | matched | `cycle_model` moves to the next model and returns null data when only one is available. | rpc-commands.md:228 | ca/suite/agent-session-model-extension | serum/model_switch_tests "the models and levels are as in pi, word for word" and "the next one and the one before, among those in the list that can still be had" |
| C263 | matched | `get_available_models` returns all configured models. | rpc-commands.md:252 | ca/rpc | serum/model_switch_tests "the models and levels are as in pi, word for word" and "with a gateway and no model, a program lists them and chooses one" |
| C264 | different | `set_thinking_level` sets one of off, minimal, low, medium, high, xhigh or max. | rpc-commands.md:274 | ca/rpc | serum/model_switch_tests "the models and levels are as in pi, word for word" and "a wrong model or level is said and changes nothing": pi takes any text for a level |
| C265 | matched | `cycle_thinking_level` moves to the next level and returns null data when the model has no thinking. | rpc-commands.md:291 | ca/rpc, ca/suite/agent-session-model-extension | serum/model_switch_tests "the models and levels are as in pi, word for word" |
| C266 | matched | `get_available_thinking_levels` lists the model's levels, or only off without reasoning. | rpc-commands.md:309 | ca/rpc | serum/model_switch_tests "the models and levels are as in pi, word for word" |
| C267 | different | `set_steering_mode` chooses all or one-at-a-time (default) delivery of steering messages. | rpc-commands.md:331 | ca/suite/agent-session-queue | serum/settings_save_tests "RPC saves how messages wait, and keeps the rest of the file", "what RPC sets holds from the next prompt on, before the first one and between two"; a mode that doesn't exist is an error, where pi reports success and writes it to the file |
| C268 | different | `set_follow_up_mode` chooses all or one-at-a-time (default) delivery of follow-ups. | rpc-commands.md:348 | ca/suite/agent-session-queue | serum/settings_save_tests "RPC saves how messages wait, and keeps the rest of the file", "what RPC sets holds from the next prompt on, before the first one and between two"; a mode that doesn't exist is an error, where pi reports success and writes it to the file |
| C269 | matched | `compact` summarises the context with optional customInstructions and returns the summary, first kept entry, token counts and usage. | rpc-commands.md:367 | ca/rpc | Pi 1.12.0 and Serum side by side in 19 cases. serum/rpc_compact_tests |
| C270 | different | `set_auto_compaction` turns automatic compaction on or off. | rpc-commands.md:406 | - | Pi 1.12.0 and Serum side by side in 19 cases. serum/rpc_compact_tests. Only true and false are taken; Pi saves whatever it gets |
| C271 | different | `set_auto_retry` turns automatic retry of transient errors on or off. | rpc-commands.md:421 | - | Pi 1.12.0 and Serum side by side in 19 cases. serum/rpc_compact_tests. Only true and false are taken; Pi saves whatever it gets |
| C272 | matched | `abort_retry` cancels a pending retry delay and stops retrying. | rpc-commands.md:434 | ca/suite/agent-session-retry-events | Pi 1.12.0 and Serum side by side in 19 cases. serum/rpc_compact_tests. The reply comes just before `auto_retry_end`, not after |
| C273 | matched | `bash` runs a shell command, streams its output and returns output, exitCode, cancelled and truncated. | rpc-commands.md:449 | ca/rpc, ca/suite/regressions/9068-user-bash-fail-closed | Pi 1.12.0 and Serum side by side in 29 conversations. serum/rpc_bash_tests |
| C274 | matched | `bash` output reaches the model on the next prompt, and excludeFromContext keeps it out. | rpc-commands.md:449 | ca/rpc, ca/suite/agent-session-bash-persistence | Pi 1.12.0 and Serum side by side in 29 conversations. serum/rpc_bash_tests |
| C275 | matched | `bash` returns fullOutputPath for truncated output, or fullOutputError when it could not be saved. | rpc-commands.md:449 | ca/output-file-failures, ca/bash-executor-truncation | Pi 1.12.0 and Serum side by side in 29 conversations. serum/rpc_bash_tests, serum/tools/user_shell_tests |
| C276 | matched | `bash` fails without running the command when an extension's user_bash handler throws or returns an empty result. | - | ca/suite/regressions/9068-user-bash-fail-closed | Pi 1.12.0 and Serum side by side in 29 conversations. serum/rpc_bash_tests |
| C277 | matched | `abort_bash` stops running bash commands. | rpc-commands.md:511 | ca/suite/agent-session-bash-persistence | Pi 1.12.0 and Serum side by side in 29 conversations. serum/rpc_bash_tests, also two at once |
| C278 | matched | `get_session_stats` returns message counts, tokens and cost for the whole session, including tools and summaries. | rpc-commands.md:526 | ca/rpc, ca/agent-session-stats | serum/rpc_reads_tests; 73 sessions as in pi |
| C279 | matched | `get_session_stats` gives contextUsage, with null tokens and percent right after compaction. | rpc-commands.md:526 | ca/agent-session-stats | serum/rpc_reads_tests; 73 sessions as in pi |
| C280 | matched | `export_html` writes the session to HTML at an optional outputPath and returns the path. | rpc-commands.md:569 | ca/rpc | serum/export_page_tests "RPC export_html writes the page and says where"; rpc.test.ts needs an Anthropic key |
| C281 | matched | `switch_session` loads another session file and reports cancelled when an extension blocks it. | rpc-commands.md:592 | ca/suite/regressions/10470-rpc-session-replacement-start-once, ca/model-fallback-diagnostic, ca/suite/agent-session-runtime | Pi 1.12.0 and Serum side by side in 21 conversations. serum/rpc_sessions_tests, also to the same file, a missing and a broken one |
| C282 | matched | `fork` branches from a user message, returns its text and reports cancelled when blocked. | rpc-commands.md:610 | ca/suite/regressions/10470-rpc-session-replacement-start-once, ca/suite/agent-session-runtime | Pi 1.12.0 and Serum side by side in 21 conversations. serum/rpc_sessions_tests, also from the first message |
| C283 | matched | `clone` copies the active branch into a new session. | rpc-commands.md:638 | ca/rpc-client-clone, ca/suite/regressions/10470-rpc-session-replacement-start-once, ca/suite/agent-session-runtime | Pi 1.12.0 and Serum side by side in 21 conversations. serum/rpc_sessions_tests |
| C284 | matched | `get_fork_messages` lists user messages that can be forked from, with entry IDs. | rpc-commands.md:666 | - | Pi 1.12.0 and Serum side by side in 13 conversations, also while the model answers and during a tool. serum/rpc_reads_tests |
| C285 | matched | `get_entries` returns all entries and leafId, or only those after `since`, and errors for an unknown ID. | rpc-commands.md:689 | ca/rpc | Pi 1.12.0 and Serum side by side in 13 conversations, also while the model answers and during a tool. serum/rpc_reads_tests |
| C286 | matched | `get_tree` returns the entries as nested nodes with labels, plus leafId. | rpc-commands.md:719 | ca/rpc | Pi 1.12.0 and Serum side by side in 13 conversations, also while the model answers and during a tool. serum/rpc_reads_tests |
| C287 | matched | `get_last_assistant_text` returns the last assistant text, or null, skipping failed or tool-only messages without text. | rpc-commands.md:747 | ca/rpc, ca/suite/regressions/12119-copy-after-abort-or-error | Pi 1.12.0 and Serum side by side in 13 conversations, also while the model answers and during a tool. serum/rpc_reads_tests. Like Pi 1.12.0, the reply leaves `text` out when there is none |
| C288 | matched | `set_session_name` sets the session display name. | rpc-commands.md:767 | ca/rpc | Pi 1.12.0 and Serum side by side in 13 conversations, also while the model answers and during a tool. serum/rpc_reads_tests |
| C289 | matched | `get_commands` lists extension commands, templates and skills with source details, but not built-in terminal commands. | rpc-commands.md:788, rpc-commands.md:786 | - | Pi 1.12.0 and Serum side by side, with a command of an extension. serum/rpc_reads_tests has prompt files and where each is from. Pi also lists `llama` and `mcp`, extensions that come with it |
| C290 | matched | Model replies include id, name, api, provider, baseUrl, reasoning, inputs, limits and cost in US dollars per million tokens. | rpc-commands.md:836 | - | Pi 1.12.0 and Serum side by side with `get_state`: a model with defaults, and one with costs, limits and levels of its own |

## Rpc extension ui

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C291 | todo | Dialog methods send extension_ui_request and wait for a response with the same ID. | rpc-extension-ui.md:27, rpc-extension-ui.md:172 | - | - |
| C292 | todo | A dialog with a timeout resolves itself with a default value when it expires. | rpc-extension-ui.md:31 | - | - |
| C293 | todo | `select` offers a list and expects a value. | rpc-extension-ui.md:31, rpc-extension-ui.md:176 | - | - |
| C294 | todo | `confirm` asks yes or no and expects `confirmed`. | rpc-extension-ui.md:48, rpc-extension-ui.md:182 | - | - |
| C295 | todo | `input` asks for one line of text with an optional placeholder. | rpc-extension-ui.md:65, rpc-extension-ui.md:176 | - | - |
| C296 | todo | `editor` asks for multi-line text with optional prefill. | rpc-extension-ui.md:81, rpc-extension-ui.md:176 | - | - |
| C297 | todo | A `cancelled: true` response dismisses any dialog, giving the extension undefined, or false for confirm. | rpc-extension-ui.md:188 | - | - |
| C298 | todo | `notify` sends a message with type info (default), warning or error, expecting no response. | rpc-extension-ui.md:97 | - | - |
| C299 | todo | `setStatus` sets or clears a keyed status text. | rpc-extension-ui.md:113 | - | - |
| C300 | todo | `setWidget` sets or clears keyed text lines above (default) or below the editor. | rpc-extension-ui.md:129 | - | Component factories are ignored |
| C301 | todo | `setTitle` sends a window title. | rpc-extension-ui.md:146 | - | - |
| C302 | todo | `set_editor_text` sends text for the client's editor. | rpc-extension-ui.md:159 | - | - |
| C303 | todo | Terminal-only UI methods are no-ops or return empty values in RPC mode, setTheme() returns an error, ctx.mode is `rpc` and ctx.hasUI is true. | rpc-extension-ui.md:12 | - | - |

## Sdk

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C304 | todo | `createAgentSession()` returns a session using the working directory, discovered resources, stored settings and credentials. | sdk.md:26, sdk.md:96 | ca/sdk-session-manager, ca/sdk-skills | In-process TypeScript API; the whole area needs a porting decision |
| C305 | todo | `session.prompt()` resolves after the run finishes, including automatic retries. | sdk.md:62 | ca/agent-session-retry, ca/suite/agent-session-retry-events | - |
| C306 | todo | `session.prompt()` during a run rejects unless told to steer or follow up, also for two calls started together. | sdk.md:62 | ca/suite/agent-session-prompt, ca/agent-session-concurrent | - |
| C307 | todo | `steer()` and `followUp()` return `queued` or `handled`. | sdk.md:62 | ca/agent-session-concurrent, ca/suite/agent-session-queue | - |
| C308 | todo | `abort()` stops work and waits for idle, while `waitForIdle()` only waits. | sdk.md:62 | ca/suite/regressions/6363-agent-settled-event, ca/suite/agent-session-retry-events | - |
| C309 | todo | `session.subscribe()` delivers events with full streaming snapshots and returns an unsubscribe function. | sdk.md:72, json.md:198 | ca/suite/agent-session-retry-events | - |
| C310 | todo | Session state is readable through messages, model, thinkingLevel, systemPrompt, getActiveToolNames() and getLastAssistantText(). | sdk.md:26 | - | - |
| C311 | todo | `session.dispose()` aborts active work, invalidates extension contexts and removes listeners. | sdk.md:26, sdk.md:36 | ca/suite/regressions/9124-runtime-dispose-tool-settlement, ca/suite/regressions/7193-event-bus-lifecycle | - |
| C312 | todo | Sessions are saved by default under the agent directory, and SessionManager.inMemory() avoids files. | sdk.md:36 | ca/sdk-session-manager | - |
| C313 | todo | `cwd` selects the workspace, falling back to that of a supplied session manager. | sdk.md:36 | ca/sdk-session-manager | - |
| C314 | todo | AgentSessionRuntime replaces the session through newSession(), switchSession(), fork() and importFromJsonl(), and hosts must subscribe again afterwards. | sdk.md:36 | ca/suite/agent-session-runtime, ca/agent-session-runtime-events | - |
| C315 | todo | `modelRuntime`, `model`, `thinkingLevel` and `scopedModels` override model access and selection. | sdk.md:96 | - | - |
| C316 | todo | `settingsManager` accepts in-memory settings, which survive reload. | sdk.md:96 | ca/suite/regressions/3616-settings-inmemory-reload | - |
| C317 | todo | `resourceLoader` replaces discovery of extensions, skills, templates, themes and context files. | sdk.md:96 | ca/sdk-skills, ca/resource-loader | - |
| C318 | todo | `tools`, `noTools`, `excludeTools` and `customTools` control the active tools. | sdk.md:96 | ca/default-tools-setting, ca/suite/regressions/2835-tools-allowlist-filters-extension-tools, ca/suite/regressions/3592-no-builtin-tools-keeps-extension-tools, ca/suite/regressions/5109-exclude-tools | - |
| C319 | todo | Inline extension factories can be named, hidden, or marked replaceable so another extension with the same tool, command or flag wins. | sdk.md:96 | ca/suite/regressions/6260-inline-extension-naming, ca/resource-loader | - |
| C320 | todo | An inline extension with `builtin: true` becomes `builtin:<name>`, listed in pi config and disabled like other built-ins. | sdk.md:96 | ca/resource-loader | Loads after trust, so it cannot handle project_trust |
| C321 | todo | SDK sessions omit codemode, tool_search and MCP until createCodemodeExtension(), createToolSearchExtension() and createMcpExtension() are added. | sdk.md:96 | - | MCP also needs session.bindExtensions() |
| C322 | todo | SDK sessions identify themselves to providers with a detailed user agent and attribution headers. | - | ca/sdk-client-identity | - |
| C323 | todo | Ships fourteen type-checked example programs covering models, prompts, skills, tools, extensions, credentials, settings, sessions and MCP. | sdk.md:120 | - | Example files only |

## Settings

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C324 | matched | Project settings override user settings field by field, and nested objects such as compaction and retry merge. | settings.md:7 | ca/settings-manager, ca/settings-manager-compaction, ca/suite/regressions/7572-provider-retry-settings-merge | Stated in the settings.md introduction, above its first heading. `trust_tests` "a project's settings go before the user's, all the way down" |
| C325 | todo | `$schema` in settings.json, keybindings.json, mcp.json, models.json and themes is accepted, and published schemas validate them in editors. | settings.md:7 | ca/config-schemas | Only settings.json is documented here, in the introduction |
| C326 | matched | Saving one setting keeps edits made to the file by others and unknown keys. | - | ca/settings-manager, ca/settings-manager-bug, ca/config-schemas | serum/settings_save_tests "RPC saves how messages wait, and keeps the rest of the file", "two that save at once lose nothing of each other" |
| C327 | todo | Accepts config files that start with a UTF-8 byte order mark. | - | ca/suite/regressions/8337-utf8-bom-parsing | - |
| C328 | todo | Migrates legacy settings such as queueMode, showCacheMissNotices and old skills objects. | - | ca/config-schemas, ca/settings-manager | - |
| C329 | different | `defaultProvider` sets the startup provider. | settings.md:7 | ca/model-resolver | serum/settings_start_tests "a new conversation starts with the model and level of the file", "a model of the file that isn't there is said"; `LITELLM_MODEL` goes first |
| C330 | different | `defaultModel` sets the startup model ID. | settings.md:7 | ca/model-resolver | serum/settings_start_tests "a new conversation starts with the model and level of the file", "a model of the file that isn't there is said"; pi says nothing when the model isn't there |
| C331 | matched | `defaultThinkingLevel` sets the startup thinking level, default medium. | settings.md:7 | ca/suite/agent-session-model-extension, ca/settings-manager | serum/settings_start_tests "a new conversation starts with the model and level of the file" |
| C332 | matched | `modelThinkingLevels` sets startup levels per exact provider/modelId. | settings.md:7 | ca/suite/agent-session-model-extension, ca/settings-selector | serum/settings_start_tests "a new conversation starts with the model and level of the file" |
| C333 | matched | `thinkingBudgets` sets token budgets for minimal, low, medium and high. | settings.md:7 | - | ai/budgets_tests "thinking budgets go out as pi sends them, to every API that takes a number"; serum/settings_tests "thinkingBudgets is how much a model may think in a conversation, but not for a summary". Only whole numbers from 0 on |
| C334 | matched | `enabledModels` limits startup selection and cycling with the same patterns as --models. | settings.md:7 | ca/model-scope-session-replacement, ca/model-resolver | serum/model_scope_tests "a new conversation starts with the saved model if it is one of them, or else the first" and serum/model_switch_tests "the next one and the one before, among those in the list that can still be had". Ctrl+P is a row of its own |
| C335 | todo | `hideThinkingBlock` hides thinking in the transcript, default false. | settings.md:7 | ca/suite/regressions/5943-session-start-notify | - |
| C336 | matched | `notices.cacheMisses` shows a notice when a response re-bills much of the prompt cache, default false. | settings.md:7 | ca/settings-manager, ca/settings-selector | serum/notices_tests |
| C337 | todo | `notices.cacheWarming` shows the cost of cache warming, default false. | settings.md:7 | ca/settings-manager, ca/settings-selector | - |
| C338 | matched | `notices.compactionCosts` shows the cost of compactions and branch summaries, default false. | settings.md:7 | ca/interactive-mode-compaction, ca/settings-manager | serum/notices_tests |
| C339 | matched | `notices.reasoningDrops` shows when a provider drops reasoning items, default false. | settings.md:7 | ca/interactive-mode-assistant-diagnostics, ca/settings-manager | serum/notices_tests |
| C340 | todo | `cacheWarming` is off, streaming or idle (default, up to 30 minutes between runs) and is read from user settings only. | settings.md:7 | ca/settings-manager, ca/cache-warmer, ca/sdk-stream-options | Runs only when the estimated saving is at least $0.05 |
| C341 | matched | `steeringMode` is one-at-a-time (default) or all. | settings.md:30 | ca/suite/agent-session-queue | "messages that wait go one by one, or all at once", "every file about waiting messages, the tree and skills means what it means to pi"; the old name `queueMode` too |
| C342 | matched | `followUpMode` is one-at-a-time (default) or all. | settings.md:30 | ca/suite/agent-session-queue | "messages that wait go one by one, or all at once", "every file about waiting messages, the tree and skills means what it means to pi" |
| C343 | todo | `externalEditor` sets the editor command, falling back to VISUAL, EDITOR and a platform default. | settings.md:30 | ca/settings-manager | - |
| C344 | todo | `doubleEscapeAction` makes double Escape in an empty editor open tree (default), fork or nothing. | settings.md:30 | - | - |
| C345 | matched | `treeFilterMode` sets the initial /tree filter: default, no-tools, user-only, labeled-only or all. | settings.md:30 | - | "the tree opens with the filter of the file", "every file about waiting messages, the tree and skills means what it means to pi" |
| C346 | matched | `defaultProjectTrust` is ask (default), always or never, and is read from user settings only. | settings.md:30, security.md:59 | ca/settings-manager, ca/package-command-paths | serum/trust_tests "a project's settings go before the user's, all the way down" |
| C347 | matched | `defaultTools` replaces the startup tools by name or edits them with +name and -name, with project lists applied on top of the user's. | settings.md:41 | ca/settings-manager, ca/default-tools-setting | serum/trust_tests "a project's settings go before the user's, all the way down"; serum/settings_tests |
| C348 | matched | `/reload` enables tools newly added to defaultTools without disabling removed ones or undoing --tools choices. | settings.md:41, cli.md:115 | ca/default-tools-setting | `session_commands_tests`; also tried in a terminal |
| C349 | matched | `codemode.mode` is on (default) or only, the latter hiding other tools so the model reaches them through codemode. | settings.md:41 | ca/suite/agent-session-codemode | Serum: `serum/codemode_only_tests.blood` |
| C350 | matched | `codemode.inlineBudget` limits the estimated tokens spent on tool declarations in the prompt, default 0. | settings.md:41 | ca/suite/agent-session-codemode, ca/config-schemas | Serum: `serum/codemode_only_tests.blood` |
| C351 | matched | `sessionDir` sets session storage, with relative paths from the working directory and ~ expanded. | settings.md:65 | ca/settings-manager | serum/settings_start_tests "conversations are kept where the file says"; serum/tools paths_tests "a path is placed as written" |
| C352 | todo | `sessionShareDestination` is auto (default), gist or radius, and radius never falls back to a gist. | settings.md:65, usage.md:78 | ca/session-share, ca/settings-selector | - |
| C353 | matched | `compaction.enabled` turns automatic compaction on, default true. | settings.md:72 | ca/settings-manager-compaction | serum/settings_tests "a long conversation is shortened when the file says" and "with automatic shortening off" |
| C354 | different | `compaction.reserveTokens` sets the free tokens below which compaction starts, default 16384. | settings.md:72 | ca/settings-manager-compaction | serum/settings_tests "a long conversation is shortened when the file says", "every file means what it means to pi"; a wrong value is named at the start and counts as left out |
| C355 | different | `compaction.keepRecentTokens` sets the recent tokens kept unsummarised, default 20000. | settings.md:72 | ca/settings-manager-compaction | serum/settings_tests "every file means what it means to pi"; serum/shortening_tests; a wrong value is named at the start and counts as left out |
| C356 | matched | `compaction.modelOverrides` sets both token values per exact provider/modelId, each falling back independently. | settings.md:72 | ca/settings-manager-compaction, ca/suite/agent-session-compaction-model-overrides | serum/settings_tests "a long conversation is shortened when the file says", "every file means what it means to pi" |
| C357 | matched | `branchSummary.reserveTokens` reserves tokens for branch summaries, default 16384. | settings.md:87 | - | serum/leaving_tests "branchSummary.reserveTokens says how much" |
| C358 | matched | `branchSummary.skipPrompt` skips the summary question and makes no summary, default false. | settings.md:87 | - | serum/terminal_tree "the tree asks about a summary" |
| C359 | matched | `theme` picks a built-in or custom theme, default system, which follows the terminal colours. | settings.md:94 | ca/theme-controller, ca/settings-manager | As T158, T166 and T167: serum/chat_theme_tests, serum/theme_menu_tests |
| C360 | matched | `quietStartup` true hides header and resource list, and `header` hides only the model scope line and resource list. | settings.md:94 | ca/interactive-mode-status, ca/interactive-mode-model-scope | As T298 |
| C361 | todo | `tuiMode` is fullscreen (default) or regular. | settings.md:94, usage.md:84 | ca/settings-manager, ca/interactive-tui | - |
| C362 | matched | `fullscreenExitOutput` prints the transcript (default) or a resume hint when fullscreen exits. | settings.md:94 | ca/interactive-tui, ca/settings-manager | serum/chat_goodbye "goodbye: the whole conversation is printed, in its colors, and nothing in it controls the terminal" |
| C363 | matched | `fullscreenScrollbar` is auto (default), always or hidden. | settings.md:94 | ca/settings-manager, ca/settings-selector | `transcript_bar_tests` "hidden and always modes honor the configured jump shortcut" and "the first press reveals the auto scrollbar and the next press scrolls" |
| C364 | matched | `fullscreenCopyOnSelect` copies selected text automatically, default true. | settings.md:94 | ca/interactive-tui, ca/settings-manager | `transcript_selection_tests.blood`. Default and manual mode verified in paired Pi and Serum terminals. |
| C365 | matched | `fullscreenWheelScrollLines` sets 1 to 100 lines per wheel event, or auto (default). | settings.md:94 | ca/settings-manager, ca/settings-selector, ca/config-schemas | Alt+wheel moves five times as far. `transcript_wheel_tests` "wheel settings use automatic speed or clamp and floor a number" |
| C366 | matched | `editorPaddingX` sets editor padding from 0 to 3, default 0. | settings.md:94 | - | Paired PTYs set padding to 1. Bounds in editor_settings_tests.blood and prompt insets in terminal_chat.blood. |
| C367 | todo | `outputPad` sets transcript padding to 0 or 1, default 1. | settings.md:94 | ca/output-pad, ca/settings-manager | - |
| C368 | matched | `autocompleteMaxVisible` shows 3 to 20 autocomplete entries, default 5. | settings.md:94 | - | Paired PTYs cycle 5 to 7. Bounds in editor_settings_tests.blood and menu height in terminal_chat.blood. |
| C369 | matched | `showHardwareCursor` uses the terminal's cursor, default false. | settings.md:94 | - | serum/terminal_keys_tests "cursor: …", and run in a real terminal |
| C370 | matched | `terminal.showImages` displays inline images when supported, default true. | settings.md:94 | - | `false` sends no pictures: side by side with Pi 1.12.0 in `parity/reconcile_pictures.py`. |
| C371 | matched | `terminal.imageWidthCells` sets the preferred image width, default 60. | settings.md:94 | - | 20 cells, and 60 without the setting: side by side with Pi 1.12.0 in `parity/reconcile_pictures.py`. |
| C372 | todo | `terminal.clearOnShrink` clears empty rows when content shrinks, default false. | settings.md:94 | - | - |
| C373 | matched | `terminal.showTerminalProgress` shows OSC 9;4 progress in the tab, default false. | settings.md:94 | - | serum/terminal_abilities_tests "settings: what they say about the terminal", serum/program_status_tests "progress: …", and run in a real terminal |
| C374 | matched | `terminal.hyperlinks` forces OSC 8 links on or off, default auto. | settings.md:94 | ca/settings-manager | serum/terminal_abilities_tests "settings: what they say about the terminal", and run in a real terminal |
| C375 | matched | `terminal.images` forces kitty, iterm2 or no images, default auto. | settings.md:94 | ca/settings-manager | All four values: side by side with Pi 1.12.0 in `parity/reconcile_pictures.py`. |
| C376 | matched | `terminal.trueColor` forces true colour on or off, default auto. | settings.md:94 | ca/settings-manager, ca/resource-loader-theme | serum/terminal_abilities_tests "settings: what they say about the terminal", serum/chat_theme_tests, and run in a real terminal |
| C377 | matched | `images.autoResize` shrinks images to at most 2000 by 2000 pixels before sending, default true. | settings.md:94 | ca/image-resize-callers, ca/block-images | serum/settings_start_tests "pictures are sent smaller, as they are, or not at all" |
| C378 | different | `images.blockImages` keeps images from being sent to models, default false. | settings.md:94 | ca/block-images | serum/settings_start_tests "pictures are sent smaller, as they are, or not at all"; serum/tools image_tests "without images", "with pictures blocked, an extension can't send one either"; pi sends one that an extension puts into the finished request |
| C379 | todo | `markdown.codeBlockIndent` sets the code block prefix, default two spaces. | settings.md:94 | - | `packages/markdown` takes it as an option; no setting yet |
| C380 | todo | `markdown.mermaid` renders diagrams off, final or streaming (default). | settings.md:94 | ca/settings-manager, ca/mermaid | - |
| C381 | todo | `markdown.showLinkUrls` prints link targets after link text, default false. | settings.md:94 | tui/markdown | `packages/markdown` takes it as an option; no setting yet |
| C382 | todo | `transport` prefers auto (default), sse, websocket or websocket-cached for providers with several transports. | settings.md:124 | ai/openai-codex-stream | The test covers the provider option, not the setting |
| C383 | todo | `httpProxy` sets HTTP_PROXY and HTTPS_PROXY for Pi's HTTP clients without replacing existing values, from user settings only. | settings.md:124 | ca/http-dispatcher | - |
| C384 | matched | `httpIdleTimeoutMs` sets the HTTP idle timeout, default 300000, with 0 or `disabled` turning it off. | settings.md:124 | ca/settings-manager, ca/sdk-stream-options, ca/config-schemas | "every file about slow and busy providers means what it means to pi" in serum/settings_patience_tests; a 65 s silence and a limit of 1 s in the built program, next to pi 1.12.0 |
| C385 | todo | `websocketConnectTimeoutMs` sets the WebSocket connection timeout, default 15000, with 0 or `disabled` turning it off. | settings.md:124 | ca/sdk-stream-options, ca/config-schemas, ai/openai-codex-stream | - |
| C386 | matched | `retry.enabled` retries transient failures automatically, default true. | settings.md:124 | ca/suite/agent-session-retry-events, ca/agent-session-retry | serum/settings_tests "retries are as many as the file says" |
| C387 | matched | `retry.maxRetries` caps retry attempts, default 3. | settings.md:124 | ca/suite/agent-session-retry-events, ca/agent-session-retry | serum/settings_tests "retries are as many as the file says" |
| C388 | matched | `retry.baseDelayMs` sets the first exponential backoff delay, default 2000. | settings.md:124 | ca/agent-session-retry | serum/settings_tests "every file means what it means to pi"; ai/retry_tests |
| C389 | matched | `retry.maxAgentDelayMs` caps the retry delay, default 60000. | settings.md:124 | ca/agent-session-retry, ca/settings-manager | serum/settings_tests "every file means what it means to pi"; ai/retry_tests |
| C390 | matched | `retry.provider.timeoutMs` sets the provider request timeout, default httpIdleTimeoutMs. | settings.md:124 | ca/sdk-stream-options, ca/suite/regressions/7572-provider-retry-settings-merge | "every file about slow and busy providers means what it means to pi"; it holds until an answer begins |
| C391 | matched | `retry.provider.maxRetries` sets provider-level retries, default 0. | settings.md:124 | ca/sdk-stream-options, ca/suite/regressions/7572-provider-retry-settings-merge | "every file about slow and busy providers means what it means to pi"; ai/patience_tests "a request goes out again when the provider may take it the next time" |
| C392 | matched | `retry.provider.maxRetryDelayMs` caps server-requested delays, default 60000, with 0 for no limit. | settings.md:124 | ca/sdk-stream-options, ai/provider-retry | "every file about slow and busy providers means what it means to pi"; ai/patience_tests "a wait over the limit ends the request at once, and 0 is no limit" |
| C393 | matched | `shellPath` sets the shell executable, with a leading ~ expanded. | settings.md:142, shell-aliases.md:18 | ca/settings-manager, ca/shell-path-exists | serum/settings_start_tests "commands get the shell and the first line of the file"; serum/tools bash_tests |
| C394 | matched | `shellCommandPrefix` is prepended to every shell command. | settings.md:142, shell-aliases.md:38 | ca/settings-manager | serum/settings_start_tests "commands get the shell and the first line of the file"; serum/tools bash_tests |
| C395 | matched | `npmCommand` sets the command used for npm lookup and installation. | settings.md:142 | ca/package-manager, ca/config | `resources/store_tests "packages are installed, updated and removed as in pi"`, `packages_command_tests` |
| C396 | todo | `selfUpdateCommand` sets the argv that updates Pi, from user settings only and below PI_SELF_UPDATE_COMMAND. | settings.md:142, cli.md:273 | ca/config, ca/package-command-paths | - |
| C397 | matched | `packages` lists npm, git and local package sources. | settings.md:153 | ca/package-manager | `resources/found_tests`, next to what pi found in 150 projects; `packages/source_tests` |
| C398 | matched | `extensions` lists extension files or directories, relative to the settings directory, with absolute and ~ paths allowed. | settings.md:153 | ca/package-manager | `resources/found_tests`; `talk_args_tests "extensions come from packages, settings and folders, and a project's only once it's trusted"` |
| C399 | matched | `skills` lists skill files or directories. | settings.md:153 | ca/package-manager | `resources/found_tests`; `resources_tests "packages bring skills and prompt files after all others, and settings choose among them"` |
| C400 | matched | `prompts` lists prompt-template files or directories. | settings.md:153 | ca/package-manager, ca/suite/regressions/2753-reload-stale-resource-settings | `resources/found_tests`; `resources_tests "packages bring skills and prompt files after all others, and settings choose among them"` |
| C401 | matched | `themes` lists theme files or directories. | settings.md:153 | ca/package-manager | `resources/themes_tests` |
| C402 | matched | `enableSkillCommands` registers skills as /skill:name, default true. | settings.md:153 | - | Paired PTYs disable suggestions. editor_settings_tests.blood checks removal and restoration of /skill:name. |
| C403 | matched | Resource lists accept globs, `!pattern` exclusions, `+path` inclusion and `-path` exclusion, and combine user and project entries. | settings.md:153 | ca/package-manager | Found as in pi (`resources/found_tests`, and for themes `resources/themes_tests`) |
| C404 | matched | `-builtin:mcp`, `-builtin:llama.cpp`, `-builtin:codemode` and `-builtin:tool-search` in extensions disable built-ins, and project entries override the user's. | settings.md:153 | ca/package-manager, ca/resource-loader, ca/package-command-paths | `built_ins_tests "settings turn them on and off as in pi"` (357 recorded from pi), `built_ins_tests "a conversation has those that are on, and makes room for an extension's"` |
| C405 | matched | `collapseChangelog` condenses changelogs after an update, default false. | settings.md:170, packages.md:80 | - | serum/changelog_tests "collapsed news name the newest version and the command" |
| C406 | todo | `enableAnalytics` opts in to analytics and creates a tracking ID, default false. | settings.md:170 | ca/first-time-setup | - |
| C407 | todo | `warnings.anthropicExtraUsage` warns once that an Anthropic subscription login may use paid extra usage, default true. | settings.md:170 | ca/interactive-mode-anthropic-warning | - |

## Configuration

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C408 | matched | User configuration lives in ~/.pi/agent, moved by PI_CODING_AGENT_DIR, --agent-dir or the SDK's agentDir. | configuration.md:7 | ca/agent-dir-arg, ca/sdk-session-manager | `--agent-dir` is C80, and `SERUM_CODING_AGENT_DIR` is read by `agent_dir` in packages/serum/catalog.blood |
| C409 | matched | `<agent-dir>/settings.json` holds user settings. | configuration.md:7 | ca/settings-manager | serum/settings_tests |
| C410 | matched | `<agent-dir>/keybindings.json` holds custom keybindings. | configuration.md:7 | ca/config-selector-keybindings | Editor shortcuts in `parity/reconcile_terminal.py`. Other contexts tracked under T34. |
| C411 | matched | `<agent-dir>/mcp.json` holds MCP servers for all projects. | configuration.md:7 | ca/mcp-command | Serum: `serum/mcp_list_tests.blood` |
| C412 | todo | `<agent-dir>/models.json` holds endpoints, models and overrides. | configuration.md:7 | ca/agent-dir-arg | - |
| C413 | todo | `<agent-dir>/auth.json` holds saved API keys and OAuth credentials. | configuration.md:7 | ca/auth-login, ca/auth-logout | - |
| C414 | todo | Key and header values in config files can be literals, environment references or `!command` output, with command results cached. | - | ca/resolve-config-value, ca/config-value-migration | Uppercase literals are not turned into variable names |
| C415 | matched | SYSTEM.md in the agent directory or a trusted project's .pi replaces the system prompt, the project file winning. | configuration.md:7, configuration.md:26 | ca/resource-loader | `.serum` and `~/.serum/agent`. serum/trust_tests "a conversation has the project's files only with it"; serum.resources/resources_tests |
| C416 | matched | APPEND_SYSTEM.md in the agent directory or a trusted project's .pi adds to the system prompt, the project file winning. | configuration.md:7, configuration.md:26 | ca/resource-loader | `.serum` and `~/.serum/agent`. serum.resources/resources_tests |
| C417 | matched | extensions, skills, prompts and themes folders are discovered in the agent directory and in a trusted project's .pi. | configuration.md:7, configuration.md:26 | ca/resource-loader, ca/package-manager, ca/extensions-discovery | Themes: `resources/themes_tests` |
| C418 | todo | `.pi/settings.json` holds project settings and is created only when something is written. | configuration.md:26 | ca/settings-manager | - |
| C419 | matched | `.pi/mcp.json` holds project MCP servers. | configuration.md:26 | ca/mcp-command | `mcp/config_tests.blood` for reading it, next to what Pi made of 229 pairs of files; `serum/mcp_add_tests.blood` for changing it |
| C420 | matched | Loads AGENTS.md or CLAUDE.md from the agent directory, the working directory and every parent, without needing trust. | configuration.md:41 | ca/resource-loader | Serum: `context files come from the user's folder and from every folder above the work`, and 600 random folder trees against pi's loader |
| C421 | matched | AGENTS.override.md replaces AGENTS.md or CLAUDE.md in its own directory only. | configuration.md:41 | ca/resource-loader | Serum: `context files come from the user's folder and from every folder above the work`, and 600 random folder trees against pi's loader |
| C422 | matched | In a git worktree nested in its main repository, a context file duplicated in the main repository is loaded once. | - | ca/resource-loader | Serum: `a worktree inside its repository has the repository's file once`, and 600 random folder trees against pi's loader |

## Environment

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C423 | todo | Sets AI_AGENT=pi and PI_CODING_AGENT=true for child processes in CLI and RPC use, but not in SDK use. | environment-variables.md:11 | - | - |
| C424 | different | Passes PI_SESSION_ID, PI_SESSION_FILE, PI_PROVIDER, PI_MODEL and PI_REASONING_LEVEL to bash and powershell tool commands, resolved per command. | environment-variables.md:20 | ca/sdk-session-manager, ca/agent-session-dynamic-tools | PI_SESSION_FILE is unset for unsaved sessions; not given to ! commands. Serum's are `SERUM_*`: `a command can see which session and model it's part of` |
| C425 | todo | Custom shell tools get the same variables before spawnHook, and exposeSessionEnvironment false removes them, inherited ones included. | environment-variables.md:51 | ca/agent-session-dynamic-tools | TypeScript API |
| C426 | matched | PI_CODING_AGENT_DIR sets the config directory, below --agent-dir. | environment-variables.md:75 | ca/agent-dir-arg | serum/command_line_tests "command line: the folder for settings and being offline count for every command, wherever they stand" |
| C427 | matched | PI_CODING_AGENT_SESSION_DIR sets session storage, below --session-dir. | environment-variables.md:75 | - | `SERUM_CODING_AGENT_SESSION_DIR`, as W155: serum/settings_start_tests "conversations are kept where the file says, after the flag and the environment" |
| C428 | todo | PI_PACKAGE_DIR overrides the package directory for Nix or Guix store paths. | environment-variables.md:75 | ca/package-command-paths | - |
| C429 | matched | PI_OFFLINE disables startup requests to pi.dev, and also package installs and update checks. | environment-variables.md:75, packages.md:7 | ca/package-manager, ca/package-command-paths | `SERUM_OFFLINE`, as C110: serum/update_tests, serum/catalog_tests "offline, no list is asked for" |
| C430 | matched | PI_SKIP_VERSION_CHECK disables only the version check at start, not explicit `pi update` checks. | environment-variables.md:75 | ca/version-check, ca/package-command-paths | `update_tests`, with SERUM_SKIP_VERSION_CHECK |
| C431 | todo | PI_SELF_UPDATE_COMMAND sets the update command, split on whitespace, above the setting. | environment-variables.md:75 | ca/config, ca/package-command-paths | - |
| C432 | matched | PI_CODEMODE_MAX_WORKERS limits codemode workers alive at once, default 2, ignoring invalid values and queueing the rest. | environment-variables.md:75 | ca/codemode-worker-admission | `SERUM_CODEMODE_MAX_WORKERS`, W448 |
| C433 | matched | PI_CACHE_RETENTION=long asks for extended prompt caching where supported. | environment-variables.md:75 | ai/cache-retention, ca/cache-warmer | `SERUM_CACHE_RETENTION`, M516 |
| C434 | todo | PI_SHARE_VIEWER_URL overrides the /share viewer address. | environment-variables.md:75 | - | Default https://pi.dev/session/ |
| C435 | todo | PI_RADIUS_GATEWAY overrides the gateway used by /bug uploads. | environment-variables.md:75 | - | - |
| C436 | todo | PI_CLEAR_ON_SHRINK=1 clears empty rows on shrink, below the setting. | environment-variables.md:75 | - | - |
| C437 | matched | PI_HARDWARE_CURSOR=1 shows the hardware cursor. | environment-variables.md:75 | - | serum/terminal_keys_tests "cursor: the setting goes before PI_HARDWARE_CURSOR, and without both there is none", and run in a real terminal |
| C438 | matched | PI_CLIPBOARD_OSC52=1 also sends copied text to the terminal with OSC 52. | environment-variables.md:75 | ca/clipboard | The same OSC 52 text as Pi 1.12.0 in `parity/reconcile_clipboard.py`. |
| C439 | matched | PI_HYPERLINKS forces OSC 8 links with 1, 0 or auto. | environment-variables.md:75 | tui/terminal-image | serum/terminal_abilities_tests, and run in a real terminal |
| C440 | matched | PI_PROGRAM_STATUS forces OSC 7501 status reports with 1 or 0, otherwise Pi reports once the terminal confirms support. | environment-variables.md:75 | tui/terminal, ca/program-status-reporter, ca/startup-ui-program-status | serum/program_status_tests "status: a variable forces it or turns it off", and run in a real terminal |
| C441 | matched | OSC7577_TOKEN from the terminal makes Pi report its resume command, and is removed from child environments. | environment-variables.md:75 | tui/program-resume, ca/program-resume-reporter | serum/program_resume_tests, and run in a real terminal |
| C442 | matched | PI_IMAGE_PROTOCOL forces kitty, iterm2, none or auto. | environment-variables.md:75 | tui/terminal-image | All four values: side by side with Pi 1.12.0 in `parity/reconcile_pictures.py`. |
| C443 | matched | PI_TRUE_COLOR forces true colour with 1, 0 or auto. | environment-variables.md:75 | tui/terminal-image, ca/resource-loader-theme | serum/terminal_abilities_tests, serum/chat_theme_tests, and run in a real terminal |
| C444 | matched | PI_TUI_ESC_TIMEOUT sets the wait after a lone ESC, default 10 ms or 100 ms over SSH. | environment-variables.md:75 | tui/terminal | serum/terminal_keys_tests "keys: a lone Escape waits 10 ms, 100 ms over SSH, or as long as PI_TUI_ESC_TIMEOUT says", and run in a real terminal |
| C445 | todo | VISUAL and EDITOR choose the external editor when externalEditor is unset. | environment-variables.md:75 | ca/settings-manager | - |
| C446 | todo | HTTP_PROXY and HTTPS_PROXY route outbound requests through a proxy. | environment-variables.md:75 | ca/http-dispatcher | - |
| C447 | todo | PI_EXPERIMENTAL=1 turns on experimental features. | - | ca/experimental | Undocumented |

## Project trust

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C448 | todo | Pi can read, change and execute anything its user account can, with no built-in sandbox and no approval per tool call. | security.md:9 | - | A design fact the port must state too |
| C449 | matched | Asks for a trust decision when it finds .pi settings, mcp.json, resource folders, SYSTEM.md or APPEND_SYSTEM.md, or project .agents/skills here or in a parent. | security.md:35, security.md:27 | ca/trust-manager, ca/trust-selector | A bare .pi folder does not count. serum/trust_tests "each of a project's own files needs it", "150 changes mean what they mean to pi" |
| C450 | matched | Granting trust loads project settings, MCP servers, extensions, skills, templates, themes, prompt files and missing packages; declining skips them. | security.md:35, security.md:27 | ca/resource-loader, ca/settings-manager, ca/package-command-paths | Themes: `resources/themes_tests`, `chat_theme_tests "theme files of a project count only when it's trusted, and win over the user's"` |
| C451 | matched | Reads the project's sessionDir before trust is decided. | security.md:27, security.md:35 | - | serum/trust_tests "where a project keeps conversations counts before it, as in pi" |
| C452 | matched | User and command-line extensions can answer the project_trust event, and the first yes or no wins. | security.md:59 | ca/package-command-paths, ca/resource-loader | As W280: serum/opening_tests "trust: an extension decides about a project before its own extensions load" |
| C453 | matched | Saves decisions by canonical path in trust.json, with the closest parent's decision applying and beating defaultProjectTrust. | security.md:59 | ca/trust-manager, ca/trust-selector, ca/package-command-paths | Case-insensitive on Windows. serum/trust_tests "150 changes mean what they mean to pi", "a folder behind a link has one answer" |
| C454 | matched | `/trust` saves a decision for future runs, for the folder or its parent. | security.md:59 | ca/trust-selector | As T22: serum/checked_picker_tests "trust confirmation uses the displayed parent path once and removes the child override" |
| C455 | matched | A project without protected resources is trusted automatically unless a saved Do not trust decision exists. | - | ca/project-trust-saved-decision | serum/trust_tests "the flag goes first, then the saved answer, then the setting" |
| C456 | matched | Print, JSON and RPC modes never prompt: always loads project resources, while ask and never skip them. | security.md:75 | - | Only the chat asks. serum/trust_tests "a conversation has the project's files only with it" |

## Isolation

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C457 | todo | Runs whole inside plain Docker from a small Node image, keeping settings in a named volume and working in the mounted /workspace. | containerization.md:7, containerization.md:30, containerization.md:34, containerization.md:56, containerization.md:72 | - | Setup recipe; needs Docker |
| C458 | todo | Runs whole inside Docker Sandboxes with `sbx run --kit docker.io/sbx/pi-kit:latest pi`, or once with `sbx exec <name> -- pi -p`. | containerization.md:82, containerization.md:105 | - | Needs Docker Sandboxes |
| C459 | todo | Accepts a placeholder ANTHROPIC_OAUTH_TOKEN that the sandbox proxy swaps for the real Claude token. | containerization.md:88 | - | The sandbox does the swap; needs a Claude Pro or Max plan |
| C460 | todo | Runs whole inside an OpenShell sandbox created with `openshell sandbox create --name pi-sandbox --from pi -- pi`. | containerization.md:121, containerization.md:125, containerization.md:134 | - | Needs an OpenShell gateway |
| C461 | todo | Works on files uploaded to and downloaded from a remote OpenShell sandbox. | containerization.md:142 | - | OpenShell feature, not Pi code |
| C462 | todo | The example Gondolin extension routes read, write, edit, bash, grep, find, ls and ! commands into a local micro-VM while Pi stays on the host. | containerization.md:153, containerization.md:161, containerization.md:172 | - | TypeScript extension; needs Node.js 23.6 and QEMU; host environment variables are visible in the VM |

## Packages

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C463 | matched | Installs `npm:` packages into a Pi-managed directory, treating versioned specifications as pinned. | packages.md:33 | ca/package-manager | `resources/store_tests "packages are installed, updated and removed as in pi"`, `packages_command_tests` |
| C464 | different | Installs git packages from git:, https:// or ssh:// sources with an optional ref, and bare host/path or git@ forms only with the git: prefix. | packages.md:33 | ca/package-manager, ca/package-manager-ssh, ca/git-ssh-url | `resources/store_tests "packages are installed, updated and removed as in pi"`, `packages/source_tests`; Unsafe install paths are rejected. An address with a password or token is refused, see CLONE-MAP |
| C465 | matched | Loads local packages in place without copying, resolving relative paths from the settings file. | packages.md:33 | ca/package-manager, ca/package-command-paths | Found as in pi (`resources/found_tests`, and for themes `resources/themes_tests`) |
| C466 | matched | Updating a git package follows new or rewritten remote history, and keeps a pinned tag or commit in place. | packages.md:33 | ca/git-update | `resources/store_tests "packages are installed, updated and removed as in pi"` |
| C467 | todo | A package that fails to install at startup is skipped with a warning and tried again next start or /reload. | packages.md:7 | ca/package-manager, ca/resource-loader | - |
| C468 | matched | `-e npm:...` or a git source tries a package for one run, caches it under tmp/extensions and checks it on every start. | packages.md:7 | ca/package-manager, ca/git-update, ca/resource-loader | `resources/store_tests "packages for one run are fetched, refreshed and found as in pi"`; with real git too. Exact versions and checked-out commits are not checked; offline uses the cache |
| C469 | matched | A package without a manifest exposes its extensions, skills, prompts and themes folders. | packages.md:46 | ca/package-manager | Found as in pi (`resources/found_tests`, and for themes `resources/themes_tests`) |
| C470 | matched | A `pi` manifest in package.json lists resource paths and globs with exclusions relative to the package root. | packages.md:46 | ca/package-manager, ca/suite/regressions/7187-malformed-package-manifest | Found as in pi (`resources/found_tests`, and for themes `resources/themes_tests`) |
| C471 | todo | The pi-package keyword, pi.image and pi.video control the listing in the pi.dev package gallery. | packages.md:46 | - | Website feature |
| C472 | matched | After an update shows new changelog entries of extension packages once, on a fresh launch, recording the version silently the first time. | packages.md:80 | ca/interactive-mode-extension-changelog, ca/changelog | As T301 |
| C473 | matched | `pi.changelogPath` points to another changelog inside the package, or `""` disables it. | packages.md:80 | ca/package-manager | Found as in pi (`resources/found_tests`), and shown as T301 |
| C474 | matched | Installs a package's own dependencies for npm and git sources, without installing peer dependencies. | packages.md:100 | ca/package-manager | `resources/store_tests "packages are installed, updated and removed as in pi"`; npm, pnpm and Bun |
| C475 | todo | Supplies pi-ai, pi-agent-core, pi-coding-agent, pi-tui and typebox to extensions at run time. | packages.md:100 | ca/extensions-discovery, ca/suite/regressions/11156-pi-ai-models-virtual-module | Relies on running TypeScript modules |
| C476 | todo | Warns when a package lists host-provided packages in dependencies. | packages.md:100 | ca/resource-loader | - |
| C477 | matched | A package entry in object form filters each resource type by list, `[]`, `!pattern`, `+path` and `-path`, only narrowing the manifest. | packages.md:118 | ca/package-manager | Found as in pi (`resources/found_tests`, and for themes `resources/themes_tests`) |
| C478 | matched | A project entry replaces the same user package, or with `autoload: false` only adjusts it. | packages.md:147 | ca/package-manager | Found as in pi (`resources/found_tests`, and for themes `resources/themes_tests`) |
| C479 | matched | Treats npm names, git URLs without ref and resolved local paths as identity, so SSH and HTTPS forms load once. | packages.md:147 | ca/package-manager, ca/package-manager-ssh | Found as in pi (`resources/found_tests`, and for themes `resources/themes_tests`) |

## Shell

| Id | State | Pi can | Docs | Tests | Notes |
|---|---|---|---|---|---|
| C480 | matched | Runs each command in a new non-interactive `bash -c`, the same shell for the bash tool and for ! and !! commands. | shell-aliases.md:7 | ca/windows-shell-config, ca/bash-close-hang-windows | Both go through `run_shell`: serum/tools/bash_tests, serum/rpc_bash_tests, serum/chat_shell_tests |
| C481 | todo | On Unix uses /bin/bash, then bash on PATH, then sh. | shell-aliases.md:7, shell-aliases.md:85 | ca/shell-path-exists | bash-only setup such as shopt fails under sh |
| C482 | todo | On Windows uses the configured path, then Git Bash in Program Files, then that of git.exe on PATH, then bash.exe on PATH. | shell-aliases.md:7 | ca/windows-shell-config, ca/shell-config-cache | Windows only |
| C483 | todo | The powershell tool uses PowerShell 7 when found, otherwise Windows PowerShell, or reports that none exists. | shell-aliases.md:7 | ca/powershell-config | Windows only |
| C484 | matched | Joins the prefix and command with a newline and runs the prefix before every bash tool, ! and !! command. | shell-aliases.md:38, shell-aliases.md:89 | - | serum/tools/bash_tests "bash uses the shell and the prefix from the settings"; serum/rpc_bash_tests for `!` and `!!`. An interactive prefix would hang on input |
| C485 | todo | Bash aliases work after a prefix of `shopt -s expand_aliases` and sourcing an alias file. | shell-aliases.md:50 | - | - |
| C486 | todo | The prefix does not apply to extensions that provide their own shell tool. | shell-aliases.md:81 | - | - |
