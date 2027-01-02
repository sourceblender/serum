<p align="center">
  <a href="https://sourceblender.github.io/serum/"><img src="docs/assets/banner.png" alt="Serum: a coding agent, spun down from Pi. Written in Blood. Early pre-alpha, still settling." width="100%"></a>
</p>

[![CI](https://github.com/sourceblender/serum/actions/workflows/ci.yml/badge.svg)](https://github.com/sourceblender/serum/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

serum is what's left when you spin blood down and keep the clear part.

this one is a coding agent for your terminal. it takes the behavior of [Pi](https://pi.dev), a small
agent harness we like a lot, and rebuilds it in [Blood](https://blood-lang.org), a stupidly fast
language. first we match Pi. then we get weird.

there's [a site](https://sourceblender.github.io/serum/). it has a centrifuge. please don't hold the button.

> [!WARNING]
> **early pre-alpha.** flags, APIs and file formats change without notice. the agent runs as you, with
> your permissions, and there is no built-in sandbox. don't leave it alone with anything you love.

## its first words

our first demo run. we asked for a haiku about terminals and then the word DONE.

```console
$ serum run "Reply with exactly two lines. \
    Line one: a haiku about terminals. Line two: the word DONE."
Caret blinks in dark —
a prompt waits, patient as snow;
green glyphs fall like leaves.
DONE
```

that's four lines. we asked for two. the model is not our department.

the streaming is, and the event stream had the same structure as Pi's.
[the recording and the diff](parity/demo/2026-12-31-poem/) are in the repo.

## how full is the tube

we wrote down every Pi behavior we could find, one row each. a row counts as matched when a test or
a side-by-side run says so. feelings don't count.

<a href="docs/parity/README.md">
  <img src="https://raw.githubusercontent.com/sourceblender/serum/parity-tube/parity.svg" alt="A test tube that fills up as Serum matches more of Pi's behaviors. The current count is in docs/parity." width="100%">
</a>

the tube redraws itself when the checklist changes on `main`. [read the rows](docs/parity/README.md), or
[poke them](https://sourceblender.github.io/serum/).

## what works

- **one prompt, one answer.** `serum -p "prompt"`, through any LiteLLM or OpenAI-compatible gateway. the chat and
  `--mode json` stream it as it comes.
- **or skip the gateway.** 40 providers, Claude, GPT and Gemini among them, each with its own key. nobody has
  tried those with a real account yet. you could be first.
- **second chances.** a dropped connection or a busy provider gets asked again, up to three times. an
  empty wallet doesn't.
- **hands.** `read`, `bash`, `edit` and `write`, available to the model during a run.
- **Pi's JSONL events.** `--mode json`, for when your program wants to watch.
- **a terminal view.** plain `serum` opens a chat in the folder you're in. it draws Markdown, tables, Mermaid diagrams and, if
  your terminal can, pictures. `!git status` runs a command yourself.
- **interrupting, politely.** type while it answers. Enter steers it, Alt+Enter waits its turn, and Esc makes it stop.
- **its colors.** they follow your terminal's. or pick a theme in `/settings` and watch the chat change while you dither.
  [how](docs/USING.md#pick-its-colors).
- **a model list.** `--list-models` shows what your keys can reach.
- **picking the tools.** `grep`, `find` and `ls` stay off until you ask. `--tools +grep,-write` changes
  the defaults, `--tools read,grep,find,ls` replaces them, `--exclude-tools 'w*'` filters what's left,
  and `--no-tools` takes everything away.
- **memory.** every conversation is saved under `~/.serum/agent/sessions`. `-c` picks up the
  last one in this folder, `-r` shows a list, `--fork` takes a copy. in the chat, `/tree` goes back to where it was still going
  well. `--no-session` leaves no witnesses.
- **a long memory, summarized.** when a conversation is nearly too long for the model, serum sums up
  the older part and carries on. so do we, most mornings.
- **a souvenir.** `/export` turns a conversation into one HTML page that works offline, wrong turns included.
  `/export it.jsonl` keeps just the branch you're on. [how](docs/USING.md#watch-it-work)
- **skills and prompt files.** write down once how you like a thing done, and the model reads it when it
  matters. `/name` turns into a prompt you got tired of typing.
- **MCP servers.** `serum mcp add` takes a program or a web address, and the model reaches its tools from scripts, or itself if
  you set it to `direct`. `/mcp` in the chat shows how they're doing, and signs in to the ones that want a browser.
  [how](docs/USING.md#give-it-an-mcp-server).
- **extensions.** a TypeScript file can add tools, commands, keys and screens of its own, or stop a tool call before it runs.
  they're written the way Pi's are, and need no node. [how](docs/USING.md#give-it-a-tool-of-your-own).
- **packages.** `serum install` brings extensions, skills, prompt files and themes from npm, git or a folder. `-e npm:@me/tool`
  tries one for a single run, and `serum config` turns the parts on and off. [how](docs/USING.md#install-a-package).
- **signing in.** type `/login` in the chat, or `serum auth login groq` outside it. serum keeps the key, so your shell doesn't
  have to. with `openai` it signs in to your ChatGPT plan instead. nobody has tried that one with a real plan yet.
  [how](docs/PROVIDERS.md#with-a-providers-own-key).
- **models at home.** `/llama` loads, unloads and downloads the models of your own llama.cpp server, in router mode.
  [how](docs/PROVIDERS.md#llamacpp).
- **RPC.** `--mode rpc` streams prompts as JSONL. `get_state`, `get_messages`, `get_entries`, `get_tree` and others show the conversation at any time, and `set_session_name` names it. `set_steering_mode` and `set_follow_up_mode` say how messages wait, and save that in your settings. `steer`, `follow_up` and `clear_queue` fill and empty the queue while it works. `get_available_models`, `set_model`, `cycle_model` and the same for thinking levels change who answers and how much they think. `compact` sums up, `set_auto_compaction`, `set_auto_retry` and `abort_retry` say what Serum does on its own. `bash` runs a shell command for you, and `abort_bash` stops it. `export_html` saves the page. Wait for `agent_settled` before the next command.

## what doesn't, yet

- **signing in to everything.** OpenRouter and ChatGPT accounts work. Copilot, Kimi, Meta and SuperGrok ones don't.
- **sharing the screen.** the chat takes the whole terminal while it's open. Pi can also run in the terminal's own scrollback.
- **sharing a conversation for you.** no `/share`. `/export` makes the page; who gets to see it is between you and your conscience.

## try it

you need macOS 15+ on Apple Silicon, or Linux on x64 or arm64. you don't need Blood.

already have a coding agent? make it install its replacement:

```text
Set up Serum from https://github.com/sourceblender/serum. Follow the "try it" section of its README.
```

or do it by hand:

```sh
curl -fsSL https://sourceblender.github.io/serum/install.sh | sh
serum --help
```

if the installer says its folder isn't on your `PATH`, add the line it prints to your shell's profile and open a new
terminal before the second command.

[the script](install.sh) checks what it downloads and asks for no password. the `grep` and `find` tools run
`ripgrep` and `fd`, and serum downloads them if you don't have them. later, `serum update` gets the newest release.
[more on that](docs/USING.md#keep-it-fresh), and on how to remove it.

then type `serum`, and `/login` once it's open. It asks for a provider and its key, and picks a model. Say something.

Or point it at a gateway. [`.env.example`](.env.example) explains the three names, but
Serum does not read a `.env` file, so export them:

```sh
export LITELLM_API_BASE="https://<gateway>"
export LITELLM_API_KEY="sk-..."
export LITELLM_MODEL="<model-id>"
serum
```

Add `--allow-private` when the gateway is on a private network, and `--allow-http` for a cleartext
`http://` gateway. Serum asks the gateway what each model can do and saves the answer in
`~/.serum/agent`. Set `SERUM_CODING_AGENT_DIR` to keep it elsewhere.

To use a provider directly from a script, set its key and name a model. Part of a name is enough, and `:high` after
it sets the thinking level:

```sh
export GROQ_API_KEY="..."
serum -p --model groq/gpt-oss "prompt"
```

### from source

`main` moves faster than the releases do. To follow it, install [Blood](https://blood-lang.org) **0.0.28** and run Serum from a
clone:

```sh
curl -fsSL https://blood-lang.org/install.sh | sh
export PATH="$HOME/.blood/bin:$PATH"
git clone https://github.com/sourceblender/serum.git
cd serum
blood run serum.main -- --help
```

## why Blood

in Blood, a function has to say what it touches. the agent loop declares that it needs a model, some
tools and some hooks, and whoever calls it decides which ones it gets.

so in a test, the model can be a script and `bash` can be nothing at all:

```rust
test "the model reaches for bash and there is no bash" {
    let model = stream_script([tool_use_turn("1", "bash"), text_turn("fair enough.")])

    provide {
        std.tasks.Tasks.Deterministic, std.sys.Clock.Fixed,
        Stream.Scripted(move model), Tools.None, Hooks.None,
    } {
        let agent = Agent.new(.None, [noop_tool("bash")])
        let (_, messages, agent) = prompt_and_collect(agent, [user_message("clean up")])
        assert roles(messages) == ["user", "assistant", "toolResult", "assistant"]
        agent.release()
    }
}
```

no network, no shell, no mocks library. the model asks for bash, gets told no, and moves on with its
life. (the small helpers are in [`test_support.blood`](packages/agent/test_support.blood).)

## what's in here

| Package | Role |
|---|---|
| [`packages/serum`](packages/serum) | CLI entry point, run loop wiring, tools, and RPC |
| [`packages/agent`](packages/agent) | Agent loop, tools, and events |
| [`packages/ai`](packages/ai) | Providers, auth, and token/cost tracking |
| [`packages/signer`](packages/signer) | RS256 signatures for sign-ins, by AWS-LC |
| [`packages/schema`](packages/schema) | JSON Schema validation used by tools and providers |
| [`packages/telemetry`](packages/telemetry) | Spans and measurements for programs that build on Serum |
| [`packages/tui`](packages/tui) | Terminal UI adapter over Blood `tui` / `terminal` |
| [`packages/packages`](packages/packages) | Where a package comes from, and version ranges |
| [`packages/mcp`](packages/mcp) | MCP adapter over Blood's `mcp` packages |

more reading:

- [using serum](docs/USING.md), once it's installed
- [build your first tool](docs/FIRST-TOOL.md), a centrifuge, in about forty lines
- [the port plan](docs/CLONE-MAP.md), with a dated log of every place we differ from Pi on purpose
- [the log](docs/log/README.md), for what happened and what broke
- [the docs index](docs/README.md)
- [AGENTS.md](AGENTS.md), if you are an agent. hello.

## hack on it

```sh
blood test     # inner loop
blood check    # type and capability check
blood lint     # lint
blood build serum.main    # binary, written to ./serum
```

[CONTRIBUTING.md](CONTRIBUTING.md) has the workflow and [SUPPORT.md](SUPPORT.md) is for questions.

## Security

Serum is a local coding agent. It runs with the permissions of the user who
starts it. Read [SECURITY.md](SECURITY.md) before reporting a vulnerability,
and do not open a public issue for security reports.

## License

[MIT](LICENSE). Serum is a port of Pi's behavior to Blood and is not affiliated
with Pi or Earendil Inc. Pi is copyright Earendil Inc.
and [MIT-licensed](LICENSE-Pi). See [NOTICE](NOTICE).
