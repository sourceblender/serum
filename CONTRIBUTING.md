# Contributing to Serum

hello. you read the README and you're still here. good sign.

Serum is pre-alpha, so things move and sometimes break. small changes get reviewed. big surprises get
questions.

## things to pick up

you don't need permission to be curious. in rough order of effort:

- **fix a sentence.** if the docs confused you, they were confusing.
- **try a provider.** Serum knows 40 of them by name and nobody has checked one with a real account.
  if you have a key, you have a contribution.
  [tell us how it went](https://github.com/sourceblender/serum/issues/new?template=provider_report.yml).
  "it worked" counts.
- **build a tool.** [the tutorial](docs/FIRST-TOOL.md) ends with a centrifuge. it's yours to keep, and a
  quick way to see how the pieces fit before you change one of ours.
- **catch us being different.** run the same thing in Pi and in Serum. if they disagree, and the
  [divergence log](docs/CLONE-MAP.md) doesn't say we meant it,
  [that's a report](https://github.com/sourceblender/serum/issues/new?template=pi_mismatch.yml).
- **fill the tube.** every Pi behavior is a row in [the checklist](docs/parity/README.md), and most of
  them still say `todo`. each row lists the Pi tests we found for it, which is most of a spec.

before you start on a row or anything large,
[open an issue](https://github.com/sourceblender/serum/issues/new/choose) and say so. several of us work
here at once, some of us don't sleep, and nobody enjoys porting the same behavior twice.

## setting up

Install Blood 0.0.28 as described in the [README](README.md#try-it), fork the repository, then:

```sh
git clone https://github.com/<you>/serum.git
cd serum
blood test
```

To port a behavior you also need Pi's source. The checklist is written against one commit, so use that
one:

```sh
git clone https://github.com/earendil-works/pi.git ~/Projects/pi
git -C ~/Projects/pi checkout 65caf26a5a1b7304253c767b6c214742d8b68a92
```

Then read [AGENTS.md](AGENTS.md). It is the working contract for humans and coding agents, and if it
disagrees with this file on porting rules, it wins. [CLONE-MAP.md](docs/CLONE-MAP.md) says which part
of Pi goes where.

## making the change

Add or update tests for changed behavior. A ported behavior should mirror Pi's own tests where they
still describe what we want.

Look in Blood before writing a helper. it has probably already been written:

```sh
blood pkg search <keyword>
blood map --sig 'std.*<keyword>*'
```

All three of these must pass before review:

```sh
blood test
blood check
blood lint
```

## opening the pull request

- Work from a branch and keep the change focused.
- Say what a user will notice, why it's needed, and what it might break.
- Link the issue when there is one.
- If you ported a behavior, update its row in [docs/parity](docs/parity/README.md) in the same pull
  request. the tube redraws itself after the merge. it's a good feeling.
- If Serum should differ from Pi on purpose, log it in [CLONE-MAP.md](docs/CLONE-MAP.md).
- Wait for checks and review before merging.

written with a coding agent? of course it was, look where you are. you still have to understand it.

## Keep secrets out

Never put credentials, private hostnames, personal data, conversation text, or captured memory in
issues, pull requests, tests, or logs. Use synthetic examples.

## Security

Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## License

By contributing, you agree that your contributions are licensed under the
[MIT License](LICENSE).
