# Recorded answers

Each line is a case and what pi answered, at the commit in `docs/parity/README.md`.

| File | Cases |
|---|---|
| `suite.jsonl`, `suite-formats.jsonl` | The JSON Schema project's test suite, drafts 2020-12 and 7, with pi's error list for each value. An empty list means valid. |
| `suite-schemas.json` | The documents those tests refer to, by URI. |
| `recorded.jsonl` | Every distinct call pi's own schema tests make. Left out: values JSON can't hold (bigint, undefined, bytes, half a surrogate pair) and the ones with a 10,000-value enum. |
| `patterns.jsonl` | Patterns and the texts each one matches in JavaScript. The last line lists all the texts. |

Pi and the suite disagree on 9 of the 4,213 cases. Pi lists those as known failures, and Serum follows pi.

To record them again:

```sh
parity/schema/record.sh ~/Projects/pi /tmp/pi-schema
node parity/schema/file.mjs /tmp/pi-schema
```

`parity/schema/fuzz.ts` makes random cases in the form of `recorded.jsonl`. Run it from the
`packages/schema` folder that `record.sh` leaves behind.

The suite's cases are copyright (c) 2012 Julian Berman, under the license in
[LICENSE-JSON-Schema-Test-Suite](LICENSE-JSON-Schema-Test-Suite).
