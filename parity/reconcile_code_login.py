#!/usr/bin/env python3
"""Signs in to Kimi Code with pi and with Serum against a pretend sign-in service on this machine, and renews the login.

    parity/reconcile_code_login.py PI SERUM

Only Kimi Code can be sent elsewhere (KIMI_CODE_OAUTH_HOST). No browser is opened, and no real service is asked.
"""
import http.server, json, os, pty, re, select, signal, sys, tempfile, threading, time, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

CODE = {"device_code": "dev", "user_code": "WXYZ-1", "verification_uri": "https://www.kimi.com/device",
        "verification_uri_complete": "https://www.kimi.com/device?code=WXYZ-1", "interval": 1, "expires_in": 60}
TOKENS = {"access_token": "made-up-access", "refresh_token": "made-up-refresh", "expires_in": 3600}
WAIT = (400, {"error": "authorization_pending"})
# What the service answers, one after another. The last answer is given again and again.
LOGINS = {
    "signs in": [(200, CODE), WAIT, WAIT, (200, TOKENS)],
    "turned down": [(200, CODE), WAIT, (400, {"error": "access_denied"})],
    "code ran out": [(200, CODE), (400, {"error": "expired_token"})],
    "nobody came": [(200, {**CODE, "expires_in": 3}), WAIT],
    "service in trouble": [(200, CODE), (503, {"error": "authorization_pending"})],
    "no code": [(403, {"error": "unauthorized_client"})],
    "page that is a file": [(200, {**CODE, "verification_uri": "file:///etc/hosts", "verification_uri_complete": "file:///etc/hosts"})],
    "stopped with Ctrl+C": [(200, {**CODE, "interval": 30})],
    "tokens without an end": [(200, CODE), (200, {"access_token": "a", "refresh_token": "r"})],
}
RENEWALS = {
    "renews": [(200, {**TOKENS, "access_token": "renewed"})],
    "busy at first": [(429, {}), (503, {}), (200, {**TOKENS, "access_token": "renewed"})],
    "always busy": [(429, {})],
    "login is over": [(400, {"error": "invalid_grant"})],
    "login is refused": [(401, {})],
}


def trial(binary, answers, command, saved=None, stops=False):
    """What the program exits with and shows, what it asked for, and what it saved. Ctrl+C is pressed if `stops`."""
    asked = []

    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_POST(self):
            form = self.rfile.read(int(self.headers["Content-Length"])).decode()
            status, body = answers[min(len(asked), len(answers) - 1)]
            asked.append((self.path, sorted(urllib.parse.parse_qsl(form))))
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps(body).encode())

    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server, tempfile.TemporaryDirectory() as home:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        host = f"http://127.0.0.1:{server.server_port}"
        agent = Path(home, "agent")
        agent.mkdir()
        file = agent / "auth.json"
        if saved:
            file.write_text(json.dumps({"kimi-coding": {**saved, "oauthHost": host}}))
            file.chmod(0o600)
        env = {"HOME": home, "PATH": os.environ["PATH"], "TERM": "xterm-256color", "KIMI_CODE_OAUTH_HOST": host + "/",
               "PI_CODING_AGENT_DIR": str(agent), "SERUM_CODING_AGENT_DIR": str(agent), "SERUM_OFFLINE": "1", "PI_OFFLINE": "1"}
        pid, fd = pty.fork()
        if pid == 0:
            os.chdir(home)
            os.execve(binary, [binary, *command], env)
        out, end, status = bytearray(), time.monotonic() + 40, None
        while time.monotonic() < end and status is None:
            if select.select([fd], [], [], 0.05)[0]:
                try:
                    out += os.read(fd, 65536)
                except OSError:
                    pass
            if stops and b"Waiting for" in out:
                stops = False
                time.sleep(0.3)
                os.write(fd, b"\x03")
            done, code = os.waitpid(pid, os.WNOHANG)
            status = os.waitstatus_to_exitcode(code) if done else None
        if status is None:
            os.kill(pid, signal.SIGKILL)
            os.close(fd)
            os.waitpid(pid, 0)
        else:
            while select.select([fd], [], [], 0.05)[0]:
                try:
                    more = os.read(fd, 65536)
                except OSError:
                    break
                if not more:
                    break
                out += more
            os.close(fd)
        entry = json.loads(file.read_text() or "{}").get("kimi-coding") if file.exists() else None
        text = re.sub(r"\x1b\[[0-9:;?<>]*[A-Za-z]", "", out.decode(errors="replace")).replace("\r", "")
        return status, text.replace(home, "~").replace(host, "HOST").strip(), asked, entry, oct(file.stat().st_mode & 0o777) if entry else ""


def facts(result, started):
    status, _, asked, entry, mode = result
    kept = {name: entry.get(name) for name in ("type", "access", "refresh")} if entry else None
    left = round((entry["expires"] - started * 1000) / 60_000) if entry else None
    return {"exit": status, "asked": asked, "saved": kept, "minutes left": left, "mode": mode}


def main():
    pi, serum = (os.path.abspath(path) for path in sys.argv[1:3])
    started = time.time()
    old = {"type": "oauth", "access": "old", "refresh": "old-refresh", "expires": int(started * 1000) - 1000}
    cases = [(name, answers, ["auth", "login", "kimi-coding", "--no-browser"], None) for name, answers in LOGINS.items()]
    cases += [(name, answers, ["auth", "print-bearer-token", "--provider", "kimi-coding"], old) for name, answers in RENEWALS.items()]
    with ThreadPoolExecutor(6) as pool:
        runs = [[pool.submit(trial, binary, answers, command, saved, "Ctrl+C" in name) for binary in (pi, serum)] for name, answers, command, saved in cases]
        results = [[one.result() for one in pair] for pair in runs]
    bad = 0
    for (name, *_), (theirs, ours) in zip(cases, results):
        if "Ctrl+C" in name and (theirs[0], ours[0]) == (1, 130):
            # Serum ends every login that is stopped with 130, as a program does that Ctrl+C ended.
            ours = (1, *ours[1:])
        same = facts(theirs, started) == facts(ours, started)
        bad += not same
        print(f"{'same' if same else 'DIFFERENT'}: {name} ({len(ours[2])} requests, exit {ours[0]})")
        if not same:
            print("  pi:   ", facts(theirs, started), "\n  serum:", facts(ours, started))
        for who, one in (("pi", theirs), ("serum", ours)):
            print("    " + who + ": " + one[1].replace("\n", "\n      "))
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
