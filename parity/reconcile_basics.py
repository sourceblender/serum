"""Compare sessions, prompts, `models.json` and `/model` through real Pi and Serum executables.

usage: python3 parity/reconcile_basics.py --pi PATH --serum PATH [--only sessions|prompt|compat|broken|browse]

Every model is a pretend one on this machine, and each program gets a home folder of its own that is gone afterwards.
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
import fcntl
import http.server
import json
import os
from pathlib import Path
import pty
import re
import select
import signal
import struct
import subprocess
import tempfile
import termios
import threading
import time

COMMAND = {"command": "id -u; umask; cat secret 2>&1 || true"}


class Provider(http.server.ThreadingHTTPServer):
    def __init__(self, refuses=False):
        self.asked, self.refuses = [], refuses
        super().__init__(("127.0.0.1", 0), Answer)
        threading.Thread(target=self.serve_forever, daemon=True).start()


class Answer(http.server.BaseHTTPRequestHandler):
    """Thinks, and then answers. Asked to `run it`, calls bash first. Asked for something long, goes on and on."""

    def log_message(self, *_):
        pass

    def do_GET(self):
        self.send_error(404)

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self.server.asked.append((self.path.split("?")[0], body))
        if self.server.refuses:
            return self.send_error(400)
        last, number = text_of(body["messages"][-1]), len(self.server.asked)
        if last == "run it":
            call = {"index": 0, "id": "c1", "type": "function", "function": {"name": "bash", "arguments": json.dumps(COMMAND)}}
            parts, reason = [{"reasoning_content": "I think so."}, {"tool_calls": [call]}], "tool_calls"
        else:
            said = f"answer {number}" + (" words" * 3000 if last == "a long one" else "")
            parts, reason = [{"reasoning_content": f"Hmm, {number}."}, {"content": said}], "stop"
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        for delta, end in [(part, None) for part in parts] + [({}, reason)]:
            chunk = {"id": "x", "object": "chat.completion.chunk", "model": "m", "choices": [{"index": 0, "delta": delta, "finish_reason": end}]}
            if end:
                chunk["usage"] = {"prompt_tokens": 10, "completion_tokens": 5, "total_tokens": 15}
            self.wfile.write(f"data: {json.dumps(chunk)}\n\n".encode())
        self.wfile.write(b"data: [DONE]\n\n")


def text_of(message):
    content = message.get("content")
    return content if isinstance(content, str) else content[0].get("text", "") if content else ""


class Program:
    """One of the two, in a home folder of its own."""

    def __init__(self, kind, binary, root):
        self.kind, self.binary, self.home = kind, binary, Path(root).resolve()
        self.agent, self.work = self.home / "agent", self.home / "work"
        self.agent.mkdir()
        self.work.mkdir()
        self.env = {"HOME": str(self.home), "PATH": os.environ["PATH"], "TERM": "xterm-256color", "PI_OFFLINE": "1", "SERUM_OFFLINE": "1",
                    "PI_CODING_AGENT_DIR": str(self.agent), "SERUM_CODING_AGENT_DIR": str(self.agent)}

    def models(self, **providers):
        (self.agent / "models.json").write_text(json.dumps({"providers": providers}))

    def run(self, *args, given=None):
        source = {"stdin": subprocess.DEVNULL} if given is None else {"input": given}
        return subprocess.run([self.binary, *args], cwd=self.work, env=self.env, capture_output=True, text=True, timeout=60, **source)


def provider(port, *models, key="k", api="openai-completions"):
    return {"baseUrl": f"http://127.0.0.1:{port}/v1", "api": api, "apiKey": key, "models": [model if isinstance(model, dict) else {"id": model} for model in models]}


def own_model(program, server):
    program.models(own=provider(server.server_port, {"id": "m", "reasoning": True, "contextWindow": 100000, "maxTokens": 1000}))
    return ["--provider", "own", "--model", "m", "--thinking", "high"]


def system_of(request):
    return "\n".join(text_of(message) for message in request["messages"] if message["role"] in ("system", "developer"))


def talk_of(request):
    return [(message["role"], text_of(message)[:60]) for message in request["messages"] if message["role"] not in ("system", "developer")]


def thoughts_of(request):
    return [message.get("reasoning_content") for message in request["messages"] if message["role"] == "assistant"]


def tree_of(path):
    """Each line's type and role, and which line its parent is."""
    entries = [json.loads(line) for line in path.read_text().splitlines()]
    lines = {entry["id"]: number for number, entry in enumerate(entries)}
    return [(entry["type"], entry.get("message", {}).get("role"), lines.get(entry.get("parentId"))) for entry in entries]


