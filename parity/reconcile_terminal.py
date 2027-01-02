"""Compare terminal checklist behaviors through real Pi and Serum PTYs."""

import argparse
import fcntl
import http.server
import json
import os
from pathlib import Path
import pty
import select
import signal
import struct
import subprocess
import tempfile
import termios
import threading
import time

PAGE_DRAFT = b"00\n01\n02\n03\n04\n05\n06\n07\n08\n09\n10"
BIG = b"\n".join([b"pasted line"] * 11)
def bracketed(text):
    return b"\x1b[200~" + text + b"\x1b[201~"

KEYS = {
    "scroll prompt": ([bracketed(b"a\n"*9+b"z"), b"\x1b[A"*9, b"\r"], "a\n"*9+"z"),
    "unicode mixed": (bracketed("hello你好，world！".encode())+b"\x1bb"*4+b"X\r", "helloX你好，world！"),
    "unicode forward": (bracketed("hello你好，world！".encode())+b"\x1b[H\x1bfX\r", "helloX你好，world！"),
    "unicode kill": (bracketed("hello你好".encode())+b"\x17\r", "hello"),
    "unicode accent": (bracketed("áb".encode())+b"\x1b[D\x7f\r", "b"),
    "unicode joined": (bracketed("a👩🏽‍💻b".encode())+b"\x1b[D\x1b[DX\r", "aX👩🏽‍💻b"),
    "unicode wide wrap": (bracketed(b"a"*98+"✅".encode())+b"\x1b[AX\r", "aX"+"a"*97+"✅"),
    "vertical up": (b"123456789\nx\nabcdef\x1b[A\x1b[AX\r", "123456X789\nx\nabcdef"),
    "vertical down": (b"123456789\nx\nabcdef\x1b[A\x1b[A\x1b[B\x1b[BX\r", "123456789\nx\nabcdefX"),
    "vertical reset": (b"123456789\nx\nabcdef\x1b[A\x1b[D\x1b[AX\r", "X123456789\nx\nabcdef"),
    "vertical wrap": (bracketed(b"a"*205)+b"\x1b[AX\r", "a"*106+"X"+"a"*99),
    "vertical short wrap": (bracketed(b"a"*120+b"\n"+b"b"*35)+b"\x1b[A\x1b[AX\r", "a"*35+"X"+"a"*85+"\n"+"b"*35),
    "atom left": (b"A"+bracketed(BIG)+b"\x1b[DX\r", "AX"+BIG.decode()),
    "atom right": (bracketed(BIG)+b"B\x01\x1b[CX\r", BIG.decode()+"XB"),
    "atom delete": (bracketed(BIG)+b"B\x01\x1b[3~\r", "B"),
    "atom backspace": (b"A"+bracketed(BIG)+b"\x7f\r", "A"),
    "atom undo": (bracketed(BIG)+bracketed(b"z"*1001)+b"\x01\x1b[C\x7f\x1b[45;5u\r", BIG.decode()+"z"*1001),
    "atom word": (bracketed(BIG)+b" Y\x01\x1b[1;5CX\r", BIG.decode()+"X Y"),
    "atom yank": (b"A "+bracketed(BIG)+b"\x17\x19\r", "A "+BIG.decode()),
    "marker lines": ([bracketed(BIG), b"\r"], BIG.decode()),
    "marker chars": ([bracketed(b"z"*1001), b"\r"], "z"*1001),
    "marker undo newline": ([b"Q\\"+bracketed(b"x"*1001), b"\x1b[H\x1b[C\x1b[C\r\x1b[45;5u\r"], "Q"+"x"*1001),
    "marker inline": ([b"A"+bracketed(BIG)+b"B", b"\r"], "A"+BIG.decode()+"B"),
    "paste empty": ([b"keep ", b"word", b"\x1b[200~\x1b[201~", b"\x1b[45;5u\r"], "keep"),
    "paste split": ([b"read \x1b[200~@", b"two\x1b[2", b"01~", b"\r"], "read @two"),
    "paste undo": ([b"keep\x1b[200~ab", b"cd\x1b[201", b"~", b"\x1b[45;5u\r"], "keep"),
    "paste path": (b"read\x1b[200~./file\x1b[201~\r", "read ./file"),
    "paste CSI": (b"\x1b[200~a\x1b[106;5ub\x1b[105;5uc\x1b[201~\r", "a\nb    c"),
    "page up": (PAGE_DRAFT + b"\x1b[5~X\r", PAGE_DRAFT.decode()+"X"),
    "page down": (PAGE_DRAFT + b"\x1b[5;5~\x1b[5;5~\x1b[6~X\r", PAGE_DRAFT.decode().replace("00", "00X")),
    "page ctrl up": (PAGE_DRAFT + b"\x1b[5;5~X\r", PAGE_DRAFT.decode().replace("02", "02X")),
    "page ctrl down": (PAGE_DRAFT + b"\x1b[5;5~\x1b[5;5~\x1b[6;5~X\r", PAGE_DRAFT.decode().replace("08", "08X")),
    "page wrapped": (b"\x1b[200~"+b"a"*203+b"\n1\n2\n3\n4\n5\n6\n77\x1b[201~\x1b[5;5~X\r",
                     "a"*101+"X"+"a"*102+"\n1\n2\n3\n4\n5\n6\n77"),
    "left": (b"ac\x1b[Db\r", "abc"), "ctrl+b": (b"ac\x02b\r", "abc"),
    "right": (b"ac\x1b[D\x1b[Db\x1b[Cx\r", "baxc"), "ctrl+f": (b"ac\x02\x02b\x06x\r", "baxc"),
    "home": (b"bc\x1b[Ha\r", "abc"), "ctrl+a": (b"bc\x01a\r", "abc"),
    "end": (b"ab\x01\x1b[Fc\r", "abc"), "ctrl+e": (b"ab\x01\x05c\r", "abc"),
    "backspace": (b"abx\x7fc\r", "abc"), "shift+backspace": (b"abx\x1b[127;2uc\r", "abc"),
    "delete": (b"abxc\x01\x1b[C\x1b[C\x1b[3~\r", "abc"),
    "shift+delete": (b"abxc\x01\x1b[C\x1b[C\x1b[3;2~\r", "abc"),
    "ctrl+d": (b"abxc\x01\x1b[C\x1b[C\x04\r", "abc"),
    "ctrl+w": (b"abc wrong\x17right\r", "abc right"),
    "alt+backspace": (b"abc wrong\x1b\x7fright\r", "abc right"),
    "ctrl+u": (b"wrongabc\x01\x1b[C\x1b[C\x1b[C\x1b[C\x1b[C\x15\r", "abc"),
    "ctrl+k": (b"abcwrong\x01\x1b[C\x1b[C\x1b[C\x0b\r", "abc"),
    "alt+d": (b"wrong right\x01\x1bdx\r", "x right"),
    "alt+delete": (b"wrong right\x01\x1b[3;3~x\r", "x right"),
    "alt+y": (b"first\x15second\x15\x19\x1by\r", "first"),
    "boundary kill": (b"abc def\x01\x1b[C\x1b[C\x1b[C\x17\x17\x1bd\x19\r", "abc def"),
    "consecutive kills": (b"one two three\x17\x17\x17\x19\r", "one two three"),
    "ctrl+y": (b"abc\x15\x19\r", "abc"),
    "undo clear": (b"a long draft\x03\x1b[45;5u\r", "a long draft"),
    "undo boundary": (b"start ab\x0bcd\x1b[45;5u\r", "start"),
    "undo newline": (b"ab\\\r\x1b[45;5ux\r", "abx"),
    "underscore kill": (b"keep-_\x17\r", "keep"),
    "undo": (b"hello world\x1b[45;5u\r", "hello"),
    "undo paste": (b"hello\x1b[200~ world\x1b[201~\x1b[45;5u\r", "hello"),
    "jump DEL": (b"ab\x1d\x7fX\r", "abX"),
    "jump Kitty Backspace": (b"ab\x1d\x1b[127uX\r", "aX"),
    "jump mixed Backspace": (b"abc\x7f\x1d\x1b[127u\x1d\x7fX\r", "aX"),
    "jump forward": (b"hello world\x01\x1do\x1doX\r", "hello wXorld"),
    "jump backward": (b"abc\ndef\x1b\x1dbX\r", "aXbc\ndef"),
    "jump miss": (b"abc\x01\x1dBX\r", "Xabc"),
    "jump cancel": (b"abc\x01\x1d\x1db\r", "babc"),
    "jump kitty": (b"hello world\x1b[93;7uoX\r", "hello wXorld"),
    "word left": (b"one two\x1bbx\r", "one xtwo"),
    "word right": (b"one two\x01\x1bfx\r", "onex two"),
    "ctrl+left": (b"one two\x1b[1;5Dx\r", "one xtwo"),
    "ctrl+right": (b"one two\x01\x1b[1;5Cx\r", "onex two"),
    "alt+left": (b"one two\x1b[1;3Dx\r", "one xtwo"),
    "alt+right": (b"one two\x01\x1b[1;3Cx\r", "onex two"),
    "backslash enter": (b"one\\\rtwo\r", "one\ntwo"),
    "typed folder": ((b"fix src/", b"\r"), "fix src/"),
    "typed dot": ((b"what is in .", b"\r"), "what is in ."),
    "tab folder": ((b"see ~/sr", b"\t\r"), "see ~/src/"),
    "exact command": ((b"/plan", b"\r"), "Exact plan.\n"),
    "backspace command": ((b"/plan-", b"\x7f\r"), "Exact plan.\n"),
    "later slash": ((b"first\n/pla", b"\r"), "first\n/pla"),
    "tab file": ((b"read ./sample-no", b"\t\r"), "read ./sample-note.txt"),
    "at file": ((b"read @two", b"\t\r"), 'read "two words.txt"'),
    "undo completion": ((b"read ./sample-no", b"\t\x1b[45;5u\r"), "read ./sample-no"),
    "multiline home": (b"older\x0abcd\x1b[Ha\r", "older\nabcd"),
    "multiline end": (b"older\x0aabc\x01\x1b[Fd\r", "older\nabcd"),
    "multiline ctrl+a": (b"older\x0abcd\x01a\r", "older\nabcd"),
    "multiline ctrl+e": (b"older\x0aabc\x01\x05d\r", "older\nabcd"),
    "multiline ctrl+u": (b"older\x0awrongabc\x01\x1b[C\x1b[C\x1b[C\x1b[C\x1b[C\x15\r", "older\nabc"),
    "multiline ctrl+k": (b"abc\x0adef\x1b[A\x05\x0b\r", "abcdef"),
    "history draft": (b"draft\x1b[A\x1b[A\x1b[Bx\r", "xdraft"),
    "history up": (b"\x1b[A\x1b[A\r", "abcdef"),
}

