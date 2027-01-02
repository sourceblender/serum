# Releasing Serum

nothing goes out by itself. a release is a pull request, a workflow and a button.

1. In a pull request, set `VERSION` in [`packages/serum/update.blood`](../packages/serum/update.blood), the app version in
   `packages/serum/package.blood`, the extension export in `packages/extensions/exports.blood`, and `CLIENT_VERSION` in
   `packages/mcp/connection.blood`. Give the version a dated section in [CHANGELOG.md](../CHANGELOG.md); it becomes the
   release notes. In [USING.md](USING.md#just-type-it), take out the paragraph on what the release before doesn't know yet,
   or start it anew with what is on `main` and not in this one. Run `python3 scripts/check_release_version.py` to catch a
   missed site. CI and the release packaging script run the same check.
2. Merge it, then run the [Release workflow](https://github.com/sourceblender/serum/actions/workflows/release.yml) on `main`. It
   builds Serum for macOS on Apple Silicon and Linux on x64 and arm64, installs and updates each one in a temporary home,
   and drafts the release with its archives and `SHA256SUMS`.
3. Read the draft on the [releases page](https://github.com/sourceblender/serum/releases) and press **Publish**. That makes the
   tag. From then on the installer and `serum update` give out this version.

A version with a suffix, such as `0.3.0-beta.1`, is marked as a pre-release. Nobody is offered one: you get it with
`install.sh --version 0.3.0-beta.1`.

To take a bad release back, publish a fixed one with a higher version. Deleting it, or marking it as a pre-release, stops new
installs, but an installed serum only ever moves up.

## After a release

Put new entries under `## [Unreleased]`. An older branch can merge cleanly and still put a bullet in a dated
section. CI compares the merged changelog with the base branch from its first dated heading to the end.
A release PR can add a dated section for the new app version above that heading.

## the pieces

- [`install.sh`](../install.sh) downloads a release, compares its checksum, runs it once, and only then switches to it. The
  site serves it, and each release has a copy for its own `serum update`.
- [`scripts/package_release.sh`](../scripts/package_release.sh) builds and packs for the computer it runs on.
- [`scripts/try_install.py`](../scripts/try_install.py) installs, updates and uninstalls in a temporary home. Without an
  archive it tries the installer with a stand-in for Serum, which takes a few seconds and no Blood.
