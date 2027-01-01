<p align="center">
  <img src="assets/docs.png" alt="The docs: everything we wrote down while it spun. Some of it is still settling." width="100%">
</p>

# Serum docs

new here? the [project README](../README.md) has the install steps and an honest list of what works.
come back when you want to know why. [the site](https://sourceblender.github.io/serum/) is the short version, with buttons.

## use it

- [using serum](USING.md). asking for things, choosing its tools, scripting it, and what to do when it
  complains.
- [providers](PROVIDERS.md). which models serum can talk to, which key each one wants, and how to
  name a model without typing all of it.

## build on it

- [your first tool](FIRST-TOOL.md). give the model something new to do. it takes one small file, two edits
  and a test that fails on purpose.

## see how far along it is

- [the checklist](parity/README.md). every Pi behavior we could find, one row each, and whether serum
  matches it.
- [the log](log/README.md). what merged, what broke, and how far the tube rose.
- [the evidence](../parity/README.md). the same prompts through Pi and through serum, with the
  recordings and the diffs.
- [the clone map](CLONE-MAP.md). what we took from Pi, what we skipped, and a dated log of everything
  we changed on purpose.

## find out why it's like that

- [blood first](BLOOD-FIRST.md). the things Pi builds by hand that Blood already ships. read it before
  you write a helper.
- [the terminal UI](tui-evaluation.md). why we didn't port Pi's.
- [MCP](mcp-evaluation.md). why we didn't port that either.
- [the weird part](CUSTOMIZATIONS.md). what serum might become after it matches Pi. almost
  nothing there is decided.

## work on it

[CONTRIBUTING.md](../CONTRIBUTING.md) has the workflow. [AGENTS.md](../AGENTS.md) has the porting
rules, for agents and for people who port like one. [RELEASING.md](RELEASING.md) is how a version gets out. security reports go through
[SECURITY.md](../SECURITY.md), never a public issue.
