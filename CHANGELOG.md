# Changelog

All notable changes to Serum will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project will use [Semantic Versioning](https://semver.org/spec/v2.0.0.html)
once it leaves pre-alpha.

nothing has been released yet, so everything is under "Unreleased", including us.

## [Unreleased]

### Added

- Blood workspace with packages for the CLI, agent loop, providers, JSON Schema,
  terminal UI adapter, and MCP adapter.
- `serum run` streams one prompt through a LiteLLM / OpenAI-compatible gateway,
  including `--mode json` for Pi's JSONL event stream.
- `serum chat` holds a conversation in the terminal, with `/model`, `/scoped-models`, `/resume`, `/tree`,
  `/compact` and `/quit`.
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
- MCP servers from `~/.serum/agent/mcp.json`, with `serum mcp add`, `remove`, `list`, `login` and `logout`.
- `codemode` lets the model call tools from a script, and `tool_search` lets it find tools it wasn't offered.
- Scripts and extensions can ask models that classify and models that draw.
- `--list-models` and gateway model discovery cached under `~/.serum/agent`.
- Built-in tools: `read`, `bash`, `edit` and `write` by default, plus `grep`, `find`
  and `ls`. `--tools`, `--exclude-tools` and `--no-tools` choose among them.
- `/export` in `serum chat` saves the conversation as an HTML page, or the current branch as JSONL. `export_html`
  does the page in RPC.
- `--mode rpc` (or `serum rpc`) takes prompts, `abort`, and changes of model and thinking level as JSONL.
- CI that installs Blood 0.0.28 and runs `blood test`, `blood check`, and
  `blood lint`.
- Port plan, capability checklist, and open-source repository files.
