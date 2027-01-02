#!/usr/bin/env python3
"""Types into Pi and Serum while they answer, and compares what the model gets and when.

    python3 parity/reconcile_queue.py SERUM [PI]
"""
import fcntl, http.server, json, os, pty, select, signal, struct, sys, tempfile, termios, threading, time
from pathlib import Path

ALT_ENTER, ALT_ENTER_OLD, ALT_UP, ESC = b"\x1b[13;3u", b"\x1b\r", b"\x1b[1;3A", b"\x1b"
REBOUND = "Alt+Enter when idle, with another submit key"
EARLY = "sent before startup is over"
# What is typed while the first answer is held, and what is typed once that is over or stopped.
CASES = {
    "steer, then follow": ([b"steer", b"\r", b"follow", ALT_ENTER], []),
    "follow, then steer": ([b"follow", ALT_ENTER_OLD, b"steer", b"\r"], []),
    "taken back and sent as one": ([b"steer", b"\r", b"follow", ALT_ENTER, b"draft", ALT_UP, b"\r"], []),
    "stopped with Esc": ([b"steer", b"\r", b"follow", ALT_ENTER, b"draft", ESC], [b"\r"]),
    "draft kept": ([b"half a "], [b"thought", b"\r"]),
    "Alt+Enter when idle": ([], [b"second", ALT_ENTER]),
    REBOUND: ([], [b"second", ALT_ENTER]),
    # An extension takes its time to start.
    EARLY: ([b"early", b"\r"], []),
}


def words(message):
    content = message.get("content") or ""
    return content if isinstance(content, str) else "".join(part.get("text", "") for part in content)


def run(binary, during, after, early=False, keys="{}", interrupt=ESC):
    asked, held, release = [], threading.Event(), threading.Event()

    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_GET(self):
            self.send_error(404)

        def do_POST(self):
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            asked.append([words(one) for one in body["messages"] if one["role"] == "user"])
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()
            try:
                for delta, finish in [({"role": "assistant", "content": "answer"}, None), ({}, "stop")]:
                    if finish and len(asked) == 1:
                        held.set()
                        release.wait(20)
                    chunk = {"id": "x", "object": "chat.completion.chunk", "model": "m",
                             "choices": [{"index": 0, "delta": delta, "finish_reason": finish}]}
                    self.wfile.write(f"data: {json.dumps(chunk)}\n\n".encode())
                    self.wfile.flush()
                self.wfile.write(b"data: [DONE]\n\n")
            except OSError:
                pass

    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server, tempfile.TemporaryDirectory() as path:
        server.daemon_threads = True
        threading.Thread(target=server.serve_forever, daemon=True).start()
        agent = Path(path) / "agent"
        agent.mkdir()
        (agent / "models.json").write_text(json.dumps({"providers": {"fixture": {
            "baseUrl": f"http://127.0.0.1:{server.server_port}/v1", "api": "openai-completions", "apiKey": "fixture-only",
            "models": [{"id": "m", "contextWindow": 128000, "maxTokens": 8192}]}}}))
        env = {"PATH": os.environ["PATH"], "HOME": path, "TERM": "xterm-256color",
               "PI_CODING_AGENT_DIR": str(agent), "SERUM_CODING_AGENT_DIR": str(agent)}
        (agent / "keybindings.json").write_text(keys)
        command = [binary, "--model", "fixture/m"]
        if early:
            slow = Path(path) / "slow.ts"
            slow.write_text('export default (pi) => pi.on("session_start", () => new Promise((done) => setTimeout(done, 4000)));\n')
            command += ["-e", str(slow)]
        pid, fd = pty.fork()
        if pid == 0:
            os.chdir(path)
            os.execve(binary, command, env)
        fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", 28, 100, 0, 0))
        seen = bytearray()

        def read(seconds):
            end = time.time() + seconds
            while time.time() < end:
                if select.select([fd], [], [], 0.02)[0]:
                    try:
                        seen.extend(os.read(fd, 65536))
                    except OSError:
                        return

        read(3)
        for key in [] if early else [b"one", b"\r" if keys == "{}" else b"\x1bOQ"]:
            os.write(fd, key)
            read(0.3)
        for _ in range(0 if early else 100):
            if held.is_set():
                break
            read(0.1)
        for key in during:
            os.write(fd, key)
            read(0.4)
        if interrupt not in during:
            release.set()
        read(4 if early else 1.5)
        for key in after:
            os.write(fd, key)
            read(0.4)
        read(1.5)
        release.set()
        os.kill(pid, signal.SIGKILL)
        os.waitpid(pid, 0)
        os.close(fd)
        server.shutdown()
    return asked, bytes(seen)


def main():
    binaries = sys.argv[1:]
    failed = False
    for name, (during, after) in CASES.items():
        results = [run(os.path.abspath(binary), during, after, name == EARLY, '{"tui.input.submit":"f2"}' if name == REBOUND else "{}")[0] for binary in binaries]
        same = all(one == results[0] for one in results)
        failed |= not same
        print(f"{'same' if same else 'DIFFERENT'}: {name}")
        for binary, asked in zip(binaries, results):
            if binary == binaries[0] or not same:
                print(f"  {os.path.basename(binary)}: {asked}")
    return failed


if __name__ == "__main__":
    sys.exit(main())
