"""Compare what Pi and Serum do with the clipboard, in real terminals, on macOS.

Neither touches the clipboard of this Mac. Both work on a pasteboard with a name of its own:
- `pbcopy`, `osascript` and `open` are stand-ins at the front of PATH.
- Pi's own helper asks macOS directly, so --pi has to be a build of Pi whose darwin-platform.m says
  [NSPasteboard pasteboardWithName:] with the name in SERUM_TEST_BOARD instead of [NSPasteboard generalPasteboard].
  Any other Pi is refused.
"""

import argparse
import base64
import fcntl
import http.server
import json
import os
from pathlib import Path
import pty
import re
import secrets
import select
import signal
import struct
import subprocess
import sys
import tempfile
import termios
import threading
import time

BOARD = "serum-test-" + secrets.token_hex(6)
CTRL_V, CTRL_X, UNDO = b"\x16", b"\x18", b"\x1b[45;5u"
LONG = "y" * 80000

OSASCRIPT = """#!/usr/bin/python3
import os, sys
name = os.environ.get("SERUM_TEST_BOARD", "")
args = sys.argv[1:]
places = sum(arg.count("$.NSPasteboard.generalPasteboard") for arg in args)
if not name.startswith("serum-test-") or places != 1 or sum(arg.count("generalPasteboard") for arg in args) != 1:
    sys.exit(9)
args = [arg.replace("$.NSPasteboard.generalPasteboard", "$.NSPasteboard.pasteboardWithName('" + name + "')") for arg in args]
os.execv("/usr/bin/osascript", ["osascript", *args])
"""
PBCOPY = """#!/bin/sh
[ -n "$SERUM_TEST_BOARD" ] || exit 1
file=$(mktemp "$HOME/copied.XXXXXX") && cat >"$file" && exec "$HOME/bin/board" copy "$file"
"""
WORK = """ObjC.import('AppKit');
function run(args) {
  const board = $.NSPasteboard.pasteboardWithName(args[0]), file = path => $.NSData.dataWithContentsOfFile(path);
  if (args[1] === 'show') { const text = board.stringForType('public.utf8-plain-text'); return text.isNil() ? '' : ObjC.unwrap(text); }
  if (args[1] === 'drop') { board.releaseGlobally; return ''; }
  board.clearContents;
  if (args[1] === 'files') board.writeObjects($(args.slice(2).map(path => $.NSURL.fileURLWithPath(path))));
  if (args[1] === 'copy') board.setStringForType($.NSString.alloc.initWithDataEncoding(file(args[2]), 4), 'public.utf8-plain-text');
  if (args[1] === 'data') board.setDataForType(file(args[3]), args[2]);
  return '';
}"""
BMP = bytes([0x42, 0x4D, 58, 0, 0, 0, 0, 0, 0, 0, 54, 0, 0, 0, 40, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 24] + [0] * 5 + [4] + [0] * 19
            + [0, 0, 255, 0])


def board(*args):
    done = subprocess.run(["/usr/bin/osascript", "-l", "JavaScript", "-e", WORK, BOARD, *args], capture_output=True, text=True, check=True)
    return done.stdout[:-1]


def plain(data):
    text = bytes(data).decode("utf-8", "replace")
    text = re.sub(r"\x1b\][^\x07\x1b]*(\x07|\x1b\\)|\x1b\[[0-?]*[ -/]*[@-~]|\x1b[PX^_].*?\x1b\\|\x1b.", "", text, flags=re.S)
    return re.sub(r"\s+", " ", text)


