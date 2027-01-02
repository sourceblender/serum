#!/usr/bin/env python3
"""Run the same pi-messages credit transitions in two real chats, and over RPC, with a loopback provider."""
import fcntl, http.server, json, os, pty, re, select, signal, struct, subprocess, sys, tempfile, termios, threading, time
from pathlib import Path

REPLY = json.loads(Path("packages/serum/test_data/pi_own_protocol.jsonl").read_text().splitlines()[0])["sse"]
POOLS = ["plan", "payg", "payg", "plan", None]
WARNING = "Your Radius membership credits have been used up."


def run(binary, extension=False, switch=False, rpc=False):
    pools = POOLS[:2] if switch else POOLS
    asked = []

    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_POST(self):
            self.rfile.read(int(self.headers["Content-Length"]))
            pool = pools[len(asked)]
            asked.append(pool)
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            if pool:
                self.send_header("x-radius-credit-pool", pool)
            self.end_headers()
            self.wfile.write(REPLY.encode())

    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server, tempfile.TemporaryDirectory() as path:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        agent = Path(path, "agent")
        agent.mkdir()
        (agent / "models.json").write_text(json.dumps({"providers": {"fixture": {
            "baseUrl": f"http://127.0.0.1:{server.server_port}/v1", "api": "pi-messages", "apiKey": "fixture-only",
            "models": [{"id": "m", "contextWindow": 128000, "maxTokens": 8192}]}}}))
        env = {"HOME": path, "PATH": os.environ["PATH"], "TERM": "xterm-256color",
               "PI_CODING_AGENT_DIR": str(agent), "SERUM_CODING_AGENT_DIR": str(agent),
               "SERUM_OFFLINE": "1", "PI_OFFLINE": "1"}
        if extension:
            folder = agent / "extensions"
            folder.mkdir()
            (folder / "listen.ts").write_text('export default pi => { pi.on("after_provider_response", () => {}); }')
        if rpc:
            talk(binary, path, env, pools, switch)
            server.shutdown()
            return
        pid, fd = pty.fork()
        if pid == 0:
            os.chdir(path)
            os.execve(binary, [binary, "--model", "fixture/m", "--no-session"], env)

        def read(seconds):
            end, out = time.monotonic() + seconds, bytearray()
            while time.monotonic() < end:
                if select.select([fd], [], [], 0.05)[0]:
                    out.extend(os.read(fd, 65536))
            return re.sub(rb"\x1b\[[0-9:;?<>]*[A-Za-z]", b"", out).decode(errors="replace")

        def resize(width):
            fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", 32, width, 0, 0))
            os.kill(pid, signal.SIGWINCH)

        try:
            resize(140)
            startup = read(3)
            assert "(sub)" not in startup and "(payg)" not in startup
            for i, pool in enumerate(pools):
                fresh = switch and i == 1
                if fresh:
                    os.write(fd, b"/new")
                    read(0.2)
                    os.write(fd, b"\r")
                    read(2)
                    resize(160)
                    empty = read(0.8)
                    assert "(sub)" not in empty and "(payg)" not in empty, (binary, empty[-400:])
                os.write(fd, b"hello")
                read(0.15)
                os.write(fd, b"\r")
                reply = read(1.5)
                assert len(asked) == i + 1, (binary, i, "missing request", reply[-300:])
                # Redraw the whole footer. Unchanged parts disappear from incremental writes.
                resize(141 + i)
                frame = read(0.7)
                cost = f"${0.33 * (1 if fresh else i + 1):.3f}"
                label = {"plan": " (sub)", "payg": " (payg)", None: ""}[pool]
                assert cost + label + " 0.1%/128k" in frame, (binary, i, frame[-400:])
                assert frame.count(WARNING) == (1 if i and not switch else 0), (binary, i, frame.count(WARNING))
                print(Path(binary).name, "after /new" if fresh else "with listener" if extension else "plain", cost + label)
        finally:
            os.kill(pid, signal.SIGKILL)
            os.waitpid(pid, 0)
            os.close(fd)
            server.shutdown()


def talk(binary, path, env, pools, switch):
    """One prompt for each pool, as an RPC client sends them. With `switch`, in a new session from the second on."""
    with subprocess.Popen([binary, "--mode", "rpc", "--model", "fixture/m", "--no-session"], cwd=path, env=env, text=True,
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE) as child:
        limit = threading.Timer(40, child.kill)
        limit.start()

        def until(command, kind):
            child.stdin.write(json.dumps(command) + "\n")
            child.stdin.flush()
            told = []
            for line in child.stdout:
                event = json.loads(line)
                if event["type"] == "extension_ui_request" and event["method"] == "notify":
                    told.append((event["notifyType"], event["message"]))
                if event["type"] == kind:
                    return told
            raise AssertionError((binary, command, "no answer"))

        try:
            for i, pool in enumerate(pools):
                if switch and i == 1:
                    until({"type": "new_session"}, "response")
                told = until({"type": "prompt", "message": "hello"}, "agent_settled")
                due = not switch and i > 0 and pools[i - 1:i + 1] == ["plan", "payg"]
                assert [kind for kind, _ in told] == (["warning"] if due else []), (binary, i, told)
                assert all(text.startswith(WARNING) for _, text in told), (binary, told)
                print(Path(binary).name, "rpc", "new session" if switch and i else pool, told)
        finally:
            limit.cancel()
            child.kill()


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("usage: python3 parity/reconcile_radius.py SERUM PI")
    for name in sys.argv[1:]:
        run(os.path.abspath(name))
        run(os.path.abspath(name), extension=True)
        run(os.path.abspath(name), switch=True)
        run(os.path.abspath(name), rpc=True)
        run(os.path.abspath(name), switch=True, rpc=True)
