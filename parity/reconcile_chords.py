"""Compare configured submit chords in the chat. Run with SERUM PI as arguments."""
import json
import os
import sys

from reconcile_queue import run


def main(binaries):
    # The queue fixture submits "one" with F2, then releases the first answer.
    keys = json.dumps({"tui.input.submit": ["f2", "super+k", "ctrl+shift+super+k", "left", "ctrl++"]})
    after = [b"two", b"\x1b[107;9u", b"three", b"\x1b[107;14u", b"four", b"\x1b[57417u",
             b"five", b"\x1b[61:43;6u", b"six", b"\x1b[27;6;43~"]
    words = ["one", "two", "three", "four", "five", "six"]
    expected = [words[:i] for i in range(1, len(words) + 1)]
    failed = False
    for binary in binaries:
        asked, _ = run(os.path.abspath(binary), [], after, keys=keys)
        print(os.path.basename(binary), asked)
        failed |= asked != expected
    return failed


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("usage: python3 parity/reconcile_chords.py SERUM PI")
    sys.exit(main(sys.argv[1:]))
