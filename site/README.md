# The Serum site

one page, three files, no build step. it isn't hosted anywhere yet.

```sh
python3 -m http.server -d site 8000
```

then open <http://localhost:8000>.

- **The tube** reads the four pages in [`docs/parity`](../docs/parity/README.md) from `main` on every visit
  and counts the rows itself. Never write the count into the page. The pixels follow
  [`parity/tube.py`](../parity/tube.py), so change the two together.
- **The first words** are the recorded stream in
  [`parity/demo/2026-12-31-poem`](../parity/demo/2026-12-31-poem/).
- **The switches** follow the tool rules in [`docs/USING.md`](../docs/USING.md#choose-its-tools).
- **What works, what doesn't and how to install** are shortened from the main [README](../README.md). When
  that changes, change this.

A preview that can't reach GitHub can carry copies of the parity pages as `rows/models.txt`, `rows/cli.txt`,
`rows/tui.txt` and `rows/work.txt`. The page then says when it was counted. Don't commit them.
