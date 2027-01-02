#!/usr/bin/env python3
"""Check that the versions users and peers see agree before building a release."""

from pathlib import Path
import re
import sys


ROOT = Path(__file__).resolve().parent.parent


def version_in(path: str, pattern: str) -> str:
    text = (ROOT / path).read_text()
    matches = re.findall(pattern, text, re.MULTILINE)
    if len(matches) != 1:
        raise ValueError(f"{path}: expected one version declaration, found {len(matches)}")
    return matches[0]


def main() -> int:
    try:
        expected = version_in("packages/serum/update.blood", r'^pub const VERSION: str = "([^"]+)"$')
        surfaces = {
            "packages/serum/package.blood": r'^    version: "([^"]+)"$',
            "packages/extensions/exports.blood": r'\bVERSION: "([^"]+)"',
            "packages/mcp/connection.blood": r'Client\.Config\.new\("serum", "([^"]+)"\)',
        }
        wrong = []
        for path, pattern in surfaces.items():
            actual = version_in(path, pattern)
            if actual != expected:
                wrong.append(f"{path}: {actual} (expected {expected})")
        changelog = (ROOT / "CHANGELOG.md").read_text()
        if not re.search(rf'^## \[{re.escape(expected)}\] - \d{{4}}-\d{{2}}-\d{{2}}$', changelog, re.MULTILINE):
            wrong.append(f"CHANGELOG.md: no dated section for {expected}")
    except (OSError, ValueError) as error:
        print(f"release version check: {error}", file=sys.stderr)
        return 1

    if wrong:
        print("release version check failed:\n" + "\n".join(wrong), file=sys.stderr)
        return 1
    print(f"release version check: {expected} is consistent")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
