# Pi capability checklist

<img src="https://raw.githubusercontent.com/sourceblender/serum/parity-tube/parity.svg" alt="A test tube that fills up as Serum matches more of Pi's behaviors. The rows on these pages are what it counts." width="100%">

one row for each thing Pi can do, so we can tell when serum matches it. this is what fills the tube.
feelings don't count. tests and side-by-side runs do.

Built from Pi's docs, tests and source at commit `65caf26a5a1b7304253c767b6c214742d8b68a92`. Keep
comparing against that commit, not a newer one.

| Page | Owner | Rows |
|---|---|---|
| [Models](models.md) | Shiori | M |
| [Command line](cli.md) | Tama | C |
| [Terminal UI](tui.md) | Yua | T |
| [Tools and sessions](work.md) | Aoi | W |

## Reading a row

- **State:** `todo`, `matched`, or `different`.
- **Docs:** page and line in Pi's `packages/coding-agent/docs`. `-` means Pi doesn't document it.
- **Tests:** Pi's test files. `ca/` is `packages/coding-agent/test`; `ai/`, `agent/`, `tui/`, `mcp/`,
  `schema/`, `codemode/` and `telemetry/` are those packages' `test` folders. `.test.ts` is left off.
  `-` means no test was found, so read the source before porting.
- **Notes:** limits of the evidence, or where Pi's docs and tests disagree.

Most tests were matched to rows by their names, not by reading their bodies. Read the test before
relying on it, and fix the row if it's wrong.

## Updating a row

Change the state in the pull request that does the work.

- `matched`: a Serum test covers it, or a side-by-side run with Pi does. Name it in the notes.
- `different`: Serum does it another way on purpose. Say why in the notes, and log it in
  [CLONE-MAP.md](../CLONE-MAP.md).

Every row starts as `todo`, including things Serum already does. Owners mark those as they check them.
A few rows overlap between pages because each half needs its own work. Don't renumber rows; add new
ones at the end of their section with the next free number on the page.

Count what's left:

```sh
grep -c '| todo |' docs/parity/{models,cli,tui,work}.md
```

## Not on the list

- Pi's `chord`, `durable`, `env` and `evals` packages.
- `ca/documentation` and `ca/references`, which only check that Pi's own doc pages are in order.
