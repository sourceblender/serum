# pi baseline outputs

Top-level files are the Phase 1 demo model `Qwen/Qwen4-35B-A3B`:

- `poem.txt` — PROMPT_1 through pi `--mode json` with default tools
- `tool-use.txt` — PROMPT_2 through pi `--mode json`; must show a tool call
- `poem-no-tools.txt` — extra Phase 1 streaming baseline for PROMPT_1 with `--no-tools`

The Qwen tool-use stream sent the whole `{"command": "ls -la"}` in one
`toolcall_delta`. Extra models live in subdirectories so the streaming JSON
parser and the no-reasoning path have fixtures:

- `google-gemma-4-E4B-it/{poem,tool-use}.txt` — no reasoning channel; many small
  tool-call argument deltas; Pi ran `ls -a` and answered `4`
- `gpt-6-luna/{poem,tool-use}.txt` — no reasoning channel; many small tool-call
  argument deltas; Pi ran `find . -maxdepth 1 -type f | wc -l` and answered `3`

`claude-haiku-5-5` was the preferred Anthropic-routed candidate, but the gateway
currently returns a billing error for that model.

Each file starts with: pi version, command line, date, gateway model id.

Pi was run from a temp copy of the Pi reference checkout (`1.12.0`, commit `65caf26a5a`) because that checkout had no `node_modules`. The reference checkout itself was not modified.

Host skills, extensions, MCP, and context files were disabled so the baseline does not depend on this machine's agent config.

Working directory for both prompts: `/tmp/serum-pi-cwd` containing `alpha.txt`, `beta.txt`, and `gamma.txt`.
