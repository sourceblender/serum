#!/usr/bin/env python3
"""Ctrl+G, Ctrl+Z and double Escape in Pi and Serum, started from a shell with job control: the same keys to both, and what it comes to.
Then a terminal that goes away while an extension takes 9 seconds to end, in Serum only: 129 after at most 5 seconds (pi's
`TERMINAL_LOST_EXIT_TIMEOUT_MS`), or 2 when the hang-up signal comes too.

usage: reconcile_step_out.py SERUM [PI]
"""
import fcntl, http.server, json, os, pty, re, select, signal, struct, subprocess, sys, tempfile, termios, threading, time
from pathlib import Path

TITLES = ["Session Tree", "Fork from Message"]
CTRL_G, CTRL_Z, ENTER = b"\x07", b"\x1a", b"\r"
EDITORS = {
    # What the editor reads from the terminal shows that it has the keyboard.
    "changes": 'read -r word < /dev/tty; printf \'%s %s\\n\' "$(cat "$1")" "$word" > "$1"',
    "fails": 'printf lost > "$1"; exit 3',
}


class Model(http.server.BaseHTTPRequestHandler):
    def log_message(self, *_): pass

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        text = [m["content"] for m in body["messages"] if m["role"] == "user"][-1]
        self.server.asked.append(text if isinstance(text, str) else "".join(part.get("text", "") for part in text))
        self.send_response(200); self.send_header("Content-Type", "text/event-stream"); self.end_headers()
        for delta, end in [({"role": "assistant", "content": "fine"}, None), ({}, "stop")]:
            chunk = {"id": "x", "object": "chat.completion.chunk", "choices": [{"index": 0, "delta": delta, "finish_reason": end}]}
            self.wfile.write(f"data: {json.dumps(chunk)}\n\n".encode())
        self.wfile.write(b"data: [DONE]\n\n")


def run(binary, editor, steps, settings={}):
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Model)
    server.asked = []
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory() as path:
        home, work = Path(path, "home"), Path(path, "work")
        work.mkdir(parents=True)
        for name in [".serum/agent", ".pi/agent"]:
            agent = home / name
            agent.mkdir(parents=True)
            (agent / "models.json").write_text(json.dumps({"providers": {"fixture": {"baseUrl": f"http://127.0.0.1:{server.server_port}/v1", "apiKey": "x", "api": "openai-completions", "models": [{"id": "m"}]}}}))
            (agent / "settings.json").write_text(json.dumps({"quietStartup": True, **settings}))
        script = Path(path, "editor.sh")
        script.write_text(EDITORS[editor])
        env = {"HOME": str(home), "PATH": os.environ["PATH"], "TERM": "xterm-256color", "PS1": "SHELL> ", "PI_OFFLINE": "1", "VISUAL": f"/bin/sh {script}"}
        pid, fd = pty.fork()
        if pid == 0:
            os.chdir(work)
            os.execve("/bin/bash", ["bash", "--norc", "--noprofile", "-i"], env)
        fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", 24, 100, 0, 0))

        def read(seconds):
            out, end = b"", time.time() + seconds
            while time.time() < end:
                if select.select([fd], [], [], 0.1)[0]:
                    try: out += os.read(fd, 65536)
                    except OSError: break
            return out

        read(1)
        os.write(fd, f"{binary} --model fixture/m\r".encode())
        # How long the start takes depends on what else the machine does.
        started, shown = time.time(), b""
        while time.time() - started < 40:
            more = read(1.5)
            shown += more
            if len(shown) > 1000 and not more: break
        seen = []
        for keys, words in steps:
            # Two keys in one go would be another key.
            for key in keys if isinstance(keys, list) else [keys]:
                time.sleep(0.15)
                os.write(fd, key)
            out = re.sub(rb"\x1b(\[[0-9;?>=<]*[a-zA-Z]|[\]_P][^\x07\x1b]*(\x07|\x1b\\))", b"", read(2))
            seen += [word for word in words if word.lower().encode() in out.lower()]
        os.kill(pid, signal.SIGKILL)
        os.close(fd)
        subprocess.run(["pkill", "-9", "-f", str(home)], check=False)
    server.shutdown()
    return [seen, server.asked]


