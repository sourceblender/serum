"""Compare what Pi and Serum do with the clipboard of X11, in real terminals, on Linux.

It starts an X server of its own, so the clipboard of this machine isn't touched. Xvfb, xclip and xsel have to be there.
--pi takes Pi 1.12.0 from npm as it is.
"""

import argparse
import base64
import http.server
import json
import os
from pathlib import Path
import re
import shutil
import signal
import struct
import subprocess
import sys
import tempfile
import threading
import time
import zlib

from reconcile_clipboard import CTRL_V, LONG, Chat, plain

PROGRAMS = ("xclip", "xsel", "wl-copy", "wl-paste", "termux-clipboard-get", "termux-clipboard-set", "powershell.exe")
ANSWER = "fixture answer, héllo 日本"


def part(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))


PNG = (b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0)) + part(b"IDAT", zlib.compress(b"\0\xff\0\0"))
       + part(b"IEND", b""))


class Model(http.server.BaseHTTPRequestHandler):
    asked = []

    def log_message(self, *_):
        pass

    def do_GET(self):
        self.send_error(404)

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        said = [m["content"] for m in body["messages"] if m["role"] == "user"][-1]
        said = said if isinstance(said, str) else "".join(part.get("text", "<image>") for part in said)
        self.asked.append(said)
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        for delta, finish in [({"content": LONG if said == "long" else ANSWER}, None), ({}, "stop")]:
            chunk = {"id": "fixture", "object": "chat.completion.chunk", "model": body["model"],
                     "choices": [{"index": 0, "delta": delta, "finish_reason": finish}]}
            self.wfile.write(("data: " + json.dumps(chunk) + "\n\n").encode())
        self.wfile.write(b"data: [DONE]\n\n")


class Board:
    """The clipboard of our X server."""

    def __init__(self):
        read, write = os.pipe()
        self.server = subprocess.Popen(["Xvfb", "-displayfd", str(write), "-screen", "0", "64x64x24", "-nolisten", "tcp"], pass_fds=[write],
                                       stderr=subprocess.DEVNULL)
        os.close(write)
        with os.fdopen(read) as told:
            self.display = ":" + told.readline().strip()

    def put(self, data, *args):
        subprocess.run(["xclip", "-display", self.display, "-selection", "clipboard", *args], input=data, check=True, stdout=subprocess.DEVNULL,
                       stderr=subprocess.DEVNULL)

    def text(self):
        done = subprocess.run(["xclip", "-display", self.display, "-selection", "clipboard", "-o"], capture_output=True, timeout=10)
        return done.stdout.decode()

    def owner(self, sign):
        subprocess.run(["pkill", "-" + sign, "-f", "xclip -display " + self.display], check=True)

    def close(self):
        self.server.send_signal(signal.SIGTERM)
        self.server.wait()


