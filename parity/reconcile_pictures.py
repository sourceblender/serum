#!/usr/bin/env python3
"""Compare the pictures Pi and Serum put into the terminal.

Both run in a PTY with the variables of Kitty, iTerm2 or a plain terminal, a home of their own and a local model server
that asks for the `read` tool. The Kitty and iTerm2 commands are taken from what they write. Pi is 1.12.0 from npm.
"""
import argparse
import base64
import fcntl
import hashlib
import http.server
import json
import os
import pty
import re
import select
import shutil
import signal
import struct
import tempfile
import termios
import threading
import time
import zlib
from pathlib import Path

TERMINALS = {
    "kitty": {"TERM": "xterm-kitty", "TERM_PROGRAM": "kitty", "KITTY_WINDOW_ID": "1", "COLORTERM": "truecolor"},
    "iterm2": {"TERM": "xterm-256color", "TERM_PROGRAM": "iTerm.app", "ITERM_SESSION_ID": "w0", "COLORTERM": "truecolor"},
    "plain": {"TERM": "xterm-256color"},
}
# The 2x2 JPEG of pi's tool-execution-component.test.ts.
JPEG = base64.b64decode(
    "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/"
    "2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAACAAIDAREAAhEBAxEB/8QA"
    "FAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAVAQEBAAAAAAAAAAAAAAAAAAAGCf/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAM"
    "AwEAAhEDEQA/AD3VTB3/2Q==")
GRAPHICS = re.compile(rb"\x1b\[(\d+);(\d+)H|\x1b_G([^;\x1b]*)(?:;([^\x1b]*))?\x1b\\|\x1b\]1337;File=([^:]*):([^\x07]*)\x07|(\x1b\[\?1049l)")
# Ctrl+O: a result of `read` is folded at first.
UNFOLD = b"\x0f"
LOOK, UP, DOWN, QUIT = b"look a.png\r", b"\x1b[5~", b"\x1b[6~", b"/quit\r"


