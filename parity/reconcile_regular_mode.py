#!/usr/bin/env python3
"""The regular screen mode in Pi and Serum, each in a tmux of its own: `--tui-mode`, the `tuiMode` setting, a streamed reply that is
longer than the screen, a resize, both switches in /settings, and leaving. Prints what each did, and fails when they differ.

usage: reconcile_regular_mode.py SERUM [PI]
"""
import http.server, json, os, subprocess, sys, tempfile, threading, time
from pathlib import Path

LINES = [f"reply line {n}" for n in range(1, 41)]


class Model(http.server.BaseHTTPRequestHandler):
    def log_message(self, *_): pass

    def do_POST(self):
        self.rfile.read(int(self.headers["Content-Length"]))
        self.send_response(200); self.send_header("Content-Type", "text/event-stream"); self.end_headers()
        for text in [f"{line}\n\n" for line in LINES] + [None]:
            delta = {"role": "assistant", "content": text} if text else {}
            chunk = {"id": "x", "object": "chat.completion.chunk", "choices": [{"index": 0, "delta": delta, "finish_reason": None if text else "stop"}]}
            self.wfile.write(f"data: {json.dumps(chunk)}\n\n".encode()); self.wfile.flush()
            time.sleep(0.03)
        self.wfile.write(b"data: [DONE]\n\n")


class Terminal:
    def __init__(self, path, port, settings):
        self.socket = f"reconcile-{os.getpid()}"
        home, work = Path(path, "home"), Path(path, "work")
        work.mkdir()
        for name in [".serum/agent", ".pi/agent"]:
            agent = home / name
            agent.mkdir(parents=True)
            (agent / "models.json").write_text(json.dumps({"providers": {"fixture": {"baseUrl": f"http://127.0.0.1:{port}/v1", "apiKey": "x", "api": "openai-completions", "models": [{"id": "m"}]}}}))
            (agent / "settings.json").write_text(json.dumps({"quietStartup": True, **settings}))
        shell = f"env -i HOME={home} PATH='{os.environ['PATH']}' TERM=xterm-256color PI_OFFLINE=1 PS1='SHELL> ' /bin/sh"
        self.tmux("new-session", "-d", "-x", "80", "-y", "20", "-c", str(work), shell)
        self.tmux("set", "-g", "history-limit", "5000")
        time.sleep(1)
        self.keys("echo from the shell", "Enter")

    def tmux(self, *words):
        return subprocess.run(["tmux", "-L", self.socket, "-f", "/dev/null", *words], capture_output=True, text=True).stdout

    def keys(self, *keys, wait=1.5):
        for key in keys:
            self.tmux("send-keys", key)
            time.sleep(0.2)
        time.sleep(wait)

    def text(self, back=True):
        return self.tmux("capture-pane", "-p", *(["-S", "-"] if back else []))

    def state(self):
        alt, mouse = self.tmux("display", "-p", "#{alternate_on} #{mouse_any_flag}").split()
        return ("whole screen" if alt == "1" else "own screen") + (", takes the mouse" if mouse == "1" else ", leaves the mouse")

    def until(self, word, seconds=30):
        end = time.time() + seconds
        while time.time() < end and word not in self.text(): time.sleep(0.2)


def once(text):
    """Every line of the reply is there, in order, and no line twice."""
    got = [line.strip() for line in text.splitlines() if line.strip().startswith("reply line")]
    return got == LINES


def chat(binary, flags, settings, whole):
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Model)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    facts = {}
    with tempfile.TemporaryDirectory() as path:
        t = Terminal(path, server.server_port, settings)
        try:
            t.keys(f"{binary} --model fixture/m {flags}", "Enter", wait=5)
            facts["starts in"] = t.state()
            if not whole: return facts
            t.keys("hello", "Enter", wait=0.5)
            t.until("reply line 40"); time.sleep(1.5)
            facts["the shell's lines are still above"] = "from the shell" in t.text()
            facts["the terminal keeps the whole reply, once"] = once(t.text())
            t.tmux("resize-window", "-x", "60", "-y", "14"); time.sleep(1.5)
            facts["the same after a resize"] = once(t.text())
            t.keys("/settings", wait=0.5); t.keys("Enter"); t.keys("TUI mode")
            t.keys("Enter", wait=2)
            facts["after the switch"] = t.state()
            facts["the settings are still open"] = "TUI mode" in t.text(False)
            t.keys("Enter", wait=2)
            facts["after switching back"] = t.state()
            facts["the reply is still there, once"] = once(t.text())
            t.keys("Escape", wait=1); t.keys("a draft")
            facts["keys go to the prompt"] = "a draft" in t.text(False)
            saved = [json.loads(file.read_text()).get("tuiMode") for file in Path(path, "home").glob(".*/agent/settings.json")]
            facts["saved"] = [mode for mode in saved if mode]
            t.keys("C-c"); t.keys("C-d", wait=3)
            left = t.text()
            facts["leaving prints nothing of it again"] = once(left)
            facts["then comes the shell"] = left.rstrip().endswith("SHELL>")
        finally:
            t.tmux("kill-server")
            server.shutdown()
    return facts


def refusal(binary, *flags):
    with tempfile.TemporaryDirectory() as home:
        done = subprocess.run([*binary.split(), *flags], capture_output=True, text=True, timeout=30, stdin=subprocess.DEVNULL, env={"HOME": home, "PATH": os.environ["PATH"], "PI_OFFLINE": "1"})
        return ["fails" if done.returncode else "goes on", "regular" in done.stderr and "fullscreen" in done.stderr]


def facts(binary):
    found = {"another mode is refused": refusal(binary, "--tui-mode", "other"), "no mode is refused": refusal(binary, "--tui-mode")}
    for name, flags, settings in [
        ("nothing said", "", {}), ("setting regular", "", {"tuiMode": "regular"}), ("setting unknown", "", {"tuiMode": "other"}),
        ("the option goes first", "--tui-mode fullscreen", {"tuiMode": "regular"}),
    ]: found[name] = chat(binary, flags, settings, False)["starts in"]
    return {**found, **chat(binary, "--tui-mode regular", {}, True)}


results = [facts(binary) for binary in sys.argv[1:3]]
for name in results[0]:
    said = [result.get(name) for result in results]
    print("  " if all(one == said[0] for one in said) else "! ", name, ": ", " | ".join(map(str, said)), sep="")
sys.exit(any(result != results[0] for result in results))
