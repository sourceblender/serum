#!/usr/bin/env python3
"""The colors of the session list and the tree, cell by cell, in Pi and Serum.

Each program runs in tmux with a temporary home, the same two sessions and a model that is never asked.
Usage: reconcile_lists.py --pi PATH --serum PATH
"""
import argparse, json, os, re, shlex, shutil, subprocess, sys, tempfile, time
from pathlib import Path

CONFIG = Path(tempfile.gettempdir()) / f"serum-lists-{os.getpid()}.conf"
WHEN = "2026-12-31T00:00:00.000Z"
SOCKET = "serum-lists-%d" % os.getpid()
IDS = ["a%07d" % i for i in range(9)]
LIST = ["first question", "Named one"]
TREE = ["[mark] user: first question", "assistant: an answer", "[branch summary]: what was there", "[note]: from an extension", "[compaction: 12k tokens]", "assistant: it broke", "user: last question"]
HUES = ["#282a36", "#c0392b", "#2e8b57", "#b8860b", "#3b6fd4", "#a04bc0", "#1f8a8a", "#bbbbbb"]
# What the terminal says when it's asked. The themes with colors of their own don't need it.
LOOKS = [("dark", None), ("light", None), ("system", None), ("system", ("#e6e6e6", "#1b1d23")), ("system", ("#24292e", "#fbfbfa"))]
VIEWS = [("--resume", ["--resume"], [], LIST), ("/resume", ["--session", "FILE"], ["/resume", "Enter"], LIST), ("/tree", ["--session", "FILE"], ["/tree", "Enter", "Up"], TREE)]


def tmux(*args):
    return subprocess.run(["tmux", "-L", SOCKET, "-f", str(CONFIG), *args], capture_output=True, text=True).stdout


def entry(i, kind, **more):
    return {"type": kind, "id": IDS[i], "parentId": IDS[i - 1] if i else None, "timestamp": WHEN, **more}


def said(role, text, **more):
    if role == "user":
        return {"message": {"role": role, "content": text, "timestamp": 1}}
    usage = {"input": 1, "output": 1, "cacheRead": 0, "cacheWrite": 0, "totalTokens": 2, "cost": dict.fromkeys(("input", "output", "cacheRead", "cacheWrite", "total"), 0)}
    content = [{"type": "text", "text": text}] if text else []
    return {"message": {"role": role, "content": content, "api": "openai-completions", "provider": "fx", "model": "m", "usage": usage, "stopReason": "stop", "timestamp": 2, **more}}


def write_sessions(root):
    first = [entry(0, "message", **said("user", "first question")), entry(1, "message", **said("assistant", "an answer"))]
    first += [entry(2, "branch_summary", summary="what was there", fromId=IDS[0]), entry(3, "custom_message", customType="note", content="from an extension", display=True)]
    first += [entry(4, "compaction", summary="short", firstKeptEntryId=IDS[0], tokensBefore=12345), entry(5, "message", **said("assistant", "", stopReason="error", errorMessage="it broke"))]
    first += [entry(6, "message", **said("user", "last question")), entry(7, "label", targetId=IDS[0], label="mark")]
    second = [entry(0, "message", **said("user", "another one")), entry(1, "message", **said("assistant", "x")), entry(2, "session_info", name="Named one")]
    for n, entries in enumerate([second, first]):
        id = "01987f2a-0000-7000-8000-00000000000%d" % n
        lines = [{"type": "session", "version": 3, "id": id, "timestamp": WHEN, "cwd": str(root / "work")}, *entries]
        path = root / "sessions" / f"2026-12-3{n}T00-00-00-000Z_{id}.jsonl"
        path.write_text("".join(json.dumps(line) + "\n" for line in lines))
    return path


