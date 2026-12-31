# Support

stuck? that's allowed. Serum is pre-alpha, so there's a fair chance it's us.

- **how do I...?** try the [README](README.md) and the [docs](docs/README.md), then
  [ask](https://github.com/sourceblender/serum/issues/new?template=question.yml). if the answer should
  have been in the docs, we'll put it there.
- **it broke.** [file a bug](https://github.com/sourceblender/serum/issues/new?template=bug_report.yml).
- **Pi does this and Serum doesn't.** look for it in [the checklist](docs/parity/README.md) first. if
  the row says `todo`, we know. if there's no row, or it says `matched` and it isn't,
  [tell us](https://github.com/sourceblender/serum/issues/new?template=pi_mismatch.yml).
- **I tried a provider with my own key.**
  [we'd love to hear it](https://github.com/sourceblender/serum/issues/new?template=provider_report.yml),
  whichever way it went.

For a bug, include:

- Blood version (`blood --version`) and the Serum commit (`git rev-parse --short HEAD`)
- Operating system
- The command you ran
- What you expected and what happened
- The smallest example that shows it, with made-up data

Do not post credentials, private infrastructure details, transcripts, or
captured memory. Follow [SECURITY.md](SECURITY.md) for vulnerabilities.
