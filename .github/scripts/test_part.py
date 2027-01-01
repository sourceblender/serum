#!/usr/bin/env python3
"""Runs one part of the suite: `test_part.py 2 5` is the second of five.

Blood itself lists the tests, so a new test file needs no entry here. Files stay in order and the list is
cut into runs of about the same length, which keeps a package's tests together: they share compiled code.
"""
import json
import subprocess
import sys

# Seconds that a file takes beyond what its number of tests suggests. Only for balance: a wrong number
# makes one part slower than the others, and never leaves a test out.
SLOW = {}


def listed(targets):
    run = ["blood", "test", *targets, "--list", "--json"]
    return json.loads(subprocess.run(run, check=True, stdout=subprocess.PIPE).stdout)["choices"]


def parts(tests, count):
    files = {}
    for test in tests:
        files.setdefault(test["path"], []).append(test["name"])
    weight = {path: len(names) * 0.1 + SLOW.get(path, 0) for path, names in files.items()}
    whole, before, cut = sum(weight.values()), 0, [[] for _ in range(count)]
    for path in sorted(files):
        middle = before + weight[path] / 2
        cut[min(int(middle * count / whole), count - 1)].append(path)
        before += weight[path]
    return files, cut


def main():
    part, count = int(sys.argv[1]), int(sys.argv[2])
    files, cut = parts(listed([]), count)
    mine = cut[part - 1]
    wanted = {name for path in mine for name in files[path]}
    # A file of tests can be asked for by its path. Any other path also brings the tests of what calls it, so
    # the tests that are beside the code are asked for by name.
    targets = []
    for path in mine:
        targets += [path] if path.endswith("_tests.blood") else files[path]
    got = {test["name"] for test in listed(targets)}
    if got != wanted:
        sys.exit(f"Blood picked other tests than planned: {sorted(got ^ wanted)}")
    print(f"Part {part} of {count}: {len(wanted)} of {sum(map(len, files.values()))} tests", flush=True)
    sys.exit(subprocess.run(["blood", "test", *targets, *sys.argv[3:]]).returncode)


if __name__ == "__main__":
    main()
