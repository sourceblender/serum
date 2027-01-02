#!/usr/bin/env python3
"""Sends /compact and /tree to Pi and Serum while they answer or sum up, and compares what the model gets and the session file.

    python3 parity/reconcile_crossing.py SERUM [PI]
"""
import fcntl, http.server, json, os, pty, select, signal, struct, sys, tempfile, termios, threading, time
from pathlib import Path

UP, ENTER = b"\x1b[A", b"\r"
BUSY = "Wait for the current compaction"
# Which request is held, what is typed meanwhile, whether it is let go before the rest, and what is typed then.
CASES = {
    "/compact during an answer": (2, [b"/compact", ENTER], [b"next", ENTER]),
    "/tree during an answer, back to the first question": (2, [b"/tree", ENTER, UP, UP, ENTER], [b" more", ENTER]),
    "/tree during an answer keeps the draft's queue": (2, [b"steer", ENTER, b"/tree", ENTER, UP, UP, ENTER], [ENTER]),
    "/tree during a summary": (3, [b"/tree", ENTER, UP, UP, ENTER], [b"next", ENTER]),
}


def words(message):
    content = message.get("content") or ""
    return content if isinstance(content, str) else "".join(part.get("text", "") for part in content)


def run(binary, hold, during, after):
    asked, held, release = [], threading.Event(), threading.Event()

    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_GET(self):
            self.send_error(404)

        def do_POST(self):
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            users = [words(one) for one in body["messages"] if one["role"] == "user"]
            sums_up = any("summary" in one.lower() and len(one) > 200 for one in users)
            asked.append("a summary" if sums_up else [one if len(one) < 100 else "what was summed up" for one in users])
            number = len(asked)
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()
            try:
                for delta, finish in [({"role": "assistant", "content": f"answer {number}"}, None), ({}, "stop")]:
                    if finish and number == hold:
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
        (agent / "settings.json").write_text(json.dumps({"compaction": {"keepRecentTokens": 1}, "branchSummary": {"skipPrompt": True}}))
        env = {"PATH": os.environ["PATH"], "HOME": path, "TERM": "xterm-256color",
               "PI_CODING_AGENT_DIR": str(agent), "SERUM_CODING_AGENT_DIR": str(agent)}
        pid, fd = pty.fork()
        if pid == 0:
            os.chdir(path)
            os.execve(binary, [binary, "--model", "fixture/m"], env)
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

        def send(keys):
            for key in keys:
                os.write(fd, key)
                read(0.6)

        read(3)
        send([b"one", ENTER])
        read(1)
        send([b"two", ENTER])
        if hold == 3:
            read(1)
            send([b"/compact", ENTER])
        for _ in range(100):
            if held.is_set():
                break
            read(0.1)
        reached, from_here = held.is_set(), len(seen)
        send(during)
        read(1.5)
        refused = BUSY in " ".join(bytes(seen[from_here:]).decode(errors="replace").split())
        release.set()
        read(1.5)
        send(after)
        read(1.5)
        os.kill(pid, signal.SIGKILL)
        os.waitpid(pid, 0)
        os.close(fd)
        server.shutdown()
        entries = []
        for file in agent.rglob("*.jsonl"):
            for entry in map(json.loads, file.read_text().splitlines()):
                if entry["type"] == "message":
                    message = entry["message"]
                    entries.append(" ".join(filter(None, [message["role"], words(message), message.get("stopReason")])))
                elif entry["type"] == "compaction":
                    entries.append("compaction")
    return {"reached": reached, "asked": asked, "session": entries, "refused": refused}


def main():
    binaries = sys.argv[1:]
    failed = False
    for name, case in CASES.items():
        results = [run(os.path.abspath(binary), *case) for binary in binaries]
        same = all(one == results[0] for one in results) and results[0]["reached"]
        failed |= not same
        print(f"{'same' if same else 'DIFFERENT'}: {name}")
        for binary, result in zip(binaries, results):
            if binary == binaries[0] or not same:
                print(f"  {os.path.basename(binary)}: {result}")
    return failed


if __name__ == "__main__":
    sys.exit(main())
