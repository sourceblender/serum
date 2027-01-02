# Changelog

All notable changes to Serum will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project will use [Semantic Versioning](https://semver.org/spec/v2.0.0.html)
once it leaves pre-alpha.

each release has its own section. what's on `main` but not out yet is under "Unreleased", and so are we.

## [Unreleased]

### Changed

- the session list and the session tree wear your theme now. so does the list that `serum --resume` opens with. the row you're on gets its own background instead of inverted colors.
- `grep` and `find` don't need `ripgrep` and `fd` anymore. they search with Blood itself, find the same things, and list them in the same order every time. a pattern they can't search for is an error that says why.
- CI checks the merged changelog against the base branch so new entries stay out of released versions.

### Added

- Many more npm packages work in extensions: Node's streams, `events`, `util`, `assert`, the rest of `fs`, `os` and `process`,
  `timers/promises` and the web's `WritableStream` and `TransformStream` are there. `execa`, `winston`, `pino` and `fs-extra` are some of them.
- Sign in to Meta with a Muse plan: `serum auth login meta` or `/login`. Serum shows a code, gets a key that lasts a day, and asks
  for the next one by itself.
- Extensions can wait for a program with `execSync`, `execFileSync` and `spawnSync`, and lend it the terminal with `tui.stop()` and
  `tui.start()`. With Pi's example `interactive-shell.ts`, `!vim notes.txt` opens `vim` from the chat.
- GitHub Copilot is a provider, with the token in `COPILOT_GITHUB_TOKEN`.
- Sign in to GitHub Copilot: `serum auth login github-copilot` or `/login`, also at your company's GitHub Enterprise. Serum
  shows a code, turns on the models that your plan leaves undecided, and lists only those that the plan has.
- iTerm2 shows pictures between the text in regular mode, also those that extensions draw.
- `/share` in the chat uploads the conversation and gives you the link: to your Radius organization when you're logged in there,
  and else as a secret gist with the GitHub CLI. `sessionShareDestination` picks one.
- Extensions can import Pi's built-in providers from `@earendil-works/pi-ai/providers/all`. Requests they send by themselves take an
  `env` with settings for Azure, Google Cloud and Amazon, and pictures and decisions take a key.
- `serum auth login radius` also sets up Radius's MCP server, once, and leaves your other servers alone.
- The footer shows `(sub)` or `(payg)` when a Radius gateway reports how the selected model is billed.
  The terminal warns when that model switches from membership credits to pay-as-you-go in the same session, and RPC clients are told too.
- Radius is a provider. Set `RADIUS_API_KEY` or use `/login`, and Serum starts with the model that Radius recommends for your
  account. Gateways of your own work like it, with `"oauth": "radius"` and a `baseUrl` in `models.json`.
- Sign in to xAI with SuperGrok or X Premium, and to Kimi Code: `serum auth login xai`, `serum auth login kimi-coding` or
  `/login`. Serum shows a code to enter in a browser on any device, and renews the login by itself.
- OpenAI Codex is a provider, for a ChatGPT Plus or Pro plan: `serum auth login openai-codex` or `/login`, in the browser or with a
  code (`--no-browser`). It has GPT-5.6 and GPT-6 models and needs no API key.
- A provider in `models.json` can have `"api": "pi-messages"`, Pi's own protocol, which gateways such as Radius speak.
- Rebind `app.interrupt` in `keybindings.json` to stop a reply or a running `!` command. The chat shows the
  chosen shortcut while it works.
- A provider in `models.json` can have `"api": "openai-codex-responses"`, which a ChatGPT plan is served with. Signing in with
  ChatGPT for it isn't there yet. It keeps a WebSocket open and only sends what is new. If that fails, it goes on over HTTP.
- Claude works without a key on a server that has an identity, by workload identity federation.
- Serum warns about an extension package that lists Pi's own packages or TypeBox under `dependencies`, since Serum brings those.
- Seventeen more settings can be changed in `/settings`: automatic compaction, pictures and their width, the cursor, empty rows
  in the regular mode, progress in the tab, how waiting messages go out, the time limit for silent providers, hiding what the
  model thinks, what shows at the start, trust in new projects, the second Escape and what `/tree` shows.
- `/hotkeys` in the chat lists the keyboard shortcuts, with your own keys and those of your extensions.
- `sourceInfo` says where each command, skill, prompt and tool really came from: your folders, the project's, a list in the
  settings, a package with its name, or this run alone. Extensions and programs that use `--mode rpc` get it.
- The menu after `/` says what each command does, what to type after it, and who brought it. `/thinking` completes its levels, and
  extensions suggest arguments for their commands with `getArgumentCompletions`.
- An extension can look models up with `getModel()`, read keys with `getEnvApiKey()`, and say who speaks an API with
  `registerApiProvider()`, as it imports them from `pi-ai` in Pi.
- On Linux with X11, Ctrl+V pastes text and pictures without `xclip` or `xsel`. When the program that has the clipboard doesn't
  answer, the chat says so after two or three seconds, and you can type meanwhile. Copying still needs one of the two.
- Questions, sign-in and the session tree listen to your own keys from `keybindings.json`, and the lines on screen name them.
  The tree's keys can be changed too (`app.tree.*`).
- Settings under Pi's older names count as before (`queueMode`, `skills` with `customDirectories`, and others), and get today's names the next time Serum saves something.
- The chat opens with the model lists it has and looks for newer ones in the background, so a slow network no longer holds it up.
  `/scoped-models` opens at once too, and takes newer models in while you choose. A list that's already on its way isn't fetched twice.
- A regular screen mode: with `--tui-mode regular`, or `"tuiMode": "regular"` in your settings, the chat stays in the terminal's own
  screen. You scroll, select and search with what your terminal has. "TUI mode" in `/settings` changes it while the chat is open.
- Summaries of older conversation, of branches, and skills that you call stand in the chat as one line. A click opens one, and
  Ctrl+O all of them. After `/compact`, the chat shows what was kept, and the summary below it.
- `!commands` run while an answer is being given. You see what they print below the answer, and Esc stops one that outlasts it.
- `/tree` and `/compact` work while Serum answers. Choosing a place in the tree, or a summary, stops the answer first. What you
  send during a summary goes out after it. It used to stay in the queue until you sent something else.
- With `--mode rpc`, prompts are refused while a branch is summed up, as during `/compact`, and other requests are answered
  at once. `get_state` says `isCompacting` then.
- Extensions can rebuild `read`, `write`, `edit`, `bash`, `grep`, `find` and `ls` with their own ways to reach files and run
  commands, so the tools work over SSH or in a container. Pi's `ssh.ts` example runs as it is. A `spawnHook` changes the command,
  folder or environment of `bash`.
- Extensions can start programs with `spawn`, `exec` and `execFile` from `node:child_process`.
- Extensions can have several files, import JSON, and use packages from npm that are installed next to them. They also get `URL`,
  `node:readline`, `fs.watch`, `createReadStream`, `process.stdout`, `parseFrontmatter` and the command line in `process.argv`.
- Extensions can run an agent of their own with `@earendil-works/pi-agent-core`, on your models or on a made-up one for tests. They
  also get the rest of `pi-ai` that Serum can serve, `typebox/value`, `typebox/compile`, and `node:crypto` for
  hashes and random values.
- Extensions can import most of `@earendil-works/pi-coding-agent` now: `generateSummary`, `compact` and what goes with them,
  `SessionManager`, `SettingsManager`, `loadSkills`, `parseArgs`, `generateDiffString` and 23 of the chat's components, such as
  `ToolExecutionComponent` and `TreeSelectorComponent`. They can also make a picture smaller, copy text, find a model by a part of
  its name, and read a project's instructions. `Buffer` has all that Node's has, and `node:fs` can open files and read or
  write parts of them.
- Extensions can send forms and files: they have `Blob`, `File` and `FormData` now. So npm packages like `@anthropic-ai/sdk` work.
- Extensions have `fetch()`, with `Headers`, `Request`, `Response`, `TextEncoder`, `TextDecoder` and `ReadableStream`. So the
  examples in Pi's docs that ask a server for its models work. Requests go through your proxy.

### Fixed

- Extensions have `Intl`, in English: `localeCompare`, `toLocaleString`, dates with time zones, numbers, lists, plurals and `Segmenter`
  give what they give in Node. `yargs`, `ora`, `luxon` and `string-width` are some of the packages that needed it.
- Extensions have `AsyncLocalStorage`, `AsyncResource` and the rest of `node:async_hooks`. A value goes along with everything that's
  started inside `run()`: promises, timers, files and programs.
- Extensions have `node:zlib`, `CompressionStream` and `DecompressionStream`. Gzip and deflate work both ways, Brotli and Zstandard can be read.
- Extensions have `node:http`, `node:net` and `node:dns`: they can ask, and also answer, like a small web server. `axios`, `node-fetch`, `ws`
  and `playwright-core` are some of the packages that needed it.
- Extensions have `node:https` and `node:tls`, as client and as server. They trust whom Node 24 trusts, and whom `NODE_EXTRA_CA_CERTS`
  names. `got` and `cheerio` work with it.
- Extensions have `MessageChannel`, `BroadcastChannel`, `MessageEvent` and `navigator`, and `structuredClone` hands over what's in `transfer`.
- In extensions, `localeCompare()` sorts as in Node and no longer by character codes, and dates are written `1/2/2027`, not `01/02/2027`.
- In extensions, `os.cpus()` on Linux no longer counts one processor too many.
- In extensions, a web `ReadableStream` calls `pull` as soon and as often as in Node, and holds as much as its strategy says.
- In extensions, `fs.open` with a callback gives the number of the open file, as in Node, and not a `FileHandle`.
- Extensions: fields of TypeScript classes get their values as in Pi. A field that a class declares again without a
  value, and one that a `static {}` block sets, came out differently. `??` next to `yield`, minified modules and names in quotes
  (`export { ui as "left-hand" }`) load too, so packages such as `glob` and `rimraf` work.
- An extension that changes `PATH` gets its programs from there. Without a `PATH`, they come from `/usr/bin` and `/bin`. Serum looked in its own `PATH` before, and `pi.exec` didn't pass on
  what an extension set in `process.env`.
- An extension's own request to Cloudflare's AI Gateway sends its key where the API wants it, no longer as the gateway's token.
- On Windows, Ctrl+V and Alt+V now ask PowerShell for a clipboard image, then for text if there is no image.
- Ctrl+C twice closes the chat also while Serum answers. The first one stops the answer, and it didn't count as one of the two.
  That also holds with a `!` command running beside the answer.
- `--extension` and `packages` in the settings take a folder that only has an `index.ts` or a `main` in its `package.json`.
- While a failed request waits to be made again, the chat counts down and says which keys stop it. It showed the error with a stray
  `\n` in it. Compaction and branch summaries say how to stop them too.
- An extension can run a `bash` of its own, made with `createBashToolDefinition`, without a handler for its updates. It used to get
  the first update in place of the result.
- Shortcuts such as `ctrl++` work when the terminal reports Shift along with the plus sign. With Kitty,
  you can also bind the same keystroke as `ctrl+shift+=`.
- `stream()` and `complete()` that an extension imports use the provider's key from the environment, and send the thinking level
  as it was asked for. Without a key nothing is sent to servers that speak OpenAI's chat completions either.
- Ctrl+D at a question of `serum auth login` cancels the login. It used to count as an empty answer, and the choice for Amazon
  Bedrock asked again.
- Shift+Enter starts a new line in Apple's Terminal, which sends the same for it as for Enter. It used to send the prompt.
- Ctrl+D leaves the chat again when nothing is typed. It had turned into a second Escape.
- With `app.clear` on another key, Ctrl+C no longer closes the chat at the first press. The line on screen names the key that stops an answer.
- `/hotkeys` shows your own key for `app.interrupt`. It always said Escape.
- When a gateway is on plain `http://` or a private network, the message says to add `--allow-http` or `--allow-private`.
- A tool no longer shows its old output after the conversation is drawn anew, as after `/tree`.
- After `/login` with LiteLLM its models are in `/model` right away, without starting Serum again. A wrong key or address is said at the login.

## [0.2.0] - 2027-01-02

Run `serum` to open the chat or `serum -p "your prompt"` to print the final reply. The older
`serum chat` and `serum run` commands still work. This release adds session management in the chat,
live theme and Git branch updates, and more ways to customize the editor and tool output.

Serum is still early pre-alpha. It has no built-in sandbox.

### Added

- a sign-in that an extension brings can show a code to enter on another device. it stays in the chat while the extension waits,
  Enter opens the page and copies the code, and Esc gives up. until now the chat didn't show it at all.
- the questions of such a sign-in keep what you answered before on the screen.
- Serum works behind a proxy: it goes by `HTTP_PROXY`, `HTTPS_PROXY` and `NO_PROXY`, or by `httpProxy` in your settings.
- `/llama` in the chat: load, unload and download the models of a llama.cpp router, with a search of Hugging Face and the
  progress on the screen. `/login llama.cpp` and `serum auth login llama.cpp` save where it is, and its key.
- After `/resume`, the chat says "Resumed session".
- Providers can tell that a request comes from Serum: it has a user agent with the version, and OpenRouter, NVIDIA and OpenCode
  get Serum's name as well. Headers in `models.json` go first.
- Programs that Serum starts can tell: `AI_AGENT=serum` and `SERUM_CODING_AGENT=true` are set for them.
- An extension's provider can answer `deferred`, with a handle to get the reply later. The session and JSON output keep the handle.
- `/new`, `/clone`, `/fork`, `/name` and `/import` in the chat: start over, copy the session, go back to something you said in a new
  session, name it, or bring one in from a file. `app.session.new` and `app.session.fork` can have keys of their own.
- The chat shows what the model thinks before it answers. Ctrl+T hides all of it and keeps that as `hideThinkingBlock` in the
  settings, and a click hides just one. Extensions can name what stands there instead with `ctx.ui.setHiddenThinkingLabel()`.
- The chat shows what tools do the way Pi does: a command with the end of its output and how long it took, a file with the lines
  that were read or written, and an edit with what it changes, before it's made. Calls show up while the model still writes them.
  Long output is folded. Ctrl+O opens all of it, and a click just one. Scripts show what the models they ask cost.
- When a session's folder is gone, the chat asks whether to go on here, make a copy here, or leave it. Before, it only said so.
- A provider in `models.json` may leave out its `apiKey`. Its models appear once `/login` or `serum auth login` has saved a key.
- Type while Serum answers. Enter sends a message that the model gets with its next request, and Alt+Enter one for when the
  answer is done. Alt+Up puts what still waits back into the editor, and so does Esc, which stops the answer. Alt+Enter no
  longer adds a line: use Shift+Enter or Ctrl+J. A prompt sent while extensions are still starting is kept, and sent after that.
- An extension's model can say where it stands among similar ones (`rank`) and have a short note (`label`). `--model`, the
  search and `--list-models` go by both.
- MCP servers hear that they can ask which folder a conversation is about. Servers on the newest protocol get the answer, too;
  calls to them used to fail. One that wants to ask you or the model something is refused, and the tool call says so.
- Serum keeps the provider's cache warm: before Anthropic forgets a long conversation, it asks for one more word when that costs
  less than sending everything again. `cacheWarming` is `idle`, `streaming` or `off`, also in `/settings`. `/session` says how it
  stands, `notices.cacheWarming` shows what it cost, and extensions decide with `cache_warming_decision`.
- `"notices": { "cacheMisses": true }` in `settings.json` shows a line under a reply that paid again for what the provider had in its
  cache: how many tokens, about how much, and whether another model or a long break is the likely cause. `compactionCosts` shows
  what a summary cost, and `reasoningDrops` that Anthropic or OpenAI left earlier reasoning out of a request.
- `serum` opens without a model or a key. `/login` asks for one and then picks a model of that provider.
- `get_session_stats` over RPC says how many messages, tokens and dollars a session took, and how full the context is.
- Extensions draw in the chat: their messages (`registerMessageRenderer`), what they save in a session (`registerEntryRenderer`), and
  a tool's call and result, for tools of others as well (`registerToolRenderer`).
- Extensions can rewrite Markdown on its way to the screen (`registerMarkdownTransformer`). What is saved stays as it was.
- Extensions can have keys of their own in the chat (`registerShortcut`), and what they show goes by your `keybindings.json`.
- Extensions hear an answer while it comes in (`message_update`), and can change all that the model is sent, the system prompt
  included (`context_with_system`).
- `/login` shows how each provider stands: whether it has a key, where that comes from, or that a saved command didn't give one.
  Entering the same `!command` again runs it again.
- Mermaid code blocks are drawn as diagrams in the chat, also while the reply comes in. `markdown.mermaid` in `settings.json` or
  "Mermaid diagrams" in `/settings` turns that off, or has it wait for the whole reply.
- In `/settings`, choose a session share destination and configure cache, compaction and reasoning notices individually.
- In `/settings`, change what prints on exit, scrollbar visibility, automatic copying on selection and wheel speed.
  Custom wheel counts stay available as you cycle through the choices.
- For programs that build on Serum: `serum.telemetry` records spans and measurements, and `stream_reply_within` records a
  model request with its time, tokens and cost, never its text. Serum itself sends nothing anywhere.
- `serum auth login amazon-bedrock` and `/login` save a bearer token or an AWS profile for Amazon Bedrock, or have it use the AWS
  login you already have. A saved profile goes before AWS keys and Bedrock tokens in the environment.
- When Amazon Bedrock refuses a request or breaks off, the session keeps Amazon's error code and request ID, which AWS support
  asks for.
- `/mcp` in the chat shows how your MCP servers are doing. Choose one to turn it on or off, for everything or only for this
  project, to change how the model gets its tools, to sign in or out, or to connect again. `/mcp login`, `/mcp logout` and
  `/mcp reconnect` do that without the menu.
- Serum's own parts can be turned off by name: `"extensions": ["-builtin:mcp"]` in settings, and the same for `codemode`,
  `tool-search` and `llama.cpp`. `-ne -e builtin:mcp` keeps one of them. An extension with its own `/mcp` takes the place of Serum's.
- `/mcp` and `/mcp login`, `/mcp logout` and `/mcp reconnect` work over RPC too, where the client gets the address to sign in
  at. `serum -p /mcp` prints how your servers are doing, and logs out and reconnects.
- Page through `/settings` with Page Up and Page Down. Settings and the theme menu show your configured selection keys.
- `/reload` reads settings, keys, extensions, skills, prompts, themes and context files again without leaving the
  conversation. Extensions have it as `ctx.reload()`.
- The chat shows a call of an MCP tool as `server/tool` with its arguments, also in a saved conversation whose server is gone.
- Search providers in `/login` and `/logout`. Editing the search selects the best match. Moving the text cursor keeps the highlighted provider. Page keys move eight rows.
- OpenRouter: only the models your key may use are listed, with its limits and prices. `serum update --models` gets all
  lists again.
- Bind `app.session.tree` and `app.session.resume` to open either picker without losing a draft. Paste takes priority
  when it shares a shortcut with a picker. You can also
  rebind model and thinking cycles. The previous model shortcut defaults to Alt+P on Windows and WSL.
- Use `/thinking` to browse levels or `/thinking high` to change this session. Ctrl+S saves a default.
- Use `/trust` to see the saved decision and current session side by side. Changes take effect on restart.
- In `/settings`, search for a model to set or clear its thinking level. The check mark stays on the saved level
  while you browse. Trusted project settings are shown, and changes are saved to your user settings.
  Clearing the active model’s override restores the default immediately.
- The chat draws Markdown: headings, lists, tables, links, formulas and colored code. Its colors go with your terminal's, or
  come from the `theme` setting or `--use-theme`: `system`, `dark`, `light`, `light/dark` or a theme file of your own.
- Save the active theme in `<agent-dir>/themes/<name>.json` to see new colors in the chat. If a save is incomplete,
  the last working colors stay in place.
- Choose the theme in `/settings`. The colors change while you browse, and only Enter keeps them.
- Serum knows more terminals, and asks tmux, before it shows links you can click. `terminal.hyperlinks` and `terminal.trueColor` in
  settings, or `PI_HYPERLINKS` and `PI_TRUE_COLOR`, turn links and true color on or off.
- Serum tells terminals that show it whether it works, waits for you, is done or has failed. `PI_PROGRAM_STATUS` forces that or
  turns it off. `terminal.showTerminalProgress` shows progress in the tab, and the window's title has the session and the folder.
- Shift+Enter adds a line in more terminals, and in tmux. Shortcuts work on keyboard layouts without Latin letters.
- `showHardwareCursor` shows the terminal's own cursor in the prompt, which input methods for Chinese, Japanese and Korean follow.
- A terminal that can bring programs back after a restart is told how to open your session again, with the tools you allowed.
- Extensions can add to the conversation when a turn ends or before Serum goes idle, and ask for one more answer.
- A command of an extension can begin a new session, fork this one or open another, and go on there.
- An extension can bring a complete provider object, for example one made with `createProvider`, with its own way to find a key.
- Plain `serum` opens the chat in the folder you're in, as `pi` does. Messages and `@files` go right after it.
- `-p` answers and exits. So does a pipe, and what comes through it goes in front of your message.
- `serum -r` picks a saved session from a list, `serum --export` turns one into a page, `-v` prints the version, and
  `--mode rpc` and `--list-models` are options like in Pi. `serum chat`, `run`, `rpc` and `list-models` still work.
- Undo with Ctrl+Z on Windows or Alt+Z in WSL. Both also accept Alt+V alongside Ctrl+V for paste,
  Ctrl+F for search and Ctrl+Up or Ctrl+Down to jump between prompts.
- Ctrl+V in the chat pastes files you copied, a picture or text. A picture is saved to a file, and its path goes in your prompt.
- Ctrl+X copies the address while you sign in somewhere, and a whole entry in `/tree` in any terminal.
- The chat shows the pictures that tools return, in Kitty, Ghostty and other terminals that can. iTerm2 shows them once you leave.
  `terminal.showImages`, `terminal.imageWidthCells` and `terminal.images` in settings change that.
- Pages from `/export` and `export_html` have the colors of the theme, and a theme file can name their backgrounds under `export`.
- Leaving the chat prints the command that brings the session back.
- The conversation stays in your terminal when you leave the chat. `"fullscreenExitOutput": "resume-hint"` in settings turns
  that off.
- `--agent-dir <folder>` keeps settings, keys and sessions somewhere else for one run, and `--offline` starts without looking
  for new versions, packages and model lists.
- `-p` with several prompts prints only the answer to the last.
- The list of saved sessions (`serum -r` and `/resume`) threads forks under their parents and shows how old each session is.
  Tab adds the other folders. It can sort, show paths, keep to named sessions, rename and delete, and search by
  words, `"phrases"` and `re:patterns`.
- What extensions draw has the colors of your theme, and extensions can list and switch themes (`ctx.ui.theme`, `setTheme`).
- An extension can bring image and classifier models together with the code that asks them (`images`, `classifiers`).
- Extensions can show screens of their own in the chat with `ctx.ui.custom()`: in place of the prompt, or as overlays on top of
  it. `setHeader`, `setFooter` and `setWidget` take components too, and `getEditorText` and the switch for full tool output work.
  Ctrl+C three times closes one that hangs.
- A provider from an extension can look up its own models while Serum runs (`refreshModels`), and keep them for the next start.
- `serum install`, `serum remove` and `serum list` for packages from npm, git and folders. Runs and the chat use their
  extensions, skills, prompt files and themes, and install what's missing.
- `-e npm:<package>` and `-e git:<repository>` try a package for one run.
- Themes also come from `themes` in settings, from extensions (`themePaths`) and from `--theme`. `--no-themes` leaves the others out.
- Extensions can add options to the command line with `pi.registerFlag` and read them with `pi.getFlag`. `serum --help` lists them.
- `serum config` turns extensions, skills, prompts and themes on and off, for you or with `-l` for one project.
- `serum update --extensions`, `serum update <package>` and `serum update --all` update packages.
- Extensions load from `~/.serum/agent/extensions`, a trusted project's `.serum/extensions`, and `extensions` in settings.
  `-e` takes folders too, and `-ne` leaves the others out.
- An extension of yours can decide whether a project is trusted (`project_trust`), and ask which way it went (`ctx.isProjectTrusted()`).
- Click extension choices and confirmation buttons, or place the cursor in extension answers, branch labels and summary instructions.
- Complete `/model` by provider and model in either order, and `/login` by provider name, ID or sign-in method.
- Open the model picker with `/model` or Ctrl+L. An exact name switches immediately and a partial name starts a search.
  Browse cached models while catalogs refresh. Tab switches between Scoped and All. Enter selects for this session,
  and Ctrl+S saves the default and adds it to an existing scope. If the provider loses its key while the picker
  is open, the current model and default stay unchanged.
- Remap or disable `/scoped-models` shortcuts in `keybindings.json`. The picker shows active shortcuts,
  supports page navigation and keeps the cursor on the same row after a keyboard toggle.
- Scroll and click rows in `/resume`, `/tree` and `/scoped-models`. Click in picker and transcript searches to edit the query.
- Start a prompt in the chat with `!` to run a shell command yourself, or with `!!` when the model shouldn't hear of it.
- Search the transcript with `Ctrl+Shift+F`. Use Enter, Shift+Enter or the arrows
  to cycle through matches. Escape returns to the draft.
- Drag across the visible prompt to copy text without moving the cursor. Use Ctrl+X when automatic copying is off.
- Rebind Tab, Up, Down and Escape for autocomplete. Ctrl+C still clears the prompt when the menu is open.
- Click in a prompt to position the cursor, or click an autocomplete row to insert it without submitting.
- Click a web link in an extension result to open it. Drag across the link to select its text.
- Drag across the transcript to select text. Double-click a word or triple-click a line.
  Hold the pointer at an edge to scroll. Selection copies automatically unless you set
  `fullscreenCopyOnSelect` to false, in which case Ctrl+X copies the selection.
- Copy the last assistant reply with `/copy` or Ctrl+X. Empty failed or interrupted replies leave the previous answer available.
- Scroll the transcript with the mouse wheel. Alt moves five times as far. Set
  `fullscreenWheelScrollLines` to `auto` or a fixed count from 1 to 100.
- Scrollbars and search highlights follow your theme. The current match is bold and inverted, and other matches are underlined.
- Drag the scrollbar or click its track to navigate. Click `Jump to latest message`
  or press Ctrl+End to follow new output, even after resizing.
  The first click on an auto-hidden track reveals it without scrolling.
  Set `fullscreenScrollbar` to `auto`, `always` or `hidden`.
- Every reply of a model says how long it took (`durationMs`), in `--mode json`, over RPC and in the session's file.
- `serum rpc` answers most of what Pi's RPC mode does: reading the conversation and its tree, queued messages, pictures,
  choosing the model and how hard it thinks, summing up, retries, shell commands of your own, and changing to
  another session. It opens without a model too.
- `/bug` makes a zip file with what helps to find a fault in Serum, without your keys. You choose whether the conversation
  goes in, or a summary of it, and who gets the file: Serum sends it to nobody.
  Only for a summary the conversation goes to your model. Without the conversation the words of errors stay out too.
- When the chat crashed, was killed or lost its terminal, the next start says so.
- `/debug` or Shift+Ctrl+D writes every row of the chat and the messages to `~/.serum/agent/serum-debug.log`.
  `PI_TUI_DEBUG_REDRAW=1` notes in `pi-tui-debug.log` there why the whole screen is drawn again.
- `/changelog` shows what changed in each release. After an update of Serum or an extension package, the next new conversation
  shows what's new, once. With `"collapseChangelog": true` in the settings that's one line.
- The chat starts with a list of the instructions, skills, prompt files and extensions it loaded, and the models to choose between.
  Ctrl+O or `--verbose` shows every path. `"quietStartup": true` or `"header"` in the settings hides it.
- `"outputPad": 0` in the settings takes the margin off the conversation. `markdown.codeBlockIndent` is what stands before the
  lines of a code block, and `markdown.showLinkUrls` shows where links lead. Two of them are in `/settings`, too.
- Links to files in replies open from terminals with clickable links, also when they name a line, as in `main.ts:12`.
- `SERUM_SELF_UPDATE_COMMAND`, or `selfUpdateCommand` in the settings, is what `serum update` runs instead of the installer, for a
  Serum that came from somewhere else.

### Fixed

- Stopping Serum also works while it reads something that never answers, such as a pipe nobody writes to.
- A terminal that brings a session back also repeats `-a` when you typed it together with another flag, as in `serum -ca`.
- Corrected the parity checklist for shared shortcuts, dropped reasoning notices and retained messages after compaction.
  Added regression checks for JSON output, replayed summaries and print-mode failures.

- A `models.json` with many providers and models is read much faster. Serum reads it again for each question that an
  extension asks a model.
- When an extension asks a model while something else of an extension runs, parts of the reply no longer overtake each other.
  Such a reply could end as "Its result doesn't fit".
- When a reply reaches its output limit, the chat keeps the partial reply and explains that it was cut short.
- In a terminal that doesn't say how big it is, Serum goes by `COLUMNS` and `LINES`.
- While a long reply comes in, only the part of it that changed is drawn again.
- When drawing takes long, the chat draws news less often, ten times a second at least. What you type still shows at once.
- A broken `models.json` is reported once over RPC when no model can be used, not twice.
- The footer follows Git branch changes while the chat is idle, including in linked worktrees and reftable repositories.
- The footer keeps accents and joined emoji together when shortening text. Markdown now counts the Malayalam
  dot reph correctly and distinguishes `❤️‍🔥` (two columns) from `❤️‍🔥‍😀` (three), as Pi does. The terminal grid
  can still differ from Pi for some characters.
- Colors above 15 from the 256-color palette, in themes and in what extensions draw, no longer turn into one of the first 16.
- `/scoped-models` shows unavailable entries with a strikethrough. Remove them with Enter and save with Ctrl+S.
  A missing entry no longer makes a partial selection count as all models. Enabling every available model
  lets Ctrl+P include new arrivals while retaining unavailable entries in settings.
- When extensions ask several things at once, the newest question comes first, as in Pi. The others come back as you left them.
  A question with a time limit counts down.
- Extensions can bring a prompt editor of their own, such as one with Vim keys (`ctx.ui.setEditorComponent`), add to what Tab and
  the list above the prompt offer (`addAutocompleteProvider`), and listen to every key (`onTerminalInput`). A component can say
  what it waits for (`blocked`), and your terminal is told.
- With `showHardwareCursor`, the terminal's cursor also stands in what extensions draw, so the window of an input method opens
  there. Extensions can wrap the methods of the screen they get, as in Pi.
- pi's components see the environment variables that an extension changes, and its screen classes can start.
- Tool output in the chat no longer shows terminal color codes or fragments of links as plain text.
  Reopened sessions and codemode show separate text blocks on separate lines.
- Pasted searches treat nonbreaking spaces like ordinary spaces in pickers.
- Slash suggestions rank skill names before matches on the `skill:` prefix. Search also finds versions in either
  order, so `codex52` can find `gpt-5.2-codex`.
- `/scoped-models` searches model names and labels and uses provider ranks to break close matches. Moving the
  search cursor keeps the highlighted row. Editor settings now show the strongest matches first.
- Starting in a folder that was deleted says so, where it ended without a word.
- The chat shows each warning about your settings, models and themes on a line of the conversation, and says it once. They used to
  share the one line above the prompt, and came back with every session you opened.
- Saving `/scoped-models` while `settings.json` is broken no longer makes extensions forget your settings.
- When `settings.json` breaks while the chat is open, the next session you open keeps the settings from before.
- `serum -p` prints only the last reply, once it's whole, as in Pi. It used to print what the model said before its tool calls too.
- With `--mode json` a failed reply no longer makes the exit status 1, and the messages after it are sent. The events say what
  went wrong.

## [0.1.0] - 2027-01-01

the first one you can install. it's early pre-alpha: flags and file formats will still change, and there is no built-in sandbox.

### Added

- Blood workspace with packages for the CLI, agent loop, providers, JSON Schema,
  terminal UI adapter, and MCP adapter.
- `serum run` streams one prompt through a LiteLLM / OpenAI-compatible gateway,
  including `--mode json` for Pi's JSONL event stream.
- `serum chat` holds a conversation in the terminal, with `/model`, `/scoped-models`, `/resume`, `/tree`,
  `/compact`, `/settings` and `/quit`.
- Cut words or parts of a line in chat. `Ctrl+Y` pastes the most recent cut, and `Alt+Y`
  cycles through earlier cuts. [#178](https://github.com/sourceblender/serum/pull/178)
- Keep the same part of a message in view when resizing a scrolled transcript.
- Browse recent prompts with Up and Down, including after resuming a session. Returning
  to your draft restores the text and cursor position. [#180](https://github.com/sourceblender/serum/pull/180)
- Move by word with `Alt+B` and `Alt+F`, undo edits with `Ctrl+-`, and start a new line
  with a backslash followed by Enter. [#183](https://github.com/sourceblender/serum/pull/183)
- Type `/` to find commands, templates and skills. Type `@` to search for files or press Tab
  to complete a path. [#185](https://github.com/sourceblender/serum/pull/185)
- Jump between prompts with `Ctrl+Up` and `Ctrl+Down`. Page keys move through
  suggestions while autocomplete is open.
- Press `Ctrl+]` or `Ctrl+Alt+]`, then type a character to jump to its next or previous
  occurrence in the draft. Press Escape or either shortcut again to cancel.
  During a jump, legacy Backspace cancels and Kitty Backspace deletes as usual.
- Use `Ctrl+Home` and `Ctrl+End` to jump to either end of the transcript. Bind
  half-page and single-line scrolling in `keybindings.json`.
- Move through a long draft with `Ctrl+Page Up` and `Ctrl+Page Down`. Plain `Page Up` and
  `Page Down` scroll the transcript with four rows of overlap.
- Bracketed pastes stay together across terminal reads. Undo removes the whole paste,
  and pasted text leaves autocomplete closed. Empty pastes leave the editor unchanged.
- Pastes over 10 lines or 1,000 characters appear as numbered markers. Sending the draft
  includes the full pasted text.
- Move over or delete a paste marker in one keystroke. Undo restores the full paste,
  even when deleting an earlier marker renumbers the rest.
- Up and Down remember the prompt column across short lines and wrapped rows.
- Word movement and deletion stop between Latin text, Han characters and katakana.
  Combining marks and joined emoji stay together.
- The prompt borders follow the current thinking level and switch to the shell color for `!` commands.
- Long prompts scroll with the cursor. The top and bottom borders show how many
  rows are hidden on each side.
- Remap or disable chat editor and completion menu shortcuts in
  `~/.serum/agent/keybindings.json`. [#186](https://github.com/sourceblender/serum/pull/186)
- Serum updates 59 legacy shortcut names in `keybindings.json` on startup. If both
  `cursorLeft` and `tui.editor.cursorLeft` are present, the namespaced setting wins.
  The tool expansion shortcut also follows your binding while an answer is streaming.
- In `/settings`, click to edit the search, scroll to select a row and click a setting to change it.
- Search `/settings` to toggle skill suggestions, adjust editor padding or change how many
  autocomplete items appear at once. [#189](https://github.com/sourceblender/serum/pull/189)
- `--model` and `--provider` pick a model by name, from the gateway or from any of 39
  providers whose key is set.
- `serum auth login` saves a provider's key, or signs in with an OpenRouter account or a ChatGPT plan.
  `auth check`, `auth logout` and the `auth print` commands go with it.
- `~/.serum/agent/settings.json` sets the usual model, thinking level, tools, retries and more.
- `serum run` asks again, up to three times, when a reply fails in a way that may pass.
- `serum run` saves each conversation. `--continue`, `--session`, `--session-id` and `--fork`
  go on with one; `--name`, `--session-dir` and `--no-session` say how it's kept.
- `serum run` sums up the older part of a conversation that is nearly too long for its model, and asks
  again when a request was refused for its length.
- Commands the model runs can read `SERUM_SESSION_ID`, `SERUM_SESSION_FILE`, `SERUM_PROVIDER`,
  `SERUM_MODEL` and `SERUM_REASONING_LEVEL`.
- The model gets a system prompt: what Serum is, its tools and their rules, and your `AGENTS.md` or `CLAUDE.md`
  files. `--system-prompt`, `--append-system-prompt`, `--no-context-files`, `SYSTEM.md` and `APPEND_SYSTEM.md`
  change it.
- `serum run` tells the model of the skills in `~/.serum/agent/skills` and `~/.agents/skills`, and
  `/skill:name` puts one in the prompt. `/name` becomes the text of `~/.serum/agent/prompts/name.md`.
  `--skill` and `--prompt-template` load others; `--no-skills` and `--no-prompt-templates` leave yours out.
- `--extension` loads a Pi extension written in TypeScript, without Node. It can add tools,
  watch what happens, block or change tool calls, change their results and what the model is
  sent, run programs, add `/commands`, read the conversation, keep notes
  in it, and send messages of their own. In `serum chat` it can also ask you questions and draw its own rows.
- MCP servers from `~/.serum/agent/mcp.json`, with `serum mcp add`, `remove`, `list`, `login` and `logout`. With `-l` they work
  on the project's `.serum/mcp.json`.
- `codemode` lets the model call tools from a script, and `tool_search` lets it find tools it wasn't offered.
- Scripts and extensions can ask models that classify and models that draw.
- `--list-models` and gateway model discovery cached under `~/.serum/agent`.
- Built-in tools: `read`, `bash`, `edit` and `write` by default, plus `grep`, `find`
  and `ls`. `--tools`, `--exclude-tools` and `--no-tools` choose among them.
- `/export` in `serum chat` saves the conversation as an HTML page, or the current branch as JSONL. `export_html`
  does the page in RPC.
- Over RPC, extensions can ask the client and show it things: `select`, `confirm`, `input`, `editor`, notices, statuses, widgets
  and titles. They also hear when somebody is being waited for (`ui_prompt_start` and `ui_prompt_end`).
- `--mode rpc` (or `serum rpc`) takes prompts, `abort`, and changes of model and thinking level as JSONL.
- `install.sh` installs a released Serum without Blood, and `serum update` brings in the newest release. `serum chat` says when
  there is one; `SERUM_SKIP_VERSION_CHECK` or `SERUM_OFFLINE` keeps it from looking.
- CI that installs Blood 0.0.28 and runs `blood test`, `blood check`, and
  `blood lint`.
- Port plan, capability checklist, and open-source repository files.