EXTENSION = """import fs from "node:fs";
export default (pi: any) => { pi.on("session_shutdown", async () => {
  fs.appendFileSync(process.env.HOME + "/ends", "x"); await new Promise(done => setTimeout(done, DELAY)); }) }"""


def lose_terminal(binary, signalled, delay):
    with tempfile.TemporaryDirectory() as path:
        home, work = Path(path, "home"), Path(path, "work")
        agent = home / ".serum/agent"
        (agent / "extensions").mkdir(parents=True)
        work.mkdir()
        (agent / "extensions/slow.ts").write_text(EXTENSION.replace("DELAY", str(delay)))
        (agent / "models.json").write_text(json.dumps({"providers": {"fixture": {"baseUrl": "http://127.0.0.1:9/v1", "apiKey": "x", "api": "openai-completions", "models": [{"id": "m"}]}}}))
        main, other = pty.openpty()
        fcntl.ioctl(other, termios.TIOCSWINSZ, struct.pack("HHHH", 24, 100, 0, 0))
        env = {"HOME": str(home), "PATH": os.environ["PATH"], "TERM": "xterm-256color", "PI_OFFLINE": "1"}
        # Only the terminal that controls a session sends it a signal.
        takes = (lambda: fcntl.ioctl(0, termios.TIOCSCTTY, 0)) if signalled else None
        chat = subprocess.Popen([binary, "--model", "fixture/m"], stdin=other, stdout=other, stderr=other, cwd=work, env=env, start_new_session=True, preexec_fn=takes)
        os.close(other)
        end = time.time() + 7
        while time.time() < end:
            if select.select([main], [], [], 0.1)[0]: os.read(main, 65536)
        os.close(main)
        start = time.time()
        try: code = chat.wait(25)
        except subprocess.TimeoutExpired: chat.kill(); code = "hangs"
        crashes = agent / "crashes.json"
        kinds = [crash["kind"] for crash in json.loads(crashes.read_text())] if crashes.exists() else []
        return [code, round(time.time() - start), (home / "ends").exists(), kinds]


CASES = {
    "the editor changes the prompt": ("changes", [(b"draft", []), (CTRL_G, ["Launching external editor"]), (b"more\r", []), (b"!", []), (ENTER, [])]),
    "twice": ("changes", [(b"draft", []), (CTRL_G, []), (b"more\r", []), (CTRL_G, []), (b"again\r", []), (ENTER, [])]),
    "the editor fails": ("fails", [(b"draft", []), (CTRL_G, ["External editor exited with code 3; prompt unchanged"]), (b"!", []), (ENTER, [])]),
    "Ctrl+Z and fg": ("fails", [(b"draft", []), (CTRL_Z, ["Stopped"]), (b"echo in-$((1+1))-shell\r", ["in-2-shell"]), (b"fg\r", ["draft"]), (b"!", []), (ENTER, [])]),
    "Ctrl+Z twice": ("fails", [(b"draft", []), (CTRL_Z, ["Stopped"]), (b"fg\r", []), (CTRL_Z, ["Stopped"]), (b"fg\r", []), (b"!", []), (ENTER, [])]),
    # Only the tree and the fork show what was said before under these titles.
    **{f"double Escape: {action}": ("fails", [(b"hello", []), (ENTER, []), (b"\x1b", TITLES), ([b"\x1b", b"\x1b"], TITLES), (b"\x1b", []), (b"again", []), (ENTER, [])], {"doubleEscapeAction": action}) for action in ["tree", "fork", "none"]},
}

failed = False
for name, case in CASES.items():
    got = [run(binary, *case) for binary in sys.argv[1:]]
    same = all(one == got[-1] for one in got)
    failed |= not same
    print(("same: " if same else "DIFFERENT: ") + name)
    for binary, one in zip(["serum", "pi"], got): print(f"  {binary}: {one}")
for signalled, delay, seconds in [(True, 0, 0), (False, 0, 0), (True, 9000, 2), (False, 9000, 5)]:
    got = lose_terminal(os.path.abspath(sys.argv[1]), signalled, delay)
    good = got == [129, seconds, True, ["terminal_lost"]]
    failed |= not good
    print(f"{'good' if good else 'BAD'}: the terminal is gone, {'with' if signalled else 'without'} a signal, extension takes {delay} ms: {got}")
sys.exit(failed)
