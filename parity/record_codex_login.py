#!/usr/bin/env python3
"""Writes down how pi signs in to OpenAI Codex, for `packages/mcp/codex_sign_in_tests.blood`.

    parity/record_codex_login.py PI > packages/mcp/test_data/pi_codex_login.json

Codex's address can't be changed, so pi's `fetch` is replaced before it starts. Nothing leaves this machine, and the
tokens are made up.
"""
import base64, json, os, pty, re, select, signal, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HOOK = """
import fs from "node:fs";
const answers = JSON.parse(process.env.ANSWERS);
let at = 0;
const pretended = async (url, init = {}) => {
  const address = String(url?.url ?? url);
  if (!address.startsWith("https://auth.openai.com/")) throw new Error("offline");
  const type = new Headers(init.headers).get("content-type");
  fs.appendFileSync(process.env.ASKED, JSON.stringify([address, type, String(init.body)]) + "\\n");
  const [status, body] = answers[Math.min(at++, answers.length - 1)];
  return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
};
Object.defineProperty(globalThis, "fetch", { get: () => pretended, set: () => {}, configurable: false });
"""


def token(claims):
    parts = [json.dumps({"alg": "none"}), json.dumps(claims), "made-up"]
    return ".".join(base64.urlsafe_b64encode(part.encode()).decode().rstrip("=") for part in parts)


ACCESS = token({"https://api.openai.com/auth": {"chatgpt_account_id": "acc-1"}})
CODE = {"device_auth_id": "dev-1", "user_code": "ABCD-1234", "interval": "1"}
PROOF = {"authorization_code": "code-1", "code_verifier": "verifier-1"}
TOKENS = {"access_token": ACCESS, "refresh_token": "refresh-1", "expires_in": 3600}
LOGINS = {
    "signs in": [(200, CODE), (403, {}), (404, {}), (200, PROOF), (200, TOKENS)],
    "pending in words": [(200, CODE), (400, {"error": {"code": "deviceauth_authorization_pending"}}), (200, PROOF), (200, TOKENS)],
    "pace as a number": [(200, {**CODE, "interval": 0}), (200, PROOF), (200, TOKENS)],
    "not enabled": [(404, {})],
    "no code": [(500, {"error": "oops"})],
    "pace that is none": [(200, {**CODE, "interval": "soon"})],
    "turned down": [(200, CODE), (400, {"error": "access_denied"})],
    "no proof": [(200, CODE), (200, {"authorization_code": "code-1"})],
    "no tokens": [(200, CODE), (200, PROOF), (400, {"error": "invalid_grant"})],
    "no end": [(200, CODE), (200, PROOF), (200, {**TOKENS, "expires_in": "3600"})],
    "no account": [(200, CODE), (200, PROOF), (200, {**TOKENS, "access_token": token({})})],
}
RENEWALS = {"renews": [(200, TOKENS)], "login is over": [(400, {"error": "invalid_grant"})]}
PAGES = {"address": "http://localhost:1455/auth/callback?code=code-1&state=STATE", "with state": "code-1#STATE", "as fields": "code=code-1&state=STATE",
         "code alone": "code-1", "other state": "code-1#old", "address of another": "http://localhost:1455/auth/callback?code=code-1&state=old",
         "no code in it": "http://localhost:1455/auth/callback?state=STATE"}


def run(pi, command, answers, saved=None, paste=None):
    """What pi ends with and shows, asks for and saves. `paste` is typed once it waits, with its own state for STATE."""
    with tempfile.TemporaryDirectory() as home:
        agent, hook, asked = Path(home, "agent"), Path(home, "hook.mjs"), Path(home, "asked")
        agent.mkdir()
        hook.write_text(HOOK)
        asked.touch()
        if saved:
            (agent / "auth.json").write_text(json.dumps({"openai-codex": saved}))
        # Without a browser to open: nothing on this PATH can.
        env = {"HOME": home, "PATH": os.path.dirname(os.path.realpath(NODE)), "TERM": "dumb", "PI_CODING_AGENT_DIR": str(agent), "PI_OFFLINE": "1",
               "NODE_OPTIONS": f"--import={hook}", "ANSWERS": json.dumps(answers), "ASKED": str(asked)}
        pid, fd = pty.fork()
        if pid == 0:
            os.chdir(home)
            os.execve(NODE, [NODE, os.path.realpath(pi), *command], env)
        out, end, status = bytearray(), time.monotonic() + 40, None
        while time.monotonic() < end and status is None:
            if select.select([fd], [], [], 0.05)[0]:
                try:
                    out += os.read(fd, 65536)
                except OSError:
                    pass
            if paste and b"redirect URL here" in out:
                state = re.search(rb"[?&]state=([0-9a-f]+)", out).group(1).decode()
                os.write(fd, paste.replace("STATE", state).encode() + b"\r")
                paste = None
            done, code = os.waitpid(pid, os.WNOHANG)
            status = os.waitstatus_to_exitcode(code) if done else None
        if status is None:
            os.kill(pid, signal.SIGKILL)
            os.close(fd)
            os.waitpid(pid, 0)
        else:
            os.close(fd)
        file = agent / "auth.json"
        entry = json.loads(file.read_text() or "{}").get("openai-codex") if file.exists() else None
        text = re.sub(r"\x1b\[[0-9:;?<>]*[A-Za-z]", "", out.decode(errors="replace")).replace("\r", "").replace(home, "~")
        if entry:
            entry.pop("expires")
        return {"exit": status, "said": text.strip(), "asked": [json.loads(line) for line in asked.read_text().splitlines()], "saved": entry}


def main():
    pi = sys.argv[1]
    old = {"type": "oauth", "access": ACCESS, "refresh": "old-refresh", "expires": 1, "accountId": "acc-1"}
    login = ["auth", "login", "openai-codex"]
    out = {"access": ACCESS, "logins": {}, "renewals": {}, "pastes": {}}
    with ThreadPoolExecutor(5) as pool:
        logins = {name: pool.submit(run, pi, [*login, "--no-browser"], answers) for name, answers in LOGINS.items()}
        renewals = {name: pool.submit(run, pi, ["auth", "print-bearer-token", "--provider", "openai-codex"], answers, old) for name, answers in RENEWALS.items()}
        for name, answers in LOGINS.items():
            out["logins"][name] = {"answers": [[status, json.dumps(body)] for status, body in answers], **logins[name].result()}
        for name, answers in RENEWALS.items():
            out["renewals"][name] = {"answers": [[status, json.dumps(body)] for status, body in answers], **renewals[name].result()}
    # These listen on the same port, so one after another.
    for name, text in PAGES.items():
        out["pastes"][name] = {"pasted": text, **run(pi, login, [(200, TOKENS)], paste=text)}
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    NODE = next(path for path in (os.path.join(folder, "node") for folder in os.environ["PATH"].split(":")) if os.access(path, os.X_OK))
    main()