class Chat:
    """One of the two programs in a terminal of 160 columns."""

    def __init__(self, program, root, env):
        self.trace = bytearray()
        self.pid, self.fd = pty.fork()
        if self.pid == 0:
            os.chdir(root)
            os.execve(program, [program, "--model", "fixture/fixture-model"], env)
        fcntl.ioctl(self.fd, termios.TIOCSWINSZ, struct.pack("HHHH", 40, 160, 0, 0))
        self.wait(lambda: "fixture-model" in plain(self.trace), 30)
        self.pause(0.5)

    def pause(self, seconds):
        self.wait(lambda: False, seconds)

    def wait(self, done, seconds=12):
        stop = time.monotonic() + seconds
        while time.monotonic() < stop and not done():
            if select.select([self.fd], [], [], 0.05)[0]:
                try:
                    self.trace.extend(os.read(self.fd, 65536))
                except OSError:
                    return False
        return done()

    def keys(self, data, shows=None):
        self.trace.clear()
        os.write(self.fd, data)
        if shows is None:
            self.pause(0.3)
        else:
            self.wait(lambda: shows in plain(self.trace))
            self.pause(0.2)
        return plain(self.trace)

    def whole(self):
        """All of the screen. Otherwise a program may send only the letters that changed."""
        self.trace.clear()
        fcntl.ioctl(self.fd, termios.TIOCSWINSZ, struct.pack("HHHH", 41, 161, 0, 0))
        self.pause(1)
        return plain(self.trace)

    def close(self):
        try:
            os.kill(self.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        os.waitpid(self.pid, 0)
        os.close(self.fd)


def exercise(program):
    asked, found = [], {}

    class Model(http.server.BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_GET(self):
            self.send_error(404)

        def do_POST(self):
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            said = [m["content"] for m in body["messages"] if m["role"] == "user"][-1]
            said = said if isinstance(said, str) else "".join(part.get("text", "<image>") for part in said)
            asked.append(said)
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()
            answer = LONG if said == "long" else "fixture answer, héllo 日本"
            for delta, finish in [({"content": answer}, None), ({}, "stop")]:
                chunk = {"id": "fixture", "object": "chat.completion.chunk", "model": body["model"],
                         "choices": [{"index": 0, "delta": delta, "finish_reason": finish}]}
                self.wfile.write(("data: " + json.dumps(chunk) + "\n\n").encode())
            self.wfile.write(b"data: [DONE]\n\n")

    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Model) as server, tempfile.TemporaryDirectory() as path:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        root = Path(path).resolve()
        for folder in ("bin", "agent", "tmp"):
            (root / folder).mkdir()
        scripts = {"osascript": OSASCRIPT, "pbcopy": PBCOPY, "open": "#!/bin/sh\nexit 0\n",
                   "board": f"#!{sys.executable}\nimport subprocess, sys\nsys.exit(subprocess.run(['/usr/bin/osascript', '-l', 'JavaScript', '-e', {WORK!r}, {BOARD!r}, *sys.argv[1:]]).returncode)\n"}
        for name, text in scripts.items():
            (root / "bin" / name).write_text(text)
            (root / "bin" / name).chmod(0o755)
        (root / "agent" / "models.json").write_text(json.dumps({"providers": {"fixture": {
            "baseUrl": f"http://127.0.0.1:{server.server_port}/v1", "api": "openai-completions", "apiKey": "fixture-only",
            "models": [{"id": "fixture-model", "contextWindow": 128000, "maxTokens": 8192}]}}}))
        names = ["plain.png", "my photo.png", "$(touch hacked).png", "it's.png", "é.png"]
        for name in names:
            (root / name).write_bytes(b"fixture")
        files = [str(root / name) for name in names]
        (root / "one.bmp").write_bytes(BMP)
        (root / "one.broken").write_bytes(b"II*\0 not a picture")
        env = {"PATH": f"{root}/bin:{os.environ['PATH']}", "HOME": str(root), "TMPDIR": str(root / "tmp"), "TERM": "xterm-256color", "LANG": "en_US.UTF-8",
               "PI_CODING_AGENT_DIR": str(root / "agent"), "SERUM_CODING_AGENT_DIR": str(root / "agent"), "PI_OFFLINE": "1",
               "SERUM_TEST_BOARD": BOARD}

        def clean(text):
            text = re.sub(r"(/private)?" + re.escape(str(root)).replace("/private", ""), "ROOT", text)
            return re.sub(r"(serum|pi)-clipboard-[0-9a-f-]+", "NAME", text)

        def sent(chat, before=b"\r"):
            count = len(asked)
            chat.keys(before)
            assert chat.wait(lambda: len(asked) > count), ("nothing was sent", plain(chat.trace)[-600:])
            chat.wait(lambda: "fixture answer" in plain(chat.trace))
            chat.pause(0.4)
            return clean(asked[-1])

        chat = Chat(program, root, env)
        try:
            board("files", *files[:2])
            chat.keys(b"Review:tail" + b"\x1b[D" * 4)
            chat.keys(CTRL_V, "my photo.png")
            found["files"] = sent(chat)

            board("files", *files)
            chat.keys(b"!printf '[%s]' >out.txt ")
            chat.keys(CTRL_V, "plain.png")
            chat.keys(b"\r")
            chat.wait((root / "out.txt").exists)
            chat.pause(0.5)
            found["files in a command"] = clean((root / "out.txt").read_text()) + (" and ran one" if (root / "hacked").exists() else "")

            board("files", str(root / "bad\x1b]0;x\x07.png"))
            shown = chat.keys(b"kept" + CTRL_V, "control characters")
            found["control characters"] = ["Failed to paste from clipboard: Clipboard file path contains control characters" in shown, sent(chat)]

            for name, kind, file in [("picture", "public.png", "one.png"), ("TIFF", "public.tiff", "one.tiff"), ("BMP", "com.microsoft.bmp", "one.bmp")]:
                if not file.endswith("bmp"):
                    subprocess.run(["/usr/bin/sips", "-s", "format", file[4:], str(root / "one.bmp"), "--out", str(root / file)], check=True, capture_output=True)
                board("data", kind, str(root / file))
                chat.keys(b"see ")
                chat.keys(CTRL_V, "-clipboard-")
                made = sorted((root / "tmp").rglob("*-clipboard-*"), key=lambda path: path.stat().st_mtime)
                found[name] = [sent(chat), made[-1].read_bytes()[:8].hex() if made else "no file"]
                if made:
                    print("  ", name, "has mode", oct(made[-1].stat().st_mode & 0o777))

            board("data", "public.tiff", str(root / "one.broken"))
            shown = chat.keys(b"kept" + CTRL_V, "does not contain an image")
            found["broken picture"] = ["Failed to paste from clipboard: Clipboard does not contain an image" in shown, sent(chat)]

            words = "first\tline é\r\n" + "more\n" * 15 + "last"
            (root / "words").write_text(words, newline="")
            board("copy", str(root / "words"))
            chat.keys(b"<>\x1b[D")
            shown = chat.keys(CTRL_V, "last>")
            found["text"] = ["[paste" in shown, sent(chat)]
            chat.keys(b"<>\x1b[D")
            chat.keys(CTRL_V, "last>")
            found["text undone"] = sent(chat, UNDO + b"\r")
            board("clear")
            chat.keys(b"nothing" + CTRL_V)
            chat.pause(1.5)
            found["empty"] = [sent(chat), "Failed" in plain(chat.trace)]

            dragged = str(root / "my photo.png").replace(" ", "\\ ")
            chat.keys(b"look " + b"\x1b[200~" + dragged.encode() + b"\x1b[201~")
            found["dragged picture"] = sent(chat)

            shown = chat.keys(b"/copy\r", "Copied")
            found["copy"] = [board("show"), b"\x1b]52;" in chat.trace]
            chat.keys(b"/tree\r", "fixture answer")
            board("clear")
            shown = chat.keys(CTRL_X, "Copied selected message")
            found["copy in the tree"] = ["Copied selected message to clipboard" in shown, board("show")]
            chat.keys(b"\x1b")

            board("clear")
            chat.keys(b"/login openrouter\r", "Sign in with OpenRouter")
            shown = chat.keys(b"\r", "https://openrouter.ai/auth")
            found["address hint"] = "ctrl+x to copy" in shown.lower()
            chat.keys(CTRL_X)
            chat.pause(1.5)
            address, shown = board("show"), chat.whole()
            found["address"] = ["Copied URL to clipboard" in shown, re.sub(r"=[^&]+", "=", address)]
            chat.keys(b"\x1b")
        finally:
            chat.close()

        for name, more in [("PI_CLIPBOARD_OSC52", {"PI_CLIPBOARD_OSC52": "1"}), ("SSH", {"SSH_CONNECTION": "a b"}), ("no program", {"SERUM_TEST_BOARD": ""}), ("no program over SSH", {"SERUM_TEST_BOARD": "", "SSH_CONNECTION": "a b"})]:
            chat = Chat(program, root, {**env, **more})
            try:
                for what in ("short", "long"):
                    board("clear")
                    chat.keys(what.encode())
                    count = len(asked)
                    chat.keys(b"\r")
                    chat.wait(lambda: len(asked) > count)
                    chat.pause(2.5)
                    shown = chat.keys(b"/copy\r", "lipboard")
                    chat.pause(0.5)
                    codes = [base64.b64decode(code).decode() for code in re.findall(rb"\x1b\]52;c;([^\x07\x1b]*)\x07", bytes(chat.trace))]
                    says = re.search(r"Copied last agent message to clipboard|Clipboard unavailable(: text exceeds the OSC 52 size limit)?", plain(chat.trace))
                    text = board("show")
                    found[f"{name}, {what}"] = [says and says.group(0), "all" if text == LONG else text, codes]
            finally:
                chat.close()
    return found


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--pi", required=True, help="pi-test.sh of the changed checkout")
    parser.add_argument("--serum", required=True)
    args = parser.parse_args()
    pi = Path(args.pi).resolve()
    helpers = [path for path in pi.parent.rglob("darwin-platform.node")]
    if not helpers or any(b"SERUM_TEST_BOARD" not in path.read_bytes() for path in helpers):
        sys.exit("this Pi would use the real clipboard")
    try:
        both = {}
        for name, program in [("pi", pi), ("serum", Path(args.serum).resolve())]:
            print(name)
            both[name] = exercise(str(program))
    finally:
        board("drop")
    failed = 0
    # Two programs that both do nothing are the same too.
    for name in ("control characters", "broken picture", "copy in the tree", "address"):
        assert both["pi"][name][0], name
    assert both["pi"]["address hint"] and both["pi"]["address"][1].startswith("https://openrouter.ai/auth?callback_url=")
    for name, want in both["pi"].items():
        got = both["serum"][name]
        failed += want != got
        print("same     " if want == got else "DIFFERENT", name, json.dumps(want, ensure_ascii=False)[:400])
        if want != got:
            print("    serum", json.dumps(got, ensure_ascii=False)[:400])
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
