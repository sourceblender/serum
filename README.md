# Serum

Serum is a coding-agent harness written in [Blood](https://github.com/anomalyco/blood). It is an independent implementation that uses [Pi](https://pi.dev) as a behavioral reference, aiming at feature parity, then diverges toward a harness designed around Blood's packages, effects, and capability model.

**Status: pre-alpha.** The workspace is a package skeleton. APIs, CLI flags, and on-disk formats will change without notice until the first alpha.

## What Serum is

Pi is a minimal, extensible agent harness: an agent loop, model providers, tools, a terminal UI, and MCP. Serum ports that user-visible behavior into Blood, reusing Blood libraries where they already cover the job (`http`, `mcp`, `tui`, and the standard library).

The Blood workspace currently mirrors Pi's package boundaries:

| Package | Role |
|---|---|
| [`packages/serum`](packages/serum) | CLI entry point |
| [`packages/agent`](packages/agent) | Agent loop, tools, and events |
| [`packages/ai`](packages/ai) | Providers, auth, and token/cost tracking |
| [`packages/tui`](packages/tui) | Terminal UI |
| [`packages/mcp`](packages/mcp) | MCP client |

See [docs/CLONE-MAP.md](docs/CLONE-MAP.md) for the port plan and the divergence log.

## Requirements

- Blood **0.0.28** (pinned in [`workspace.blood`](workspace.blood))
- macOS 15+ on Apple Silicon, or a [Blood-supported Linux host](https://github.com/anomalyco/blood#get-started)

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

To stream one prompt through an OpenAI-compatible gateway, set `LITELLM_API_BASE`, `LITELLM_API_KEY` and `LITELLM_MODEL`, then run `blood run serum.main -- run "prompt"`. Add `--allow-private` when the gateway is on a private network. Serum asks a LiteLLM gateway what each model can do and saves the answer in `~/.serum/agent`; set `SERUM_CODING_AGENT_DIR` to keep it elsewhere.

To use a provider directly, set its key, such as `GROQ_API_KEY`, and name a model: `blood run serum.main -- run --model groq/gpt-oss "prompt"`. Part of a name is enough, and `:high` after it sets the thinking level. `--list-models` shows what your keys can reach.

For a one-shot run, `--tools read,grep,find,ls` selects built-in tools. Use `--tools +grep,-write`
to change the defaults, `--exclude-tools 'w*'` to filter the result, or `--no-tools` to start
with an empty selection.

The first RPC slice is available with `blood run serum.main -- --mode rpc`. It accepts JSONL
on stdin and writes RPC replies on stdout. It supports `get_messages` on an idle process.
Prompt submission, session loading and live run events are pending.

## Development

```sh
blood test     # inner loop
blood check    # type and capability check
blood lint     # lint
blood build    # binary
```

Contributor workflow lives in [CONTRIBUTING.md](CONTRIBUTING.md). Agent and porting rules live in [AGENTS.md](AGENTS.md).

## Security

Serum is a local coding agent. It runs with the permissions of the user who starts it. Read [SECURITY.md](SECURITY.md) before reporting a vulnerability, and do not open a public issue for security reports.

## License

[MIT](LICENSE). Serum is a port of Pi to Blood, and not affiliated with it. Pi is copyright Earendil Inc. and [MIT-licensed](LICENSE-Pi). See [NOTICE](NOTICE).
