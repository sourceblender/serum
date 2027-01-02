#!/usr/bin/env python3
"""The user's own keys in the dialogs of extensions, in the session tree and in what extensions draw, in Pi and Serum. The same
keys go to both. Each step says whether the screen names a key, or what it did.

usage: reconcile_key_hints.py SERUM [PI]
"""
import fcntl, json, os, pty, re, select, signal, struct, sys, tempfile, termios, time
from pathlib import Path

ASKS = """export default (pi: any) => {
  const say = (ctx: any, what: string, it: any) => ctx.ui.notify(`${what} gave <${it}>`);
  pi.registerCommand("pick", { handler: async (_: string, ctx: any) => say(ctx, "pick", await ctx.ui.select("Which one", ["alpha", "beta"])) });
  pi.registerCommand("line", { handler: async (_: string, ctx: any) => say(ctx, "line", await ctx.ui.input("Your name", "")) });
  pi.registerCommand("lines", { handler: async (_: string, ctx: any) => say(ctx, "lines", String(await ctx.ui.editor("The plan", "first")).replace("\\n", "+")) });
  pi.registerMessageRenderer("hinted", (_: any, options: any, theme: any) => ({ invalidate() {}, render: () => [`drawn with ${options.keyText("app.tools.expand")} and ${options.keyHint("app.tools.expand", "to open")}`] }));
  pi.registerCommand("draw", { handler: async () => pi.sendMessage({ customType: "hinted", content: "x", display: true }) });
}"""
OWN = {"tui.select.confirm": "ctrl+y", "tui.select.cancel": "f2", "tui.select.down": "ctrl+n", "tui.input.submit": ["enter", "f4"],
       "tui.input.newLine": "f6", "app.tools.expand": "ctrl+e", "app.tree.filter.cycleForward": "f7", "app.tree.editLabel": "f8"}
F2, F4, F6, F7, F8 = b"\x1bOQ", b"\x1bOS", b"\x1b[17~", b"\x1b[18~", b"\x1b[19~"
ENTER, ESC, DOWN = b"\r", b"\x1b", b"\x1b[B"
# Each step: the keys, and words that may be on the screen after them. Small letters, as Pi writes the keys that way.
STEPS = [
    ([b"/draw", ENTER], ["drawn with ctrl+e and ctrl+e to open"]),
    ([b"/pick", ENTER], ["which one", "ctrl+y", "f2", "escape"]),
    ([DOWN, ENTER, ESC], ["which one", "pick gave"]),
    ([b"\x0e", b"\x19"], ["pick gave <beta>"]),
    ([b"/pick", ENTER, F2], ["pick gave <undefined>"]),
    ([b"/line", ENTER, b"Ada", ENTER], ["your name", "line gave"]),
    ([b"\x19"], ["line gave <ada>"]),
    ([b"/lines", ENTER], ["the plan", "f6 newline", "f2 cancel", "ctrl+g external editor"]),
    ([F6, b"second", F4], ["lines gave <first+second>"]),
    ([b"/tree", ENTER], ["session tree", "f7", "f8"]),
    ([F2], ["session tree"]),
]


def run(binary):
    with tempfile.TemporaryDirectory() as path:
        home, work = Path(path, "home"), Path(path, "work")
        work.mkdir(parents=True)
        for name in [".serum/agent", ".pi/agent"]:
            agent = home / name
            (agent / "extensions").mkdir(parents=True)
            (agent / "extensions/asks.ts").write_text(ASKS)
            (agent / "keybindings.json").write_text(json.dumps(OWN))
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
            for one in keys:
                for key in [one] if one[:1] == b"\x1b" else [bytes([byte]) for byte in one]:
                    os.write(fd, key)
                    read(0.05)
                read(0.4)
            # Everything once more, as only what changed was written.
            fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", 90, 139, 0, 0))
            os.kill(pid, signal.SIGWINCH)
            read(0.5)
            fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", 90, 140, 0, 0))
            os.kill(pid, signal.SIGWINCH)
            out = re.sub(rb"\x1b(\[[0-9;?>=<]*[a-zA-Z]|[\]_P][^\x07\x1b]*(\x07|\x1b\\))", b" ", read(1.5))
            text = " ".join(out.decode(errors="replace").split()).lower()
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
    print(("same: " if same else "DIFFERENT: ") + repr(b"".join(keys).decode()))
    for binary, one in zip(["serum", "pi"], got): print(f"  {binary}: {one}")
sys.exit(failed)
