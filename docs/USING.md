<p align="center">
  <img src="assets/using.png" alt="Using Serum: you type a sentence. It does things. Watch it the first few times." width="100%">
</p>

# Using Serum

you've done the [install](../README.md#try-it) and serum can [reach a model](PROVIDERS.md). now what?

if you run serum from source, `blood run serum.main --` works wherever it says `serum` here.

## before you point it at anything

Serum runs as you. The model can read, change and delete whatever you can, and Serum doesn't ask before
it acts. There is no built-in sandbox.

- Start in a folder that's under version control, with your work committed.
- The folder you start in is where commands run. It is not a fence: the tools can reach outside it.
- Text in files and command output can steer the model. Use a container or a separate user for code you
  don't trust.
- To let it look and not touch, take away the tools that change things:

```sh
serum -p --tools read,grep,find,ls "how does the login flow work?"
```

[SECURITY.md](../SECURITY.md) has the full trust model.

## just type it

```sh
cd your-project
serum
```

that's the chat, in the folder you're in. if you already know what you want, say it right away:

```sh
serum "find the failing test and fix it"
serum @notes.md @screenshot.png "make the page look like this"
serum "find the failing test" "now fix it"
```

`@` puts a file or picture in front of the first message. every further message waits for the answer to the one before.
a message that starts with a dash goes after `--`.

this page follows `main`, which is a little ahead of the newest release. 0.2.0 doesn't know these yet: `/hotkeys`, the regular screen
mode, `/tree` and `/compact` while it answers, Ctrl+V on X11 without `xclip` or `xsel`, a container or another machine for serum's
own tools, and `node:child_process` in extensions. its `/settings` has fewer settings, too. the rest go in `settings.json`.

## ask for something and get out

```sh
serum -p "find the failing test and fix it"
```

you get the last reply once it's whole, and your prompt back. if the model reaches for a tool, serum runs it, hands
back the result and lets it carry on until it's done talking. in a pipe you don't need the `-p`, and what comes in goes
in front of your message:

```sh
git diff | serum "anything here I'll regret?"
```

two things that surprise people:

- **the tools work quietly.** plain text mode prints the answer, not what it runs or says on the way. use
  the chat or `--mode json` when you want to see its hands. in json a reply that failed is one of the events, and the
  exit status stays 0.
- **a run doesn't know about the last one unless you ask.** each is saved, but a plain `serum -p` starts
  fresh. add `-c` to go on where you left off in this folder:

```sh
serum -p -c "now do the same for the other file"
```

a conversation can go on for as long as you like. when it's nearly too long for the model, serum sums up the
older part and keeps the latest part word for word. it tells you when it does. details get lost that way, so
repeat the ones that matter.

say it like you'd say it to someone who just walked in: what you want, where it is, and how to tell when
it's finished. "fix the bug" is a wish.

## watch it work

```sh
serum
# Or send a prompt immediately:
serum "find the failing test and fix it"
```

Enter sends the prompt. Shift+Enter, Ctrl+J, or Enter after a trailing backslash adds a line. Some terminals, such as
xfce4-terminal and those of JetBrains, send the same for Shift+Enter as for Enter. Ctrl+J works there. So does Apple's
Terminal, but there Serum asks macOS whether Shift is held, so Shift+Enter works. It doesn't over SSH.

you can go on typing while an answer is being given. Enter then steers it: the model gets your message with its next request,
after the tools it has called. Alt+Enter keeps the message until the answer is done. What waits stands above the prompt, and
Alt+Up puts it back into the editor (Ctrl+Q and Alt+Q on Windows and WSL). `/tree` shows the conversation so far, and choosing a
place in it stops the answer. `/compact` stops the answer, keeps what there is of it, and sums up. What you send during a summary
goes out after it. `!commands` run at once, below the answer.
Other commands, such as `/model`, have to wait until the answer is done. What you send while extensions are still starting goes out once they have.

Esc cancels a running answer, puts back what waits, and keeps the conversation open. So does Ctrl+C when the editor is empty.
With no answer running, Ctrl+C clears the draft. Press it twice within half a second to close, also during an answer. Ctrl+D closes, too, when the
editor is empty. Esc twice within half a second in the empty editor opens `/tree`. `"doubleEscapeAction"` in `settings.json`
makes that `"fork"` or `"none"`.

`/hotkeys` lists all keyboard shortcuts, with the keys from your `keybindings.json` and those of your extensions.
Questions, sign-in and the session tree follow that file as well, and the lines on screen name your keys.

Ctrl+G opens what you are writing in an editor of your own: `"externalEditor"` in `settings.json`, such as `"code --wait"`, then
`$VISUAL`, `$EDITOR`, and `nano` (Notepad on Windows). Save and close it to go on with the text. Ctrl+Z suspends Serum, and the
shell's `fg` brings it back. Native Windows can't do that.

| Key | What it does |
|---|---|
| `PgUp`, `PgDn` | scroll the conversation |
| `Ctrl+Home`, `Ctrl+End` | jump to the start or end of the conversation |
| `Alt+Enter` | send a message for when the answer is done, or the prompt when none is being given |
| `Alt+Up` | put the messages that wait back into the editor |
| `Ctrl+T` | show or hide what the model thinks. A click does that for one thought |
| `Ctrl+O` | open or fold what tools returned, summaries and skills. A click does that for one of them |
| `Ctrl+P`, `Ctrl+Shift+P` | cycle forward or back through available models |
| `Shift+Tab` | cycle thinking levels supported by the current model |

Start a prompt with `!` to run a shell command yourself, like `!git status`. The model sees the command
and its output with your next prompt. With `!!` it doesn't. Esc or Ctrl+C stops the command, and Ctrl+O shows
all of a long output.

Sessions are saved by default. When you leave, the conversation stays in your terminal, with the command that brings it back.
With `"fullscreenExitOutput": "resume-hint"` in your settings only the command is printed.

The chat takes the whole screen. `serum --tui-mode regular` leaves it in the terminal's own screen instead, below what was there. Then the
terminal scrolls, selects and searches, and the mouse is the terminal's too, so you choose things with the keyboard.
`"tuiMode": "regular"` in your settings does it every time, and "TUI mode" in `/settings` changes it while you talk.

Use `serum -c` to resume the latest session in this folder, `serum -r` to pick one from a list, `--session` to open a saved session by path or ID, or `--no-session` to
chat without saving. Send `/compact` to summarize the older part of the conversation.
Send `/resume` to search this folder's saved conversations. Use the arrow keys
to choose one and Enter to open it; Esc returns to the current conversation.
`/resume words` starts with the list filtered to those words. Opening a session
restores its model and history without sending a prompt.

more for when one session isn't enough, between responses:

| Command | What it does |
|---|---|
| `/new` | starts a new session. the old one stays in the list |
| `/fork` | lists what you said. pick something, and a new session starts from just before it, with your words back in the editor |
| `/clone` | copies the session as it is now and goes on in the copy |
| `/name my talk` | names the session. without a name it tells you the one it has |
| `/import talk.jsonl` | copies a saved session in and opens it. it never replaces a file. a path with spaces goes in quotes |

`/new` and `/fork` can have keys too: `app.session.new` and `app.session.fork` in `keybindings.json`.

if a session's folder is gone, serum asks: go on in this folder (it asks again next time), make a copy for this folder, or leave it.

In that list, and in the one of `serum -r`:

| Key | What it does |
|---|---|
| `Tab` | switch between this folder's sessions and those of every folder |
| `Ctrl+S` | sort by thread, by time, or by best match |
| `Ctrl+N` | show only sessions with a name |
| `Ctrl+P` | show where each session is saved |
| `Ctrl+R` | rename the session (only in `/resume`) |
| `Ctrl+D` | delete the session, after a yes. It goes to the trash if you have a `trash` command |

Type words to search, `"a phrase"` for exactly that, or `re:` and a regular expression.

Settings, keys and sessions are in `~/.serum/agent`. `serum --agent-dir <folder>` uses another folder for one run, and so does
`SERUM_CODING_AGENT_DIR` for every run. It goes for commands such as `serum auth login` too.

`/reload` reads your settings, keys, extensions, skills, prompts, themes and `AGENTS.md` files again, in the middle of the
conversation. the model and the tools you have stay as they are. an extension that no longer loads is left out, and the chat
says why. a project that had nothing to guard at the start, and now has its first `.serum` files, is saved as trusted.