def exercise(program, board, root, port):
    found = {}
    for folder in ("agent", "tmp", "work"):
        (root / folder).mkdir(parents=True)
    (root / "agent" / "models.json").write_text(json.dumps({"providers": {"fixture": {
        "baseUrl": f"http://127.0.0.1:{port}/v1", "api": "openai-completions", "apiKey": "fixture-only",
        "models": [{"id": "fixture-model", "contextWindow": 128000, "maxTokens": 8192}]}}}))
    places = os.environ["PATH"].split(":")

    def only(*names):
        """A PATH with everything that is here, but no other program for the clipboard."""
        folder = root / ("with-" + "-".join(names))
        folder.mkdir()
        for place in places:
            for path in Path(place).iterdir() if os.path.isdir(place) else []:
                if (path.name not in PROGRAMS or path.name in names) and not (folder / path.name).is_symlink():
                    (folder / path.name).symlink_to(path)
        return str(folder)

    env = {"HOME": str(root), "TMPDIR": str(root / "tmp"), "TERM": "xterm-256color", "LANG": "C.UTF-8", "PI_OFFLINE": "1",
           "PI_CODING_AGENT_DIR": str(root / "agent"), "SERUM_CODING_AGENT_DIR": str(root / "agent"), "DISPLAY": board.display}

    def sent(chat):
        count = len(Model.asked)
        chat.keys(b"\r")
        assert chat.wait(lambda: len(Model.asked) > count), ("nothing was sent", plain(chat.trace)[-600:])
        chat.pause(2.5)
        return re.sub(r"\S*/(serum|pi)-clipboard-[0-9a-f-]+", "NAME", Model.asked[-1])

    def copied(chat):
        board.put(b"before")
        shown = chat.keys(b"/copy\r", "lipboard")
        chat.pause(0.5)
        codes = [base64.b64decode(code).decode() for code in re.findall(rb"\x1b\]52;c;([^\x07\x1b]*)\x07", bytes(chat.trace))]
        says = re.search(r"Copied last agent message to clipboard|Clipboard unavailable(: text exceeds the OSC 52 size limit|: install[^.·│]*?access)?", shown)
        text = board.text()
        return [says and says.group(0), "all" if text == LONG else text, codes]

    ways = {name: only(*names) for name, names in {"xclip": ["xclip"], "xsel": ["xsel"], "no program": []}.items()}
    for name, path in ways.items():
        chat = Chat(program, root / "work", {**env, "PATH": path})
        try:
            board.put("héllo 日本".encode())
            chat.keys(b"<>\x1b[D")
            chat.keys(CTRL_V, "日本>")
            found[f"{name}: text"] = sent(chat)
            board.put(PNG, "-t", "image/png")
            chat.keys(b"see ")
            chat.keys(CTRL_V, "-clipboard-")
            made = sorted((root / "tmp").rglob("*-clipboard-*"), key=lambda file: file.stat().st_mtime)
            found[f"{name}: picture"] = [sent(chat), bool(made) and made[-1].read_bytes() == PNG]
            board.put(b"x" * 53_000_000)
            chat.keys(b"much" + CTRL_V)
            chat.pause(4)
            found[f"{name}: too much"] = sent(chat)
            found[f"{name}: copy"] = copied(chat)

            # One that has the clipboard and doesn't answer.
            board.put(b"late")
            board.owner("STOP")
            try:
                chat.keys(b"ab")
                began = time.monotonic()
                chat.keys(CTRL_V + b"cd", "cd")
                took = time.monotonic() - began
                chat.wait(lambda: "Failed to paste" in plain(chat.trace))
                print(f"   {name}: typing went on after {took:.1f} s, told after {time.monotonic() - began:.1f} s")
                found[f"{name}: stuck"] = [took < 1, "Failed to paste from clipboard: Could not read X11 clipboard" in plain(chat.trace)]
            finally:
                board.owner("KILL")
            found[f"{name}: stuck, sent"] = sent(chat)
        finally:
            chat.close()

    for name, more in {"SSH": {"PATH": ways["xclip"], "SSH_CONNECTION": "a b"}, "SSH, no program": {"PATH": ways["no program"], "SSH_CONNECTION": "a b"},
                       "no display": {"PATH": ways["xclip"], "DISPLAY": ""}, "no server": {"PATH": ways["xclip"], "DISPLAY": ":59000"}}.items():
        chat = Chat(program, root / "work", {**env, **more})
        try:
            for what in ("short", "long"):
                chat.keys(what.encode())
                sent(chat)
                found[f"{name}: copy {what}"] = copied(chat)
        finally:
            chat.close()
    return found


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--pi", required=True)
    parser.add_argument("--serum")
    args = parser.parse_args()
    missing = [name for name in ("Xvfb", "xclip", "xsel") if not shutil.which(name)]
    if missing:
        sys.exit("not installed: " + ", ".join(missing))
    both = {}
    board = Board()
    try:
        with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Model) as server, tempfile.TemporaryDirectory() as path:
            threading.Thread(target=server.serve_forever, daemon=True).start()
            for name in ("pi", "serum"):
                if program := getattr(args, name):
                    print(name, flush=True)
                    both[name] = exercise(str(Path(program).absolute()), board, Path(path).resolve() / name, server.server_port)
    finally:
        board.close()
    failed = 0
    for name, want in both["pi"].items():
        got = both.get("serum", {}).get(name)
        failed += want != got
        print("same     " if want == got else "DIFFERENT", name, json.dumps(want, ensure_ascii=False)[:300])
        if want != got:
            print("    serum", json.dumps(got, ensure_ascii=False)[:300])
    # Two programs that both do nothing are the same too.
    assert both["pi"]["no program: text"] == "<héllo 日本>" and both["pi"]["no program: picture"] == ["see NAME.png", True]
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
