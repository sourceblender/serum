# Contributing to Serum

Thanks for helping. Serum is pre-alpha: expect breakage, and keep changes
small enough to review.

## Before you start

1. Read [README.md](README.md), [docs/README.md](docs/README.md),
   [AGENTS.md](AGENTS.md), and [docs/CLONE-MAP.md](docs/CLONE-MAP.md).
2. Search existing issues and pull requests.
3. For a substantial change, open an issue and agree on scope before writing
   a large patch.

`AGENTS.md` is the working contract for humans and coding agents. If this
file and `AGENTS.md` disagree on porting rules, follow `AGENTS.md`.

## Development

Install Blood 0.0.28 as described in the README, then:

```sh
blood test
blood check
blood lint
```

All three must pass before review. Add or update tests for changed behavior.
Ported slices should mirror the corresponding Pi tests where those tests
still describe the intended behavior.

Search Blood's registry before adding a helper:

```sh
blood pkg search <keyword>
blood map --sig 'std.*<keyword>*'
```

## Pull requests

- Work from a branch and keep the change focused.
- Explain the user-visible change, why it is needed, and any compatibility
  impact.
- Link the issue when there is one.
- Log intentional divergences from Pi in `docs/CLONE-MAP.md`.
- Wait for checks and review before merging.

Never put credentials, private hostnames, personal data, conversation text,
or captured memory in issues, pull requests, tests, or logs. Use synthetic
examples.

## Security

Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## License

By contributing, you agree that your contributions are licensed under the
[MIT License](LICENSE).
