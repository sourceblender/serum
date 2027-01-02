"""Compare the merged changelog to the base branch, including on docs-only PRs."""
from pathlib import Path
import re
import subprocess
import sys

from check_release_version import app_version


def check(base, current, version):
    # Use byte offsets so a clean three-way merge inside any dated section is visible.
    heading = re.compile(rb"^## \[([^\]]+)\] - \d{4}-\d{2}-\d{2}$", re.MULTILINE)
    first = heading.search(base)
    if not first:
        raise ValueError("No dated release found on the base branch")
    releases = list(heading.finditer(current))
    if not releases or releases[0][1] != version:
        raise ValueError("The newest dated section must match the Serum version")
    if not re.search(rb"^## \[Unreleased\]$", current[:releases[0].start()], re.MULTILINE):
        raise ValueError("Keep ## [Unreleased] above the dated sections")
    boundary = 0 if version == first[1] else 1
    if len(releases) <= boundary or current[releases[boundary].start():] != base[first.start():]:
        raise ValueError("Released notes changed. Move new entries under ## [Unreleased] above the dated sections.")


if __name__ == "__main__":
    base = subprocess.check_output(["git", "show", "HEAD^1:CHANGELOG.md"])
    try:
        check(base, Path("CHANGELOG.md").read_bytes(), app_version().encode())
    except ValueError as error:
        sys.exit(f"CHANGELOG.md: {error}")
