#!/usr/bin/env python3
"""The menu after `/` in Pi and Serum: what it says about commands, and what an extension suggests for its own. The same keys go
to both, and the same words have to be there.

usage: reconcile_command_menu.py SERUM [PI]
"""
import fcntl, json, os, pty, re, select, signal, struct, sys, tempfile, termios, time
from pathlib import Path

DEPLOY = """export default (pi: any) => {
  pi.registerShortcut("ctrl+shift+u", { description: "Undo it all", handler: async () => {} });
  pi.registerCommand("deploy", { description: "Deploys it", handler: async (args: string, ctx: any) => ctx.ui.notify(`went to <${args}>`),
    getArgumentCompletions: async (prefix: string) => {
      await new Promise((done) => setTimeout(done, 30));
      return ["production", "preview", "staging"].filter((one) => one.startsWith(prefix)).map((one) => ({ value: one, label: one, description: `to ${one}` }));
    } });
  pi.on("session_start", () => pi.registerCommand("tardy", { description: "Came later", handler: async () => {} }));
}"""
TAB, ENTER, CLEAR = b"\t", b"\r", b"\x15"
# Each step: the keys, and words that may be on the screen after them.
STEPS = [
    (b"/mod", ["<provider/model> — Select model (opens selector UI)"]),
    (CLEAR + b"/thin", ["<level> — Set thinking level"]),
    (CLEAR + b"/thinking ", ["minimal", "high"]),
    (CLEAR + b"/rev", ["[u] <file> — Looks at a file", "<file> — [u] Looks at a file"]),
    (CLEAR + b"/skill:tid", ["[u] Tidies up"]),
    (CLEAR + b"/dep", ["[u] Deploys it"]),
    (CLEAR + b"/tar", ["[u] Came later", "[t] Came later"]),
    (CLEAR + b"/deploy pr", ["to production", "to preview", "to staging"]),
    (CLEAR + b"/deploy x", ["to production", "to preview", "to staging"]),
    (CLEAR + b"/deploy pro", ["to production"]),
    (TAB, ["/deploy production"]),
    (ENTER, ["went to <production>"]),
    (b"/hotkeys", ["Show all keyboard shortcuts"]),
    (ENTER, ["Extensions", "Undo it all", "Ctrl+Shift+U", "Queue follow-up message", "Toggle thinking block visibility"]),
]


def run(binary):
    with tempfile.TemporaryDirectory() as path:
        home, work = Path(path, "home"), Path(path, "work")
        work.mkdir(parents=True)
        for name in [".serum/agent", ".pi/agent"]:
            agent = home / name
            for folder in ["extensions", "prompts", "skills/tidy"]: (agent / folder).mkdir(parents=True)
            (agent / "extensions/deploy.ts").write_text(DEPLOY)
            (agent / "prompts/review.md").write_text("---\ndescription: Looks at a file\nargument-hint: <file>\n---\nLook at $1")
            (agent / "skills/tidy/SKILL.md").write_text("---\nname: tidy\ndescription: Tidies up\n---\nTidy.")
            (agent / "models.json").write_text(json.dumps({"providers": {"fixture": {"baseUrl": "http://127.0.0.1:9/v1", "apiKey": "x", "api": "openai-completions", "models": [{"id": "m", "reasoning": True}]}}}))
            (agent / "settings.json").write_text(json.dumps({"quietStartup": True}))
        pid, fd = pty.fork()
        if pid == 0:
            os.chdir(work)
            os.execve(binary, [binary, "--model", "fixture/m"], {"HOME": str(home), "PATH": os.environ["PATH"], "TERM": "xterm-256color", "PI_OFFLINE": "1"})
        fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", 90, 140, 0, 0))

        def read(seconds):
            out, end = b"", time.time() + seconds
            while time.time() < end:
                if select.select([fd], [], [], 0.1)[0]:
                    try: out += os.read(fd, 65536)
                    except OSError: break
            return out

        # How long the start takes depends on what else the machine does.
        started, size = time.time(), 0
        while time.time() - started < 40:
            more = len(read(1.5))
            size += more
            if size > 500 and not more: break
        seen = []
        for keys, words in STEPS:
            # One after the other, as someone types them. Together they could be a paste.
            for key in keys:
                os.write(fd, bytes([key]))
                read(0.05)
            # Everything once more, as only what changed was written.
            fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", 90, 139, 0, 0))
            os.kill(pid, signal.SIGWINCH)
            read(0.5)
            fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", 90, 140, 0, 0))
            os.kill(pid, signal.SIGWINCH)
            out = re.sub(rb"\x1b(\[[0-9;?>=<]*[a-zA-Z]|[\]_P][^\x07\x1b]*(\x07|\x1b\\))", b" ", read(1.5))
            text = " ".join(out.decode(errors="replace").split())
            if os.environ.get("SHOWS"): print(keys, text[-int(os.environ["SHOWS"]):])
            seen.append([word for word in words if word in text])
        os.kill(pid, signal.SIGKILL)
        os.waitpid(pid, 0)
        os.close(fd)
    return seen


all_seen = [run(os.path.abspath(binary)) for binary in sys.argv[1:]]
failed = False
for at, (keys, _) in enumerate(STEPS):
    got = [seen[at] for seen in all_seen]
    same = all(one == got[-1] for one in got)
    failed |= not same
    print(("same: " if same else "DIFFERENT: ") + repr(keys.replace(CLEAR, b"").decode()))
    for binary, one in zip(["serum", "pi"], got): print(f"  {binary}: {one}")
sys.exit(failed)