def png(width, height):
    rows = b"".join(b"\0" + bytes((x * 255 // width, y * 255 // height, 90)[k] for x in range(width) for k in range(3)) for y in range(height))
    chunk = lambda kind, data: struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b"")


class Model(http.server.BaseHTTPRequestHandler):
    """`look FILE...` calls `read` for each, `long N` answers with N paragraphs."""

    def log_message(self, *_):
        pass

    def do_GET(self):
        self.send_error(404)

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        last = body["messages"][-1]
        content = last["content"] if isinstance(last["content"], str) else "".join(part.get("text", "") for part in last["content"])
        words, delta, finish = content.split(), {"content": "seen it"}, "stop"
        if last["role"] == "user" and words[:1] == ["look"]:
            calls = [{"index": at, "id": f"call{len(body['messages'])}_{at}", "type": "function", "function": {"name": "read", "arguments": json.dumps({"path": path})}} for at, path in enumerate(words[1:])]
            delta, finish = {"role": "assistant", "tool_calls": calls}, "tool_calls"
        elif last["role"] == "user" and words[:1] == ["long"]:
            delta = {"content": "\n\n".join(f"row {at}" for at in range(int(words[1])))}
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        for choice in ({"index": 0, "delta": delta, "finish_reason": None}, {"index": 0, "delta": {}, "finish_reason": finish}):
            self.wfile.write(f"data: {json.dumps({'id': 'f', 'object': 'chat.completion.chunk', 'model': body['model'], 'choices': [choice]})}\n\n".encode())
        self.wfile.write(b"data: [DONE]\n\n")


REGULAR = {"on": False}


def run(command, terminal, steps, settings, variables):
    """What the chat writes at its start and after each step. A step is keys, or the columns of a new size."""
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Model)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    parts = []
    with tempfile.TemporaryDirectory() as folder:
        root, work = Path(folder), Path(folder) / "work"
        work.mkdir()
        (work / "a.png").write_bytes(png(200, 100))
        (work / "b.jpg").write_bytes(JPEG)
        model = {"id": "fixture-model", "input": ["text", "image"], "contextWindow": 128000, "maxTokens": 8192}
        provider = {"baseUrl": f"http://127.0.0.1:{server.server_port}/v1", "api": "openai-completions", "apiKey": "fixture-only", "models": [model]}
        (root / "models.json").write_text(json.dumps({"providers": {"fixture": provider}}))
        (root / "settings.json").write_text(json.dumps({"terminal": settings}))
        env = {"PATH": os.environ["PATH"], "HOME": folder, "LANG": "en_US.UTF-8", "PI_OFFLINE": "1", "PI_CODING_AGENT_DIR": folder, "SERUM_CODING_AGENT_DIR": folder, **TERMINALS[terminal], **variables}
        pid, fd = pty.fork()
        if pid == 0:
            os.chdir(work)
            fcntl.ioctl(0, termios.TIOCSWINSZ, struct.pack("HHHH", 28, 100, 1000, 560))
            os.execve(command[0], [*command, "--model", "fixture/fixture-model", *(["--tui-mode", "regular"] if REGULAR["on"] else [])], env)

        def read(seconds):
            got, end = b"", time.monotonic() + seconds
            while time.monotonic() < end:
                if select.select([fd], [], [], 0.05)[0]:
                    try:
                        data = os.read(fd, 65536)
                    except OSError:
                        break
                    if not data:
                        break
                    got += data
                    if b"\x1b[16t" in data:
                        os.write(fd, b"\x1b[6;20;10t")
            return got

        try:
            parts.append(read(3))
            for step in steps:
                if isinstance(step, int):
                    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", 28, step, step * 10, 560))
                    os.kill(pid, signal.SIGWINCH)
                else:
                    os.write(fd, step)
                parts.append(read(3 if step not in (UP, DOWN) else 0.8))
        finally:
            try:
                os.kill(pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            os.waitpid(pid, 0)
            os.close(fd)
            server.shutdown()
    return parts


def commands(part):
    """Each graphics command as (its controls without the id, the position, a hash of its data)."""
    out, place = [], None
    for found in GRAPHICS.finditer(part):
        if found[1]:
            place = (int(found[1]), int(found[2]))
        elif found[3] is not None:
            controls = found[3].decode()
            if controls in ("m=1", "m=0"):
                out[-1][2] += found[4]
            else:
                out.append([re.sub(r",i=\d+|,m=1", "", controls), place, found[4] or b""])
        elif found[5]:
            out.append(["iTerm2 " + found[5].decode(), None, found[6]])
        elif found[7]:
            out.append(["leaves", None, b""])
    return [(controls, where, hashlib.sha256(data).hexdigest()[:12] if data else "") for controls, where, data in out]


def last(part):
    """What is in view in the end: the pictures shown since all of them were hidden."""
    shown = []
    for controls, _, _ in commands(part):
        if controls.startswith("a=d"):
            shown = []
        elif controls.startswith("a="):
            shown.append(controls.split(",", 2)[2].replace("f=100,", "").replace("q=2,", ""))
    return shown


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pi", required=True, help="pi's dist/bundle/cli.js")
    parser.add_argument("--serum", required=True)
    args = parser.parse_args()
    node = os.path.realpath(shutil.which("node"))
    chats = {"pi": [node, args.pi], "serum": [args.serum]}
    failed = []

    def both(name, terminal, steps, settings=None, variables=None):
        print(f"\n{name} ({terminal})")
        parts = {who: run(command, terminal, steps, settings or {}, variables or {}) for who, command in chats.items()}
        for who, written in parts.items():
            for at, part in enumerate(written[1:]):
                print(f"  {who:5} {steps[at]!r}: {commands(part)}")
        return parts["pi"], parts["serum"]

    def check(name, is_right):
        print(f"  {'ok  ' if is_right else 'FAIL'} {name}")
        if not is_right:
            failed.append(name)

    sent = lambda part: [(controls, data) for controls, _, data in commands(part) if controls.startswith("a=T") or controls.startswith("iTerm2")]
    label = b"[Image: [image/png] 200x100]"

    pi, serum = both("one picture, then leaving", "kitty", [LOOK, QUIT])
    check("the same command and the same PNG", sent(pi[1]) == sent(serum[1]) != [])
    check("the chat takes it away before it leaves and prints it again", [c[0] for c in commands(pi[2])] == [c[0] for c in commands(serum[2])] and sent(pi[2]) == sent(serum[2]) != [])
    pi, serum = both("one picture, then leaving", "iterm2", [LOOK, UNFOLD, QUIT])
    check("nothing but a line of text in the chat", all(commands(part[1]) == commands(part[2]) == [] and label in part[2] for part in (pi, serum)))
    check("the same picture once the chat is left", sent(pi[3]) == sent(serum[3]) != [] and label not in serum[3])
    pi, serum = both("one picture", "plain", [LOOK, UNFOLD])
    check("nothing but a line of text", all(commands(part[1]) == commands(part[2]) == [] and label in part[2] for part in (pi, serum)))
    pi, serum = both("terminal.showImages is false", "kitty", [LOOK, UNFOLD], {"showImages": False})
    check("nothing but a line of text", all(sent(part[1]) == sent(part[2]) == [] and label in part[2] for part in (pi, serum)))
    # In regular mode iTerm2 has them between the text, from the first of their rows.
    REGULAR["on"] = True
    pi, serum = both("regular mode: one picture, a long answer, a new size, then leaving", "iterm2", [LOOK, b"long 30\r", 80, QUIT])
    check("the same picture", sent(pi[1]) == sent(serum[1]) != [] and label not in serum[1])
    check("as far up", all(re.search(rb"\x1b\[14A[^A]{0,12}\x1b\]1337;", part[1]) for part in (pi, serum)))
    check("not again while the text goes on or when it's left", all(sent(part[at]) == [] for part in (pi, serum) for at in (2, 4)))
    check("sent again for a new size", sent(pi[3]) == sent(serum[3]) != [])
    pi, serum = both("regular mode: a JPEG", "iterm2", [b"look b.jpg\r"])
    check("sent as it is", sent(pi[1]) == sent(serum[1]) != [])
    REGULAR["on"] = False
    # The protocol the user chose, and the setting before the variable.
    for terminal, setting, variable, protocol in (
        ("plain", "kitty", None, "kitty"), ("plain", "iterm2", None, "iterm2"), ("kitty", False, None, None), ("kitty", "auto", None, "kitty"),
        ("plain", None, "kitty", "kitty"), ("plain", None, "iterm2", "iterm2"), ("kitty", None, "none", None), ("kitty", None, "auto", "kitty"),
        ("plain", "kitty", "none", "kitty"), ("kitty", False, "kitty", None), ("kitty", "iterm2", "kitty", "iterm2"), ("iterm2", "auto", "kitty", "kitty"),
    ):
        settings = {} if setting is None else {"images": setting}
        variables = {} if variable is None else {"PI_IMAGE_PROTOCOL": variable}
        pi, serum = both(f"terminal.images {setting}, PI_IMAGE_PROTOCOL {variable}", terminal, [LOOK, QUIT], settings, variables)
        for who, parts in (("pi", pi), ("serum", serum)):
            in_chat, after = sent(parts[1]), sent(parts[2])
            used = "kitty" if in_chat else "iterm2" if after and after[0][0].startswith("iTerm2") else None
            check(f"{who}: {protocol}", used == protocol)
        check("the same pictures", sent(pi[1]) == sent(serum[1]) and sent(pi[2]) == sent(serum[2]))
    pi, serum = both("terminal.imageWidthCells is 20", "kitty", [LOOK], {"imageWidthCells": 20})
    check("20 cells", last(pi[1]) == last(serum[1]) == ["C=1,c=20,r=5"])
    pi, serum = both("a JPEG", "kitty", [b"look b.jpg\r"])
    check("sent as PNG", all(re.search(rb"a=T,f=100[^;]*;iVBORw0KGgo", part[1]) for part in (pi, serum)))
    pi, serum = both("out of view and back", "kitty", [LOOK, b"long 30\r"] + [UP] * 6 + [DOWN] * 4)
    for who, parts in (("pi", pi), ("serum", serum)):
        seen = [controls for part in parts[3:] for controls in last(part)]
        check(f"{who}: cut at both edges", any(",y=0," in one for one in seen) and any(re.search(r",y=[1-9]", one) for one in seen))
        check(f"{who}: sent once", sum(len(sent(part)) for part in parts) == 1)
        check(f"{who}: gone at the end", parts[2] and last(parts[2]) == [])
    pi, serum = both("a new size", "kitty", [LOOK, 80])
    check("sent again", sent(pi[2]) == sent(serum[2]) != [])
    pi, serum = both("the settings over it", "kitty", [LOOK, b"/settings\r", b"\x1b"])
    check("Serum hides it while they're open", last(serum[2]) == [] and commands(serum[2])[-1][0].startswith("a=d,d=a"))
    check("and shows it again without sending it", last(serum[3]) == last(serum[1]) != [] and sent(serum[3]) == [] and sent(pi[3]) == [])
    print(f"\n{len(failed)} failed")
    raise SystemExit(1 if failed else 0)


if __name__ == "__main__":
    main()
