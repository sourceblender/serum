#!/usr/bin/env python3
"""Every way to leave the chat, in Pi and Serum, from a real shell in tmux.

After each one: is the program gone, does the shell answer, is the terminal as before, and does nothing go on running?
The model is a stand-in on this machine. Usage: reconcile_closing.py --pi PATH --serum PATH [CASE ...]
"""
import argparse, http.server, json, os, re, shlex, shutil, subprocess, sys, tempfile, threading, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path


class Model(http.server.BaseHTTPRequestHandler):
    """'slow' trickles for half a minute, 'run COMMAND' calls bash, and anything else gets a short answer."""

    def log_message(self, *_):
        pass

    def tell(self, delta, finish=None):
        choice = {"index": 0, "delta": delta, "finish_reason": finish}
        data = {"id": "c", "object": "chat.completion.chunk", "created": 1, "model": "m", "choices": [choice]}
        self.wfile.write(b"data: " + json.dumps(data).encode() + b"\n\n")
        self.wfile.flush()

    def do_POST(self):
        last = json.loads(self.rfile.read(int(self.headers["content-length"])))["messages"][-1]
        text = last["content"] if isinstance(last["content"], str) else "".join(part.get("text", "") for part in last["content"] or [])
        self.send_response(200)
        self.send_header("content-type", "text/event-stream")
        self.end_headers()
        try:
            if last["role"] == "user" and text.startswith("run "):
                call = {"name": "bash", "arguments": json.dumps({"command": text[4:]})}
                self.tell({"role": "assistant", "tool_calls": [{"index": 0, "id": "call_1", "type": "function", "function": call}]})
                self.tell({}, "tool_calls")
            else:
                for i in range(150 if text.startswith("slow") else 0):
                    self.tell({"content": f"word{i} "})
                    time.sleep(0.2)
                self.tell({"content": "answer to: " + text})
                self.tell({}, "stop")
            self.wfile.write(b"data: [DONE]\n\n")
        except OSError:
            pass


class Chat:
    def __init__(self, command):
        self.socket = "serum-closing-" + os.urandom(6).hex()
        self.root = Path(tempfile.mkdtemp(prefix="serum-closing-")).resolve()
        self.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Model)
        self.server.daemon_threads = True
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        (self.root / "agent").mkdir()
        (self.root / "work").mkdir()
        provider = {"baseUrl": f"http://127.0.0.1:{self.server.server_port}/v1", "api": "openai-completions", "apiKey": "k", "models": [{"id": "m"}]}
        (self.root / "agent/models.json").write_text(json.dumps({"providers": {"fx": provider}}))
        (self.root / "agent/settings.json").write_text(json.dumps({"defaultProvider": "fx", "defaultModel": "m", "quietStartup": True}))
        env = {"HOME": self.root, "PATH": os.environ["PATH"], "TERM": "xterm-256color", "LANG": "en_US.UTF-8", "PS1": "SHELL> "}
        for name in ("PI", "SERUM"):
            env |= {f"{name}_CODING_AGENT_DIR": self.root / "agent", f"{name}_OFFLINE": 1, f"{name}_SKIP_VERSION_CHECK": 1}
        shell = ["env", "-i", *(f"{k}={v}" for k, v in env.items()), "sh"]
        self.tmux("new-session", "-d", "-x", "100", "-y", "30", "-c", str(self.root / "work"), shlex.join(shell))
        need(self.wait("SHELL>"), "no shell")
        self.say(f"{shlex.quote(command)}; echo CODE=$?")
        need(self.wait(lambda screen: "128k" in screen, 20), "it didn't start\n" + self.screen())
        time.sleep(1)

    def tmux(self, *args):
        return subprocess.run(["tmux", "-L", self.socket, "-f", "/dev/null", *args], capture_output=True, text=True, timeout=10).stdout

    def screen(self):
        return self.tmux("capture-pane", "-p")

    def keys(self, *keys, gap=0.3):
        for key in keys:
            self.tmux("send-keys", key)
            time.sleep(gap)

    def type(self, text):
        self.tmux("send-keys", "-l", text)
        time.sleep(0.3)

    def say(self, text):
        self.type(text)
        self.keys("Enter")

    def wait(self, what, seconds=8):
        end = time.time() + seconds
        while time.time() < end:
            screen = self.screen()
            if what(screen) if callable(what) else what in screen:
                return True
            time.sleep(0.05)
        return False

    def ask(self, text, until):
        self.say(text)
        need(self.wait(until), f"no {until!r}\n{self.screen()}")

    def below(self):
        """What runs under the shell."""
        rows = [line.split(None, 2) for line in subprocess.run(["ps", "axo", "pid,ppid,command"], capture_output=True, text=True).stdout.splitlines()[1:]]
        found, todo = [], [self.tmux("display-message", "-p", "#{pane_pid}").strip()]
        while todo:
            parent = todo.pop()
            children = [row for row in rows if row[1] == parent]
            found += children
            todo += [row[0] for row in children]
        return found

    def state(self):
        return self.tmux("display-message", "-p", "alternate=#{alternate_on} cursor=#{cursor_flag} mouse=#{mouse_any_flag}").strip()

    def left(self):
        """How things are once the program should be gone."""
        gone = self.wait(lambda _: not self.below(), 6)
        self.say("echo typed-$((40+2))")
        return "left" if gone else "still there", "shell answers" if self.wait("typed-42", 2) else "shell is stuck", self.state()

    def close(self):
        self.tmux("kill-server")
        self.server.shutdown()
        shutil.rmtree(self.root, ignore_errors=True)


