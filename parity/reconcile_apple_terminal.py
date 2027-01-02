#!/usr/bin/env python3
"""Enter with and without Shift in Apple's Terminal, in Pi and Serum. Only on a Mac with clang.

Nobody has to hold Shift: a small library answers in the system's place, for the two programs alone. Each case types "one", the key
and "two", lets go of Shift and presses Enter. So every program has to send something, and what it sends has the new line or hasn't.

    python3 parity/reconcile_apple_terminal.py SERUM PI
"""
import argparse
import fcntl, http.server, json, os, pty, select, signal, struct, subprocess, sys, tempfile, termios, threading, time
from pathlib import Path

ANSWERS = """#include <CoreGraphics/CoreGraphics.h>
#include <stdlib.h>
#include <unistd.h>
static CGEventFlags answer(CGEventSourceStateID state) { (void)state; const char *held = getenv("SHIFT_HELD"); return held && access(held, F_OK) == 0 ? kCGEventFlagMaskShift : 0; }
__attribute__((used, section("__DATA,__interpose"))) static struct { const void *ours, *theirs; } pair = { answer, CGEventSourceFlagsState };
"""
# The terminal, whether Shift is held, and what the terminal sends for the key.
OUTCOMES = {("one", "two"): "sends", ("one\ntwo",): "a new line"}
CASES = [(name, held, key) for name in ["Apple_Terminal", "other"] for held in [True, False] for key in [b"\r", b"\x1b\r"]]


def run(binary, library, name, held, key):
    asked = []

    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_GET(self):
            self.send_error(404)

        def do_POST(self):
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            content = body["messages"][-1]["content"]
            asked.append(content if isinstance(content, str) else "".join(part.get("text", "") for part in content))
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()
            for delta, finish in [({"role": "assistant", "content": "answer"}, None), ({}, "stop")]:
                chunk = {"id": "x", "object": "chat.completion.chunk", "model": "m", "choices": [{"index": 0, "delta": delta, "finish_reason": finish}]}
                self.wfile.write(f"data: {json.dumps(chunk)}\n\n".encode())
            self.wfile.write(b"data: [DONE]\n\n")

    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server, tempfile.TemporaryDirectory() as path:
        server.daemon_threads = True
        threading.Thread(target=server.serve_forever, daemon=True).start()
        agent = Path(path) / "agent"
        agent.mkdir()
        (agent / "models.json").write_text(json.dumps({"providers": {"fixture": {
            "baseUrl": f"http://127.0.0.1:{server.server_port}/v1", "api": "openai-completions", "apiKey": "fixture-only",
            "models": [{"id": "m", "contextWindow": 128000, "maxTokens": 8192}]}}}))
        env = {"PATH": os.environ["PATH"], "HOME": path, "TERM": "xterm-256color", "TERM_PROGRAM": name,
               "PI_CODING_AGENT_DIR": str(agent), "SERUM_CODING_AGENT_DIR": str(agent), "DYLD_INSERT_LIBRARIES": library}
        # Shift is held while this file is there.
        shift = Path(path) / "shift"
        env["SHIFT_HELD"] = str(shift)
        if held:
            shift.touch()
        command = [binary, "--model", "fixture/m"]
        # The system's own `env` would drop the library on the way to a script's program.
        if Path(binary).read_bytes()[:2] == b"#!":
            command = [subprocess.run(["node", "-p", "process.execPath"], capture_output=True, text=True).stdout.strip(), os.path.realpath(binary), *command[1:]]
        pid, fd = pty.fork()
        if pid == 0:
            os.chdir(path)
            os.execve(command[0], command, env)
        fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", 28, 100, 0, 0))

        def read(seconds):
            end = time.time() + seconds
            while time.time() < end:
                if select.select([fd], [], [], 0.02)[0]:
                    try:
                        os.read(fd, 65536)
                    except OSError:
                        return

        read(3)
        for typed in [b"one", key, b"two"]:
            os.write(fd, typed)
            read(0.5)
        shift.unlink(missing_ok=True)
        os.write(fd, b"\r")
        read(1.5)
        os.kill(pid, signal.SIGKILL)
        os.waitpid(pid, 0)
        os.close(fd)
        server.shutdown()
    return OUTCOMES.get(tuple(asked), f"neither: {asked}")


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("serum")
    parser.add_argument("pi")
    args = parser.parse_args()
    binaries = [os.path.abspath(args.serum), os.path.abspath(args.pi)]
    failed = False
    with tempfile.TemporaryDirectory() as folder:
        library = os.path.join(folder, "answers.dylib")
        source = Path(folder) / "answers.c"
        source.write_text(ANSWERS)
        subprocess.run(["clang", "-dynamiclib", "-o", library, str(source), "-framework", "CoreGraphics"], check=True)
        for case in CASES:
            results = [run(binary, library, *case) for binary in binaries]
            same = results[0] in OUTCOMES.values() and results[0] == results[1]
            failed |= not same
            print(f"{'same' if same else 'WRONG'}: {case[0]}, Shift {'held' if case[1] else 'not held'}, {case[2]!r}: {' | '.join(results)}")
    return failed


if __name__ == "__main__":
    sys.exit(main())
