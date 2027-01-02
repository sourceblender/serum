#!/usr/bin/env python3
"""Questions outside the chat in Pi and Serum, on a terminal: a key and a plain question of `auth login`, and the address that
`mcp login` lets you paste. Each is answered, ended with Ctrl+D, interrupted with Ctrl+C, and `mcp login` also cancels its own, when
the browser answers first or the time is over. Is the terminal as it was, and what does the program exit with?

A case counts only with the terminal's settings from before and after, and an exit status. Fails when one is missing or differs, or
the last line does. After Ctrl+C in `mcp login` Serum exits with 130 and Pi with 1, on purpose.

usage: reconcile_questions.py SERUM [PI]
"""
import http.server, json, os, pty, re, select, shlex, signal, sys, tempfile, threading, time, urllib.parse, urllib.request
from pathlib import Path

PASTE = {"pi": "paste the URL", "serum": "paste"}


class Site(http.server.BaseHTTPRequestHandler):
    """An MCP server that wants a sign-in, and the one that signs people in."""

    def log_message(self, *_): pass

    def give(self, value, status=200, **headers):
        body = json.dumps(value).encode() if value is not None else b""
        self.send_response(status)
        for name, text in {"Content-Type": "application/json", "Content-Length": str(len(body)), **headers}.items():
            self.send_header(name.replace("_", "-"), text)
        self.end_headers()
        self.wfile.write(body)

    def here(self): return f"http://127.0.0.1:{self.server.server_port}"

    def do_GET(self):
        if "oauth-protected-resource" in self.path:
            return self.give({"resource": f"{self.here()}/mcp", "authorization_servers": [self.here()]})
        if "oauth-authorization-server" in self.path:
            at = self.here()
            return self.give({"issuer": at, "authorization_endpoint": f"{at}/authorize", "token_endpoint": f"{at}/token", "registration_endpoint": f"{at}/register",
                              "response_types_supported": ["code"], "grant_types_supported": ["authorization_code"], "code_challenge_methods_supported": ["S256"], "token_endpoint_auth_methods_supported": ["none"]})
        self.give(None, 405 if self.path == "/mcp" else 404)

    def do_DELETE(self): self.give(None, 405)

    def do_POST(self):
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        if self.path == "/register":
            return self.give({**json.loads(body), "client_id": "me"}, 201)
        if self.path == "/token":
            return self.give({"access_token": "in", "token_type": "Bearer", "expires_in": 3600})
        if self.headers.get("Authorization") != "Bearer in":
            return self.give(None, 401, WWW_Authenticate=f'Bearer resource_metadata="{self.here()}/.well-known/oauth-protected-resource/mcp"')
        asked = json.loads(body)
        if "id" not in asked:
            return self.give(None, 202)
        result = {"protocolVersion": asked.get("params", {}).get("protocolVersion", "2025-06-18"), "capabilities": {"tools": {}}, "serverInfo": {"name": "s", "version": "1"}} if asked["method"] == "initialize" else {"tools": []}
        self.give({"jsonrpc": "2.0", "id": asked["id"], "result": result})


def redirect(said):
    """Where the browser would be sent after the sign-in, from the address on the screen."""
    address = re.search(r"http://127\.0\.0\.1:\d+/authorize\?\S+", said).group(0)
    asked = urllib.parse.parse_qs(urllib.parse.urlsplit(address).query)
    return asked["redirect_uri"][0] + "?" + urllib.parse.urlencode({"code": "c", "state": asked["state"][0]})


def browse(said):
    urllib.request.urlopen(redirect(said), timeout=10).read()


