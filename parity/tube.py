#!/usr/bin/env python3
"""Draw the README's test tube from the rows in docs/parity.

`python3 parity/tube.py out.svg` writes it. .github/workflows/parity-tube.yml runs this when `main`
changes, so nobody updates the count by hand. Standard library only.
"""

import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGES = ("models", "cli", "tui", "work")
ROW = re.compile(r"^\| [MCTW]\d+ \| (todo|matched|different) \|")

PIXEL = 5
COLS, LINES = 240, 26  # The tube lies on its side, cap on the right.
CAP = 14
# Darkest to brightest.
AMBER = ("#3a2708", "#8a5f17", "#e9b44c", "#fff0bd")
RED = ("#3a0710", "#8a1224", "#dc1f3a", "#ff9aa6")
GLASS = ("#121212", "#1e1e1e", "#3a3a3a", "#8a8a8a")
BAYER = (0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5)


def count():
    states = {"todo": 0, "matched": 0, "different": 0}
    for page in PAGES:
        for line in (ROOT / "docs/parity" / f"{page}.md").read_text(encoding="utf-8").splitlines():
            if row := ROW.match(line):
                states[row[1]] += 1
    return states


def color(x, y, matched_to, different_to):
    """The color of one pixel, or None outside the tube."""
    middle = LINES / 2
    radius = middle
    if x >= COLS - CAP:
        ramp = AMBER
    else:
        radius -= 3
        if x < radius:  # The round end.
            radius = math.sqrt(radius**2 - (radius - x - 0.5) ** 2)
        ramp = AMBER if x < matched_to else RED if x < different_to else GLASS
    across = (y + 0.5 - middle) / radius
    if abs(across) > 1:
        return None
    light = 0.15 + 0.55 * math.sqrt(1 - across**2) * (0.85 - 0.35 * across)
    light += 0.5 * math.exp(-((across + 0.5) ** 2) / 0.015)
    if ramp is GLASS:
        light = light * 0.6 if abs(across) < 0.9 else 0.7
    if x >= COLS - CAP and y % 4 == 0:
        light *= 0.6
    level = min(light, 0.999) * (len(ramp) - 1)
    step = int(level)
    if level - step > (BAYER[y % 4 * 4 + x % 4] + 0.5) / 16:
        step += 1
    return ramp[step]


def draw(states):
    total = sum(states.values())
    inside = COLS - CAP
    matched_to = round(inside * states["matched"] / total)
    different_to = round(inside * (states["matched"] + states["different"]) / total)
    paths = {}
    for y in range(LINES):
        x = 0
        while x < COLS:
            fill, start = color(x, y, matched_to, different_to), x
            while x < COLS and color(x, y, matched_to, different_to) == fill:
                x += 1
            if fill:
                paths.setdefault(fill, []).append(f"M{start} {y}h{x - start}v1h-{x - start}z")
    pixels = "\n".join(f'<path fill="{fill}" d="{"".join(runs)}"/>' for fill, runs in paths.items())
    label = (
        f"{states['matched']:,} of {total:,} Pi behaviors matched, "
        f"{states['different']:,} different on purpose, {states['todo']:,} to go"
    )
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 240" role="img" aria-label="{label}">
<title>{label}</title>
<rect width="1280" height="240" fill="#090909"/>
<g transform="translate(40 32) scale({PIXEL})" shape-rendering="crispEdges">
{pixels}
</g>
<g font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="22">
<text x="40" y="207" fill="#e9b44c">{states['matched']:,} matched</text>
<text x="300" y="207" fill="#f0485c">{states['different']:,} different on purpose</text>
<text x="1240" y="207" fill="#999" text-anchor="end">{states['todo']:,} to go</text>
</g>
</svg>
"""


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: python3 parity/tube.py out.svg")
    states = count()
    Path(sys.argv[1]).write_text(draw(states), encoding="utf-8")
    print(states)