def wait_screen(fd, timeout):
    stop = time.monotonic() + timeout
    seen = bytearray()
    while time.monotonic() < stop:
        readable, _, _ = select.select([fd], [], [], max(0, min(0.04, stop - time.monotonic())))
        if readable:
            try:
                data = os.read(fd, 65536)
            except OSError:
                return bytes(seen), False
            if not data:
                return bytes(seen), False
            seen.extend(data)
    return bytes(seen), True

def exercise(kind, binary, output):
    requests = []
    waiting = threading.Event()
    release = threading.Event()
    release.set()
    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass
        def do_GET(self):
            self.send_error(404)
        def do_POST(self):
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            requests.append(body)
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()
            deltas = [({"content": "fixture answer"}, None), ({}, "stop")]
            if "length fixture" in str(body["messages"][-1]):
                deltas = [({"content": "partial reply"}, None), ({}, "length")]
            if "wheel fixture" in str(body["messages"][-1]):
                # Every row changes across its first eight cells so differential
                # redraws still emit a detectable marker when the scrollbar appears.
                answer = "\n".join(chr(65 + i % 26) * 8 + f" wheel-row-{i:02}" for i in range(1, 46))
                deltas = [({"content": answer}, None), ({}, "stop")]
            if body["messages"][-1]["role"] == "user" and "ansi fixture" in str(body["messages"][-1]):
                command = r"printf 'before\033[31mred\033[0mafter'"
                call = {"index": 0, "id": "call_color", "type": "function",
                        "function": {"name": "bash", "arguments": json.dumps({"command": command})}}
                deltas = [({"role": "assistant", "tool_calls": [call]}, None), ({}, "tool_calls")]
            if not release.is_set():
                if body["messages"][-1]["role"] == "user":
                    call = {"index": 0, "id": "call_123", "type": "function",
                            "function": {"name": "probe", "arguments": "{}"}}
                    deltas = [({"role": "assistant", "tool_calls": [call]}, None), ({}, "tool_calls")]
                else:
                    waiting.set()
                    release.wait(10)
            for delta, finish in deltas:
                c = {"id": "fixture", "object": "chat.completion.chunk", "model": body["model"],
                     "choices": [{"index": 0, "delta": delta, "finish_reason": finish}]}
                self.wfile.write(("data: " + json.dumps(c) + "\n\n").encode())
            self.wfile.write(b"data: [DONE]\n\n")

    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server, tempfile.TemporaryDirectory() as path:
        root = Path(path)
        (root / "two words.txt").write_text("fixture")
        (root / "sample-note.txt").write_text("fixture")
        (root / "src").mkdir()
        (root / "src" / "file.txt").touch()
        (root / ".hidden").touch()
        agent = root / "agent"
        agent.mkdir()
        (agent / "prompts").mkdir()
        (agent / "prompts" / "hello-template.md").write_text("Say the fixture greeting.\n")
        (agent / "prompts" / "plan-all.md").write_text("All plans.\n")
        (agent / "prompts" / "plan.md").write_text("Exact plan.\n")
        (agent / "models.json").write_text(json.dumps({"providers": {"fixture": {
            "baseUrl": f"http://127.0.0.1:{server.server_port}/v1", "api": "openai-completions", "apiKey": "fixture-only",
            "models": [{"id": "fixture-model", "contextWindow": 128000, "maxTokens": 8192}]}}}))
        env = {"PATH": os.environ["PATH"], "HOME": str(root), "TERM": "xterm-256color",
               "PI_CODING_AGENT_DIR": str(agent), "SERUM_CODING_AGENT_DIR": str(agent)}
        cmd = [binary] + ["--model", "fixture/fixture-model"]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        traces = {}
        matched = {"scroll prompt",
                   "unicode mixed", "unicode forward", "unicode kill", "unicode accent", "unicode joined", "unicode wide wrap",
                   "vertical up", "vertical down", "vertical reset", "vertical wrap", "vertical short wrap",
                   "atom left", "atom right", "atom delete", "atom backspace", "atom undo", "atom word", "atom yank",
                   "marker lines", "marker chars", "marker undo newline", "marker inline",
                   "paste empty", "paste split", "paste undo", "paste path", "paste CSI",
                   "page wrapped", "page up", "page down", "page ctrl up", "page ctrl down",
                   "jump DEL", "jump Kitty Backspace", "jump mixed Backspace",
                   "jump forward", "jump backward", "jump miss", "jump cancel", "jump kitty",
                   "typed folder", "typed dot", "tab folder", "exact command", "backspace command", "later slash",
                   "tab file", "at file", "undo completion", "undo clear", "undo boundary", "undo newline", "underscore kill", "undo", "undo paste", "word left", "word right", "ctrl+left", "ctrl+right",
                   "alt+left", "alt+right", "backslash enter", "left", "ctrl+b", "right", "ctrl+f", "history up", "history draft",
                   "backspace", "shift+backspace", "delete", "shift+delete", "ctrl+d",
                   "ctrl+w", "alt+backspace", "alt+d", "alt+delete", "alt+y", "boundary kill", "consecutive kills", "ctrl+y",
                   "home", "ctrl+a", "end", "ctrl+e", "ctrl+u", "ctrl+k",
                   "multiline home", "multiline end", "multiline ctrl+a", "multiline ctrl+e",
                   "multiline ctrl+u", "multiline ctrl+k"}
        children = {}
        def start(*extra):
            pid, fd = pty.fork()
            if pid == 0:
                os.chdir(root)
                os.execve(cmd[0], [*cmd, *extra], env)
            children[pid] = fd
            fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", 28, 100, 0, 0))
            seen, alive = wait_screen(fd, 0.8)
            # Wait for the first paint before checking incremental border updates.
            if alive and not seen:
                seen, alive = wait_screen(fd, 1.6)
            return pid, fd, bytearray(seen), alive
        def finish(pid, fd):
            try:
                os.kill(pid, signal.SIGTERM)
            except ProcessLookupError:
                pass
            for _ in range(20):
                if os.waitpid(pid, os.WNOHANG)[0]:
                    break
                wait_screen(fd, 0.05)
            else:
                os.kill(pid, signal.SIGKILL)
                os.waitpid(pid, 0)
            os.close(fd)
            children.pop(pid)
        def send(fd, data, trace, seconds=0.4):
            os.write(fd, data)
            seen, alive = wait_screen(fd, seconds)
            trace.extend(seen)
            return alive
        def recalled(fd, trace, keys, expected):
            count = len(requests)
            send(fd, keys + b"\r", trace, 0.8)
            assert len(requests) == count + 1, (kind, "missing recalled prompt", expected)
            value = [m["content"] for m in requests[-1]["messages"] if m["role"] == "user"][-1]
            actual = value[0]["text"] if isinstance(value, list) else value
            assert actual == expected, (kind, "recall", actual, expected)
            print(kind, "recalled", actual)
        try:
            pid, fd, trace, alive = start()
            assert alive, trace
            for name, (data, expected) in KEYS.items():
                count = len(requests)
                if isinstance(data, list):
                    start_trace = len(trace)
                    for chunk in data[:-1]:
                        send(fd, chunk, trace, 0.15)
                        assert len(requests) == count, (kind, name, "submitted early")
                    if name == "scroll prompt":
                        for label in ("↑ 2 more", "↓ 2 more"):
                            assert label.encode() in trace[start_trace:], (kind, name, label)
                    if name.startswith("marker "):
                        marker = b"[paste #1 1001 chars]" if name in ("marker chars", "marker undo newline") else b"[paste #1 +11 lines]"
                        assert marker in trace[start_trace:], (kind, name, "missing marker")
                    data = data[-1]
                if isinstance(data, tuple):
                    send(fd, data[0], trace, 0.5)
                    send(fd, data[1][:1], trace, 0.5)
                    data = data[1][1:]
                alive = send(fd, data, trace)
                actual = None if len(requests) == count else [
                    m["content"] for m in requests[-1]["messages"] if m["role"] == "user"
                ][-1]
                if isinstance(actual, list):
                    actual = actual[0]["text"]
                print(kind, name, repr(actual), "pass" if actual == expected else "different")
                if name in matched:
                    assert actual == expected, (kind, name, actual)
                if not alive:
                    break
                if actual is None:
                    send(fd, b"\x03", trace, 0.15)
            if alive:
                alive = send(fd, b"\x04", trace)
                print(kind, "empty ctrl+d", "live" if alive else "exit")
                assert not alive, (kind, "empty ctrl+d")
            finish(pid, fd)
            traces["keys"] = trace
            for command in ("/resume", "/hello-template", "/quit"):
                pid, fd, trace, alive = start()
                assert alive, trace
                if alive:
                    count = len(requests)
                    if command == "/hello-template":
                        send(fd, b"/hello-tem", trace, 0.5)
                        send(fd, b"\t", trace, 0.5)
                        alive = send(fd, b"\r", trace, 0.8)
                    else:
                        alive = send(fd, (command+"\r").encode(), trace, 0.8)
                    print(kind, command, "live" if alive else "exit", "requests", len(requests) - count)
                    if command == "/resume":
                        picker = b"Resume Session"
                        assert alive and picker in trace and len(requests) == count
                        send(fd, b"\r", trace)
                        recalled(fd, trace, b"\x1b[A\x1b[A", "xdraft")
                        count = len(requests)
                        send(fd, b"resumed followup\r", trace)
                        assert len(requests) - count == 1
                        tail = [m["content"] for m in requests[-1]["messages"] if m["role"] == "user"][-2:]
                        tail = [content[0]["text"] if isinstance(content, list) else content for content in tail]
                        assert tail == ["xdraft", "resumed followup"]
                        print(kind, "resume replay", tail)
                    elif command == "/hello-template":
                        assert len(requests) == count + 1
                        content = [m["content"] for m in requests[-1]["messages"] if m["role"] == "user"][-1]
                        assert content == [{"type": "text", "text": "Say the fixture greeting.\n"}]
                        print(kind, "template prompt", content)
                finish(pid, fd)
                traces[command[1:]] = trace
                if command == "/resume":
                    pid, fd, trace, alive = start("--continue")
                    assert alive, trace
                    # Accept the argument before submitting the command.
                    send(fd, b"/model fixture/fixture-model", trace)
                    send(fd, b"\t\r", trace, 0.8)
                    recalled(fd, trace, b"\x1b[A", "resumed followup")
                    finish(pid, fd)
                    traces["continue"] = trace
            for query, label, field, expected in (
                (b"autocomplete", b"Autocomplete max items", "autocompleteMaxVisible", 7),
                (b"padding", b"Editor padding", "editorPaddingX", 1),
                (b"skill commands", b"Skill commands", "enableSkillCommands", False),
            ):
                pid, fd, trace, alive = start()
                assert alive, trace
                count = len(requests)
                send(fd, b"/settings\r", trace, 0.8)
                send(fd, query, trace)
                send(fd, b"\r", trace)
                assert label in trace and len(requests) == count, (kind, field)
                saved = json.loads((agent / "settings.json").read_text())
                assert saved[field] == expected, (kind, field, saved)
                assert saved["autocompleteMaxVisible"] == 7
                print(kind, field, saved[field])
                send(fd, b"\x1b", trace)
                finish(pid, fd)
                traces[field] = trace
            (agent / "keybindings.json").write_text(json.dumps({
                "tui.editor.historyPrevious": "ctrl+p",
                "tui.editor.historyNext": "ctrl+n",
                "tui.editor.cursorLeft": ["f2"],
                "tui.editor.cursorRight": [],
            }))
            pid, fd, trace, alive = start()
            assert alive, trace
            recalled(fd, trace, b"older", "older")
            recalled(fd, trace, b"draft\x1bOQ\x10\x0ex", "drafxt")
            recalled(fd, trace, b"ab\x1bOQ\x1b[Cx", "axb")
            recalled(fd, trace, b"ab\x1b[Dx", "abx")
            finish(pid, fd)
            traces["bindings"] = trace
            (agent / "keybindings.json").write_text(json.dumps({"tui.select.confirm": "f2"}))
            pid, fd, trace, alive = start()
            assert alive, trace
            send(fd, b"read @two", trace)
            recalled(fd, trace, b"", "read @two")
            send(fd, b"/hello-tem", trace)
            count = len(requests)
            send(fd, b"\x1bOQ", trace, 0.8)
            assert len(requests) == count, (kind, "confirmation submitted a command")
            recalled(fd, trace, b"", "Say the fixture greeting.\n")
            finish(pid, fd)
            traces["confirm"] = trace
            bindings = agent / "keybindings.json"
            bindings.write_text("\ufeff" + json.dumps({
                "cursorLeft": ["f2"], "expandTools": "ctrl+x",
                "cursorRight": "f3", "tui.editor.cursorRight": [],
                "custom.action": ["ctrl+a"],
            }))
            pid, fd, trace, alive = start()
            assert alive, trace
            assert json.loads(bindings.read_text()) == {
                "tui.editor.cursorLeft": ["f2"], "app.tools.expand": "ctrl+x",
                "tui.editor.cursorRight": [], "custom.action": ["ctrl+a"],
            }, (kind, bindings.read_text())
            recalled(fd, trace, b"ab\x1bOQ\x1bORx", "axb")
            finish(pid, fd)
            traces["legacy-bindings"] = trace

            pid, fd, trace, alive = start()
            send(fd, b"ansi fixture\r", trace, 2)
            assert b"beforeredafter" in trace, (kind, "ANSI in bash output")
            finish(pid, fd)
            traces["ansi"] = trace
            print(kind, "bash output without ANSI passes")

            # A saved theme changes the prompt border without a key or a /reload.
            theme = json.loads((Path(__file__).resolve().parents[1] / "packages/extensions/fixtures/brought/themes/dusk.json").read_text())
            path = agent / "themes" / "dusk.json"
            path.parent.mkdir(exist_ok=True)
            env["COLORTERM"] = "truecolor"
            theme["colors"]["thinkingOff"] = "#0b1621"
            path.write_text(json.dumps(theme))
            pid, fd, trace, alive = start("--use-theme", "dusk")
            trace.extend(wait_screen(fd, 1)[0])
            assert b"38;2;11;22;33" in trace, (kind, "initial user theme")
            path.write_text("{")
            assert wait_screen(fd, 0.6)[1], (kind, "invalid theme ended the chat")
            theme["colors"]["thinkingOff"] = "#2c3742"
            replacement = path.with_suffix(".tmp")
            replacement.write_text(json.dumps(theme))
            replacement.replace(path)
            change, alive = wait_screen(fd, 2)
            assert alive and b"38;2;44;55;66" in change, (kind, "theme did not reload")
            finish(pid, fd)
            traces["theme"] = trace + change
            path.unlink()
            del env["COLORTERM"]
            print(kind, "live user theme passes")

            # Hold the response after the tool call to test shortcuts while the prompt is locked.
            ext = agent / "expand-probe.ts"
            ext.write_text("""import { Text } from "@earendil-works/pi-tui";
export default function (pi: any) {
    pi.registerTool({
        name: "probe", label: "probe", description: "test", parameters: {type: "object", properties: {}},
        async execute() { return {content: [{type: "text", text: "ok"}], details: {}} },
        renderResult: (_: any, { expanded }: any) => new Text(expanded ? "OPENVIEW" : "SHUTCASE", 0, 0),
    });
}""")
            for value in ["ctrl+x", []]:
                bindings.write_text(json.dumps({"expandTools": value}))
                release.clear()
                waiting.clear()
                pid, fd, trace, alive = start("--extension", str(ext))
                assert alive, trace
                count = len(requests)
                try:
                    send(fd, b"probe expansion\r", trace, 1.3)
                    assert waiting.is_set() and b"SHUTCASE" in trace, (kind, value, "missing tool result")
                    send(fd, b"\x0f", trace)
                    assert b"OPENVIEW" not in trace, (kind, value, "default still active")
                    send(fd, b"\x18", trace, 0.8)
                    assert (b"OPENVIEW" in trace) == bool(value), (kind, value, "custom shortcut")
                    assert len(requests) == count + 2 and not release.is_set()
                    print(kind, "expand during reply", value, "pass")
                finally:
                    release.set()
                wait_screen(fd, 0.5)
                finish(pid, fd)
                traces["expand" if value else "disabled"] = trace
            pid, fd, trace, alive = start()
            assert alive
            send(fd, b"wheel fixture\r", trace, 1)
            assert b"wheel-row-45" in trace, (kind, "missing wheel fixture")
            # SGR mouse coordinates are one-based. Unhandled wheel input over
            # the title and footer falls through to the primary transcript.
            for row in (2, 27):
                start_at = len(trace)
                send(fd, f"\x1b[<64;4;{row}M".encode(), trace)
                assert any(bytes([c]) * 8 in trace[start_at:] for c in range(65, 91)), (kind, "wheel fallback", row)
            print(kind, "title and footer wheel fallback pass")
            finish(pid, fd)
            traces["wheel"] = trace

            pid, fd, trace, alive = start()
            send(fd, b"length fixture\r", trace, 1.5)
            assert b"partial reply" in trace and b"Response was truncated before completion." in trace, kind
            finish(pid, fd)
            traces["length"] = trace
            print(kind, "output limit notice passes")

            # A branch change alone must wake both the default footer and the terminal.
            subprocess.run(["git", "init", "-q", "-b", "alpha-start"], cwd=root, check=True)
            pid, fd, trace, alive = start()
            trace.extend(wait_screen(fd, 1)[0])
            assert b"alpha-start" in trace, (kind, "missing initial branch")
            subprocess.run(["git", "symbolic-ref", "HEAD", "refs/heads/beta-ready"], cwd=root, check=True)
            change, alive = wait_screen(fd, 2)
            assert alive and b"beta-ready" in change, (kind, "branch did not refresh while idle")
            finish(pid, fd)
            traces["branch"] = trace + change
            print(kind, "live branch change passes")
        finally:
            for pid, fd in list(children.items()):
                finish(pid, fd)
            server.shutdown()
            if output is not None:
                for key, trace in traces.items():
                    (output / f"pty-{kind}-{key}.txt").write_bytes(trace)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pi", required=True, type=lambda path: str(Path(path).resolve()))
    parser.add_argument("--serum", required=True, type=lambda path: str(Path(path).resolve()))
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.output is not None:
        args.output.mkdir(parents=True, exist_ok=True)
    exercise("pi", args.pi, args.output)
    exercise("serum", args.serum, args.output)


if __name__ == "__main__":
    main()
