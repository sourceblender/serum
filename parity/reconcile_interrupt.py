"""Check the editor contents after interrupting a reply, and stop a shell command."""
import os
import re
import sys

from reconcile_queue import ALT_ENTER, ESC, run


def check(binary, keys, enter, stop, hint):
    during = [b"steer", enter, b"follow", ALT_ENTER, b"draft", stop]
    asked, _ = run(binary, during, [enter], keys=keys, interrupt=stop)
    assert asked == [["one"], ["one", "steer\n\nfollow\n\ndraft"]], (binary, hint, asked)

    asked, raw = run(binary, [], [b"!sleep 8", enter, stop], keys=keys)
    text = re.sub(rb"\x1b\[[0-9?;:]*[a-zA-Z]", b"", raw).lower()
    assert asked == [["one"]] and b"(cancelled)" in text, (binary, hint, "command still running")
    key = rb"esc(?:ape)?" if stop == ESC else re.escape(hint)
    assert re.search(key + rb"( or ctrl\+c)? to cancel", text), (binary, hint, "missing hint")
    print(os.path.basename(binary), hint.decode(), "restored both messages and the draft, cancelled bash")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("usage: python3 parity/reconcile_interrupt.py SERUM PI")
    for name in sys.argv[1:]:
        check(os.path.abspath(name), "{}", b"\r", ESC, b"escape")
        check(os.path.abspath(name), '{"tui.input.submit":"f2","app.interrupt":"f3"}', b"\x1bOQ", b"\x1bOR", b"f3")