def cells(line):
    """Each visible character with its foreground, background, bold, reverse and faint."""
    now, out = ["", "", False, False, False], []
    for code, char in re.findall(r"\x1b\[([0-9;]*)m|(.)", line):
        if char:
            out += [(char, *now)] if char != " " else []
            continue
        parts = (code or "0").split(";")
        while parts:
            one = parts.pop(0)
            if one == "0":
                now = ["", "", False, False, False]
            elif one in ("38", "48"):
                count = 4 if parts[0] == "2" else 2
                now[0 if one == "38" else 1] = ";".join(parts[:count])
                parts = parts[count:]
            elif re.fullmatch("[349][0-7]|10[0-7]", one):
                # The 16 colors have short codes too.
                n = int(one)
                now[0 if n // 10 in (3, 9) else 1] = "5;%d" % (n % 10 + (8 if n >= 90 else 0))
            elif one in ("39", "49"):
                now[0 if one == "39" else 1] = ""
            elif one == "22":
                now[2] = now[4] = False
            elif one in ("1", "2"):
                now[2 if one == "1" else 4] = True
            elif one in ("7", "27"):
                now[3] = one == "7"
    return out


def drawn(command, look, args, keys, wanted):
    """The rows of `wanted`, once all of them are there."""
    theme, says = look
    lines = [f"set -g window-style 'fg={says[0]},bg={says[1]}'"] + [f"set -g pane-colours[{i}] '{HUES[i % 8]}'" for i in range(16)] if says else []
    CONFIG.write_text("\n".join(lines) + "\n")
    root = Path(tempfile.mkdtemp(prefix="serum-lists-")).resolve()
    try:
        for name in ("agent", "sessions", "work"):
            (root / name).mkdir()
        model = {"baseUrl": "http://127.0.0.1:9/v1", "api": "openai-completions", "apiKey": "k", "models": [{"id": "m"}]}
        (root / "agent/models.json").write_text(json.dumps({"providers": {"fx": model}}))
        (root / "agent/settings.json").write_text(json.dumps({"defaultProvider": "fx", "defaultModel": "m", "theme": theme, "quietStartup": True}))
        session = write_sessions(root)
        env = {"HOME": root, "PATH": os.environ["PATH"], "TERM": "xterm-256color", "COLORTERM": "truecolor", "LANG": "en_US.UTF-8"}
        for program in ("PI", "SERUM"):
            env |= {f"{program}_CODING_AGENT_DIR": root / "agent", f"{program}_OFFLINE": 1, f"{program}_SKIP_VERSION_CHECK": 1}
        words = ["env", "-i", *(f"{k}={v}" for k, v in env.items()), *command, "--session-dir", root / "sessions", *(session if one == "FILE" else one for one in args)]
        tmux("new-session", "-d", "-x", "100", "-y", "30", "-c", str(root / "work"), shlex.join(map(str, words)))
        if keys:
            until(lambda screen: "last question" in screen)
            for key in keys:
                time.sleep(0.7)
                tmux("send-keys", *(["-l", key] if key.startswith("/") else [key]))
        rows = lambda: [next((line for line in tmux("capture-pane", "-p", "-e").split("\n") if one.replace(" ", "") in "".join(c[0] for c in cells(line)) and is_row(line)), None) for one in wanted]
        chosen = until(lambda _: all(rows()) and any(c[0] == "›" for line in rows() for c in cells(line)))
        # The answers of the terminal can come after the first drawing.
        time.sleep(1)
        if not chosen or not all(rows()):
            raise SystemExit("%s: not all rows came\n%s" % (command[0], tmux("capture-pane", "-p")))
        return [cells(line) for line in rows()]
    finally:
        tmux("kill-server")
        CONFIG.unlink(missing_ok=True)
        shutil.rmtree(root, ignore_errors=True)


def is_row(line):
    """Pi keeps the conversation above its list, where a prompt has no cursor, mark or age."""
    text = "".join(c[0] for c in cells(line))
    return text[0] in "›•N" or text[-1] in "ymwdh"


def until(ready, seconds=20):
    end = time.time() + seconds
    while time.time() < end:
        if ready(tmux("capture-pane", "-p")):
            return True
        time.sleep(0.1)
    return False


if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("--pi", required=True)
    a.add_argument("--serum", required=True)
    o = a.parse_args()
    wrong = 0
    for look in LOOKS:
        label = look[0] + (" on " + look[1][1] if look[1] else "")
        for name, args, keys, wanted in VIEWS:
            pi = drawn([o.pi], look, args, keys, wanted)
            serum = drawn([o.serum, "chat"], look, args, keys, wanted)
            for one, two in zip(pi, serum):
                if one != two:
                    print(" pi   ", one, "\n serum", two)
            wrong += pi != serum
            print(label, name, "same" if pi == serum else "different", flush=True)
    sys.exit(1 if wrong else 0)
