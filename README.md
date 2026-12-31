# Serum

[![CI](https://github.com/sourceblender/serum/actions/workflows/ci.yml/badge.svg)](https://github.com/sourceblender/serum/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Serum is a coding-agent harness written in [Blood](https://github.com/anomalyco/blood).
It is an independent implementation that uses [Pi](https://pi.dev) as a behavioral
reference, aiming at feature parity, then diverges toward a harness designed around
Blood's packages, effects, and capability model.

Blood has no crates.io or npm equivalent for this project. This Git repository is
the distribution point: clone it, build with the pinned Blood toolchain, and follow
`main`.

**Status: pre-alpha.** APIs, CLI flags, and on-disk formats will change without
notice until the first alpha. `serum run "prompt"` streams tokens from a LiteLLM
gateway or a provider, and the default tools are `read`, `bash`, `edit`, and `write`.
`serum chat "prompt"` shows one reply in a scrollable terminal view. Typing the
next prompt there, MCP tool wiring, and most of Pi's remaining CLI surface are
still in progress. See [docs/CLONE-MAP.md](docs/CLONE-MAP.md) for the port plan
and the divergence log, and [docs/parity/](docs/parity/README.md) for the
capability checklist.

## What you can do today

- Stream one prompt with `serum run "prompt"`
- Read one reply in a scrollable terminal view with `serum chat "prompt"`
- Emit Pi's JSONL event stream with `--mode json`
- Use a LiteLLM gateway, or any of 21 providers directly with its own key (the
  direct ones have not been tried with a real account yet)
- List the models your keys can reach with `--list-models`
- Run the built-in tools during a prompt: `read`, `bash`, `edit`, `write`
- Start the first stdio RPC slice with `--mode rpc` (`get_messages` on an idle
  process; prompt submission, session loading, and live run events are pending)

`grep`, `find`, and `ls` are off unless you ask for them. For a one-shot run,
`--tools read,grep,find,ls` selects built-in tools. Use `--tools +grep,-write` to
change the defaults, `--exclude-tools 'w*'` to filter the result, or `--no-tools`
to start with an empty selection.

## Packages

| Package | Role |
|---|---|
| [`packages/serum`](packages/serum) | CLI entry point, run loop wiring, tools, and RPC |
| [`packages/agent`](packages/agent) | Agent loop, tools, and events |
| [`packages/ai`](packages/ai) | Providers, auth, and token/cost tracking |
| [`packages/schema`](packages/schema) | JSON Schema validation used by tools and providers |
| [`packages/tui`](packages/tui) | Terminal UI adapter over Blood `tui` / `terminal` |
| [`packages/mcp`](packages/mcp) | MCP adapter over Blood's `mcp` packages |

## Requirements

- Blood **0.0.28** (pinned in [`workspace.blood`](workspace.blood))
- macOS 15+ on Apple Silicon, or a [Blood-supported Linux host](https://github.com/anomalyco/blood#get-started)
- `ripgrep` and `fd` on `PATH` if you use the `grep` and `find` tools

Install Blood:

```sh
curl -fsSL https://blood-lang.org/install.sh | sh
export PATH="$HOME/.blood/bin:$PATH"
blood --version   # should print 0.0.28
```

## Quick start

```sh
git clone https://github.com/sourceblender/serum.git
cd serum
blood test
blood check
blood run serum.main -- --help
```

To stream one prompt through an OpenAI-compatible gateway, export these three
names, which [`.env.example`](.env.example) explains. Serum does not read a
`.env` file.

```sh
export LITELLM_API_BASE="https://<gateway>"
export LITELLM_API_KEY="sk-..."
export LITELLM_MODEL="<model-id>"
blood run serum.main -- run "prompt"
```

Add `--allow-private` when the gateway is on a private network, and
`--allow-http` for a cleartext `http://` gateway. Serum asks the gateway what
each model can do and saves the answer in `~/.serum/agent`; set
`SERUM_CODING_AGENT_DIR` to keep it elsewhere.

To use a provider directly, set its key and name a model. Part of a name is
enough, and `:high` after it sets the thinking level:

```sh
export GROQ_API_KEY="..."
blood run serum.main -- run --model groq/gpt-oss "prompt"
```

```sh
blood run serum.main -- --list-models
blood run serum.main -- --mode rpc
```

## Development

```sh
blood test     # inner loop
blood check    # type and capability check
blood lint     # lint
blood build serum.main    # binary, written to ./serum
```

Contributor workflow lives in [CONTRIBUTING.md](CONTRIBUTING.md). Support
questions belong in [SUPPORT.md](SUPPORT.md). Agent and porting rules live in
[AGENTS.md](AGENTS.md). The docs index is [docs/README.md](docs/README.md).

## Security

Serum is a local coding agent. It runs with the permissions of the user who
starts it. Read [SECURITY.md](SECURITY.md) before reporting a vulnerability,
and do not open a public issue for security reports.

## License

[MIT](LICENSE). Serum is a port of Pi's behavior to Blood and is not affiliated
with Pi or Earendil Inc. Pi is copyright Earendil Inc.
and [MIT-licensed](LICENSE-Pi). See [NOTICE](NOTICE).
