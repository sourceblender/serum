# The Serum site

one page, three files, no build step. it's made to live at <https://sourceblender.github.io/serum/>.

[`site.yml`](../.github/workflows/site.yml) puts it there when something in this folder changes on `main`.
It needs Settings > Pages > Source set to "GitHub Actions" once.

to see it on your own machine:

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
- **The flask** reads the table under "the pile" in [`docs/CUSTOMIZATIONS.md`](../docs/CUSTOMIZATIONS.md) and
  leaves out the rows already decided. The one-line asides are in `ASIDE` in `site.js`.
- **The donor card** picks a `todo` row. The letter is the row's page and the sign is whether its Docs column
  is filled in.
- **What works, what doesn't and how to install** are shortened from the main [README](../README.md). When
  that changes, change this.

A preview that can't reach GitHub can carry copies of the parity pages as `rows/models.txt`, `rows/cli.txt`,
`rows/tui.txt` and `rows/work.txt`, and the pile as `rows/weird.txt`. The page then says when it was counted. Don't commit them.

there is one more thing in there. hold the centrifuge for longer than you should.