BACK = """export default (pi: any) => { pi.registerCommand("back", { description: "b", handler: async (_: string, ctx: any) => {
  const answers = ctx.sessionManager.getBranch().filter((e: any) => e.type === "message" && e.message.role === "assistant");
  await ctx.navigateTree(answers[1].id, { summarize: false });
} }); };"""


def sessions(program):
    """M445, M446, M447, M452 and M483."""
    server, got = Provider(), {}
    base = [*own_model(program, server), "--session-dir", str(program.home / "sessions")]
    (program.agent / "settings.json").write_text(json.dumps({"compaction": {"keepRecentTokens": 500}}))
    secret = program.work / "secret"
    secret.write_text("not for you")
    secret.chmod(0)

    def files():
        return sorted(program.home.glob("sessions/**/*.jsonl"))

    def last():
        return server.asked[-1][1]

    got["says"] = [program.run(*base, "-p", "run it").stdout]
    session = files()[0]
    got["a command runs as the user"] = [text_of(m) for m in server.asked[1][1]["messages"] if m["role"] == "tool"]
    assert got["a command runs as the user"][0].startswith(f"{os.getuid()}\n") and "not for you" not in str(got)
    got["thinking goes back after a tool"] = thoughts_of(server.asked[1][1])
    on = [*base, "--session", str(session)]
    program.run(*on, "-p", "and more")
    got["thinking goes back in a resumed session"] = thoughts_of(last())
    assert got["thinking goes back in a resumed session"] == ["I think so.", "Hmm, 2."]
    got["tree"] = tree_of(session)

    before = session.read_text()
    program.run(*base, "--fork", str(session), "-p", "elsewhere")
    fork = next(path for path in files() if path != session)
    got["fork"] = (tree_of(fork), talk_of(last()), json.loads(fork.read_text().splitlines()[0])["parentSession"] == str(session))
    assert session.read_text() == before

    (program.home / "back.ts").write_text(BACK)
    program.run(*on, "-e", str(program.home / "back.ts"), "-p", "/back", "another way")
    got["branch"] = (tree_of(session), talk_of(last()), len(files()))
    assert session.read_text().startswith(before) and ("user", "and more") not in talk_of(last())

    program.run(*on, "-p", "a long one")
    before = session.read_text()
    with subprocess.Popen([program.binary, *on, "--mode", "rpc"], cwd=program.work, env=program.env, text=True, stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as rpc:
        def ask(request, is_end):
            rpc.stdin.write(json.dumps(request) + "\n")
            rpc.stdin.flush()
            return next(event for event in map(json.loads, rpc.stdout) if is_end(event))
        assert ask({"id": "1", "type": "compact"}, lambda event: event.get("id") == "1")["success"]
        ask({"id": "2", "type": "prompt", "message": "after"}, lambda event: event["type"] == "agent_settled")
        rpc.stdin.close()
    got["after a summary"] = (tree_of(session), talk_of(last()))
    assert session.read_text().startswith(before) and "another way" not in str(talk_of(last()))
    server.shutdown()
    return got


TOOLS = """export default (pi: any) => {
  const tool = (name: string, more: object) => pi.registerTool({ name, label: name, description: "d", ...more,
    parameters: { type: "object", properties: {} }, execute: async () => ({ content: [], details: {} }) });
  tool("shown", { promptSnippet: "Shows it", promptGuidelines: ["Use shown with care.", "Use shown with care."] });
  tool("hidden", { promptSnippet: "Is hidden", promptGuidelines: ["Never hidden."] });
};"""
FORCED = """export default (pi: any) => { pi.on("before_agent_start", () => ({ systemPrompt: "Only this.  \\n" })); };"""


def prompt(program):
    """M453 and M456."""
    server, got = Provider(), {}
    base = own_model(program, server)
    extension = program.home / "x.ts"
    extension.write_text(TOOLS)
    program.run(*base, "--no-session", "-e", str(extension), "--exclude-tools", "hidden", "-p", "hi")
    request = server.asked[-1][1]
    got["tools"] = sorted(tool["function"]["name"] for tool in request["tools"])
    got["their lines"] = [line for line in system_of(request).splitlines() if re.search("shown|hidden", line)]
    assert got["their lines"] == ["- shown: Shows it", "- Use shown with care."]
    extension.write_text(FORCED)
    base += ["--session-dir", str(program.home / "sessions")]
    program.run(*base, "-e", str(extension), "-p", "hi")
    session = next(program.home.glob("sessions/**/*.jsonl"))
    got["forced"] = (system_of(server.asked[-1][1]), "Only this" in session.read_text())
    assert got["forced"] == ("Only this.  \n", False)
    program.run(*base, "--session", str(session), "-p", "again")
    got["forced, later"] = "Only this" in str(server.asked[-1][1])
    server.shutdown()
    return got


CHAT, CLAUDE = "openai-completions", "anthropic-messages"
SETTINGS = [(CHAT, {}), ("openai-responses", {}), ("openai-responses", {"supportsDeveloperRole": False}), (CLAUDE, {}),
            (CLAUDE, {"supportsEagerToolInputStreaming": False}), ("google-generative-ai", {}), (CHAT, {"maxTokensField": "max_tokens"}),
            (CHAT, {"cacheControlFormat": "anthropic"}), *[(CHAT, {f"supports{name}": False}) for name in
            ("DeveloperRole", "ReasoningEffort", "UsageInStreaming", "Store", "StrictMode")],
            *[(CHAT, {"thinkingFormat": name}) for name in ("qwen", "qwen-chat-template", "zai", "deepseek", "openrouter")]]


def plain(value):
    """A request without what names the program, or is new each time."""
    if isinstance(value, dict):
        return {key: plain(one) for key, one in value.items() if key not in ("description", "prompt_cache_key", "metadata")}
    if isinstance(value, list):
        return [plain(one) for one in value]
    return "the prompt" if isinstance(value, str) and value.startswith("PROMPT") else value


def compat(program):
    """M164: what a compatible server is asked, for every `api` and `compat` above."""
    server, got = Provider(refuses=True), {}
    (program.agent / "settings.json").write_text(json.dumps({"retry": {"enabled": False}}))
    models = [{"id": f"m{number}", "api": api, "reasoning": True, "maxTokens": 1000, "compat": settings} for number, (api, settings) in enumerate(SETTINGS)]
    program.models(own=provider(server.server_port, *models))

    def ask(number):
        return program.run("--no-session", "--model", f"own/m{number}", "--thinking", "high", "--system-prompt", "PROMPT", "-nc", "-p", "hi")

    with ThreadPoolExecutor(3) as pool:
        list(pool.map(ask, range(len(models))))
    for number, setting in enumerate(SETTINGS):
        path, body = next((path, body) for path, body in server.asked if body.get("model") == f"m{number}" or f"/m{number}:" in path)
        got[f"{setting}"] = (path, plain(body))
    shapes = {json.dumps(body, sort_keys=True).replace(f'"m{number}"', "") for number, (_, body) in enumerate(got.values())}
    assert len(shapes) > 12, len(shapes)
    server.shutdown()
    return got


BROKEN = ['{"providers": ', json.dumps({"providers": {"own": provider(9, {"id": "m", "contextWindow": "32000"})}})]


def broken(program):
    """M162. The words after the first line are each program's own."""
    got = {}
    for number, text in enumerate(BROKEN):
        (program.agent / "models.json").write_text(text)
        for name, args, given in [("print", ["-p", "hi"], None), ("json", ["--mode", "json", "-p", "hi"], None), ("list", ["--list-models"], None),
                                  ("rpc", ["--mode", "rpc", "--no-session"], '{"id":"1","type":"get_state"}\n')]:
            done = program.run(*args, given=given)
            got[f"{name}, {number}"] = (done.stderr.count("models.json error: "), "models.json error" in done.stdout)
            assert got[f"{name}, {number}"] == (1, False), (program.kind, name, done.stderr)
            if name == "rpc":
                assert '"success":true' in done.stdout.replace(" ", "")
    return got


def browse(program):
    """M136 and M161: `/model` lists who has a key, and reads the file again each time."""
    def models(*own, key):
        program.models(own=provider(9, *own), locked=provider(9, "zz-locked", key=key))

    models("zz-first", key="$NOT_SET_ANYWHERE")
    child, terminal = pty.fork()
    if child == 0:
        os.chdir(program.work)
        os.execve(program.binary, [program.binary, "--approve", "--model", "own/zz-first"], program.env)
    fcntl.ioctl(terminal, termios.TIOCSWINSZ, struct.pack("HHHH", 45, 130, 0, 0))

    def read(seconds):
        end, out = time.time() + seconds, b""
        while time.time() < end:
            if select.select([terminal], [], [], 0.1)[0]:
                out += (new := os.read(terminal, 65536))
                if b"\x1b[c" in new:
                    os.write(terminal, b"\x1b[?62c")
                if b"\x1b[6n" in new:
                    os.write(terminal, b"\x1b[1;1R")
        return out.decode(errors="replace")

    def listed():
        os.write(terminal, b"\x1b[200~/model\x1b[201~")
        read(0.7)
        os.write(terminal, b"\r")
        shown = read(1.5)
        os.write(terminal, b"\x1b[200~zz\x1b[201~")
        shown += read(1)
        os.write(terminal, b"\x1b")
        read(0.7)
        return sorted(set(re.findall("zz-[a-z]+", shown)))

    try:
        read(4)
        got = {"at first": listed()}
        models("zz-first", "zz-second", key="k")
        got["one more, and a key"] = listed()
        models("zz-first", key="$NOT_SET_ANYWHERE")
        listed()  # What was known may still be shown until the file is read.
        got["as before"] = listed()
    finally:
        os.kill(child, signal.SIGKILL)
        os.waitpid(child, 0)
        os.close(terminal)
    assert got["at first"] == ["zz-first"] and got["one more, and a key"] == ["zz-first", "zz-locked", "zz-second"], (program.kind, got)
    return got


CASES = {case.__name__: case for case in (sessions, prompt, compat, broken, browse)}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--pi", required=True, type=lambda path: str(Path(path).resolve()))
    parser.add_argument("--serum", required=True, type=lambda path: str(Path(path).resolve()))
    parser.add_argument("--only", choices=CASES)
    args = parser.parse_args()

    def exercise(job):
        name, kind = job
        with tempfile.TemporaryDirectory() as root:
            return CASES[name](Program(kind, getattr(args, kind), root))

    names = [args.only] if args.only else list(CASES)
    jobs = [(name, kind) for name in names for kind in ("pi", "serum")]
    different = 0
    # `pty.fork` and threads don't go together, so the terminal comes last and alone.
    with ThreadPoolExecutor(4) as pool:
        results = dict(zip(jobs, pool.map(exercise, [job for job in jobs if job[0] != "browse"])))
    for job in jobs:
        if job[0] == "browse":
            results[job] = exercise(job)
    for name in names:
        pi, serum = results[name, "pi"], results[name, "serum"]
        for what in pi:
            same = pi[what] == serum[what]
            different += not same
            print("same" if same else "DIFFERENT", f"{name}: {what}")
            if not same:
                print("  pi   ", pi[what], "\n  serum", serum[what])
    raise SystemExit(f"{different} different" if different else 0)


if __name__ == "__main__":
    main()