def need(ok, why):
    if not ok:
        raise AssertionError(why)


def running(words):
    return any(words in line and "run " + words not in line for line in subprocess.run(["ps", "axo", "command"], capture_output=True, text=True).stdout.splitlines())


def press(*keys, gap=0.15, text="", slow=False):
    def case(chat):
        if text:
            chat.type(text)
        if slow:
            chat.ask("slow", "word3")
        chat.keys(*keys, gap=gap)
        return chat.left()

    return case


def too_slow(chat):
    chat.keys("C-c")
    time.sleep(1.5)
    chat.keys("C-c")
    time.sleep(1)
    return bool(chat.below()), press("C-d")(chat)


def with_text(key):
    def case(chat):
        chat.type("draft")
        chat.keys(key)
        time.sleep(1)
        return bool(chat.below()), "draft" in chat.screen(), press("C-c", "C-c")(chat)

    return case


def command(*keys):
    def case(chat):
        words = "sleep 4%d" % int.from_bytes(os.urandom(3), "big")
        chat.say("run " + words)
        need(chat.wait(lambda _: running(words)), "the command never ran")
        chat.keys(*keys, gap=0.15)
        result = chat.left()
        end = time.time() + 3
        while running(words) and time.time() < end:
            time.sleep(0.05)
        return result, "command goes on" if running(words) else "command ended"

    return case


def beside(chat):
    """A command of the user goes on beside the answer."""
    words = "sleep 4%d" % int.from_bytes(os.urandom(3), "big")
    chat.ask("slow", "word3")
    chat.say("!" + words)
    need(chat.wait(lambda _: running(words)), "the command never ran")
    chat.keys("C-c", "C-c", gap=0.15)
    result = chat.left()
    time.sleep(1)
    return result, "command goes on" if running(words) else "command ended"


def quit_command(chat):
    chat.say("/quit")
    return chat.left()


def suspend(chat):
    chat.type("keep")
    seen = []
    for more in (" this", " too"):
        chat.keys("C-z", gap=1)
        seen.append(chat.state())
        chat.say("fg")
        time.sleep(1)
        chat.type(more)
        seen += [chat.state(), "keep" + (" this" if more == " this" else " this too") in chat.screen()]
    chat.keys("Enter")
    seen.append(chat.wait("answer to: keep this too"))
    time.sleep(0.5)
    return seen, press("C-d")(chat)


def suspend_answer(chat):
    chat.ask("slow", "word3")
    chat.keys("C-z", gap=1)
    outside = chat.state()
    chat.say("fg")
    time.sleep(1)
    latest = lambda: max([int(n) for n in re.findall(r"word(\d+)", chat.screen())] or [0])
    before = latest()
    time.sleep(1)
    after = latest()
    chat.keys("Escape", gap=1)
    return outside, after > before, press("C-d")(chat)


def window(chat):
    chat.ask("slow", "word3")
    pids = [row[0] for row in chat.below()]
    chat.tmux("kill-server")
    time.sleep(2)
    return bool(pids), [pid for pid in pids if subprocess.run(["ps", "-p", pid], capture_output=True).returncode == 0]


CASES = {
    "ctrl-d": press("C-d"),
    "ctrl-d-answer": press("C-d", slow=True),
    "ctrl-d-command": command("C-d"),
    "ctrl-d-draft": with_text("C-d"),
    "ctrl-c-twice": press("C-c", "C-c"),
    "ctrl-c-twice-answer": press("C-c", "C-c", slow=True),
    "ctrl-c-twice-command": command("C-c", "C-c"),
    "ctrl-c-twice-beside": beside,
    "ctrl-c-too-slow": too_slow,
    "ctrl-c-draft": with_text("C-c"),
    "quit": quit_command,
    "suspend": suspend,
    "suspend-answer": suspend_answer,
    "window-closed": window,
}


def run(job):
    name, program = job
    chat = None
    try:
        chat = Chat(program)
        return CASES[name](chat)
    except Exception as error:
        return error
    finally:
        if chat:
            chat.close()


if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("--pi", required=True)
    a.add_argument("--serum", required=True)
    a.add_argument("cases", nargs="*", choices=[*CASES, []])
    o = a.parse_args()
    names = o.cases or list(CASES)
    wrong = 0
    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(run, [(name, program) for name in names for program in (o.pi, o.serum)]))
    for name, pi, serum in zip(names, results[::2], results[1::2]):
        failed = isinstance(pi, Exception) or isinstance(serum, Exception)
        verdict = "failed" if failed else "same" if pi == serum else "different"
        wrong += verdict != "same"
        print(name, verdict, *(["\n  pi    %s\n  serum %s" % (pi, serum)] if verdict != "same" else []), flush=True)
    sys.exit(1 if wrong else 0)