`/export` turns the conversation into one HTML page you can open anywhere, offline too, in the colors of
[the chat's theme](#pick-its-colors). it has the whole tree, every branch you abandoned included. `/export notes.html` says where, and quotes are for
paths with spaces.
`/export notes.jsonl` saves just the branch you're on, as a session that `--session` opens again. the folder's own
session file is off limits.

`serum --export talk.jsonl` does the same for a saved session without opening it. put a path after it to say where.

`/share` puts that page where others can see it, and gives you the link. logged in to [Radius](PROVIDERS.md), it uploads the
branch you're on, along with the system prompt and the list of tools, and your organization there can read it. otherwise the
[GitHub CLI](https://cli.github.com/) makes a secret gist under your account. secret means nobody finds it by looking: whoever has
the link can read it. `gh gist delete` takes it back. escape stops an upload, though what already arrived stays there.

"Session share destination" in `/settings` picks one for good (`sessionShareDestination`: `auto`, `gist` or `radius`). with `radius`
it never falls back to a gist. the link to a gist opens in Pi's viewer, which reads the gist in your browser.
`SERUM_SHARE_VIEWER_URL` names another viewer.

read it before you share it: the page has your prompts, the files serum read and what commands printed. pictures that
a message links to on the web load when somebody opens it.

The chat takes the same options as `serum -p`, such as `--model`, `--thinking`, `--tools`, `--skill` or
`--system-prompt`. They hold until you close it, also when you open another session. `serum --mode rpc` takes them too.

The model comes from `--model`, `LITELLM_MODEL` or the provider default. Between answers,
send `/model provider/id` to switch models in the same conversation. A thinking
level can follow the ID, for example `/model groq/gpt-oss:high`. Run
`serum --list-models` to see the models your configured providers list.

Send `/scoped-models` to choose which models the cycle keys use. Enter toggles a
model; Ctrl+A enables all, Ctrl+X clears the list, Ctrl+P toggles a provider,
and Alt+Up/Down changes the order. Esc applies a changed choice to this conversation
and leaves an unchanged choice alone.
Ctrl+S also saves it as `enabledModels` in your `settings.json` for new
conversations. A search narrows the visible list; Ctrl+A and Ctrl+X then affect
only matching models. The list opens with the models Serum knows and takes newer
ones in while you look. What you changed stays.

The two lines at the bottom show the folder, its git branch and the session's name, and then what the session
has used: tokens in (↑) and out (↓), from the cache (R) and into it (W), how much of the last prompt came from
the cache (CH), the cost, and how full the context is. That turns yellow above 70% and red above 90%. Send
`/session` between responses for the whole list, with the session's file.

### copy and paste

Ctrl+V pastes what is on the clipboard: the paths of files you copied, else a picture, else text. A picture is saved
as a file in the temporary folder, and its path goes into your prompt. In a command that starts with `!` paths with
spaces get quotes. Another key goes into `keybindings.json` as `app.clipboard.pasteImage`.

`/copy` copies the last answer. Over SSH it also goes to your own computer, when your terminal can do that (OSC 52) and
the answer is under 75,000 bytes. `PI_CLIPBOARD_OSC52=1` does the same where serum can't tell that you are far away.

On Linux, copying needs `wl-clipboard` on Wayland, and `xclip` or `xsel` on X11. Pasting on X11 works without them.

While serum waits for you to sign in somewhere, Ctrl+X copies the address. if it shows a code instead, Enter opens the page
and copies the code. both stay on the screen, in case you'd rather type it into your phone.

### branch a conversation

Send `/tree` between responses to browse the saved conversation. Type to search,
use the arrow keys to move, and press Enter to select a point. Alt+Left and
Alt+Right fold and unfold branches, and Ctrl+O cycles the filters. Shift+L edits
the selected entry’s label. Ctrl+X copies the whole entry.

Choose whether to summarize the branch you are leaving. Selecting an earlier
user message brings its prompt back into the editor, where you can edit it
before sending. Esc cancels a running branch summary and returns you to the
tree without moving the conversation.

## choose its tools

| Tool | What it does | On by default |
|---|---|---|
| `read` | reads text files and images | yes |
| `bash` | runs a command | yes |
| `edit` | replaces exact text in a file | yes |
| `write` | creates a file or overwrites it | yes |
| `grep` | searches inside files | no |
| `find` | finds files by name | no |
| `ls` | lists a folder | no |
| `codemode` | runs a script that looks up and calls the other tools | with an MCP server |
| `tool_search` | finds tools the model wasn't offered, and offers them from then on | with a `deferred` MCP server |
| `list_mcp_resources`, `list_mcp_resource_templates`, `read_mcp_resource` | find and read what MCP servers share | with a `direct` MCP server that shares something |

| Flag | What's left |
|---|---|
| `--tools read,grep` | exactly these |
| `--tools +grep,-write` | the defaults, plus `grep`, minus `write` |
| `--exclude-tools 'w*'` | everything it had, minus what matches |
| `--no-tools` | nothing. it can only talk |

a plain list and the `+`/`-` kind don't mix. serum tells you so and stops.

taking away `write` and `edit` doesn't make it harmless. `bash` can write files too.

to have another set in every conversation, put it in your settings, below. the flags go on top of that.

## change what's usual

`~/.serum/agent/settings.json` holds what you want different every time. the names are pi's. leave out what's fine:

```json
{
  "defaultTools": ["+codemode", "-write"],
  "compaction": { "reserveTokens": 32000, "modelOverrides": { "groq/gpt-oss": { "keepRecentTokens": 8000 } } },
  "retry": { "maxRetries": 5 }
}
```

| Setting | What it does | Without it |
|---|---|---|
| `enabledModels` | the models you choose between. a new conversation starts with your default model if it's one of them, or else with the first. names, or patterns such as `groq/*` and `*sonnet*:high`. `--models a,b` does it for one time, and `--models ""` means all | all of them |
| `defaultProvider`, `defaultModel` | the model a new conversation starts with. both or neither. `--model` and `LITELLM_MODEL` go first | the first provider you have a key for |
| `defaultThinkingLevel` | how hard a model thinks, if it's known to think | `medium` |
| `modelThinkingLevels` | the same for one model, by `provider/id` | none |
| `thinkingBudgets.minimal`, `.low`, `.medium`, `.high` | how many tokens a model may think with at that level, if its API takes a number. `high` is also for the levels above it. at least 1024 tokens stay free for the answer | 1024, 2048, 8192 and 16384. Gemini 2.5 has its own |
| `sessionDir` | where conversations are kept. `--session-dir` and `SERUM_CODING_AGENT_SESSION_DIR` go first | `~/.serum/agent/sessions` |
| `theme` | the [colors of the chat](#pick-its-colors). `--use-theme` goes first | `system` |
| `quietStartup` | `true` starts the chat without its name and the list of what was loaded, `"header"` without the list. warnings still show. `--verbose` shows everything for one time | `false` |
| `tuiMode` | `"regular"` keeps the chat in the terminal's own screen, with its scrollback. `--tui-mode` goes first | `fullscreen` |
| `outputPad` | `0` lets the conversation begin in the first column, `1` leaves one free on both sides | `1` |
| `markdown.codeBlockIndent` | what stands before every line of a code block | two spaces |
| `markdown.showLinkUrls` | `true` shows where a link leads, even if you can click it | `false` |
| `shellPath` | the shell for commands | `/bin/bash` |
| `shellCommandPrefix` | a line to run before each command, such as `shopt -s expand_aliases` | none |
| `terminal.showImages` | shows the pictures that tools return, in terminals that can (Kitty, Ghostty and others) | `true` |
| `terminal.imageWidthCells` | how many columns wide they are at most | `60` |
| `terminal.images` | `"kitty"`, `"iterm2"` or `false`: how pictures are drawn. iTerm2 draws them in the chat with `tuiMode` `regular`, and in fullscreen once you leave | `"auto"` |
| `images.autoResize` | makes large pictures smaller before they're sent | `true` |
| `images.blockImages` | sends no pictures to any model, also not from scripts | `false` |
| `terminal.hyperlinks` | `true` or `false`: links you can click, or the address behind the text. `"auto"` finds out what your terminal can do. inside tmux it asks tmux | `"auto"` |
| `markdown.mermaid` | when Mermaid code blocks are drawn as diagrams: `"streaming"` from their first lines on, `"final"` once the reply is complete, `"off"` never. `/settings` has it as "Mermaid diagrams" | `"streaming"` |
| `terminal.trueColor` | `true` or `false`: all colors, or the terminal's 256 | `"auto"` |
| `showHardwareCursor` | shows the terminal's own cursor in the prompt, so that the window of an input method opens there | `false` |
| `terminal.clearOnShrink` | in the regular mode, writes everything again when something gets shorter, so no empty rows stay below. `PI_CLEAR_ON_SHRINK=1` does the same, and the setting goes first | `false` |
| `terminal.showTerminalProgress` | shows in the terminal's tab that serum is busy, if your terminal can | `false` |
| `steeringMode` | `one-at-a-time` or `all`: how many of the messages that are to reach the model while it works go with one request | `one-at-a-time` |
| `followUpMode` | the same for messages that wait until it is done | `one-at-a-time` |
| `notices.cacheMisses` | tells you under a reply when much of the conversation was paid for again instead of read from the provider's cache, with what likely caused it: another model, or a long break | `false` |
| `cacheWarming` | asks the provider for one more word before it forgets your conversation, when that costs less than sending it all again. `streaming` does it while a tool takes long, `idle` also for up to half an hour after the answer, and `off` never. a project can't change it | `idle` |
| `notices.cacheWarming` | says what that cost | `false` |
| `notices.compactionCosts` | tells you under a summary of the conversation or of a branch what it cost | `false` |
| `notices.reasoningDrops` | tells you when Anthropic or OpenAI left earlier reasoning out of a request, and why | `false` |
| `treeFilterMode` | what `/tree` shows at first: `default`, `no-tools`, `user-only`, `labeled-only` or `all` | `default` |
| `defaultTools` | the tools that are on. names replace the list, `+name` and `-name` change it | `read`, `bash`, `edit`, `write` |
| `codemode.mode` | `only` gives the model `codemode` and nothing else. it reaches the other tools from scripts | `on` |
| `codemode.inlineBudget` | how many tokens the prompt may spend on tools that only scripts can call | `0`, just their names |
| `compaction.enabled` | shortens a long conversation by itself. `/compact` works either way | `true` |
| `compaction.reserveTokens` | shortens when less than this is free | `16384` |
| `compaction.keepRecentTokens` | how much of the latest conversation stays word for word | `20000` |
| `compaction.modelOverrides` | the two above for one model, by `provider/id` | none |
| `branchSummary.reserveTokens` | what stays free when a branch is summed up | `16384` |
| `branchSummary.skipPrompt` | leaves a branch in `/tree` without asking for a summary, and without one | `false` |
| `retry.enabled` | asks again when a reply fails in a way that may pass | `true` |
| `retry.maxRetries` | how often | `3` |
| `retry.baseDelayMs` | the first wait. each one after it is twice as long | `2000` |
| `retry.maxAgentDelayMs` | the longest wait | `60000` |
| `retry.provider.maxRetries` | how often a request that a busy provider turned down goes out again, after the wait it asked for, before the reply counts as failed | `0` |
| `retry.provider.maxRetryDelayMs` | fails at once when a provider asks for a longer wait. `0` is no limit | `60000` |
| `retry.provider.timeoutMs` | how long until an answer has to begin | `httpIdleTimeoutMs` |
| `httpIdleTimeoutMs` | how long a provider may be silent, before an answer and in it. `0` or `"disabled"` is no limit | `300000` |
| `httpProxy` | the [proxy](#go-through-a-proxy), where `HTTP_PROXY` or `HTTPS_PROXY` isn't set. only your own settings count, not a project's | none |

`PI_HYPERLINKS` and `PI_TRUE_COLOR` do the same as `terminal.hyperlinks` and `terminal.trueColor` for one time, with `1`, `0` or
`auto`. `PI_IMAGE_PROTOCOL` does it for `terminal.images`, with `kitty`, `iterm2`, `none` or `auto`. the settings go first.

some terminals show how the programs in them are doing. serum tells those when it works, waits for you, is done or has failed, with
the session's name, the title of a question or the first line of an error. it never tells them your messages or the answers.
`PI_PROGRAM_STATUS=0` turns that off, and `1` is for a terminal that wants it but doesn't say so, such as one behind tmux.

`PI_HARDWARE_CURSOR=1` does the same as `showHardwareCursor`, which goes first. `PI_TUI_ESC_TIMEOUT` is how many milliseconds a lone
Esc waits for the rest of a key: 10 usually, 100 over SSH. set a higher number if Alt with a key acts like Esc.

a terminal can also bring your session back after it restarts, if it gives serum an `OSC7577_TOKEN`. serum then tells it the command,
with the flags you typed for tools, extensions, skills and instructions. leaving the chat takes the command back. programs that serum
starts never see the token.

most of these are in `/settings` too. what you change there counts as soon as you close it.

serum tells you when one of these makes no sense, and goes on without it. pi's other settings do nothing yet.
a project can have its own in `.serum/settings.json`. they go before yours, once you [trust the project](#trust-a-project).

## go through a proxy

serum goes by the same variables as most programs:

```sh
export HTTPS_PROXY=http://proxy.corp.example:3128
export NO_PROXY=localhost,.corp.example
```

`HTTP_PROXY` is for addresses that start with `http://`, and for `https://` too if there's no `HTTPS_PROXY`. a login goes in the
address: `http://name:password@proxy.corp.example:3128`. to have it without the variables, put `"httpProxy"` in your settings.

`NO_PROXY` lists what serum reaches directly: a name with everything under it, `*.name` for only what's under it, `name:port`, or
`*` for everything. if your models run on this machine, put `localhost` and `127.0.0.1` there.

without a proxy, serum keeps requests away from private networks unless you allow them there. behind one it can't: the proxy picks
the address and doesn't say which. `https://` only proves the server's name. so without that permission serum still refuses plain
`http://` names and names like `localhost` or `box`, but the proxy decides where the others lead.

models, sign-ins, model lists, updates and MCP servers all go that way, and the programs serum starts get the variables as well.
SOCKS proxies and proxies with an `https://` address don't work, and serum tells you.

## pick its colors

the chat draws headings, lists, tables, code and formulas, and colors them to go with your terminal: it asks for the terminal's
own text color, background and palette, and asks again when that turns light or dark. a terminal that doesn't answer gets
plain colors. the background always stays yours.

if you'd rather pick, send `/settings` and open Theme. the colors change while you look around, Enter keeps one and Esc
brings the old ones back. it's `theme` in `~/.serum/agent/settings.json`:

| `"theme"` | What you get |
|---|---|
| `"system"`, or nothing | colors made from your terminal's |
| `"dark"`, `"light"` | pi's two themes |
| `"light/dark"` | the first while the terminal is light, the second while it's dark |
| `"mine"` | your own |

your own is a JSON file in `~/.serum/agent/themes`, written like
[one of pi's](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/themes.md), and it goes by the `name`
inside. a [trusted project](#trust-a-project) can bring some in `.serum/themes`, and they win over yours. a file that isn't a
theme is named when the chat opens, and a theme that isn't there makes it `system`.

themes also come from [packages](#install-a-package), from the files and folders under `"themes"` in settings, and from
extensions. `serum --theme ~/sea.json --use-theme sea` tries one you've only just downloaded, and `--no-themes` leaves out all
but pi's two, `system` and what `--theme` names.

`serum --use-theme light` is for one time, and nothing is saved.

## trust a project

a project can bring its own `.serum` folder, with `settings.json`, `mcp.json`, `extensions`, `skills`, `prompts`, `SYSTEM.md` and
`APPEND_SYSTEM.md`, and skills in `.agents/skills`. these can start programs and tell the model what to do. so the chat asks before it
uses them, and keeps your answer in `~/.serum/agent/trust.json`. an answer counts for the folders below it too.

`serum -p` and `serum --mode rpc` never ask. without an answer they leave the project's files out. for one run, you decide:

```sh
serum -p --approve "what does this repo do?"
serum -p --no-approve "what does this repo do?"
```

`defaultProjectTrust` in your own `settings.json` is for projects without an answer: `"ask"`, `"always"` or `"never"`.

or let an extension of yours decide, so nobody has to ask you. this one trusts what's in your work folder:

```ts
export default function (pi) {
  pi.on("project_trust", (event) => ({
    trusted: event.cwd.startsWith("/home/me/work/") ? "yes" : "undecided",
  }));
}
```

the first `"yes"` or `"no"` counts, also over an answer you gave before. `"undecided"` leaves it to the next one, and in the
end to you. with `remember: true` it's saved like your own. only extensions of yours and those you name with `-e` are asked,
never the project's. later, `ctx.isProjectTrusted()` says how it went.

two things don't wait for your answer, as in pi, and `--no-approve` doesn't stop them either:

- `AGENTS.md` and its kin.
- the `sessionDir` of the project's settings. so a project you don't trust can still choose the folder your conversations
  are written to, and that can be a folder others can read. to choose it yourself, use `--session-dir` or set
  `SERUM_CODING_AGENT_SESSION_DIR`: both go before the project's.

and trust isn't a sandbox: the model's tools can do what you can, trusted or not.

## tell it how you work

put it in `AGENTS.md`: how to run the tests, what not to touch, how you like your commits. serum reads one from
the folder you're in and from every folder above it, and one for all your work from
`~/.serum/agent/AGENTS.md`. `CLAUDE.md` works too. an `AGENTS.override.md` stands in for the one beside it.

**this counts in every folder, also in a repo you just cloned.** what's in there goes to the model as
instructions, and it has your `bash`. `--no-context-files` leaves them all out.

you can change serum's own prompt too:

```sh
serum -p --append-system-prompt "Answer in French." "what does this repo do?"
serum -p --system-prompt reviewer.md "look at the last commit"
```

both take text or a file. `~/.serum/agent/SYSTEM.md` and `~/.serum/agent/APPEND_SYSTEM.md` do the same for every
conversation. with a prompt of your own serum leaves out its list of tools and its rules, but not your
`AGENTS.md`.

go on with an old conversation after changing any of this, and the model hears what changed.

## teach it something once

a **skill** is a folder with a `SKILL.md` in it: what it's for at the top, how to do it below. put yours in
`~/.serum/agent/skills`:

```markdown
---
name: house-style
description: How this team writes commit messages. Use whenever you write one.
---
every commit message starts with a verb and fits on one line.
```

the model only sees the name and the description, and reads the rest when a task calls for it. so the
description does the work. say when to use it. to skip the guessing, name it:

```sh
serum -p "/skill:house-style write one for the last change"
```

skills in `~/.agents/skills`, which other agents use too, work as well.

a **prompt file** is a prompt you're tired of typing. save it as `~/.serum/agent/prompts/words.md`:

```markdown
Read $1 and answer with only the number of words in it.
```

```sh
serum -p "/words notes.txt"
```

`$1` is the first word after the name, `$@` is all of them, and `${2:-something}` has a fallback.

`--skill` and `--prompt-template` load one from anywhere. `--no-skills` and `--no-prompt-templates` leave
yours at home. a project can have its own in `.serum/skills`, `.serum/prompts` and `.agents/skills`. serum loads those once you
[trust the project](#trust-a-project), because a stranger's repo shouldn't get to give your agent instructions without asking
you first.

## give it a tool of your own

an **extension** is a TypeScript file that adds to serum. pi's own work here, as they are:

```ts
// dice.ts
import { Type } from "typebox";

export default function (pi) {
  pi.registerTool({
    name: "roll_dice",
    label: "Dice",
    description: "Roll one die",
    parameters: Type.Object({ sides: Type.Integer({ description: "How many sides" }) }),
    async execute(id, { sides }) {
      return { content: [{ type: "text", text: String(1 + Math.floor(Math.random() * sides)) }] };
    },
  });
}
```

```sh
serum -p -e dice.ts "roll a d20 for me"
```

`serum -e dice.ts` has it too. to have it every time, put it in `~/.serum/agent/extensions`, or in a project's
`.serum/extensions` once you trust that project. there, what an extension prints with `console.log` shows up in the conversation,
and the model doesn't see it. if one gets stuck, Ctrl+C cancels it, and a second Ctrl+C leaves the chat.

there's nothing to install or build, not even node. use something we don't have yet and serum names it.

it can be more than one file, too: import your other files (`./words.ts`), JSON, or a package from npm that you installed next to it.
packages with native code don't work, but WebAssembly does: interpreted, so a long calculation takes longer than in pi. while an extension loads it can read files and run programs, but
serum's own tools and models answer it from `session_start` on.

an extension can run an agent of its own, too, with its own tools and prompt. `Agent` comes from pi's package, and `ctx.modelRegistry`
gives it your models and keys:

```ts
import { Agent } from "@earendil-works/pi-agent-core";

export default function (pi) {
  pi.registerCommand("second-opinion", {
    async handler(question, ctx) {
      const agent = new Agent({
        initialState: { systemPrompt: "You doubt everything.", model: ctx.model },
        streamFn: (model, context, { signal }) => ctx.modelRegistry.streamSimple(model, context, { signal }),
      });
      await agent.prompt(question);
      ctx.ui.notify(agent.state.messages.at(-1).content.map((part) => part.text ?? "").join(""));
    },
  });
}
```

pi's own functions come along, too. this command sums up your last message and everything after it, without touching the conversation:

```ts
import { generateSummary } from "@earendil-works/pi-coding-agent";

export default function (pi) {
  pi.registerCommand("catch-me-up", {
    async handler(_args, ctx) {
      const messages = ctx.sessionManager.getBranch().filter((entry) => entry.type === "message").map((entry) => entry.message);
      const from = messages.findLastIndex((message) => message.role === "user");
      const auth = await ctx.modelRegistry.getApiKeyAndHeaders(ctx.model);
      ctx.ui.notify(await generateSummary(messages.slice(from), ctx.model, 2000, auth.apiKey, auth.headers));
    },
  });
}
```

`SessionManager`, `SettingsManager`, `loadSkills`, the parts of the chat's screen and more are there as well. what only makes sense for
a program around pi, such as `createAgentSession`, isn't.

many npm packages work as well. Node's streams, `events`, `util`, `assert`, `fs`, `os`, `zlib`, `net`, `http`, `https`, `tls`, `async_hooks` and
`timers/promises` are there. `https` and `tls` trust whom Node 24 trusts, and whom `NODE_EXTRA_CA_CERTS` names. of `node:http2` there are only the names, so everything speaks HTTP/1.1. `zlib` reads Brotli and Zstandard but doesn't write them. `Intl` knows English only. for
the web there's `fetch()`.

`node:crypto` has hashes, HMACs and random values, but no encryption or signatures. hashing is slow for big files: a few megabytes
take a second or more.

an extension can ask the web with `fetch()`, also while it loads:

```ts
export default async function (pi) {
  const answer = await fetch("http://localhost:1234/v1/models");
  const { data } = await answer.json();
  pi.registerProvider("local", {
    baseUrl: "http://localhost:1234/v1", apiKey: "none", api: "openai-completions",
    models: data.map(({ id }) => ({
      id, name: id, reasoning: false, input: ["text"], contextWindow: 128000, maxTokens: 4096,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    })),
  });
}
```

it goes [through your proxy](#go-through-a-proxy), like what serum sends itself. as in pi, an extension may reach any address, also on
your own network and without encryption, and nobody asks you first. so only run extensions you trust.

an extension can also watch what happens and step in. this one keeps your agent off production:

```ts
export default function (pi) {
  pi.on("tool_call", (event) => {
    if (event.toolName === "bash" && event.input.command.includes("prod")) {
      return { block: true, reason: "not on new year's eve" };
    }
  });
}
```

`tool_call` can also change the arguments, `tool_result` what the tool said, and `context` what the model is
sent. if a `tool_call` handler breaks, the tool doesn't run. `context` doesn't show the system prompt;
`context_with_system` shows everything, and has the last word.

`message_update` comes for every piece of an answer: `message` is the answer so far, and
`assistantMessageEvent` what was just added.

`input` gets what you typed before anything else does, and `before_agent_start` what the model is told:

```ts
pi.on("input", ({ text }) => {
  if (text.startsWith("?")) return { action: "transform", text: `answer in one sentence: ${text.slice(1)}` };
});
pi.on("before_agent_start", ({ systemPromptOptions }) => {
  systemPromptOptions.sections.manners = "say please before you delete anything";
});
```

return `{ action: "handled" }` and the model never hears of it. return `{ systemPrompt }` to replace the whole prompt.
both last for one prompt. the tools you leave in `systemPromptOptions.selectedTools` stay that way.

`turn_end` comes after each answer and its tools, and `agent_before_settle` when there's nothing left to do. both can add
to the conversation and ask for one more answer:

```ts
let asked = false;
pi.on("agent_before_settle", ({ entries, outcome }) => {
  if (asked || outcome !== "completed") return;
  asked = true;
  const content = "read your own diff once more before you call it done";
  return { entries: [...entries, { type: "custom_message", customType: "nag", content, display: true }], continue: true };
});
```

`entries` takes messages (`custom_message`), data the model never sees (`custom`), a `context_edit` that replaces or removes what an
earlier message told the model, and a `compaction` with a summary of your own. if one of them can't be used, none is.
`event.context` shows what the model would see now. keep count, like `asked` does, or the two of them never stop talking.

`user_bash` gets the shell commands that you run yourself, with `!` in the chat or over RPC. Say what came of it, run it somewhere else, or return nothing
and it runs here:

```ts
pi.on("user_bash", ({ command }) => {
  if (command === "deploy") return { result: { output: "not on a friday", exitCode: 1, cancelled: false, truncated: false } };
  return { operations: { exec: (line, cwd, { onData, signal }) => onTheServer(line, { onData, signal }) } };
});
```

`exec` passes output on with `onData` and returns `{ exitCode }`. if the handler breaks, or returns something else, the command
doesn't run.

serum's own tools can work somewhere else too: on another machine, in a container, in a zip file if you must. rebuild one with your own
way to reach files or run commands, and keep the rest of it, the cutting, the numbers, the diffs:

```ts
import { createBashToolDefinition, createReadToolDefinition } from "@earendil-works/pi-coding-agent";

export default function (pi) {
  const there = { readFile: (path) => fetchFromServer(path), access: (path) => checkOnServer(path) };
  pi.registerTool(createReadToolDefinition(process.cwd(), { operations: there }));
  pi.registerTool(createBashToolDefinition(process.cwd(), {
    spawnHook: ({ command, cwd, env }) => ({ command: `source ~/.nvm/nvm.sh\n${command}`, cwd, env: { ...env, CI: "1" } }),
  }));
}
```

a tool with the name of one of serum's takes its place. there's one for each: `read`, `write`, `edit`, `bash`, `grep`, `find` and `ls`.
pi's own [`ssh.ts`](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/examples/extensions/ssh.ts) runs as it is:
`serum -e ssh.ts --ssh you@server`. `node:child_process` is there as well, except `fork`, if you'd rather do it all yourself. an extension can also lend the whole terminal to another program: pi's example `interactive-shell.ts` opens `vim` when you type `!vim notes.txt`.

you can also switch tools at any other time, even from inside a tool:

```ts
pi.registerCommand("look", {
  description: "look, don't touch",
  handler: () => pi.setActiveTools(["read", "grep", "find", "ls"]),
});
```

the model has them from its next request on, in the middle of a reply too, and they stay until something changes them.
come back to the conversation later, and it still has them. `pi.getActiveTools()` says which are on, and
`pi.getAllTools()` which there are, with what they do and where each one is from.

a tool can also say who may call it. put `exposure` next to its name:

| `exposure` | The model | Scripts |
|---|---|---|
| `"direct"`, or nothing | while it's on | while it's on |
| `"model-only"` | while it's on | never |
| `"codemode"` | once it's turned on | always, and the prompt names it |
| `"deferred"` | once it's turned on | always, and the prompt keeps quiet about it |
| `"hidden"` | never | never |

the last three take no room among the model's tools. it reaches the middle two from `codemode`, or finds them with
`tool_search`. check the spelling: a word that isn't in the table hides the tool. `defaultActive: false` leaves a tool
off until `--tools +name` or an extension turns it on.

you can also register tools later: in `session_start`, in a command, or in the middle of a tool. the model has them from
its next request on. register the same name again and the new one counts.

a tool with the name of a server's tool, or of `codemode` or `tool_search`, takes its place.

many tools? give those that belong together the same `namespace: { name, description, instructions, aliases }`. the
prompt then has one line for all of them, and a script reads the rest with `api("name")`.

do such tools take a while to get ready? announce them, and load them meanwhile:

```ts
const lab = { name: "lab", description: "the lab's machines" };
pi.registerPendingNamespace(lab, connect().then((tools) => tools.forEach(pi.registerTool)));
```

name the tools `lab__…`. a script that calls one before it's there waits for it, up to a minute. if the promise fails,
the script gets the reason. `pi.getPendingNamespaces()` lists those still on their way.

a tool can call other tools. `execute` gets a `ctx` as its last argument:

```ts
async execute(id, args, signal, onUpdate, ctx) {
  const { result, isError } = await ctx.executeTool("bash", { command: "git log --oneline -5" });
  return { content: isError ? [{ type: "text", text: "no git here" }] : result.content, details: {} };
}
```

that call is checked like one the model makes, your `tool_call` and `tool_result` handlers see it, and it never throws.
`ctx.tools` lists what you can call. the model only sees what your tool returns. wait for the calls you make: one that
still runs when your tool is done is stopped.

`ctx.modelRegistry` finds models and asks them, in handlers, commands and tools:

```ts
const judge = ctx.modelRegistry.findOfType("classifier", "typesafe", "jev-latest");
const sure = await ctx.modelRegistry.classify(judge, { state: { command }, questions });
const reply = await ctx.modelRegistry.complete(ctx.model, { systemPrompt: "Be short.", messages }, { maxTokens: 500, signal });
```

`find()`, `getAvailable()`, `getModelsOfType()` and the like say which there are. `classify()` and `generateImages()` take what
they take [in a script](#ask-other-models-from-a-script). `complete()` waits for a whole reply, `stream()` and
`streamSimple()` give it piece by piece. none of them throws: look at `stopReason` and `errorMessage`. serum uses its own keys,
and an option it doesn't know ends the call with an error that names it. if you must talk to a provider yourself,
`getApiKeyAndHeaders(model)` has the key. with `images.blockImages` on, no picture goes out this way either. what these
calls cost isn't in the session's total.

a tool can stand for others, the way `codemode` does, so you can write your own `codemode` or `tool_search`. it takes the
place of serum's:

```ts
pi.registerTool({
  name: "codemode",
  exposure: "model-only",
  // what the model reads about the tools, and which ones it doesn't get to see. asked before each request
  prepareLoadout: ({ callable }) => ({
    descriptions: { codemode: `runs a script that can call ${callable.map((tool) => tool.name).join(", ")}` },
    hiddenDeclarations: ["write"],
  }),
  // what the model hears when it calls a tool it doesn't have
  directCallError: (name) => (name.startsWith("mcp__") ? `call ${name} from a script` : undefined),
  // what a call may need, or "all". servers named in it are waited for
  reachesTools: ({ code }) => code.match(/mcp__\w+/g) ?? [],
  // label, description, parameters and execute as always
});
```

when a conversation gets too long, its older part becomes a summary. `session_before_compact` lets you write it
yourself, without asking the model:

```ts
pi.on("session_before_compact", ({ preparation }) => {
  const { messagesToSummarize, firstKeptEntryId, tokensBefore } = preparation;
  return { compaction: { summary: mySummary(messagesToSummarize), firstKeptEntryId, tokensBefore } };
});
```

return `{ cancel: true }` to keep the conversation as it is, or nothing to have the model write it as usual.
`session_compact` and `session_compact_failed` tell you how it went.

`ctx.compact({ customInstructions, onComplete, onError })` asks for a summary now. like in pi it stops the run that goes on,
and the summary follows. a command can wait for it:

```ts
pi.registerCommand("tidy", { handler: (args, ctx) => new Promise((resolve) => ctx.compact({
  customInstructions: args || undefined,
  onComplete: () => { ctx.ui.notify("all tidy"); resolve(); },
  onError: (error) => { ctx.ui.notify(error.message, "error"); resolve(); },
})) });
```

only commands can wait like that. everywhere else the summary comes after your handler is done.

`ctx.navigateTree(id, { summarize, customInstructions, replaceInstructions, label })` takes the conversation to another
entry of its tree, as `/tree` does. only commands have it. it answers `{ cancelled }`, and throws when there's no such
entry or an answer is on its way:

```ts
pi.registerCommand("again", { handler: async (_args, ctx) => {
  const question = ctx.sessionManager.getBranch().findLast((entry) => entry.message?.role === "user");
  if (question) await ctx.navigateTree(question.id, { summarize: true, label: "first try" });
} });
```

a command can also leave for another session: `ctx.newSession()`, `ctx.fork(id)` and `ctx.switchSession(path)`. they answer
`{ cancelled }`, and what you typed after the command goes on over there. `setup` fills a new session before it begins, and
`withSession` gets the new `ctx`:

```ts
pi.registerCommand("handoff", { handler: async (goal, ctx) => {
  await ctx.newSession({
    parentSession: ctx.sessionManager.getSessionFile(),
    setup: async (session) => { session.appendSessionInfo("handoff"); },
    withSession: async (next) => { await next.sendUserMessage(goal); },
  });
} });
```

the old `ctx` and `pi` are over after that and throw, so keep to what `withSession` gives you. the new session loads your
extension again: variables of the file start fresh.

`await ctx.reload()` does what `/reload` does. the command goes on after it, still in the old code, and its `ctx` and `pi` are
over too. so make it the last thing you do.

`fork(id)` goes back to before that prompt, and `{ position: "at" }` keeps everything up to and with that entry.

the requests to the model are yours too. `before_provider_headers` changes the headers (`null` removes one), and
`before_provider_request` the body, which looks the way that provider wants it:

```ts
pi.on("before_provider_headers", ({ headers }) => {
  headers["X-Team"] = "night shift";
});
pi.on("before_provider_request", ({ payload }) => ({ ...payload, temperature: 0 }));
```

your key isn't in `headers`, but setting `Authorization` replaces it. `after_provider_response` has the status and
headers of every answer, and `provider_stream_event` each raw piece of it.

an extension can bring skills and prompt files along, too. yours win when two have the same name:

```ts
pi.on("resources_discover", () => ({
  skillPaths: [`${import.meta.dirname}/skills`],
  promptPaths: [`${import.meta.dirname}/prompts`],
}));
```

in the chat it hears of a new model, and can keep you from leaving a conversation:

```ts
pi.on("model_select", (event) => console.log(`now talking to ${event.model.id}`));
pi.on("session_before_switch", () => ({ cancel: true }));
```

the same goes for `/tree`. `session_before_tree` hears where you're going and what you leave behind, and can write the
summary of that branch. `session_tree` comes after the move:

```ts
pi.on("session_before_tree", ({ preparation }) => {
  const { entriesToSummarize, userWantsSummary } = preparation;
  if (userWantsSummary) return { summary: { summary: mySummary(entriesToSummarize) }, label: "detour" };
});
pi.on("session_tree", ({ newLeafId, summaryEntry }) => console.log(`now at ${newLeafId}`));
```

`{ cancel: true }` stops the move. `customInstructions` and `replaceInstructions` change what the model is asked instead.

there, it can also ask you something. the tool waits for your answer:

```ts
pi.on("tool_call", async (event, ctx) => {
  if (!ctx.hasUI || event.toolName !== "bash" || !event.input.command.includes("rm ")) return;
  const sure = await ctx.ui.confirm("Really?", event.input.command, { timeout: 30_000 });
  if (!sure) return { block: true, reason: "the user said no" };
});
```

`ctx.ui.select` gives you a list to pick from, `ctx.ui.input` a line to fill in, `ctx.ui.editor` several lines to
edit, and `ctx.ui.notify` just says
something. in `serum -p` nobody can answer: `ctx.hasUI` is false, and a question counts as not answered at once.

`serum --mode rpc` passes it all on to the program that talks to it:

```json
{"type":"extension_ui_request","id":"5f0c…","method":"confirm","title":"Really?","message":"rm -r build","timeout":30000}
```

the answer has the same `id`, and `confirmed`, a `value`, or `"cancelled":true`:

```json
{"type":"extension_ui_response","id":"5f0c…","confirmed":true}
```

`select`, `confirm`, `input` and `editor` wait for one. `notify`, `setStatus`, `setWidget`, `setTitle` and `set_editor_text` don't.
if you hang up, whoever still waits counts as not answered.

extensions can hear that somebody is being waited for, to ring a bell say: `ui_prompt_start` and `ui_prompt_end`.

the question shows which extension asked. use the arrow keys and Enter to choose; Esc or Ctrl+C cancels just that
question. long text wraps; PgUp and PgDn let you read anything that does not fit. a Yes waits until you've reached the end of a long confirmation. your draft stays in the editor, and a second question waits its turn. a timed-out or withdrawn question
disappears without taking an answer from you.

`ctx.ui.setStatus("build", "3 of 12")` keeps a text at the bottom of the screen. call it again to change it, or with
`undefined` to take it away. there is more of that kind:

```ts
pi.on("session_start", (_, ctx) => {
  ctx.ui.setWidget("plan", ["1. look", "2. fix"]); // above your prompt. { placement: "belowEditor" } puts it below
  ctx.ui.setTitle("serum: fixing things");
  ctx.ui.setWorkingMessage("Thinking hard");
});
pi.registerCommand("again", {
  description: "puts a prompt in the editor, for you to change or send",
  handler: async (_, ctx) => ctx.ui.setEditorText("try that again, but slower"),
});
```

to run a program, use `pi.exec`. it gives you `stdout`, `stderr` and the exit `code`:

```ts
const { stdout } = await pi.exec("git", ["status", "--short"], { timeout: 5000 });
```

and this gives you a command. type `serum -p "/review main" -e review.ts`:

```ts
pi.registerCommand("review", {
  description: "Review what changed since a branch",
  handler: async (args) => {
    const { stdout } = await pi.exec("git", ["diff", args || "main"]);
    pi.sendUserMessage(`Review these changes:\n\n${stdout}`);
  },
});
```

`ctx.ui.theme` has the colors of your chat, for text in statuses, widgets and what an extension draws:
`ctx.ui.setStatus("build", ctx.ui.theme.fg("success", "green"))`. `ctx.ui.setTheme("light")` switches the chat to another theme and
saves that, and `ctx.ui.getAllThemes()` lists them.

what an extension adds to the conversation can look the way you like. a message or an entry has a renderer for its `customType`, and a
tool has `renderCall` and `renderResult`. you get what there is to show, and give back a component of `@earendil-works/pi-tui`:

```ts
import { Text } from "@earendil-works/pi-tui";

pi.registerEntryRenderer("build", (entry, { expanded }, theme) =>
  new Text(theme.fg("success", `built in ${entry.data.seconds} s`) + (expanded ? `\n${entry.data.log}` : ""), 1, 0));
pi.appendEntry("build", { seconds: 12, log: "no warnings" });
```

`expanded` is true while ctrl+o shows everything. without a renderer a message is shown in a box with its name, and an entry not at
all. a tool can leave out either part, and serum draws that one. `pi.registerToolRenderer((name, next) => next() ?? mine)` is for tools
of others that don't draw themselves. when a renderer fails, serum shows the message or the tool without it.

`pi.registerMarkdownTransformer((text, about) => text.replaceAll("-->", "→"))` changes Markdown on its way to the screen. the model and
the session keep what was really said. `about` says whose text it is (`messageType`), how wide it is, and whether more is coming
(`isStreaming`). your prompts, replies and the model's thinking are included; for others add `{ messageTypes: ["custom", "changelog"] }`.

an extension can also bring its own prompt, with vim keys for example: `ctx.ui.setEditorComponent((tui, theme, keys) => new MyEditor(tui,
theme, keys))`, where `MyEditor` extends pi's `CustomEditor`. without an argument serum's own prompt is back.
`pi.registerShortcut("ctrl+shift+u", { description: "Undo it all", handler: async (ctx) => … })` gives it a key in the chat. the keys
for stopping, sending, models and the like stay serum's: such a shortcut is skipped, and serum says so at the start. for any other key
the extension goes first. what you changed in `keybindings.json` counts here too.
`ctx.ui.addAutocompleteProvider((before) => …)` adds to what tab completes, and `ctx.ui.onTerminalInput((key) => …)` sees every key first:
`{ consume: true }` keeps it, and `{ data: "x" }` changes it.

extensions can talk to each other with `pi.events.on("my:event", (data) => …)` and `pi.events.emit("my:event", data)`.
`pi.getSettings()` is a copy of your `settings.json`.

an extension can bring an MCP server along: `pi.registerMcpServer("docs", { command: "docs-server", exposure: "direct" })`
takes what an entry of `mcp.json` has, and throws when something is wrong with it. it's there for this session only, and
at any time: one that comes later connects right away. `pi.unregisterMcpServer("docs")` closes it and takes its tools
away. if your `mcp.json` has a server of that name, yours counts.

a tool shouldn't flood the model. `truncateHead(text)` and `truncateTail(text)` from `@earendil-works/pi-coding-agent` keep
what fits into 2000 lines and 50 KB, and say what they cut. pi's other helpers for text, messages and tokens are there
too, like `serializeConversation` and `getAgentDir`. whatever isn't there yet says so when it's used.

`ctx.getContextUsage()` says how full the model's window is: `{ tokens, contextWindow, percent }`. right after a compaction
`tokens` is `null`, until the model has answered.

a command can wait for the answers, and go on from there:

```ts
pi.registerCommand("fix", {
  description: "Ask until the tests pass",
  handler: async (_args, ctx) => {
    for (let round = 0; round < 3; round++) {
      const { code, stdout } = await pi.exec("npm", ["test"]);
      if (code === 0) return;
      pi.sendUserMessage(`Fix what fails:\n\n${stdout}`);
      await ctx.waitForIdle();
    }
  },
});
```

`pi.registerFlag` adds an option to the command line, and `pi.getFlag` says what somebody typed:

```ts
pi.registerFlag("plan", { description: "Look, don't touch", type: "boolean", default: false });
pi.registerFlag("color", { description: "Paint it", type: "string" });
pi.on("session_start", () => { if (pi.getFlag("plan")) pi.setActiveTools(["read", "grep", "find", "ls"]); });
```

that's `serum --plan --color red`, and `serum --help` lists both. while the extension loads, `getFlag` only has the default. put
your prompt before the options, or after `--`: in `serum --plan "fix it"` the prompt would be the option's value, so Serum
stops and says so.

`ctx.isIdle()` says whether anything is being answered or summed up. `ctx.abort()` stops that, and `ctx.shutdown()` ends the
chat or `serum --mode rpc` once it's done. during a run, `pi.sendUserMessage("also this", { deliverAs: "steer" })` puts a message
before the next request, and `"followUp"` after the last answer. `ctx.hasPendingMessages()` says whether one still waits.
`await pi.setModel(ctx.modelRegistry.find("provider", "id"))` goes on with another model, or gives `false` when it has no key.
`pi.setThinkingLevel("high")` picks how hard it thinks, or the nearest the model can. both count from the next request, also
during a run. the conversation remembers them, and your settings stay as they are.

`ctx.scopedModels` are the models of `--models`, and `pi.on()` returns a function that takes the handler off again.

`ctx.getSystemPrompt()` is what the model is told right now. In a command, `ctx.getSystemPromptOptions()` has the parts
it's made of. Change them there and it stays that way until other tools are switched on or off.

`ctx.sessionManager` reads the conversation, and `pi.appendEntry("my-notes", { any: "data" })` keeps something in it that
the model doesn't see. it's still there when you go on with the conversation later.

does a tool of yours ask a model? return what that took as `usage`, next to `content`. `pi.appendUsage({ kind: "subagent",
provider, model, usage })` is for what isn't part of a tool's result, such as an agent with a session of its own. both
count in the session's totals.

start timers, connections and programs in `session_start`, not at the top of your file, and stop them in `session_shutdown`. serum
loads your extension for `serum --list-models` too, where no session ever comes. and each session loads it afresh, so don't count on
what a variable held in the last one.

`pi.sendMessage({ customType: "my-tool", content: "the build is red", display: true })` is for what the model should
see. add `{ triggerTurn: true }` to have it answered.

`setTimeout`, `setInterval`, `AbortController` and `console.log` work too. timers also go on while the model answers and while the
chat waits for you. with `serum -p`, what you log goes to stderr, so it never
ends up in the answer. so far they have node's `path`, `fs`, `os`, `url` and `process`, but not
its other modules.

## give it an MCP server

an MCP server is a program or a web address that offers tools. name it in `~/.serum/agent/mcp.json`:

```json
{
  "mcpServers": {
    "docs": { "command": "my-docs-server", "args": ["--quiet"], "description": "the handbook" },
    "tickets": {
      "url": "https://tickets.example.com/mcp",
      "headers": { "Authorization": "Bearer $TICKETS_KEY" },
      "toolExposure": { "search_*": "direct" }
    }
  }
}
```

or let serum write it. the rest of the file stays as it is:

```sh
serum mcp add docs --description "the handbook" -- my-docs-server --quiet
serum mcp add tickets --url https://tickets.example.com/mcp --bearer-token-env-var TICKETS_KEY
serum mcp remove docs
```

`-l` after `add`, `remove`, `login` or `logout` means the project's own `.serum/mcp.json`. serum reads that file once you've
trusted the project.

the model reaches a server's tools from scripts. each request only names the server, so a hundred tools cost no more
room than one. `codemode` comes on by itself for that, and a script looks up what it needs:

```js
return await api("docs")                          // what the server offers
return await api({ query: "find a ticket" })      // a search through all tools
return (await tools.mcp__docs__search({ words: "deploy" })).content[0].text
```

`"exposure": "direct"` gives the model all of a server's tools itself, and `toolExposure` picks single ones. those take
up room in each request, so pick. `"autoEnableCodemode": false` at the top of the file leaves `codemode` off.

like scripts a lot? with `"codemode": { "mode": "only" }` in your settings the model does everything in them, `read` and
`bash` included. turn `codemode` on with `"defaultTools": ["+codemode"]` if you have no servers.

scripts can also [ask other models](#ask-other-models-from-a-script). two scripts run at once, and more wait for their
turn. `SERUM_CODEMODE_MAX_WORKERS=4` makes it four.

no scripts? `"exposure": "deferred"` is the way in between. the model asks `tool_search` for what it needs, and calls
what that finds itself. what it found stays in the conversation, also when you come back to it with `--continue`.

```sh
serum mcp list                                  # what each server offers, and what's wrong with it
serum -p "find the ticket about the red build"
serum -p --exclude-tools 'mcp__tickets__*' "no tickets today"
serum -p --no-mcp "no servers at all"
```

never want them? `"extensions": ["-builtin:mcp"]` in your settings turns servers off for good, and `-e builtin:mcp` brings them
back for one run. `-builtin:codemode`, `-builtin:tool-search` and `-builtin:llama.cpp` work the same way, and
`serum config` has all four to switch. a trusted project's settings go over yours.

a server may change its tools while you talk. the model has the new ones from its next request on.

some servers also share things to read: pages, files, pictures. three tools find and read them, `list_mcp_resources`,
`list_mcp_resource_templates` and `read_mcp_resource`. they're there as soon as one server shares something, and the
model gets them the way it gets that server's tools: itself when it's `direct`, otherwise from scripts or `tool_search`.

some servers want to know who you are. sign in once, in the browser:

```sh
serum mcp login tickets      # opens the page, and waits five minutes for you (--timeout 60 for one)
serum mcp logout tickets
```

no browser on that machine? open the address on another one, and paste the address you end up at. the login is kept in
`~/.serum/agent/mcp-auth.json`, readable by you only, and renewed by itself. if a provider gave you a client of your
own, put it under `oauth`: `"oauth": { "clientId": "…", "clientSecret": "$TICKETS_SECRET", "scope": "read" }`.

a server of your own may take the key you have for a model provider. name that provider instead:
`"auth": { "provider": "litellm" }`. the key goes along with every message to the server's `url`, as it is at that moment.
if the server doesn't take it, `serum auth login litellm` saves another one.

in the chat, `/mcp` lists your servers and how they're doing. pick one to sign in or out, connect again, see its tools, turn
it off or change its exposure. that's saved in the file the server is in. "Disable in this project" goes into the
project's `.serum/mcp.json` instead. a server that an extension brought changes until you leave the conversation.

`serum -p /mcp` prints the same list, and `serum -p "/mcp reconnect tickets"` or `"/mcp logout tickets"` does that. signing in
from a script's side is `serum mcp login tickets`. over RPC, send `/mcp`, `/mcp login` and the others as a `prompt`. the
answer comes as a `notify`. a sign-in also sends an `input`: answer it with the address the browser ended up at, or
just let the browser finish.

the first prompt waits up to ten seconds for a server with `direct` tools, or with tools the conversation had found.
after that serum goes ahead without it and says so, and its `direct` tools join when it's there. other servers hold
nothing up: a script that calls a tool of theirs waits for them, a minute at most, and so does `tool_search`.
a server misbehaves? what it writes for its log is in `~/.serum/agent/mcp.log`, each message as soon as it comes, along
with why it couldn't connect. past 5 MB the file moves to `mcp.log.1`.

a server runs as you, with your files. only add ones you trust.

## install a package

a package brings extensions, skills, prompts and themes together, from npm, git or a folder:

```sh
serum install npm:@me/tool              # the newest version
serum install npm:@me/tool@1.2.3        # this version, which no update changes
serum install git:github.com/me/kit@v1  # a tag, branch or commit. Leave it out for the main branch
serum install ./kit                     # a folder, used where it is
serum list
serum update --extensions               # all of them. Or name one: serum update npm:@me/tool
serum remove npm:@me/tool
```

they're listed in `packages` in `~/.serum/agent/settings.json`. with `-l` it's the project's `.serum/settings.json` instead,
which has to be a project you trust. npm and git do the work, so you need them installed. to use pnpm or Bun, set
`"npmCommand": ["pnpm"]`.

an address with a password or token in it is refused, since settings and messages would show it. for a private repository,
set up a git credential helper, or use ssh: `serum install git:git@github.com:me/kit`.

to try one without installing it, name it for one run: `serum -e npm:@me/tool`, or `-e git:github.com/me/kit`. your settings
stay as they are. serum keeps it in `~/.serum/agent/tmp/extensions`, and looks for a newer one on each start, unless you named
an exact version or commit.

**a package runs with everything you can do**, and npm runs its install scripts. read it first.

a package in your settings that isn't there yet is installed when a run or chat starts. `SERUM_OFFLINE=1` stops that.

`serum config` lists every extension, skill, prompt and theme there is, from packages, settings and folders, and turns them on
and off one by one. Space changes the one you're on, and typing searches. `Tab`, or `serum config -l` from the start, is for
this project alone: there each file goes from what you have everywhere (dimmed) to its own on `[+]` or off `[-]`, and back.

a package's themes are in `/settings` with the others.
`serum update --all` updates serum as well. an update leaves a project's packages alone unless you've trusted the project.
`-ne` starts without extensions, for when one of them breaks.

## ask other models from a script

some models don't chat. one kind decides: you hand it some facts and a few questions, and it answers each with how sure it
is. the other kind draws. `models` has both, in the scripts that `codemode` runs, with the keys serum already has.

```js
await models.getAvailableOfType("classifier")     // the ones you have a key for. also "image" and "chat"
await models.getModelsOfType("image", "openrouter")   // all of a provider, key or not
await models.getModelOfType("classifier", "typesafe", "jev-latest")   // one, or undefined
```

chat models are only listed. `classify()` and `generateImages()` use nothing but the `provider` and `id` of the model you
give them, so `{ provider, id }` will do. when a provider says no they don't throw: look at `stopReason` (`"stop"`,
`"error"` or `"aborted"`) and `errorMessage`. a script asks four at once, the rest wait, so `Promise.all` over a long list is
fine. what they cost counts for the session.

[PROVIDERS.md](PROVIDERS.md#models-that-judge-models-that-draw) says how to add your own.

### Classify

```js
const jev = await models.getModelOfType("classifier", "typesafe", "jev-latest");
const result = await models.classify(jev, {
  state: { message: "the lid came off again!!" },     // any JSON object
  questions: {
    mood: { type: "choice", instructions: "How does the writer feel?", criteria: { fine: "Happy", cross: "Annoyed" } },
    urgency: { type: "score", instructions: "How soon do they need a reply?", criteria: ["whenever", "this week", "today"] },
    broken: { type: "bool", instructions: "Is something broken?", criteria: { true: "It doesn't work", false: "It works" } },
  },
});
if (result.stopReason !== "stop") return result.errorMessage;
return result.answers;
```

| Question | `criteria` | Its answer |
|---|---|---|
| `choice` | what each label means | `{ choice, probabilities, confidence }` |
| `score` | the levels, lowest first | `{ score, confidence }`, counted from 0 |
| `bool` | what `true` and `false` mean | `{ probability }` of `true` |

`images: [{ type: "image", data, mimeType }]` goes next to `state`, for models whose `input` has `"image"`. `data` is
base64, and what `tools.read()` gives for a picture fits as it is.

### Generate images

```js
// @options: {"timeout_ms": 300000}
const painter = await models.getModelOfType("image", "openrouter", "google/gemini-2.5-flash-image");
const result = await models.generateImages(
  painter,
  { input: [{ type: "text", text: "a red fox in the snow, watercolor" }] },
  { aspectRatio: "16:9", size: "2K" },     // both can stay away. other options throw
);
if (result.stopReason !== "stop") return result.errorMessage;
for (const block of result.output) block.type === "image" ? image(block) : text(block.text);
```

`input` also takes image blocks, to change or to go by. show a picture with `image(block)`: that saves it to a file too, and
says where. don't print its `data`, nobody can read that.

## choose how hard it thinks

```sh
serum -p --thinking high "why does this deadlock?"
```

the levels are `off`, `minimal`, `low`, `medium`, `high`, `xhigh` and `max`. what it was thinking goes to
stderr, so it never ends up in your output. [providers](PROVIDERS.md#naming-a-model) covers picking the
model itself.

## put it in a script

the reply is on stdout. thinking, warnings and errors are on stderr. so this does what you'd hope:

```sh
serum -p --tools read "write release notes from CHANGELOG.md" > notes.md
```

what you pipe in goes in front of the prompt, or is the prompt when there's no other.

| Exit code | What happened |
|---|---|
| `0` | it finished |
| `1` | the provider failed, including a `401` for a rejected key, or the reply hit the model's output limit |
| `2` | serum rejected the command or configuration before sending the prompt, for example because of an invalid flag or missing key |
| `130` | you pressed Ctrl-C. other signals give 128 plus their number |

`0` means the model stopped talking. it doesn't mean the model was right. check the work.

### a page of it

`serum --mode rpc` takes `export_html`, and `outputPath` if you care where it goes:

```json
{"id":1,"type":"export_html","outputPath":"talk.html"}
```

the reply has the path. during a run it waits for the run to end.

commands of your extensions don't wait: a prompt like `/status` runs at once, also while an answer goes on or another command
is busy, and its reply says `handled` when it's over. `abort` stops the answer and leaves the commands alone.

say more while it works: `steer` reaches the model with its next request, `follow_up` once it would have stopped.

```json
{"id":2,"type":"steer","message":"skip the tests folder"}
{"id":3,"type":"follow_up","message":"then write the changelog"}
```

these two and `prompt` also take pictures: `"images": [{"type": "image", "data": "<base64>", "mimeType": "image/png"}]`. large ones are
made smaller first, and the text then says so.

`queue_update` lists what waits, each time that changes. `clear_queue` takes it all back and gives you the texts. `abort`
doesn't: what waits goes out with your next prompt.

look at the conversation whenever you like. these are answered at once, also while an answer goes on:

| `type` | what you get |
| --- | --- |
| `get_state` | the model, how much it thinks, whether it's busy, the session's file, ID and name, and how many messages there are and wait |
| `get_messages` | what the model knows of the conversation |
| `get_entries` | everything in the session's file. with `"since": "<id>"` only what came after that |
| `get_tree` | the same as a tree, with its branches and labels |
| `get_fork_messages` | what you said, with the entries to go back to |
| `get_last_assistant_text` | the last reply |
| `get_session_stats` | how many messages, tokens and dollars the whole session took, with its tools and summaries, and how full the context is |
| `get_commands` | what can be typed after a slash: commands of extensions, prompt files and skills, and where each is from |

`bash` runs a shell command for you, at once, whatever else goes on:

```json
{"id":4,"type":"bash","command":"git status --short"}
```

what it prints arrives as `bash_execution_update` events, with the `id` of your request. the reply has all of it, or the end when
it's long and a file with the rest, and the exit code. the model sees the command with your next prompt, unless you say
`"excludeFromContext": true`. `abort_bash` stops every command that is running. `abort` leaves them alone.

`set_session_name` with a `name` names the session. a `session_info_changed` event says the new name, also when an extension
chose it.

these change to another session, in the same `serum --mode rpc`:

| `type` | where you are then |
| --- | --- |
| `new_session` | in an empty one. `"parentSession": "<file>"` notes where it came from |
| `switch_session` | in the one that `"sessionPath": "<file>"` names, and in its folder. a file that isn't there yet begins one |
| `fork` | in a copy up to just before something you said. `"entryId"` is from `get_fork_messages`, and the reply has the `text` |
| `clone` | in a copy of all of it |

what goes on is stopped first: the answer, what waits, and your shell commands. the reply says `"cancelled": true` when an extension
keeps you where you are. settings are read again, and the model is the one you started with, or the session's own. requests that
you send before the reply are for the session you come to. when it can't be opened, the reply is an error and you're back in the
one before, where extensions begin again.

`compact` sums up the conversation when you say so, with `customInstructions` if you like. the reply has the summary and how many
tokens there were and are. what goes on is stopped first, what waits keeps waiting, and a `prompt` is refused until it's over.
`abort` stops it.

| `type` | what it does |
| --- | --- |
| `set_auto_compaction` | with `"enabled": false`, Serum doesn't sum up on its own. saved in your settings |
| `set_auto_retry` | with `"enabled": false`, a reply that failed isn't asked for again. saved in your settings |
| `abort_retry` | ends the wait before the next try, and the run with it |

when something goes wrong in an extension, that's an event of its own, and the conversation goes on:

```json
{"type":"extension_error","extensionPath":"command:status","event":"command","error":"no network"}
```

### every event, as JSON

```sh
serum --mode json "how many files are here?"
```

one JSON object per line, in Pi's format, so tools written for Pi's stream have a head start. here's the
part text mode doesn't show you:

```json
{"type":"tool_execution_start","toolCallId":"c1","toolName":"bash","args":{"command":"ls | wc -l"}}
```

with [`jq`](https://jqlang.org), that's a log of every tool it used:

```sh
serum --mode json "tidy up the imports" |
  jq -c 'select(.type == "tool_execution_start") | [.toolName, .args]'
```

## keep it in a box

serum has no sandbox of its own, but it runs in a container. then it only reaches the folder you give it, and the network.
Put this in a file named `Dockerfile.serum`:

```dockerfile
FROM debian:12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl git
RUN curl -fsSL https://sourceblender.github.io/serum/install.sh | SERUM_CODING_AGENT_DIR=/opt/serum sh
ENV PATH="/root/.local/bin:$PATH"
WORKDIR /workspace
ENTRYPOINT ["serum"]
```

Build it once, then start it in the folder you want to work on:

```sh
docker build -t serum -f Dockerfile.serum .
docker run --rm -it -e ANTHROPIC_API_KEY -v "$PWD:/workspace" -v serum-home:/root/.serum/agent serum
```

`serum-home` keeps settings, keys and sessions for the next time. What serum changes in `/workspace` changes in your folder
too: that's the point, and the risk. Don't mount your own `~/.serum/agent` unless the container may have your keys.
For a newer serum, build again with `--no-cache`.

## keep it fresh

```sh
serum update
```

gets the newest [release](https://github.com/sourceblender/serum/releases), checks it, runs it once, and then switches. if any of
that fails you keep the one you have. a chat that's open carries on with the old one until you leave it.

the chat asks GitHub for the newest version when it opens, and says so when you're behind. `SERUM_SKIP_VERSION_CHECK=1`
stops that, and `SERUM_OFFLINE=1` stops `serum update` too. a serum you built from source never looks: pull and build again.

if something else installs serum for you, let `serum update` run that:

```sh
export SERUM_SELF_UPDATE_COMMAND="my-wrapper upgrade serum@{version}"
```

it runs when there's a newer release. `{packageName}`, `{version}` and `{installSpec}` (`serum@` and the version) are filled in,
and it's split at spaces. for words with spaces in them use `selfUpdateCommand` in `~/.serum/agent/settings.json`, a list. a
project's settings can't set it.

`serum --offline` does the same for one run: no looking for new versions, missing packages or model lists. the model itself is
still asked.

releases live in `~/.serum/agent/install`, with a link to `serum` in a folder on your `PATH`. to get a certain version, or to
remove it:

```sh
curl -fsSL https://sourceblender.github.io/serum/install.sh | sh -s -- --version 0.1.0
curl -fsSL https://sourceblender.github.io/serum/install.sh | sh -s -- --uninstall
```

removing it leaves your settings, keys and conversations in `~/.serum/agent`. no hard feelings.

## when it goes wrong

| It says | Do this |
|---|---|
| `LITELLM_API_BASE (or LITELLM_BASE_URL) is not set, and neither is a provider's key` | export a gateway or a key. serum doesn't read `.env` files. [providers](PROVIDERS.md) has the names |
| `http is not allowed` | your gateway is plain `http://`. add `--allow-http`, and `--allow-private` if it's on your own network |
| `No model given` | add `--model`. `serum --list-models` shows the names |
| `HTTP 401 from the provider` | the key is wrong or expired |
| `Retrying (1/3) in 2s...`, or `trying again in 2 s (1 of 3)` outside the chat | nothing. the provider is having a moment, and serum asks up to three more times |
| `Response was truncated` | the model hit its output limit. ask for less at once |
| text like `c0c/0c0c/0c0c` in the prompt, right after the start | tmux 3.6 (3.6a and 3.6b too) passes on what your terminal says of its colors as if you had typed it. upgrade to tmux 3.7. another theme doesn't help |
| `Can't search for the pattern` | nothing. the model asked `grep` for something it can't do, is told what, and tries another way |

to stop a run, press Ctrl-C. the command it was running stops too.

does the chat draw something wrong? record all it writes, and add the file to your issue if nothing in it is private:

```sh
script -q screen.log serum       # macOS
script -q -c serum screen.log    # Linux
```

still stuck? [SUPPORT.md](../SUPPORT.md) says what to put in an issue. leave your keys out of it.

## what it can't do yet

the README keeps [the list](../README.md#what-doesnt-yet). the [checklist](parity/README.md) keeps the
long one.
