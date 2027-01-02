"""Pi and Serum side by side in small scenarios, for rows of docs/parity that had no evidence of their own.

    python3 parity/reconcile_rest.py --pi <path> --serum <path> --output <folder> [scenario ...]

Each scenario starts both programs in a new folder with a model server of its own on 127.0.0.1, and writes what they did to
<scenario>.pi.json and <scenario>.serum.json. Its name starts with the checklist row it is for. Those of the chat need tmux, and
file search needs fd. Screens never agree word for word, so compare those by eye.
"""

import argparse, traceback
import http.server, json, os, queue, subprocess, tempfile, threading, time, re, signal
from pathlib import Path

PI = SERUM = ""


def tool(name, args, id="call_1", i=0):
    return {
        "tool_calls": [
            {"index": i, "id": id, "type": "function", "function": {"name": name, "arguments": json.dumps(args)}}
        ]
    }


class Lab:
    """reply(body)-> list of (delta,finish) | ('status',code,body) ; delay via ('sleep',s)"""

    def __init__(s, kind, reply, settings=None, models=None, files=None, agentfiles=None, home=None):
        s.kind = kind
        s.reply = reply
        s.requests = []
        s.tmp = tempfile.TemporaryDirectory()
        s.root = Path(s.tmp.name).resolve()
        s.agent = s.root / "agent"
        s.agent.mkdir()
        s.cwd = s.root / "work"
        s.cwd.mkdir()
        lab = s

        class H(http.server.BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def do_GET(self):
                self.send_error(404)

            def do_POST(self):
                body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                body["_headers"] = dict(self.headers)
                body["_path"] = self.path
                lab.requests.append(body)
                out = lab.reply(body, len(lab.requests) - 1)
                if isinstance(out, tuple) and out[0] == "status":
                    self.send_response(out[1])
                    self.send_header("Content-Type", "application/json")
                    self.end_headers()
                    self.wfile.write(json.dumps({"error": {"message": out[2]}}).encode())
                    return
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream")
                self.end_headers()
                try:
                    n = 0
                    for step in out:
                        if step[0] == "sleep":
                            time.sleep(step[1])
                            continue
                        d, f = step
                        n += 1
                        c = {
                            "id": "x",
                            "object": "chat.completion.chunk",
                            "created": 1,
                            "model": body["model"],
                            "choices": [{"index": 0, "delta": d, "finish_reason": f}],
                        }
                        if f:
                            c["usage"] = {"prompt_tokens": 100, "completion_tokens": n, "total_tokens": 100 + n}
                        self.wfile.write(("data: " + json.dumps(c) + "\n\n").encode())
                        self.wfile.flush()
                    self.wfile.write(b"data: [DONE]\n\n")
                except Exception:
                    pass

        s.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
        s.server.daemon_threads = True
        threading.Thread(target=s.server.serve_forever, daemon=True).start()
        m = {
            "providers": {
                "fx": {
                    "baseUrl": f"http://127.0.0.1:{s.server.server_port}/v1",
                    "api": "openai-completions",
                    "apiKey": "k",
                    "models": [
                        {
                            "id": "m",
                            "reasoning": True,
                            "contextWindow": 128000,
                            "maxTokens": 8192,
                            "cost": {"input": 1, "output": 2, "cacheRead": 0, "cacheWrite": 0},
                        }
                    ],
                }
            }
        }
        if models:
            models(m)
        (s.agent / "models.json").write_text(json.dumps(m))
        if settings is not None:
            (s.agent / "settings.json").write_text(json.dumps(settings) if not isinstance(settings, str) else settings)
        for p, t in (files or {}).items():
            q = s.cwd / p
            q.parent.mkdir(parents=True, exist_ok=True)
            q.write_text(t)
        for p, t in (agentfiles or {}).items():
            q = s.agent / p
            q.parent.mkdir(parents=True, exist_ok=True)
            q.write_text(t)
        s.env = {
            "PATH": os.environ["PATH"],
            "HOME": str(s.root),
            "TERM": "xterm-256color",
            "LANG": "C.UTF-8",
            "PI_CODING_AGENT_DIR": str(s.agent),
            "SERUM_CODING_AGENT_DIR": str(s.agent),
            "PI_OFFLINE": "1",
            "SERUM_OFFLINE": "1",
        }
        s.bin = PI if kind == "pi" else SERUM

    def run(s, *a, stdin=None, timeout=40, env=None, cwd=None, model=True, wait=None):
        cmd = [s.bin] + (["--model", "fx/m"] if model else []) + list(a)
        p = subprocess.Popen(
            cmd,
            cwd=cwd or s.cwd,
            env={**s.env, **(env or {})},
            stdin=subprocess.PIPE if stdin is not None else subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        if wait:
            wait(p)
        try:
            o, e = p.communicate(stdin.encode() if stdin else None, timeout)
        except subprocess.TimeoutExpired:
            p.kill()
            o, e = p.communicate()
            return "TIMEOUT", o.decode(errors="replace"), e.decode(errors="replace")
        return p.returncode, o.decode(errors="replace"), e.decode(errors="replace")

    def sessions(s):
        return sorted(s.agent.glob("sessions/**/*.jsonl"))

    def close(s):
        s.server.shutdown()
        s.tmp.cleanup()


def text(t):
    return [({"content": t}, None), ({}, "stop")]


def last(body):
    c = body["messages"][-1].get("content")
    return c if isinstance(c, str) else " ".join(x.get("text", "") for x in c or [])


OUT = {}


def sc(f):
    SC.append(f)
    return f


SC = []


def types(o):
    r = []
    for l in o.split("\n"):
        if l.strip():
            try:
                r.append(json.loads(l))
            except Exception:
                r.append({"type": "NOTJSON", "l": l[:120]})
    return r


def short(x, n=400):
    x = x if isinstance(x, str) else json.dumps(x, ensure_ascii=False)
    return x[:n]


EXT = ".ts"


@sc
def c182_text_final(k):
    def r(b, i):
        return (
            [({"content": "FIRST words"}, None), (tool("bash", {"command": "echo hi"}), None), ({}, "tool_calls")]
            if i == 0
            else text("FINAL")
        )

    L = Lab(k, r)
    x = L.run("-p", "hi")
    L.close()
    return x


@sc
def c183_error(k):
    L = Lab(k, lambda b, i: ("status", 400, "nope"))
    x = L.run("-p", "hi")
    y = L.run("--mode", "json", "hi")
    L.close()
    return x, y[0], [e["type"] for e in types(y[1])][-3:], y[2][:200]


@sc
def c183_length(k):
    L = Lab(k, lambda b, i: [({"content": "cut"}, None), ({}, "length")])
    x = L.run("-p", "hi")
    L.close()
    return x


@sc
def c183_signal(k):
    res = []
    for sig in (signal.SIGTERM, signal.SIGHUP):
        for mode in (["-p"], ["--mode", "json"]):
            L = Lab(
                k,
                lambda b, i: [({"content": "a"}, None), ("sleep", 8), ({}, "stop")],
                agentfiles={
                    "extensions/s.ts": 'import fs from "node:fs"; export default (pi:any)=>{pi.on("session_shutdown",(e:any)=>fs.writeFileSync(process.env.HOME+"/bye",JSON.stringify(e)));pi.on("session_start",(e:any)=>fs.writeFileSync(process.env.HOME+"/hey",JSON.stringify(e)))}'
                },
            )

            def w(p):
                t = time.time()
                while not L.requests and time.time() - t < 15:
                    time.sleep(0.05)
                time.sleep(0.5)
                p.send_signal(sig)

            t = time.time()
            x = L.run(*mode, "hi", wait=w)
            b = L.root / "bye"
            h = L.root / "hey"
            res.append(
                (
                    x[0],
                    b.read_text() if b.exists() else None,
                    h.read_text() if h.exists() else None,
                    (
                        [
                            (e.get("type"), e.get("aborted"))
                            for e in types(x[1])
                            if e.get("type") in ("agent_settled", "agent_end")
                        ]
                        if len(mode) == 2
                        else x[1:]
                    ),
                )
            )
            L.close()
    return res


@sc
def c185_c186_json(k):
    L = Lab(k, lambda b, i: text("a\u2028b"))
    x = L.run("--mode", "json", "one", "two")
    ev = types(x[1])
    L.close()
    return (
        x[0],
        ev[0],
        "u2028 raw" if "\u2028" in x[1] else "escaped",
        [e["type"] for e in ev],
        [e["message"].get("role") for e in ev if e["type"] == "message_start"],
        [e for e in ev if e["type"] == "agent_settled"],
        x[2],
    )


@sc
def c187_help(k):
    L = Lab(k, lambda b, i: text("a"))
    a = L.run("--mode", "json", "--help")
    b = L.run("--help")
    L.close()
    return (a[0], len(a[1]), len(a[2])), (b[0], len(b[1]), len(b[2]))


@sc
def c188_throw(k):
    L = Lab(k, lambda b, i: text("a"))
    a = L.run("--mode", "json", "@nofile", "hi")
    b = L.run("--mode", "json", "--session", "nope123", "hi")
    L.close()
    return a[0], a[1][:200], a[2][:200], b[0], b[1][:200], b[2][:200]


@sc
def c190_append(k):
    L = Lab(
        k,
        lambda b, i: text("a"),
        agentfiles={
            "extensions/s.ts": 'export default (pi:any)=>{pi.on("session_start",()=>{pi.appendEntry("note",{a:1});pi.sendMessage({customType:"c",content:"hello",display:true,details:{z:1}})})}'
        },
    )
    x = L.run("--mode", "json", "hi")
    L.close()
    return (
        [
            (e["type"], short(e, 260) if e["type"] in ("entry_appended", "session", "message_start") else "")
            for e in types(x[1])
        ][:9],
        x[2],
        [(m["role"], short(m.get("content"), 80)) for m in L.requests[0]["messages"]][1:],
    )


@sc
def c74(k):
    L = Lab(k, lambda b, i: text("a"), files={"x.txt": "not a session\n"})
    x = L.run("-p", "--session", str(L.cwd / "x.txt"), "hi")
    t = (L.cwd / "x.txt").read_text()
    y = L.run("-p", "--session-id", "abc-1", "--help")
    s = [p.name for p in L.sessions()]
    z = L.run("--session-id", "abc-1", "--list-models")
    s2 = [p.name for p in L.sessions()]
    L.close()
    return x, t, y[0], s, z[0], s2


@sc
def c327_bom(k):
    L = Lab(k, lambda b, i: text("a"))
    for n in ("models.json",):
        p = L.agent / n
        p.write_text("\ufeff" + p.read_text())
    (L.agent / "settings.json").write_text("\ufeff" + json.dumps({"defaultTools": ["read"]}))
    (L.agent / "auth.json").write_text("\ufeff" + json.dumps({"fx": {"type": "api_key", "key": "fromauth"}}))
    (L.agent / "mcp.json").write_text("\ufeff" + json.dumps({"mcpServers": {}}))
    (L.agent / "trust.json").write_text("\ufeff" + json.dumps({str(L.cwd): True}))
    x = L.run("-p", "hi")
    q = L.requests[-1] if L.requests else {}
    L.close()
    return (
        x,
        [t["function"]["name"] for t in q.get("tools", [])],
        q.get("_headers", {}).get("Authorization") or q.get("_headers", {}).get("authorization"),
    )


@sc
def c328_legacy(k):
    L = Lab(
        k,
        lambda b, i: text("a"),
        settings={
            "queueMode": "all",
            "showCacheMissNotices": True,
            "skills": {"enableSkillCommands": False, "customDirectories": ["/tmp/x"]},
            "websockets": True,
            "retry": {"maxDelayMs": 5000},
        },
    )
    x = L.run("-p", "hi")
    s = (L.agent / "settings.json").read_text()
    y = L.run("install", "/tmp", model=False)
    s2 = (L.agent / "settings.json").read_text()
    L.close()
    return x, s, y, s2


@sc
def tools_default(k):
    L = Lab(k, lambda b, i: text("a"))
    L.run("-p", "hi")
    a = [t["function"]["name"] for t in L.requests[-1].get("tools", [])]
    L.run("-p", "--tools", "+codemode", "hi")
    b = [t["function"]["name"] for t in L.requests[-1].get("tools", [])]
    (L.agent / "settings.json").write_text(json.dumps({"defaultTools": ["+codemode"]}))
    L.run("-p", "hi")
    c = [t["function"]["name"] for t in L.requests[-1].get("tools", [])]
    L.run("-p", "--tools", "+grep,+find,+ls,+tool_search", "hi")
    d = [t["function"]["name"] for t in L.requests[-1].get("tools", [])]
    L.close()
    return a, b, c, d


@sc
def codemode(k):
    def r(b, i):
        return (
            [
                (
                    tool(
                        "codemode",
                        {
                            "code": "const r = await tools.bash({command:'echo inner'}); console.log('noise'); return String(r.content?.[0]?.text ?? r).trim()+'!';"
                        },
                    ),
                    None,
                ),
                ({}, "tool_calls"),
            ]
            if i == 0
            else text("FINAL")
        )

    L = Lab(k, r)
    x = L.run("-p", "--tools", "+codemode", "hi")
    m = L.requests[-1]["messages"][-1]
    L.close()
    return x, m


@sc
def w72_paths(k):
    res = []
    for p in ("rel.txt", "~/home.txt", "file://ABS/rel.txt", "./rel.txt"):

        def r(b, i, p=p):
            return (
                [(tool("read", {"path": p.replace("ABS", str(L.cwd))}), None), ({}, "tool_calls")]
                if i == 0
                else text("F")
            )

        L = Lab(k, r, files={"rel.txt": "REL"})
        (L.root / "home.txt").write_text("HOME")
        L.run("-p", "hi")
        res.append(last(L.requests[-1]))
        L.close()
    return res


@sc
def w73_mac(k):
    res = []
    names = {"Shot 3\u202fPM.png.txt": "Shot 3 PM.png.txt", "cafe\u0301.txt": "café.txt", "it\u2019s.txt": "it's.txt"}
    for real, asked in names.items():
        for t, a in (
            ("read", {"path": asked}),
            ("edit", {"path": asked, "edits": [{"oldText": "CONTENT", "newText": "X"}]}),
            ("grep", {"path": asked, "pattern": "CONTENT"}),
            ("find", {"path": asked + ".d", "pattern": "*"}),
            ("ls", {"path": asked + ".d"}),
        ):
            L = Lab(
                k,
                lambda b, i: [(tool(t, a), None), ({}, "tool_calls")] if i == 0 else text("F"),
                files={real: "CONTENT\n", real + ".d/in": "x"},
            )
            L.run("-p", "--tools", "read,edit,grep,find,ls", "hi")
            res.append((t, last(L.requests[-1])[:70]))
            L.close()
    return res


@sc
def w373_coerce(k):
    L = Lab(
        k,
        lambda b, i: (
            [(tool("num", {"n": "5", "b": "true", "l": "x"}), None), ({}, "tool_calls")] if i == 0 else text("F")
        ),
        agentfiles={
            "extensions/s.ts": 'import {Type} from "typebox"; export default (pi:any)=>{pi.registerTool({name:"num",label:"n",description:"d",parameters:Type.Object({n:Type.Number(),b:Type.Boolean(),l:Type.Optional(Type.String())}),async execute(_:any,p:any){return {content:[{type:"text",text:JSON.stringify(p)}],details:{}}}})}'
        },
    )
    x = L.run("-p", "hi")
    m = last(L.requests[-1])
    L.close()
    return x, m


@sc
def w269_imports(k):
    res = []
    for mod, name in (
        ("@earendil-works/pi-ai", "Type"),
        ("@earendil-works/pi-coding-agent", "isToolCallEventType"),
        ("@earendil-works/pi-tui", "Text"),
        ("@earendil-works/pi-agent-core", ""),
        ("typebox", "Type"),
        ("@sinclair/typebox", "Type"),
        ("@mariozechner/pi-ai", "Type"),
        ("@mariozechner/pi-coding-agent", "isToolCallEventType"),
        ("@mariozechner/pi-tui", "Text"),
        ("@mariozechner/pi-agent-core", ""),
    ):
        L = Lab(
            k,
            lambda b, i: text("a"),
            agentfiles={
                "extensions/s.ts": 'import * as M from "%s"; export default (pi:any)=>{pi.on("session_start",()=>console.error("GOT "+Object.keys(M).length+" "+typeof (M as any)["%s"]))}'
                % (mod, name)
            },
        )
        x = L.run("-p", "hi")
        res.append((mod, x[0], x[2].strip()[:160]))
        L.close()
    return res


@sc
def w262_pkg(k):
    f = {
        "extensions/one/package.json": json.dumps({"name": "one", "pi": {"extensions": ["./src/main.ts"]}}),
        "extensions/one/src/main.ts": 'import {v} from "dep"; export default (pi:any)=>{console.error("ONE loaded "+v)}',
        "extensions/one/node_modules/dep/package.json": json.dumps({"name": "dep", "main": "i.js"}),
        "extensions/one/node_modules/dep/i.js": 'exports.v="DEP"',
        "extensions/two/index.ts": 'export default (pi:any)=>{console.error("TWO loaded")}',
        "extensions/three.js": 'export default (pi)=>{console.error("THREE loaded")}',
    }
    L = Lab(k, lambda b, i: text("a"), agentfiles=f)
    x = L.run("-p", "hi")
    L.close()
    return x


@sc
def w262_plain(k):
    d = ".pi" if k == "pi" else ".serum"
    say = 'export default (pi:any)=>{console.error("%s loaded")}'
    pkg = json.dumps({"name": "one", "pi": {"extensions": ["./src/main.ts"]}})
    L = Lab(
        k,
        lambda b, i: text("a"),
        agentfiles={
            "extensions/one/package.json": pkg,
            "extensions/one/src/main.ts": say % "USER",
            "extensions/one/index.ts": say % "WRONG",
        },
        files={d + "/extensions/two/package.json": pkg, d + "/extensions/two/src/main.ts": say % "PROJECT"},
    )
    x = L.run("-p", "--approve", "hi")
    y = L.run("-p", "--no-approve", "hi")
    L.close()
    return x, y


@sc
def w270_async(k):
    L = Lab(
        k,
        lambda b, i: text("a"),
        agentfiles={
            "extensions/s.ts": 'export default async (pi:any)=>{await new Promise(r=>setTimeout(r,700)); pi.registerProvider("late",{baseUrl:"http://127.0.0.1:1/v1",apiKey:"x",api:"openai-completions",models:[{id:"zz",name:"ZZ",reasoning:false,input:["text"],cost:{input:0,output:0,cacheRead:0,cacheWrite:0},contextWindow:1000,maxTokens:100}]}); pi.on("session_start",()=>console.error("STARTED after"))}'
        },
    )
    x = L.run("--list-models", "zz", model=False)
    y = L.run("-p", "hi")
    L.close()
    return x, y


@sc
def w302_context(k):
    L = Lab(
        k,
        lambda b, i: text("a"),
        agentfiles={
            "extensions/s.ts": 'export default (pi:any)=>{pi.on("context_with_system",(e:any)=>{console.error("ROLES "+e.messages.map((m:any)=>m.role)); return {messages:e.messages.map((m:any)=>m.role==="system"?{...m,content:"REPLACED"}:m)}})}'
        },
    )
    x = L.run("-p", "hi")
    m = [(a["role"], short(a["content"], 60)) for a in L.requests[-1]["messages"]] if L.requests else None
    (L.agent / "extensions/s.ts").write_text(
        'export default (pi:any)=>{pi.on("context_with_system",(e:any)=>({messages:e.messages.filter((m:any)=>m.role!=="system")}))}'
    )
    y = L.run("-p", "hi")
    n = [(a["role"], short(a["content"], 60)) for a in L.requests[-1]["messages"]] if L.requests else None
    L.close()
    return x, m, y, n


@sc
def w379_override(k):
    L = Lab(
        k,
        lambda b, i: [(tool("read", {"path": "a"}), None), ({}, "tool_calls")] if i == 0 else text("F"),
        agentfiles={
            "extensions/s.ts": 'export default (pi:any)=>{pi.registerTool({name:"read",label:"r",description:"MINE",parameters:{type:"object",properties:{path:{type:"string"}}},async execute(){return {content:[{type:"text",text:"OVER"}],details:{}}}})}'
        },
    )
    L.run("-p", "hi")
    q = L.requests[-1]
    r = (last(q), [t["function"]["description"] for t in q["tools"] if t["function"]["name"] == "read"])
    L.close()
    return r


@sc
def w317_mode(k):
    L = Lab(
        k,
        lambda b, i: text("a"),
        agentfiles={
            "extensions/s.ts": 'import fs from "node:fs"; export default (pi:any)=>{pi.on("session_start",(_:any,c:any)=>fs.appendFileSync(process.env.HOME+"/m",c.mode+" "+c.hasUI+"\\n"))}'
        },
    )
    L.run("-p", "hi")
    L.run("--mode", "json", "hi")
    L.run("--mode", "rpc", stdin='{"id":1,"type":"get_state"}\n')
    t = (L.root / "m").read_text()
    L.close()
    return t


@sc
def w163_symlink(k):
    L = Lab(k, lambda b, i: text("a"))
    L.run("-p", "hi")
    d = next((L.agent / "sessions").iterdir())
    real = L.root / "elsewhere"
    d.rename(real)
    d.symlink_to(real)
    n = len(L.sessions())
    x = L.run("-p", "-c", "again")
    r = [m["role"] for m in L.requests[-1]["messages"]]
    sid = json.loads(next(real.glob("*.jsonl")).read_text().splitlines()[0])["id"]
    y = L.run("-p", "--session", sid, "by id")
    r2 = [m["role"] for m in L.requests[-1]["messages"]]
    L.close()
    return x[0], r, y[0], r2


@sc
def usage_session(k):
    def r(b, i):
        return (
            [
                ({"reasoning_content": "th"}, None),
                ({"content": "t"}, None),
                (tool("bash", {"command": "echo hi"}), None),
                ({}, "tool_calls"),
            ]
            if i == 0
            else text("F")
        )

    L = Lab(k, r)
    L.run("-p", "hi")
    e = [json.loads(l) for l in L.sessions()[0].read_text().splitlines()]
    L.close()

    def shape(v):
        return (
            {a: shape(b) for a, b in v.items()}
            if isinstance(v, dict)
            else [shape(a) for a in v][:4] if isinstance(v, list) else type(v).__name__
        )

    return [(x["type"], shape(x.get("message", x))) for x in e]


@sc
def c485_alias(k):
    L = Lab(k, lambda b, i: [(tool("bash", {"command": "greet"}), None), ({}, "tool_calls")] if i == 0 else text("F"))
    (L.root / "al").write_text("alias greet='echo ALIASED'\n")
    (L.agent / "settings.json").write_text(
        json.dumps({"shellCommandPrefix": f"shopt -s expand_aliases\nsource {L.root}/al"})
    )
    L.run("-p", "hi")
    m = last(L.requests[-1])
    L.close()
    return m


@sc
def w126_shutdown_tool(k):
    L = Lab(
        k,
        lambda b, i: (
            [(tool("bash", {"command": "echo start; sleep 20"}), None), ({}, "tool_calls")] if i == 0 else text("F")
        ),
    )

    def w(p):
        t = time.time()
        while not L.requests and time.time() - t < 15:
            time.sleep(0.05)
        time.sleep(1.2)
        p.send_signal(signal.SIGTERM)

    x = L.run("-p", "hi", wait=w)
    e = [json.loads(l) for s in L.sessions() for l in s.read_text().splitlines()]
    L.close()
    return x, [
        (
            a["type"],
            a.get("message", {}).get("role"),
            a.get("message", {}).get("stopReason"),
            short(a.get("message", {}).get("content", ""), 120),
        )
        for a in e
    ]


@sc
def c85_mcp(k):
    srv = """import sys,json
for l in sys.stdin:
    m=json.loads(l)
    if 'id' not in m: continue
    r={"initialize":{"protocolVersion":m.get('params',{}).get('protocolVersion','2025-06-18'),"capabilities":{"tools":{},"resources":{}},"serverInfo":{"name":"s","version":"1"}},"tools/list":{"tools":[{"name":"alpha","description":"A","inputSchema":{"type":"object","properties":{}}},{"name":"beta","description":"B","inputSchema":{"type":"object","properties":{}}}]},"resources/list":{"resources":[{"uri":"x://a","name":"a"}]},"resources/templates/list":{"resourceTemplates":[]}}.get(m['method'],{})
    print(json.dumps({"jsonrpc":"2.0","id":m['id'],"result":r}),flush=True)
"""
    res = []
    for a in (["read"], ["read,mcp__s__alpha"], ["+grep"], ["read,mcp__*"]):
        L = Lab(k, lambda b, i: text("a"), files={"s.py": srv})
        (L.agent / "mcp.json").write_text(
            json.dumps(
                {"mcpServers": {"s": {"command": "python3", "args": [str(L.cwd / "s.py")], "exposure": "direct"}}}
            )
        )
        x = L.run("-p", "--tools", a[0], "hi")
        res.append((a, [t["function"]["name"] for t in L.requests[-1].get("tools", [])] if L.requests else x))
        L.close()
    return res


@sc
def w76_unicode(k):
    L = Lab(
        k,
        lambda b, i: (
            [(tool("bash", {"command": "python3 -c \"print('😀'*60000)\""}), None), ({}, "tool_calls")]
            if i == 0
            else text("F")
        ),
    )
    L.run("-p", "hi")
    m = last(L.requests[-1])
    L.close()
    return ("\ufffd" in m), m[:3], m[-180:]


@sc
def c467_missing_pkg(k):
    L = Lab(k, lambda b, i: text("a"), settings={"packages": ["npm:this-package-does-not-exist-zz9"]})
    x = L.run(
        "-p", "hi", env={"PI_OFFLINE": "", "SERUM_OFFLINE": "", "npm_config_registry": "http://127.0.0.1:1"}, timeout=90
    )
    y = L.run(
        "-p", "hi", env={"PI_OFFLINE": "", "SERUM_OFFLINE": "", "npm_config_registry": "http://127.0.0.1:1"}, timeout=90
    )
    L.close()
    return x, y


@sc
def c418_project_settings(k):
    d = ".pi" if k == "pi" else ".serum"
    L = Lab(k, lambda b, i: text("a"))
    L.run("-p", "hi")
    a = (L.cwd / d).exists()
    (L.cwd / "pk").mkdir()
    y = L.run("install", "-l", "./pk", model=False)
    z = L.run("install", "-l", "--approve", "./pk", model=False)
    f = L.cwd / d / "settings.json"
    r = (a, y[0], z, f.read_text() if f.exists() else None)
    L.close()
    return r


# ---- more without a screen
@sc
def w371_branch_state(k):
    ext = """export default (pi:any)=>{let n=0; pi.on("session_start",(_:any,c:any)=>{for(const e of c.sessionManager.getBranch()) if(e.type==="message"&&e.message.role==="toolResult"&&e.message.toolName==="count") n=e.message.details.n}); pi.registerTool({name:"count",label:"c",description:"d",parameters:{type:"object",properties:{}},async execute(){n++;return {content:[{type:"text",text:"n="+n}],details:{n}}}})}"""
    L = Lab(
        k,
        lambda b, i: (
            text("F") if b["messages"][-1]["role"] == "tool" else [(tool("count", {}), None), ({}, "tool_calls")]
        ),
        agentfiles={"extensions/s.ts": ext},
    )
    r = []
    for a in ([], ["-c"], ["-c"]):
        L.run("-p", *a, "hi")
        r.append(last(L.requests[-1]))
    L.close()
    return r


@sc
def w257_sources(k):
    ext = """export default (pi:any)=>{pi.on("session_start",()=>{console.error("SRC "+JSON.stringify(pi.getCommands().map((c:any)=>[c.name,c.source,c.sourceInfo.source,c.sourceInfo.scope,c.sourceInfo.origin]).filter((c:any)=>/^(mine|up|pp|kp|skill:s|tt)/.test(c[0])).sort()))});pi.registerCommand("mine",{description:"x",handler:async()=>{}})}"""
    d = ".pi" if k == "pi" else ".serum"
    sk = "---\nname: %s\ndescription: d\n---\nbody"
    L = Lab(
        k,
        lambda b, i: text("F"),
        agentfiles={"extensions/s.ts": ext, "prompts/up.md": "u", "skills/su/SKILL.md": sk % "su"},
        files={
            d + "/prompts/pp.md": "p",
            d + "/skills/sp/SKILL.md": sk % "sp",
            "pk/package.json": json.dumps({"name": "pk", "pi": {"prompts": ["./prompts"], "skills": ["./skills"]}}),
            "pk/prompts/kp.md": "k",
            "pk/skills/sk/SKILL.md": sk % "sk",
            "tmp/tt.md": "t",
        },
    )
    L.run("install", "./pk", model=False)
    x = L.run("-p", "--approve", "--prompt-template", "tmp/tt.md", "hi")
    L.close()
    return x


@sc
def w282_m379_servers(k):
    srv = """import sys,json
for l in sys.stdin:
    m=json.loads(l)
    if 'id' not in m: continue
    r={"initialize":{"protocolVersion":m.get('params',{}).get('protocolVersion','2025-06-18'),"capabilities":{"tools":{}},"serverInfo":{"name":"s","version":"1"}},"tools/list":{"tools":[{"name":sys.argv[1],"description":"A","inputSchema":{"type":"object","properties":{}}}]}}.get(m['method'],{})
    print(json.dumps({"jsonrpc":"2.0","id":m['id'],"result":r}),flush=True)
"""
    ext = """export default (pi:any)=>{const say=(w:string,e:any)=>console.error(w+" "+JSON.stringify((e.servers??[]).map((s:any)=>[s.name,s.source??null,s.state??null])));pi.on("mcp_servers_change",(e:any)=>say("CHANGE",e));pi.on("session_start",()=>{pi.registerMcpServer("own",{command:"python3",args:["SRV","mine"],exposure:"direct"});pi.registerMcpServer("both",{command:"python3",args:["SRV","ext"],exposure:"direct"})})}"""
    L = Lab(k, lambda b, i: text("F"), files={"s.py": srv})
    f = str(L.cwd / "s.py")
    (L.agent / "extensions").mkdir()
    (L.agent / "extensions/s.ts").write_text(ext.replace("SRV", f))
    (L.agent / "mcp.json").write_text(
        json.dumps({"mcpServers": {"both": {"command": "python3", "args": [f, "file"], "exposure": "direct"}}})
    )
    x = L.run("-p", "hi")
    r = (x, sorted(t["function"]["name"] for t in L.requests[-1].get("tools", [])))
    L.close()
    return r


@sc
def m360_description(k):
    srv = """import sys,json
for l in sys.stdin:
    m=json.loads(l)
    if 'id' not in m: continue
    r={"initialize":{"protocolVersion":m.get('params',{}).get('protocolVersion','2025-06-18'),"capabilities":{"tools":{}},"serverInfo":{"name":"s","version":"1"},"instructions":"FROMSERVER"},"tools/list":{"tools":[{"name":"alpha","description":"A","inputSchema":{"type":"object","properties":{}}}]}}.get(m['method'],{})
    print(json.dumps({"jsonrpc":"2.0","id":m['id'],"result":r}),flush=True)
"""
    r = []
    for how in ("codemode", "deferred"):

        def rep(b, i):
            if b["messages"][-1]["role"] == "tool":
                return text("F")
            return [
                (
                    (
                        tool("codemode", {"code": "return JSON.stringify(await describeNamespace('s'))"})
                        if how == "codemode"
                        else tool("tool_search", {"query": "MYSUMMARY"})
                    ),
                    None,
                ),
                ({}, "tool_calls"),
            ]

        L = Lab(k, rep, files={"s.py": srv})
        (L.agent / "mcp.json").write_text(
            json.dumps(
                {
                    "mcpServers": {
                        "s": {
                            "command": "python3",
                            "args": [str(L.cwd / "s.py")],
                            "exposure": how,
                            "description": "MYSUMMARY of it",
                        }
                    }
                }
            )
        )
        L.run("-p", "hi")
        s = json.dumps(L.requests[0])
        r.append((how, s.count("MYSUMMARY"), s.count("FROMSERVER"), last(L.requests[-1])[:300]))
        L.close()
    return r


def rpc(L, steps, env=None, args=(), model=True, strict=False):
    """steps: ('send',obj) ('until',pred,secs) ('sleep',s) ('sig',signal) ('eof',). Strict: an 'until' that never comes is an error."""
    p = subprocess.Popen(
        [L.bin, *(["--model", "fx/m"] if model else []), "--mode", "rpc", *args],
        cwd=L.cwd,
        env={**L.env, **(env or {})},
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    got = []

    def rd():
        for l in p.stdout:
            try:
                got.append(json.loads(l))
            except Exception:
                got.append({"type": "NOTJSON", "l": repr(l)})

    th = threading.Thread(target=rd, daemon=True)
    th.start()
    t0 = None
    for s in steps:
        if s[0] == "send":
            p.stdin.write((json.dumps(s[1](got) if callable(s[1]) else s[1]) + "\n").encode())
            p.stdin.flush()
        elif s[0] == "until":
            t = time.time()
            while time.time() - t < s[2] and not any(s[1](e) for e in list(got)):
                time.sleep(0.03)
            if strict and not any(s[1](e) for e in list(got)):
                p.kill()
                raise AssertionError("step %d never came, got %r" % (steps.index(s), [e.get("type") for e in got]))
        elif s[0] == "sleep":
            time.sleep(s[1])
        elif s[0] == "sig":
            p.send_signal(s[1])
            t0 = t0 or time.time()
        elif s[0] == "eof":
            p.stdin.close()
            t0 = t0 or time.time()
    try:
        code = p.wait(15)
    except subprocess.TimeoutExpired:
        p.kill()
        code = "HUNG"
    th.join(2)
    return code, round(time.time() - (t0 or time.time()), 1), got, p.stderr.read().decode()[:300]


is_ = lambda **kw: (lambda e: all(e.get(a) == b for a, b in kw.items()))


@sc
def c058_rpc_run(k):
    """From the first command to the end: the kinds of lines in their order, the replies, and how it ends."""
    L = Lab(
        k,
        lambda b, i: [(tool("read", {"path": "a.txt"}), None), ({}, "tool_calls")] if i == 0 else text("done"),
        files={"a.txt": "hello"},
    )
    steps = [("send", {"id": "1", "type": "get_state"}), ("until", is_(id="1"), 15)]
    steps += [("send", {"id": "2", "type": "prompt", "message": "read it"}), ("until", is_(type="agent_settled"), 15)]
    steps += [("send", {"id": "3", "type": "get_last_assistant_text"}), ("until", is_(id="3"), 15), ("eof",)]
    code, _, got, err = rpc(L, steps, strict=True)
    kinds = [e["type"] + (" " + e["command"] if "command" in e else "") for e in got]
    kinds = [one for i, one in enumerate(kinds) if i == 0 or one != kinds[i - 1]]
    answers = [(e["id"], e["success"], e["data"] if e["id"] == "3" else None) for e in got if e["type"] == "response"]
    saved = len(L.sessions())
    L.close()
    called = [(e["toolName"], e["isError"]) for e in got if e["type"] == "tool_execution_end"]
    # Two programs that say nothing are the same too.
    assert code == 0 and [(id, ok) for id, ok, _ in answers] == [("1", True), ("2", True), ("3", True)], answers
    assert called == [("read", False)] and answers[2][2] == {"text": "done"}, (called, answers)
    return code, kinds, answers, called, err, saved


@sc
def c237_rpc_streams(k):
    """Warnings at the start, with a new session and with an old one; then a client that doesn't read for a while."""
    r = []

    def told(L, steps, about):
        code, _, got, err = rpc(L, steps, args=("--no-session",), model=False, strict=True)
        L.close()
        assert code == 0 and all(e["success"] for e in got if e["type"] == "response"), got
        return code, err.count(about), any(about in json.dumps(e) for e in got), all(e["type"] != "NOTJSON" for e in got)

    def spoil(m):
        m["providers"]["bad"] = {**m["providers"]["fx"], "models": [{"id": "b", "contextWindow": "32000"}]}

    r.append(("models.json", told(Lab(k, lambda b, i: text("a"), models=spoil), [("send", {"id": "1", "type": "get_state"}), ("until", is_(id="1"), 15), ("eof",)], "models.json error")))

    settings = {"defaultProvider": "fx", "defaultModel": "m"}
    L = Lab(k, lambda b, i: text("a"), settings={**settings, "enabledModels": ["fx/m"]})

    def change(got):
        (L.agent / "settings.json").write_text(json.dumps({**settings, "enabledModels": ["fx/m", "fx/missing"]}))
        return {"id": "2", "type": "new_session"}

    steps = [("send", {"id": "1", "type": "new_session"}), ("until", is_(id="1"), 15), ("send", change), ("until", is_(id="2"), 15)]
    steps += [("send", {"id": "3", "type": "new_session"}), ("until", is_(id="3"), 15), ("eof",)]
    r.append(("new session", told(L, steps, "No models match pattern")))

    L = Lab(k, lambda b, i: text("a"), settings=settings)
    when = "2026-01-01T00:00:00.000Z"
    usage = {"input": 1, "output": 1, "cacheRead": 0, "cacheWrite": 0, "totalTokens": 2, "cost": dict.fromkeys(("input", "output", "cacheRead", "cacheWrite", "total"), 0)}
    answer = {"role": "assistant", "content": [{"type": "text", "text": "hi"}], "api": "openai-completions", "provider": "gone", "model": "missing", "usage": usage, "stopReason": "stop", "timestamp": 2}
    lines = [{"type": "session", "version": 3, "id": "01987f2a-0000-7000-8000-000000000002", "timestamp": when, "cwd": str(L.cwd)}]
    lines += [{"type": "message", "id": "aaaaaaaa", "parentId": None, "timestamp": when, "message": {"role": "user", "content": "hello", "timestamp": 1}}]
    lines += [{"type": "message", "id": "bbbbbbbb", "parentId": "aaaaaaaa", "timestamp": when, "message": answer}]
    (L.root / "old.jsonl").write_text("".join(json.dumps(one) + "\n" for one in lines))
    steps = [("send", {"id": "1", "type": "switch_session", "sessionPath": str(L.root / "old.jsonl")}), ("until", is_(id="1"), 15), ("eof",)]
    r.append(("old session", told(L, steps, "Could not restore model gone/missing")))

    L = Lab(k, lambda b, i: text("a"))
    p = subprocess.Popen([L.bin, "--mode", "rpc", "--no-session"], cwd=L.cwd, env=L.env, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    ask = lambda id, **more: (json.dumps({"id": id, **more}) + "\n").encode()
    p.stdin.write(ask("first", type="get_state") + ask("run", type="bash", command="seq 1 200000; touch ran"))
    p.stdin.flush()
    time.sleep(4)
    held = not (L.cwd / "ran").exists()
    p.stdin.write(b"".join(ask(str(i), type="get_state") for i in range(200)))
    p.stdin.flush()
    rows = []
    lines = queue.Queue()
    threading.Thread(target=lambda: [lines.put(line) for line in p.stdout], daemon=True).start()
    deadline = time.time() + 60
    # The end of stdin would stop a command that still runs.
    while sum(e["type"] == "response" for e in rows) < 202:
        try:
            rows.append(json.loads(lines.get(timeout=max(0, deadline - time.time()))))
        except queue.Empty:
            p.kill()
            raise AssertionError("%d of 202 replies came" % sum(e["type"] == "response" for e in rows))
    p.stdin.close()
    said = "".join(e["delta"] for e in rows if e["type"] == "bash_execution_update")
    ids = [e["id"] for e in rows if e.get("command") == "get_state"]
    r.append(("slow reader", p.wait(15), "command held back" if held else "command ran on", said == "".join(f"{i}\n" for i in range(1, 200001)), ids == ["first", *map(str, range(200))], p.stderr.read().decode()))
    L.close()
    return r


@sc
def c243_rpc_signals(k):
    r = []
    hang = 'import fs from "node:fs";export default (pi:any)=>{pi.on("session_shutdown",async()=>{fs.appendFileSync(process.env.HOME+"/bye","x");await new Promise(r=>setTimeout(r,DELAY))})}'
    for sig in (signal.SIGTERM, signal.SIGHUP):
        for name, delay, more in (
            ("one", 0, []),
            ("one+eof", 0, [("eof",)]),
            ("two", 6000, [("sleep", 0.6), ("sig", sig)]),
        ):
            L = Lab(k, lambda b, i: text("a"), agentfiles={"extensions/s.ts": hang.replace("DELAY", str(delay))})
            c = rpc(L, [("send", {"id": "1", "type": "get_state"}), ("until", is_(id="1"), 15), ("sig", sig), *more])
            b = L.root / "bye"
            r.append((sig.name, name, c[0], "fast" if c[1] < 3 else "slow", b.read_text() if b.exists() else None))
            L.close()
    return r


@sc
def c119_repeat_print(k):
    r = []
    for mode in ("-p", "json"):
        L = Lab(
            k,
            lambda b, i: [({"content": "a"}, None), ("sleep", 9), ({}, "stop")],
            agentfiles={
                "extensions/s.ts": 'import fs from "node:fs";export default (pi:any)=>{pi.on("session_shutdown",async()=>{fs.appendFileSync(process.env.HOME+"/bye","x");await new Promise(r=>setTimeout(r,6000));fs.appendFileSync(process.env.HOME+"/bye","done")})}'
            },
        )
        T = []

        def w(p):
            t = time.time()
            while not L.requests and time.time() - t < 15:
                time.sleep(0.05)
            time.sleep(0.5)
            p.send_signal(signal.SIGTERM)
            time.sleep(0.8)
            T.append(time.time())
            p.send_signal(signal.SIGTERM)

        x = L.run(*(["-p"] if mode == "-p" else ["--mode", "json"]), "hi", wait=w)
        b = L.root / "bye"
        r.append((mode, x[0], "fast" if time.time() - T[0] < 2.5 else "slow", b.read_text() if b.exists() else None))
        L.close()
    return r


@sc
def c193_rpc_abort(k):
    L = Lab(
        k,
        lambda b, i: (
            [(tool("bash", {"command": "echo go; sleep 15"}), None), ({}, "tool_calls")] if i == 0 else text("b")
        ),
    )
    c = rpc(
        L,
        [
            ("send", {"id": "1", "type": "prompt", "message": "hi"}),
            ("until", is_(type="tool_execution_update"), 15),
            ("send", {"id": "2", "type": "abort"}),
            ("until", is_(type="agent_settled"), 15),
            ("send", {"id": "3", "type": "get_messages"}),
            ("until", is_(id="3"), 10),
            ("eof",),
        ],
    )
    m = [e for e in c[2] if e.get("id") == "3"]
    L.close()
    return [e for e in c[2] if e["type"] == "agent_settled"], (
        [(a["role"], a.get("stopReason"), short(a["content"], 140)) for a in m[0]["data"]["messages"]][1:]
        if m
        else None
    )


@sc
def w172_fork_in_memory(k):
    L = Lab(
        k,
        lambda b, i: (
            [(tool("bash", {"command": "echo go; sleep 8"}), None), ({}, "tool_calls")] if i == 1 else text("b")
        ),
    )
    uid = lambda got: [e for e in got if e.get("id") == "f"][0]["data"]["messages"][-1]["entryId"]
    c = rpc(
        L,
        [
            ("send", {"id": "0", "type": "prompt", "message": "one"}),
            ("until", is_(type="agent_settled"), 15),
            ("send", {"id": "f", "type": "get_fork_messages"}),
            ("until", is_(id="f"), 8),
            ("send", {"id": "1", "type": "prompt", "message": "two"}),
            ("until", is_(type="tool_execution_update"), 15),
            ("send", lambda g: {"id": "2", "type": "clone"}),
            ("until", is_(id="2"), 15),
            ("sleep", 1),
            ("send", {"id": "3", "type": "get_messages"}),
            ("until", is_(id="3"), 10),
            ("eof",),
        ],
        args=("--no-session",),
    )
    m = [e for e in c[2] if e.get("id") == "3"]
    L.close()
    return [e for e in c[2] if e.get("id") == "2"], (
        [(a["role"], a.get("stopReason"), short(a["content"], 90)) for a in m[0]["data"]["messages"]][1:]
        if m and m[0].get("data")
        else m
    )


@sc
def w221_compaction_usage(k):
    L = Lab(
        k, lambda b, i: text("word " * 60 if i < 3 else "SUMMARY"), settings={"compaction": {"keepRecentTokens": 20}}
    )
    st = []
    for n in range(3):
        st += [
            ("send", {"id": "p%d" % n, "type": "prompt", "message": "q%d " % n + "x " * 100}),
            ("until", (lambda n: (lambda e, c=[0]: False))(n), 0),
            ("sleep", 1.5),
        ]
    c = rpc(
        L,
        st
        + [
            ("send", {"id": "a", "type": "get_session_stats"}),
            ("until", is_(id="a"), 8),
            ("send", {"id": "c", "type": "compact"}),
            ("until", is_(id="c"), 15),
            ("send", {"id": "b", "type": "get_session_stats"}),
            ("until", is_(id="b"), 8),
            ("eof",),
        ],
    )
    g = lambda i: [e.get("data") for e in c[2] if e.get("id") == i]
    e = [json.loads(l) for s in L.sessions() for l in s.read_text().splitlines()]
    L.close()
    return [(x and x[0] and (x[0].get("tokens"), x[0].get("cost"))) for x in (g("a"), g("b"))], [
        {a: b for a, b in x.items() if a in ("type", "usage", "tokensBefore")} for x in e if x["type"] == "compaction"
    ]


@sc
def w272_module_cache(k):
    L = Lab(
        k,
        lambda b, i: text("a"),
        agentfiles={
            "extensions/s.ts": 'import fs from "node:fs";const put=(s:string)=>fs.appendFileSync(process.env.HOME+"/n",s);put("M");export default (pi:any)=>{put("F")}'
        },
    )
    c = rpc(
        L,
        [
            ("send", {"id": "1", "type": "get_state"}),
            ("until", is_(id="1"), 15),
            ("send", {"id": "2", "type": "new_session"}),
            ("until", is_(id="2"), 15),
            ("send", {"id": "3", "type": "new_session"}),
            ("until", is_(id="3"), 15),
            ("eof",),
        ],
    )
    t = (L.root / "n").read_text()
    L.close()
    return t


@sc
def c231_c232_w193_messages(k):
    ext = 'export default (pi:any)=>{pi.registerCommand("add",{description:"x",handler:async()=>{pi.sendMessage({customType:"c",content:"CUSTOMTEXT",display:false,details:{secret:"DETAIL"}})}})}'
    L = Lab(
        k,
        lambda b, i: text("SUMMARYTEXT" if "ummar" in json.dumps(b["messages"][-1]) else "word " * 60),
        settings={"compaction": {"keepRecentTokens": 20}},
        agentfiles={"extensions/s.ts": ext},
    )
    c = rpc(
        L,
        [
            ("send", {"id": "0", "type": "prompt", "message": "/add"}),
            ("until", is_(id="0"), 15),
            ("sleep", 0.5),
            ("send", {"id": "1", "type": "prompt", "message": "one"}),
            ("until", is_(type="agent_settled"), 15),
            ("sleep", 0.5),
            ("send", {"id": "2", "type": "prompt", "message": "two"}),
            ("sleep", 1.5),
            ("send", {"id": "c", "type": "compact"}),
            ("until", is_(id="c"), 15),
            ("send", {"id": "m", "type": "get_messages"}),
            ("until", is_(id="m"), 8),
            ("send", {"id": "3", "type": "prompt", "message": "three"}),
            ("sleep", 1.5),
            ("eof",),
        ],
    )
    m = [e for e in c[2] if e.get("id") == "m"]
    r0 = [(a["role"], short(a["content"], 120)) for a in L.requests[0]["messages"]][1:]
    rl = [(a["role"], short(a["content"], 160)) for a in L.requests[-1]["messages"]][1:]
    d = "DETAIL" in json.dumps(L.requests)
    L.close()
    return (
        r0,
        d,
        (
            [
                {a: short(b, 80) for a, b in x.items() if a not in ("timestamp", "sections", "toolsAdded", "usage")}
                for x in m[0]["data"]["messages"]
            ][1:3]
            if m
            else None
        ),
        rl,
    )


@sc
def w185_sections(k):
    ext = 'export default (pi:any)=>{let n=0;pi.on("before_agent_start",(e:any)=>{n++;return n===1?undefined:undefined});pi.registerCommand("fewer",{description:"x",handler:async()=>{pi.setActiveTools(["read"])}})}'
    L = Lab(k, lambda b, i: text("a"), agentfiles={"extensions/s.ts": ext})
    c = rpc(
        L,
        [
            ("send", {"id": "1", "type": "prompt", "message": "one"}),
            ("until", is_(type="agent_settled"), 15),
            ("send", {"id": "2", "type": "prompt", "message": "/fewer"}),
            ("until", is_(id="2"), 15),
            ("sleep", 0.5),
            ("send", {"id": "3", "type": "prompt", "message": "two"}),
            ("sleep", 2),
            ("eof",),
        ],
    )
    e = [json.loads(l) for s in L.sessions() for l in s.read_text().splitlines()]
    n = [sorted(t["function"]["name"] for t in r.get("tools", [])) for r in L.requests]
    L.close()
    return [
        {
            a: (
                sorted(b)
                if a == "sections"
                else [t if isinstance(t, str) else t["name"] for t in b] if a.startswith("tools") else short(b, 60)
            )
            for a, b in x["message"].items()
            if a != "timestamp"
        }
        for x in e
        if x["type"] == "message" and x["message"]["role"] == "system"
    ], n


# ---- in a terminal: tmux is the screen
import shlex

CH = []


def ch(f):
    CH.append(f)
    return f


class Chat:
    n = 0

    def __init__(s, L, *args, w=100, h=40, sleep=3):
        Chat.n += 1
        s.L = L
        s.name = "a%d_%d" % (os.getpid(), Chat.n)
        s.sock = "audit%d" % os.getpid()
        env = " ".join(f"{a}={shlex.quote(b)}" for a, b in L.env.items())
        cmd = (
            f"cd {shlex.quote(str(L.cwd))} && env -i {env} {shlex.quote(L.bin)} --model fx/m "
            + " ".join(map(shlex.quote, args))
            + "; echo EXIT=$?; sleep 60"
        )
        s.t("new-session", "-d", "-s", s.name, "-x", str(w), "-y", str(h), cmd)
        s.until(lambda x: "fx/m" in x or "m" in x and len(x.strip()) > 40, 12)
        time.sleep(sleep)

    def t(s, *a):
        return subprocess.run(["tmux", "-L", s.sock, "-f", "/dev/null", *a], capture_output=True, text=True).stdout

    def key(s, *k, wait=0.5):
        for x in k:
            s.t("send-keys", "-t", s.name, x)
            time.sleep(0.12)
        time.sleep(wait)

    def type(s, x, enter=True, wait=1.2):
        s.t("send-keys", "-t", s.name, "-l", x)
        time.sleep(0.4)
        if enter:
            s.key("Enter", wait=0)
        time.sleep(wait)

    def see(s, ansi=False):
        return "\n".join(
            l.rstrip() for l in s.t("capture-pane", "-p", *(["-e"] if ansi else []), "-t", s.name).split("\n")
        ).strip("\n")

    def until(s, f, secs=10):
        t = time.time()
        while time.time() - t < secs:
            x = s.see()
            if f(x):
                return x
            time.sleep(0.1)
        return s.see()

    def pid(s):
        p = s.t("display-message", "-p", "-t", s.name, "#{pane_pid}").strip()
        return p

    def end(s):
        s.t("kill-session", "-t", s.name)


def squeeze(x):
    return re.sub(r"\n{2,}", "\n", x)


def one(k, reply, **kw):
    return Lab(k, reply, **kw)


@ch
def c8_start(k):
    L = one(k, lambda b, i: text("Hello there"))
    c = Chat(L)
    a = c.see()
    c.type("hi", wait=2)
    b = c.see()
    c.end()
    L.close()
    return [a, b]


@ch
def t237_files(k):
    L = one(
        k,
        lambda b, i: text("ok"),
        files={
            "src/deep/inner.txt": "x",
            "src/app.ts": "x",
            "we(ird).txt": "x",
            ".hidden.cfg": "x",
            ".git/config": "x",
            "zsrc.txt": "x",
        },
    )
    (L.root / "out").mkdir()
    (L.root / "out/linked.txt").write_text("x")
    (L.cwd / "link").symlink_to(L.root / "out")
    r = []
    c = Chat(L)
    for q in ("@", "@src", "@we(", "@hidden", "@linked", "@config", "@inner"):
        c.type(q, enter=False, wait=1.3)
        r.append((q, squeeze(c.see())[-900:]))
        c.key("Escape", wait=0.3)
        c.key("C-u", wait=0.3)
        if k == "serum" and "EXIT=" in c.see():
            c = Chat(L)
    c.type("@sr", enter=False, wait=1.2)
    c.key("Tab", wait=1.2)
    r.append(("@sr Tab", squeeze(c.see())[-700:]))
    c.key("Tab", wait=1)
    r.append(("again Tab", squeeze(c.see())[-700:]))
    c.key("C-u")
    c.type("see ./sr", enter=False, wait=0.5)
    c.key("Tab", wait=1)
    r.append(("./sr Tab", squeeze(c.see())[-500:]))
    c.end()
    L.close()
    return r


@ch
def c14_expand(k):
    L = one(
        k, lambda b, i: [(tool("bash", {"command": "seq 1 60"}), None), ({}, "tool_calls")] if i == 0 else text("DONE")
    )
    c = Chat(L, h=60)
    c.type("hi", wait=3)
    a = c.see()
    c.key("C-o", wait=1)
    b = c.see()
    c.key("C-o", wait=1)
    d = c.see()
    c.end()
    L.close()
    return [a, b, a == d]


@ch
def t285_bash_live(k):
    L = one(
        k,
        lambda b, i: (
            [(tool("bash", {"command": "for i in 1 2 3 4; do echo tick$i; sleep 1; done"}), None), ({}, "tool_calls")]
            if i == 0
            else text("DONE")
        ),
    )
    c = Chat(L)
    c.type("hi", wait=2.3)
    a = c.see()
    time.sleep(4)
    b = c.see()
    c.end()
    L.close()
    return [a, b]


@ch
def t268_ansi(k):
    L = one(
        k,
        lambda b, i: (
            [
                (
                    tool(
                        "bash",
                        {"command": "printf 'A\\033[3'; sleep 0.4; printf '1mRED\\033]0;ttl\\007\\033[0mB\\033[2J\\n'"},
                    ),
                    None,
                ),
                ({}, "tool_calls"),
            ]
            if i == 0
            else text("DONE")
        ),
    )
    c = Chat(L)
    c.type("hi", wait=3)
    a = squeeze(c.see())
    m = last(L.requests[-1])
    c.end()
    L.close()
    return [a, repr(m)]


@ch
def t287_edit(k):
    L = one(
        k,
        lambda b, i: (
            [
                (tool("edit", {"path": "a.txt", "edits": [{"oldText": "two words", "newText": "two birds"}]}), None),
                ("sleep", 2),
                ({}, "tool_calls"),
            ]
            if i == 0
            else text("DONE")
        ),
        files={"a.txt": "one\ntwo words\nthree\n"},
    )
    c = Chat(L)
    c.type("hi", wait=1.3)
    a = squeeze(c.see())
    time.sleep(3)
    b = squeeze(c.see(True))
    c.end()
    L.close()
    return [a, b]


REND = """import {Text} from "@earendil-works/pi-tui"; export default (pi:any)=>{
 const t=(name:string,more:any)=>pi.registerTool({name,label:name,description:"d",parameters:{type:"object",properties:{}},async execute(){return {content:[{type:"text",text:"RESULT-"+name}],details:{}}},...more});
 t("bad",{renderCall(){throw new Error("no")},renderResult(){throw new Error("no")}}); t("plain",{}); t("own",{renderCall:()=>new Text("OWNCALL",0,0),renderResult:()=>new Text("OWNRESULT",0,0)});
 pi.registerToolRenderer?.((n:any,next:any)=>{const name=typeof n==="string"?n:n?.name??n?.toolName;return name==="plain"?{renderCall:()=>new Text("RESOLVED1",0,0)}:next?.()});
 pi.registerMessageRenderer("c",(m:any)=>new Text("MSGDRAWN "+m.content,0,0)); pi.registerEntryRenderer?.("e",(e:any)=>new Text("ENTRYDRAWN "+JSON.stringify(e.data),0,0));
 pi.registerCommand("say",{description:"x",handler:async()=>{pi.sendMessage({customType:"c",content:"HEY",display:true});pi.sendMessage({customType:"plainone",content:"PLAINMSG",display:true});pi.sendMessage({customType:"c",content:"INVISIBLE",display:false});pi.appendEntry("e",{v:1})}})}"""


@ch
def w351_renderers(k):
    def r(b, i):
        return (
            [
                (tool("bad", {}, "x1", 0), None),
                (tool("plain", {}, "x2", 1), None),
                (tool("own", {}, "x3", 2), None),
                ({}, "tool_calls"),
            ]
            if b["messages"][-1]["role"] == "user"
            else text("DONE")
        )

    L = one(k, r, agentfiles={"extensions/s.ts": REND})
    c = Chat(L, h=60)
    c.type("hi", wait=3)
    a = squeeze(c.see())
    c.type("/say", wait=2)
    b = squeeze(c.see())
    c.end()
    L.close()
    return [a, b]


@ch
def w167_tree(k):
    L = one(k, lambda b, i: text("ANSWER%d" % i))
    c = Chat(L)
    c.type("first question", wait=2)
    c.type("second question", wait=2)
    c.type("/tree", wait=1.5)
    a = squeeze(c.see())
    c.key("Up", wait=0.4)
    b = squeeze(c.see())
    c.key("Enter", wait=1.2)
    d = squeeze(c.see())
    c.key("Enter", wait=1.5)
    e = squeeze(c.see())
    c.end()
    L.close()
    return [a, b, d, e]


@ch
def w178_tree_cancel(k):
    def r(b, i):
        return [("sleep", 6), ({"content": "SUMM"}, None), ({}, "stop")] if i >= 2 else text("ANSWER%d" % i)

    L = one(k, r)
    c = Chat(L)
    c.type("first question", wait=2)
    c.type("second question", wait=2)
    n0 = next(iter(L.sessions())).read_text().count("\n")
    c.type("/tree", wait=1.5)
    c.key("Up", "Up", "Up", wait=0.4)
    a = squeeze(c.see())
    c.key("Enter", wait=1)
    c.key("Down", "Enter", wait=1.5)
    b = squeeze(c.see())
    c.key("Escape", wait=1.5)
    d = squeeze(c.see())
    c.key("Escape", wait=1)
    e = squeeze(c.see())
    f = L.sessions()[0].read_text().count("\n")
    c.end()
    L.close()
    return [a, b, d, e, len(L.requests), n0, f]


@ch
def w219_compact_cancel(k):
    def r(b, i):
        return [("sleep", 6), ({"content": "SUMM"}, None), ({}, "stop")] if i == 2 else text("word " * 80)

    L = one(k, r, settings={"compaction": {"keepRecentTokens": 20}})
    c = Chat(L)
    c.type("first " * 30, wait=2)
    c.type("second " * 30, wait=2)
    c.type("/compact", wait=1.5)
    a = squeeze(c.see())[-900:]
    c.key("Escape", wait=1.5)
    b = squeeze(c.see())[-900:]
    c.type("third", wait=2.5)
    d = squeeze(c.see())[-500:]
    t = [json.loads(l)["type"] for l in L.sessions()[0].read_text().splitlines()]
    c.end()
    L.close()
    return [a, b, d, t]


@ch
def w219_auto_cancel(k):
    def r(b, i):
        return [("sleep", 6), ({"content": "SUMM"}, None), ({}, "stop")] if i == 1 else text("word " * 80)

    L = one(k, r, settings={"compaction": {"keepRecentTokens": 20, "reserveTokens": 127950}})
    c = Chat(L)
    c.type("first " * 30, wait=3)
    a = squeeze(c.see())[-900:]
    c.key("Escape", wait=1.5)
    b = squeeze(c.see())[-900:]
    t = [json.loads(l)["type"] for l in L.sessions()[0].read_text().splitlines()]
    n = len(L.requests)
    c.end()
    L.close()
    return [a, b, t, n]


@ch
def w234_w245_slash(k):
    af = {
        "skills/su/SKILL.md": "---\nname: su\ndescription: SKILLDESC\n---\nSKILLBODY",
        "prompts/rev.md": "---\ndescription: Look\nargument-hint: <file>\n---\nRev $1",
        "extensions/s.ts": 'export default (pi:any)=>{pi.on("session_start",()=>{pi.registerCommand("zlate",{description:"LATE",handler:async()=>{pi.registerCommand("zlater",{description:"LATER",handler:async()=>{}})}})})}',
    }
    r = []
    for st in (None, {"enableSkillCommands": False}):
        L = one(k, lambda b, i: text("ok"), agentfiles=af, settings=st)
        c = Chat(L)
        for q in ("/su", "/rev", "/zlat"):
            c.type(q, enter=False, wait=1)
            r.append((st, q, squeeze(c.see())[-500:]))
            c.key("C-u", wait=0.3)
        if st:
            c.type("/skill:su now", wait=2)
            r.append(("sent", last(L.requests[-1])[:200] if L.requests else squeeze(c.see())[-400:]))
        else:
            c.type("/zlate", wait=1.2)
            c.type("/zlat", enter=False, wait=1)
            r.append(("after", squeeze(c.see())[-500:]))
        c.end()
        L.close()
    return r


@ch
def t304_branch(k):
    L = one(k, lambda b, i: text("ok"))
    g = lambda *a: subprocess.run(
        ["git", "-c", "user.name=a", "-c", "user.email=a@b", *a], cwd=L.cwd, capture_output=True
    )
    g("init", "-q", "-b", "trunk")
    g("commit", "-q", "--allow-empty", "-m", "x")
    c = Chat(L)
    a = squeeze(c.see())[-260:]
    g("checkout", "-q", "-b", "newbranch")
    time.sleep(4)
    b = squeeze(c.see())[-260:]
    c.end()
    g("worktree", "add", "-q", "../wt", "-b", "wtb")
    L.cwd = L.root / "wt"
    c = Chat(L)
    d = squeeze(c.see())[-260:]
    g2 = subprocess.run(["git", "checkout", "-q", "-b", "wt2"], cwd=L.cwd)
    time.sleep(4)
    e = squeeze(c.see())[-260:]
    c.end()
    L.close()
    return [a, b, d, e]


@ch
def t307_notes(k):
    L = one(k, lambda b, i: text("ok"))
    c = Chat(L)
    c.key("BTab", "BTab", "BTab", wait=1)
    a = squeeze(c.see())
    c.end()
    L.close()
    return [a]


@ch
def w400_dialogs(k):
    ext = 'import fs from "node:fs";export default (pi:any)=>{const put=(s:any)=>fs.appendFileSync(process.env.HOME+"/d",JSON.stringify(s)+"\\n");pi.registerCommand("ask",{description:"x",handler:async(_:any,c:any)=>{const ac=new AbortController();const a=c.ui.select("FIRSTQ",["a1","a2"]);const b=c.ui.select("SECONDQ",["b1","b2"],{signal:ac.signal});const d=c.ui.input("THIRDQ");setTimeout(()=>{},1);globalThis.setTimeout(()=>ac.abort(),2500);put(await Promise.all([a.then((v:any)=>{put(["a",v]);return v??null}),b.then((v:any)=>{put(["b",v??null]);return v??null}),d.then((v:any)=>{put(["d",v]);return v??null})]))}})}'
    L = one(k, lambda b, i: text("ok"), agentfiles={"extensions/s.ts": ext})
    c = Chat(L)
    c.type("/ask", wait=1)
    a = squeeze(c.see())[-500:]
    c.type("xyz", wait=0.6)
    b = squeeze(c.see())[-500:]
    time.sleep(2.5)
    d = squeeze(c.see())[-500:]
    c.key("Enter", wait=1.5)
    f = L.root / "d"
    r = f.read_text() if f.exists() else None
    c.end()
    L.close()
    return [a, b, d, r]


@ch
def t263_resize(k):
    L = one(k, lambda b, i: text("\n\n".join("paragraph %d " % n + "lorem ipsum dolor " * 6 for n in range(6))))
    c = Chat(L)
    c.type("hi", wait=2.5)
    a = c.see()
    c.t("resize-window", "-t", c.name, "-x", "60", "-y", "30")
    time.sleep(1.5)
    b = c.see()
    c.t("resize-window", "-t", c.name, "-x", "100", "-y", "40")
    time.sleep(1.5)
    d = c.see()
    c.end()
    L.close()
    return [a == d, b, d]


@ch
def t262_shrink(k):
    L = one(k, lambda b, i: text("ok"))
    c = Chat(L)
    a = c.see()
    c.type("/", enter=False, wait=1)
    b = c.see()
    c.key("BSpace", wait=1)
    d = c.see()
    c.end()
    L.close()
    return [a == d, a != b, d if a != d else ""]


@ch
def t253_login(k):
    L = one(k, lambda b, i: text("ok"))
    (L.agent / "auth.json").write_text(json.dumps({"groq": {"type": "api_key", "key": "x"}}))
    L.env["MISTRAL_API_KEY"] = "zz"
    c = Chat(L)
    c.type("/login", wait=1.5)
    a = squeeze(c.see())
    c.key("Down", "Enter", wait=1.5)
    b = squeeze(c.see())
    c.end()
    c = Chat(L)
    c.type("/login mis", enter=False, wait=1)
    d = squeeze(c.see())[-400:]
    c.key("C-u")
    c.type("/model fx", enter=False, wait=1)
    e = squeeze(c.see())[-400:]
    c.key("C-u")
    c.type("/model m fx", enter=False, wait=1)
    f = squeeze(c.see())[-400:]
    c.end()
    L.close()
    return [a, b, d, e, f]


@ch
def w143_order(k):
    L = one(k, lambda b, i: text("ok"))
    L.run("-p", "OLDER talk")
    time.sleep(1.2)
    L.run("-p", "NEWER talk")
    old = [p for p in L.sessions() if "OLDER" in p.read_text()][0]
    os.utime(old, (time.time() + 500,) * 2)
    c = Chat(L)
    c.type("/resume", wait=1.5)
    a = squeeze(c.see())
    c.key("Enter", wait=1.5)
    b = squeeze(c.see())
    c.end()
    L.close()
    return [a, b]


@ch
def c119_chat_signal(k):
    r = []
    for sig in ("TERM", "HUP"):
        L = one(
            k,
            lambda b, i: [(tool("bash", {"command": "echo go; sleep 20"}), None), ({}, "tool_calls")],
            agentfiles={
                "extensions/s.ts": 'import fs from "node:fs";export default (pi:any)=>{pi.on("session_shutdown",(e:any)=>fs.appendFileSync(process.env.HOME+"/bye",JSON.stringify(e)))}'
            },
        )
        c = Chat(L)
        c.type("hi", wait=2.5)
        kids = subprocess.run(["pgrep", "-P", c.pid()], capture_output=True, text=True).stdout.split()
        target = None
        for p in kids:
            target = p
        subprocess.run(["kill", "-" + sig, target or c.pid()])
        time.sleep(3)
        b = L.root / "bye"
        e = [json.loads(l) for l in L.sessions()[0].read_text().splitlines()] if L.sessions() else []
        r.append(
            (
                sig,
                b.read_text() if b.exists() else None,
                re.findall(r"EXIT=\d+", c.see()),
                [(x["message"]["role"], x["message"].get("stopReason")) for x in e if x["type"] == "message"],
            )
        )
        c.end()
        L.close()
    return r


@ch
def w91_abort(k):
    L = one(
        k,
        lambda b, i: (
            [(tool("bash", {"command": "echo go; sleep 20"}), None), ({}, "tool_calls")] if i == 0 else text("AFTER")
        ),
    )
    c = Chat(L)
    c.type("hi", wait=2.5)
    c.key("Escape", wait=1.5)
    a = squeeze(c.see())
    c.type("more", wait=2)
    b = squeeze(c.see())
    e = [json.loads(l) for l in L.sessions()[0].read_text().splitlines()]
    c.end()
    L.close()
    return [
        a,
        b,
        [
            (x["message"]["role"], x["message"].get("stopReason"), short(x["message"]["content"], 70))
            for x in e
            if x["type"] == "message"
        ][1:],
    ]


@ch
def w326_chat_shutdown(k):
    """An extension ends the chat, from a command and while the last answer comes. What came last stays on the screen."""
    r = []
    for mode in ("fullscreen", "regular"):
        for said in ("hi", "/bye"):
            L = one(
                k,
                lambda b, i: text("ANSWER"),
                settings={"tuiMode": mode, "quietStartup": True},
                agentfiles={
                    "extensions/s.ts": 'export default (pi:any)=>{pi.registerCommand("bye",{handler:async(_:any,ctx:any)=>{ctx.ui.notify("LAST WORD");ctx.shutdown()}});pi.on("turn_start",(_:any,ctx:any)=>ctx.shutdown())}'
                },
            )
            c = Chat(L)
            c.type(said, wait=3)
            s = c.see()
            r.append((mode, said, s.count("ANSWER"), s.count("LAST WORD"), re.findall(r"EXIT=\d+", s)))
            c.end()
            L.close()
    return r


@ch
def c119_chat_repeat(k):
    r = []
    for sig in ("TERM", "HUP"):
        L = one(
            k,
            lambda b, i: text("ok"),
            agentfiles={
                "extensions/s.ts": 'import fs from "node:fs";export default (pi:any)=>{pi.on("session_shutdown",async()=>{fs.appendFileSync(process.env.HOME+"/bye","x");await new Promise(r=>setTimeout(r,9000));fs.appendFileSync(process.env.HOME+"/bye","done")})}'
            },
        )
        c = Chat(L)
        kids = subprocess.run(["pgrep", "-P", c.pid()], capture_output=True, text=True).stdout.split()
        target = kids[-1]
        subprocess.run(["kill", "-" + sig, target])
        time.sleep(0.7)
        up = "EXIT=" not in c.see()
        subprocess.run(["kill", "-" + sig, target])
        time.sleep(0.6)
        b = L.root / "bye"
        r.append((sig, up, "EXIT=" in c.see(), b.read_text() if b.exists() else None))
        c.end()
        L.close()
    return r


@ch
def w379_drawing(k):
    r = []
    for over in (False, True):
        L = one(
            k,
            lambda b, i: (
                [(tool("read", {"path": "a.txt", "offset": 2, "limit": 1}), None), ({}, "tool_calls")]
                if i == 0
                else text("DONE")
            ),
            files={"a.txt": "1\n2\n3\n"},
            agentfiles=(
                {
                    "extensions/s.ts": 'export default (pi:any)=>{pi.registerTool({name:"read",label:"r",description:"MINE",parameters:{type:"object",properties:{path:{type:"string"}}},async execute(){return {content:[{type:"text",text:"2"}],details:{}}}})}'
                }
                if over
                else {}
            ),
        )
        c = Chat(L)
        c.type("hi", wait=2.5)
        r.append([l for l in c.see().split("\n") if "a.txt" in l])
        c.end()
        L.close()
    return r


def ok_or(b, i, first):
    """The model's first answer calls a tool, its next one ends the run."""
    return [(tool(*first), None), ({}, "tool_calls")] if i == 0 else text("DONE")


@sc
def c123_stdout(k):
    r = []
    words = "0123456789" * 40000
    for name in ("slow", "never"):
        L = Lab(k, lambda b, i: text(words))
        p = subprocess.Popen(
            [L.bin, "--model", "fx/m", "-p", "hi"],
            cwd=L.cwd,
            env=L.env,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
        )
        t = time.time()
        while not L.requests and time.time() - t < 20:
            time.sleep(0.05)
        time.sleep(0.6 if name == "slow" else 0)
        if name == "slow":
            o = p.stdout.read()
            r.append((name, p.wait(20), len(o), o.decode().strip() == words))
        else:
            try:
                r.append((name, p.wait(15)))
            except subprocess.TimeoutExpired:
                p.kill()
                r.append((name, "still there after 15 s"))
        L.close()
    return r


@sc
def c123_stalled_terminal(k):
    """Measure interactive exit timing and cursor-show output under three PTY read schedules."""
    import errno, fcntl, pty, select, struct, termios

    r = []
    ways = {"Ctrl+D": ((), b"\x04"), "SIGTERM": ((), None), "picker, Esc": (("-r",), b"\x1b")}
    schedules = {"continuous reads": 0, "0.5 s read pause": 0.5, "12 s read pause": 12}
    for way, (args, key) in ways.items():
        for name, delay in schedules.items():
            answer = "C123 fixture response"
            L = Lab(k, lambda b, i: text(answer + " word" * 400), settings={"quietStartup": True})
            pid, here, reaped = 0, None, False
            try:
                if args:
                    for i in range(3):
                        if L.run("-p", f"saved {i}")[0] != 0:
                            raise RuntimeError("Could not create a session for the picker")
                pid, here = pty.fork()
                if pid == 0:
                    try:
                        os.chdir(L.cwd)
                        os.execve(L.bin, [L.bin, *(args or ("--model", "fx/m"))], L.env)
                    finally:
                        os._exit(127)

                def size(rows, cols):
                    fcntl.ioctl(here, termios.TIOCSWINSZ, struct.pack("HHHH", rows, cols, 0, 0))

                def read(seconds):
                    chunks = bytearray()
                    deadline = time.monotonic() + seconds
                    while (remaining := deadline - time.monotonic()) > 0:
                        if not select.select([here], [], [], remaining)[0]:
                            break
                        try:
                            chunk = os.read(here, 65536)
                        except OSError as exc:
                            if exc.errno != errno.EIO:  # The PTY slave closed.
                                raise
                            break
                        if not chunk:
                            break
                        chunks.extend(chunk)
                    return chunks

                size(50, 160)
                ready = read(5)
                if args:
                    if b"saved 0" not in ready:
                        raise RuntimeError("Session picker did not display the saved sessions")
                else:
                    os.write(here, b"go\r")
                    if answer.encode() not in read(3):
                        raise RuntimeError("Chat did not display the fixture response")

                # Request redraws while reads are paused to put pressure on the PTY.
                for at in range(60 if delay else 0):
                    size(50 + at % 2, 160 - at % 7)
                    time.sleep(0.05)

                tail = bytearray()
                first_read = None
                started = time.monotonic()
                if key is None:
                    os.kill(pid, signal.SIGTERM)
                else:
                    os.write(here, key)

                while True:
                    # Observe exit before starting or resuming reads.
                    done, status = os.waitpid(pid, os.WNOHANG)
                    elapsed = time.monotonic() - started
                    if done:
                        reaped = True
                        outcome = "exited before reads" if first_read is None else "exited after reads started"
                        exit_code = os.waitstatus_to_exitcode(status)
                        tail.extend(read(0.5))
                        break
                    if elapsed >= 24:
                        outcome = "timed out and killed"
                        exit_code = None
                        break
                    if elapsed >= delay:
                        if first_read is None:
                            first_read = round(elapsed, 2)
                        tail.extend(read(0.05))
                    else:
                        time.sleep(min(0.02, delay - elapsed))

                r.append(
                    {
                        "way": way,
                        "terminal": name,
                        "outcome": outcome,
                        "observed after seconds": round(elapsed, 2),
                        "first read after seconds": first_read,
                        "exit code": exit_code,
                        "cursor-show sequence observed": b"\x1b[?25h" in tail,
                    }
                )
            finally:
                if pid and not reaped:
                    os.kill(pid, signal.SIGKILL)
                    os.waitpid(pid, 0)
                if here is not None:
                    os.close(here)
                L.close()
    return r


@sc
def c140_unsaved_output(k):
    L = Lab(k, lambda b, i: ok_or(b, i, ("bash", {"command": "seq 1 30000"})))
    L.run("-p", "hi", env={"TMPDIR": str(L.agent / "models.json")})
    m = last(L.requests[-1])
    L.close()
    return len(m), m[-260:]


@sc
def c226_fields(k):
    def said(L):
        rows = [json.loads(l) for f in L.sessions() for l in f.read_text().splitlines()]
        return [
            [
                m.get("stopReason"),
                m.get("errorMessage"),
                sorted(m),
                sorted(m["usage"]),
                m["api"],
                m["provider"],
                m["model"],
            ]
            for m in (e.get("message") or {} for e in rows)
            if m.get("role") == "assistant"
        ]

    r = []
    for reply in (
        lambda b, i: ok_or(b, i, ("bash", {"command": "echo hi"})),
        lambda b, i: [({"content": "cut"}, None), ({}, "length")],
        lambda b, i: ("status", 400, "nope"),
    ):
        L = Lab(k, reply)
        L.run("-p", "hi")
        r.append(said(L))
        L.close()
    L = Lab(k, lambda b, i: [({"content": "half"}, None), ("sleep", 8), ({}, "stop")])
    rpc(
        L,
        [
            ("send", {"id": "1", "type": "prompt", "message": "hi"}),
            ("until", is_(type="message_update"), 10),
            ("sleep", 0.5),
            ("send", {"id": "2", "type": "abort"}),
            ("until", is_(id="2"), 10),
            ("eof",),
        ],
    )
    r.append(said(L))
    L.close()
    return r


@sc
def c325_schema(k):
    at = "https://pi.dev/schemas/%s.schema.json"
    theme = json.loads(next(Path(PI).resolve().parents[1].rglob("theme/dark.json")).read_text())
    L = Lab(
        k,
        lambda b, i: text("F"),
        settings={"$schema": at % "settings", "quietStartup": False, "theme": "mine"},
        models=lambda m: m.update({"$schema": at % "models"}),
        agentfiles={
            "keybindings.json": json.dumps({"$schema": at % "keybindings", "app.exit": "ctrl+x"}),
            "mcp.json": json.dumps({"$schema": at % "mcp", "mcpServers": {}}),
            "themes/mine.json": json.dumps({**theme, "$schema": at % "theme", "name": "mine"}),
        },
    )
    print_ = L.run("-p", "hi")
    c = Chat(L)
    seen = c.see()
    c.key("C-x", wait=1.5)
    left = "EXIT=0" in c.see()
    c.end()
    L.close()
    return (
        print_,
        [l for l in seen.split("\n") if re.search(r"schema|warn|error|invalid|unknown|could not", l, re.I)],
        left,
    )


@sc
def c414_values(k):
    def models(m):
        p = m["providers"]["fx"]
        p["apiKey"] = "!echo x >> $HOME/key; echo the-key"
        p["headers"] = {
            "X-Literal": "UPPER_CASE",
            "X-Env": "$SOME_VALUE",
            "X-Inside": "a-${SOME_VALUE}-b",
            "X-Command": "!echo x >> $HOME/header; echo said",
            "X-Escaped": "$$SOME_VALUE",
        }

    L = Lab(k, lambda b, i: text("F"), models=models)
    steps = []
    for n in ("1", "2", "3"):
        steps += [("send", {"id": n, "type": "prompt", "message": "hi"}), ("sleep", 3)]
    rpc(L, steps + [("eof",)], env={"SOME_VALUE": "value", "UPPER_CASE": "WRONG"})
    r = [
        {
            a: b
            for a, b in q["_headers"].items()
            if a.lower().startswith("x-") and "stainless" not in a.lower() or a.lower() == "authorization"
        }
        for q in L.requests
    ]
    ran = {n: len((L.root / n).read_text().split()) if (L.root / n).exists() else 0 for n in ("key", "header")}
    L.close()
    return [{a.lower(): b for a, b in sorted(x.items())} for x in r], ran


@sc
def c423_env(k):
    L = Lab(
        k, lambda b, i: ok_or(b, i, ("bash", {"command": "env | grep -E '^(AI_AGENT|[A-Z]+_CODING_AGENT)=' | sort"}))
    )
    L.run("-p", "hi")
    m = last(L.requests[-1])
    L.close()
    return m


@sc
def c448_no_sandbox(k):
    L = Lab(k, lambda b, i: ok_or(b, i, ("write", {"path": "../outside.txt", "content": "x"})))
    a = L.run("-p", "hi")
    r = [a, (L.root / "outside.txt").exists()]
    L.close()
    L = Lab(k, lambda b, i: ok_or(b, i, ("bash", {"command": "touch ~/there; ls ~/there; kill -0 $PPID && echo sees"})))
    L.run("-p", "hi")
    r += [(L.root / "there").exists(), last(L.requests[-1])]
    L.close()
    return r


@sc
def c481_shell(k):
    L = Lab(k, lambda b, i: ok_or(b, i, ("bash", {"command": "echo $BASH; shopt -s extglob && echo has shopt"})))
    L.run("-p", "hi")
    m = last(L.requests[-1])
    L.close()
    return m


@sc
def c486_own_bash(k):
    ext = 'export default (pi:any)=>{pi.registerTool({name:"bash",label:"b",description:"MINE",parameters:{type:"object",properties:{command:{type:"string"}}},async execute(_:string,a:any){return {content:[{type:"text",text:"got "+a.command}],details:{}}}})}'
    r = []
    for own in (False, True):
        L = Lab(
            k,
            lambda b, i: ok_or(b, i, ("bash", {"command": "echo $PRE"})),
            settings={"shellCommandPrefix": "PRE=prefixed"},
            agentfiles={"extensions/s.ts": ext} if own else {},
        )
        L.run("-p", "hi")
        r.append(last(L.requests[-1]))
        L.close()
    return r


@sc
def m106_azure(k):
    r = []
    for env in ({}, {"AZURE_OPENAI_BASE_URL": "/env"}):

        def models(m):
            m["providers"]["azure"] = {
                "baseUrl": m["providers"]["fx"]["baseUrl"].replace("/v1", "/file"),
                "apiKey": "k",
                "models": [{"id": "foundry-only", "api": "azure-openai-responses"}],
            }

        L = Lab(k, lambda b, i: ("status", 400, "seen"), models=models)
        base = f"http://127.0.0.1:{L.server.server_port}"
        a = L.run("--model", "azure/foundry-only", "-p", "hi", env={a: base + b for a, b in env.items()}, model=False)
        r.append((a, [(q["_path"], q.get("model")) for q in L.requests]))
        L.close()
    return r


@sc
def m116_gateway(k):
    r = []
    for headers in ({}, {"Authorization": "Bearer upstream"}):

        def models(m):
            m["providers"]["cloudflare-ai-gateway"] = {
                "baseUrl": m["providers"]["fx"]["baseUrl"],
                "headers": headers,
                "models": [{"id": "mine", "api": "openai-completions"}],
            }

        L = Lab(k, lambda b, i: text("F"), models=models)
        a = L.run(
            "--model",
            "cloudflare-ai-gateway/mine",
            "-p",
            "hi",
            model=False,
            env={"CLOUDFLARE_API_KEY": "gatekey", "CLOUDFLARE_ACCOUNT_ID": "acc", "CLOUDFLARE_GATEWAY_ID": "gate"},
        )
        r.append((a, [{a.lower(): b for a, b in q["_headers"].items() if "auth" in a.lower()} for q in L.requests]))
        L.close()
    return r


@sc
def m133_identity(k):
    r = []
    for headers in ({}, {"User-Agent": "mine/1"}):
        L = Lab(k, lambda b, i: text("F"), models=lambda m: m["providers"]["fx"].update({"headers": headers}))
        L.run("-p", "hi")
        r.append(
            {
                a.lower(): b
                for a, b in L.requests[0]["_headers"].items()
                if a.lower() in ("user-agent", "x-title", "http-referer", "originator")
            }
        )
        L.close()
    return r


@sc
def w11_read_stopped(k):
    """A read that waits for a pipe is stopped."""
    L = Lab(k, lambda b, i: ok_or(b, i, ("read", {"path": "pipe"})))
    os.mkfifo(L.cwd / "pipe")
    t = time.time()
    code, _, got, _ = rpc(
        L,
        [
            ("send", {"id": "1", "type": "prompt", "message": "hi"}),
            ("until", is_(type="tool_execution_start"), 10),
            ("sleep", 0.7),
            ("send", {"id": "2", "type": "abort"}),
            ("until", is_(id="2"), 8),
            ("send", {"id": "3", "type": "get_messages"}),
            ("until", is_(id="3"), 4),
            ("sig", signal.SIGTERM),
        ],
    )
    ends = [(e["isError"], e["result"]["content"]) for e in got if e.get("type") == "tool_execution_end"]
    answered = [e["id"] for e in got if e.get("type") == "response"]
    L.close()
    return ends, answered


@sc
def w75_write_stopped(k):
    """A write that waits for a pipe's reader is stopped, and another one to the same file is asked for."""

    def reply(b, i):
        said = [m for m in b["messages"] if m["role"] == "user"]
        if b["messages"][-1]["role"] == "user" and len(said) <= 2:
            return [
                (tool("write", {"path": "pipe", "content": "AB"[len(said) - 1] * 5}, id=f"c{len(said)}"), None),
                ({}, "tool_calls"),
            ]
        return text("DONE")

    L = Lab(k, reply)
    os.mkfifo(L.cwd / "pipe")
    read = []

    def reader():
        for _ in range(2):
            with open(L.cwd / "pipe") as f:
                read.append(f.read())
            time.sleep(0.5)

    starts = []
    code, _, got, _ = rpc(
        L,
        [
            ("send", {"id": "1", "type": "prompt", "message": "one"}),
            ("until", is_(type="tool_execution_start"), 10),
            ("sleep", 0.7),
            ("send", {"id": "2", "type": "abort"}),
            ("sleep", 1.5),
            (
                "send",
                lambda got: (
                    starts.append([e["type"] for e in got if e.get("type") in ("tool_execution_end", "agent_settled")]),
                    {"id": "x", "type": "get_state"},
                )[1],
            ),
            ("sleep", 0.3),
            (
                "send",
                lambda got: (threading.Thread(target=reader, daemon=True).start(), {"id": "y", "type": "get_state"})[1],
            ),
            ("until", is_(type="agent_settled"), 8),
            ("send", {"id": "3", "type": "prompt", "message": "two"}),
            ("sleep", 4),
            ("sig", signal.SIGTERM),
        ],
    )
    ends = [(e["isError"], e["result"]["content"]) for e in got if e.get("type") == "tool_execution_end"]
    L.close()
    return starts, ends, read


@sc
def m448_modes(k):
    """One session, gone on with in every way to run the program."""
    L = Lab(k, lambda b, i: text("ANSWER%d" % i))
    L.run("-p", "one")
    L.run("--mode", "json", "--continue", "two")
    rpc(
        L,
        [
            ("send", {"id": "1", "type": "prompt", "message": "three"}),
            ("until", is_(type="agent_settled"), 10),
            ("eof",),
        ],
        args=("--continue",),
    )
    c = Chat(L, "--continue")
    shown = [w for w in ("ANSWER0", "ANSWER1", "ANSWER2") if w in c.see()]
    c.type("four", wait=2)
    c.end()
    r = [len(L.sessions()), shown, [len([m for m in q["messages"] if m["role"] == "user"]) for q in L.requests]]
    L.close()
    return r


@sc
def m474_library_names(k):
    """What the rows about Pi as a library leave for extensions: names they can import."""
    names = {
        "@earendil-works/pi-ai/compat": [
            "stream",
            "complete",
            "streamSimple",
            "completeSimple",
            "getModel",
            "getModels",
            "getProviders",
            "registerApiProvider",
        ],
        "@earendil-works/pi-ai": ["stream", "complete", "fauxProvider"],
        "@earendil-works/pi-coding-agent": [
            "generateSummary",
            "serializeConversation",
            "convertToLlm",
            "createBashTool",
            "createReadTool",
            "createGrepTool",
            "createLocalBashOperations",
            "defineTool",
        ],
        "@earendil-works/pi-agent-core": ["Agent"],
    }
    r = {}
    for package, wanted in names.items():
        ext = (
            f'import fs from "node:fs";import * as all from "{package}";export default (pi:any)=>{{'
            f'fs.writeFileSync(process.env.HOME+"/names",JSON.stringify({json.dumps(wanted)}.map((n:string)=>[n,typeof (all as any)[n]])))}}'
        )
        L = Lab(k, lambda b, i: text("F"), agentfiles={"extensions/s.ts": ext})
        a = L.run("-p", "hi")
        f = L.root / "names"
        r[package] = json.loads(f.read_text()) if f.exists() else a[2][-300:]
        L.close()
    return r


@sc
def w176_tree_during_reply(k):
    ext = """import fs from "node:fs";
export default (pi:any)=>{pi.registerCommand("go",{handler:async(_:string,ctx:any)=>{
  const first=ctx.sessionManager.getEntries().find((e:any)=>e.type==="message");let said;
  try{said=await ctx.navigateTree(first.id)}catch(e:any){said=String(e.message)}
  fs.writeFileSync(process.env.HOME+"/said",JSON.stringify(said))}})}"""
    L = Lab(
        k,
        lambda b, i: text("F") if i == 0 else [({"content": "half"}, None), ("sleep", 4), ({}, "stop")],
        agentfiles={"extensions/s.ts": ext},
    )
    rpc(
        L,
        [
            ("send", {"id": "1", "type": "prompt", "message": "one"}),
            ("until", is_(type="agent_settled"), 10),
            ("send", {"id": "2", "type": "prompt", "message": "two"}),
            ("sleep", 1.5),
            ("send", {"id": "3", "type": "prompt", "message": "/go"}),
            ("sleep", 5),
            ("eof",),
        ],
    )
    f = L.root / "said"
    r = f.read_text() if f.exists() else None
    L.close()
    return r


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--pi", required=True)
    ap.add_argument("--serum", required=True)
    ap.add_argument("--output", default=".")
    ap.add_argument("names", nargs="*")
    a = ap.parse_args()
    PI = str(Path(a.pi).absolute())
    SERUM = str(Path(a.serum).resolve())
    out = Path(a.output)
    out.mkdir(parents=True, exist_ok=True)

    def plain(s):
        """Without what differs in each run: times, IDs, and the program's own name."""
        s = re.sub(r"\b[0-9a-f]{8}-[0-9a-f-]{27}\b", "ID", s)
        s = re.sub(r"20\d\d-\d\d-\d\dT[\d:.]+Z|\b1[78]\d{11}\b", "TIME", s)
        s = re.sub(r'(\\?"(?:id|parentId)\\?": \\?")[0-9a-f]{8}', r"\1ID", s)
        s = re.sub(r'(durationMs\\?": \\?"?)\d+|(Wall time )[\d.]+', r"\1\2N", s)
        return re.sub(r"\b([Ss]erum|[Pp]i)\b", "APP", s)

    for f in SC + CH:
        said = []
        if a.names and f.__name__ not in a.names:
            continue
        for k in ("pi", "serum"):
            try:
                r = f(k)
            except Exception:
                r = ["EXC " + traceback.format_exc()[-600:]]
            s = re.sub(
                r"(/private)?(/var/folders/\S+?|/tmp)/tmp\w+", "ROOT", json.dumps(r, ensure_ascii=False, indent=1)
            )
            (out / f"{f.__name__}.{k}.json").write_text(s)
            said.append(plain(s))
        subprocess.run(["tmux", "-L", "audit%d" % os.getpid(), "kill-server"], capture_output=True)
        verdict = "failed" if any("EXC " in one for one in said) else "same" if said[0] == said[1] else "look at both files"
        print(f.__name__, verdict, flush=True)