def ask(kind, program, words, steps):
    """Runs it in a shell of its own, as macOS takes a terminal away with the last program on it. `steps` are what to wait for, and
    what to type then, or to do."""
    site = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Site)
    threading.Thread(target=site.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory() as temporary:
        root = Path(temporary).resolve()
        agent, work, tools = root / "agent", root / "work", root / "tools"
        for folder in (agent, work, tools): folder.mkdir()
        (agent / "mcp.json").write_text(json.dumps({"mcpServers": {"site": {"url": f"http://127.0.0.1:{site.server_port}/mcp"}}}))
        # No real browser.
        for name in ("open", "xdg-open"):
            (tools / name).write_text("#!/bin/sh\n"); (tools / name).chmod(0o755)
        env = {"PATH": f"{tools}:{os.environ['PATH']}", "HOME": str(root), "TERM": "xterm-256color", "LANG": "C.UTF-8", "PI_CODING_AGENT_DIR": str(agent), "SERUM_CODING_AGENT_DIR": str(agent), "PI_OFFLINE": "1", "SERUM_OFFLINE": "1"}
        line = f"trap : INT; stty -a > before; {shlex.join([program, *words])}; echo $? > code; stty -a > after; echo > done"
        pid, here = pty.fork()
        if pid == 0:
            os.chdir(work)
            os.execve("/bin/sh", ["sh", "-c", line], env)
        said, seen, left, end = "", 0, list(steps), time.time() + 30
        while time.time() < end and not (work / "done").exists():
            if select.select([here], [], [], 0.1)[0]:
                try: said += os.read(here, 65536).decode(errors="replace")
                except OSError: break
            elif left and left[0][0] in said[seen:]:
                seen = len(said)
                _, act = left.pop(0)
                time.sleep(0.4)
                if callable(act): act = act(said)
                if act: os.write(here, act.encode())
        kept = [(work / name).read_text().strip() if (work / name).exists() else "" for name in ("before", "after", "code")]
        if os.waitpid(pid, os.WNOHANG)[0] == 0:
            try: os.killpg(pid, signal.SIGKILL)
            except ProcessLookupError: pass
            os.waitpid(pid, 0)
        os.close(here)
    site.shutdown()
    before, after, code = kept
    ok = bool(before and after and code) and not left
    terminal = "not known" if not (before and after) else "as before" if before == after else "changed"
    lines = [re.sub(r"\x1b\[[\d;?]*[A-Za-z]", "", line).strip() for line in said.replace(str(root), "ROOT").splitlines()]
    last = ([line for line in lines if line] or [""])[-1]
    return ok, (f"exit {code or 'not known'}", f"terminal {terminal}", last), said


KEY = ["auth", "login", "groq"]
PLAIN = ["auth", "login", "cloudflare-workers-ai"]
CHOICE = ["auth", "login", "amazon-bedrock"]
SIGN_IN = ["mcp", "login", "site"]
STOPPED = "an address, Ctrl+C"


def cases(kind):
    key, account, paste = "API key", "account ID", PASTE[kind]
    return [
        ("a key, answered", KEY, [(key, "secret\r")]),
        ("a key, Ctrl+C", KEY, [(key, "\x03")]),
        ("a question, answered", PLAIN, [(key, "secret\r"), (account, "me\r")]),
        ("a question, Ctrl+D", PLAIN, [(key, "secret\r"), (account, "\x04")]),
        ("a question, Ctrl+C", PLAIN, [(key, "secret\r"), (account, "\x03")]),
        ("a choice, Ctrl+D", CHOICE, [("1-3", "\x04")]),
        ("a choice, Ctrl+C", CHOICE, [("1-3", "\x03")]),
        ("an address, pasted", SIGN_IN, [(paste, lambda said: redirect(said) + "\r")]),
        ("an address, Ctrl+D", SIGN_IN, [(paste, "\x04")]),
        (STOPPED, SIGN_IN, [(paste, "\x03")]),
        ("an address, the browser is first", SIGN_IN, [(paste, browse)]),
        ("an address, too late", [*SIGN_IN, "--timeout", "3"], [(paste, None)]),
    ]


def main():
    serum = str(Path(sys.argv[1]).resolve())
    programs = {"serum": serum, **({"pi": str(Path(sys.argv[2]).absolute())} if len(sys.argv) > 2 else {})}
    failed = 0
    results = {kind: [(name, *ask(kind, program, words, steps)) for name, words, steps in cases(kind)] for kind, program in programs.items()}
    for at, (name, *_) in enumerate(results["serum"]):
        rows = {kind: result[at] for kind, result in results.items()}
        if name == STOPPED:
            good = rows["serum"][2][0] == "exit 130" and rows.get("pi", (0, 0, ["exit 1"]))[2][0] == "exit 1"
            told = {row[2][1:] for row in rows.values()}
        else:
            good, told = True, {row[2] for row in rows.values()}
        same = good and len(told) == 1 and all(row[1] for row in rows.values())
        clean = all("as before" in row[2][1] for row in rows.values())
        failed += not (same and clean)
        print(" " if same and clean else "!", name)
        for kind, row in rows.items():
            print(f"    {kind}: {', '.join(row[2])}")
            if not (same and clean): print("      " + row[3][-400:].strip().replace("\r", "").replace("\n", "\n      "))
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
