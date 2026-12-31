# pi baseline outputs

- `poem.txt` — PROMPT_1 through pi `--mode json` with default tools
- `tool-use.txt` — PROMPT_2 through pi `--mode json`; must show a tool call
- `poem-no-tools.txt` — extra Phase 1 streaming baseline for PROMPT_1 with `--no-tools`

Each file starts with: pi version, command line, date, gateway model id.

Pi was run from a temp copy of `~/Projects/pi` (`1.12.0`, commit `65caf26a5a`) because the reference checkout has no `node_modules`. The reference checkout itself was not modified.

Host skills, extensions, MCP, and context files were disabled so the baseline does not depend on this machine's agent config.

Working directory for both prompts: `/tmp/serum-pi-cwd` containing `alpha.txt`, `beta.txt`, and `gamma.txt`.
