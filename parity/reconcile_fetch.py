#!/usr/bin/env python3
"""What extensions get from `fetch`, in Pi and Serum, from a server on this machine.

One extension runs every case while it loads, and writes what it saw. Further runs go through a proxy, and list the
models that an extension of Pi's docs fetches. Usage: reconcile_fetch.py --pi PATH --serum PATH
"""
import argparse, base64, http.server, json, os, shutil, socket, subprocess, sys, tempfile, threading, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

CASES = r'''
import { writeFileSync } from "node:fs";
const AT = "http://127.0.0.1:PORT", OTHER = "http://localhost:PORT";
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const why = (e) => e instanceof Error || e?.name ? `${e.name}: ${e.message}${e.cause ? ` (${e.cause.code ?? e.cause.message})` : ""}` : String(e);
const seen = async (r) => { const { method, body, headers } = await r.json(); return [r.status, r.redirected, new URL(r.url).pathname, method, body, Object.fromEntries(["content-type", "authorization", "x-own", "accept", "cookie"].map((n) => [n, headers[n]]))]; };
const cases = {
	json: async () => { const r = await fetch(`${AT}/models`); return [r.ok, r.status, r.statusText, r.type, r.headers.get("Content-Type"), (await r.json()).data, r.bodyUsed]; },
	"post json": async () => seen(await fetch(`${AT}/echo`, { method: "POST", headers: { "Content-Type": "application/json", "X-Own": "e", Authorization: "Bearer k" }, body: JSON.stringify({ a: "€\0😀" }) })),
	"post text": async () => seen(await fetch(`${AT}/echo`, { method: "post", body: "hi" })),
	"post form": async () => seen(await fetch(`${AT}/echo`, { method: "POST", body: new URLSearchParams({ a: "1 2", b: "é&" }) })),
	"post bytes": async () => seen(await fetch(`${AT}/echo`, { method: "PUT", headers: { "content-type": "image/png" }, body: new Uint8Array([0, 255, 10]) })),
	"post bytes of no type": async () => seen(await fetch(`${AT}/echo`, { method: "PUT", body: new Uint8Array([0, 255, 10]) })),
	"a header with an accent": async () => seen(await fetch(`${AT}/echo`, { headers: { "x-own": "é" } })),
	"large and unread": async () => { const r = await fetch(`${AT}/endless`); await sleep(1500); await r.body.cancel(); const { sent } = await (await fetch(`${AT}/sent`)).json(); return [r.status, sent < 64]; },
	"large and read late": async () => { const r = await fetch(`${AT}/large`); await sleep(500); return (await r.text()).length; },
	"post nothing": async () => seen(await fetch(`${AT}/echo`, { method: "POST" })),
	"delete and patch": async () => [await seen(await fetch(`${AT}/echo`, { method: "delete" })), await seen(await fetch(`${AT}/echo`, { method: "PATCH", body: "x" }))],
	"a Request": async () => { const r = new Request(`${AT}/echo`, { method: "POST", body: "r", headers: [["x-own", "1"], ["X-Own", "2"]] }); return [await seen(await fetch(r)), r.bodyUsed, await fetch(r).catch(why)]; },
	"a URL": async () => { const u = new URL("/echo?a=b c", AT); u.searchParams.set("d", "é"); return (await (await fetch(u)).json()).path; },
	"not found": async () => { const r = await fetch(`${AT}/status/404`); return [r.ok, r.status, r.statusText, await r.text()]; },
	"no body": async () => { const out = []; for (const [p, m] of [["/status/204", "GET"], ["/models", "HEAD"], ["/status/304", "GET"]]) { const r = await fetch(AT + p, { method: m }); out.push([r.status, r.body === null, await r.text()]); } return out; },
	"read twice": async () => { const r = await fetch(`${AT}/models`); await r.text(); return [await r.text().catch(why)]; },
	"not json": async () => { const r = await fetch(`${AT}/status/500`); return r.json().catch((e) => e.name); },
	clone: async () => { const r = await fetch(`${AT}/models`), c = r.clone(); return [(await r.text()) === (await c.text()), c.status, c.url === r.url]; },
	bytes: async () => { const r = await fetch(`${AT}/bytes`), b = new Uint8Array(await r.arrayBuffer()); return [b.length, b[0], b[255], b[256]]; },
	large: async () => { const t = await (await fetch(`${AT}/large`)).text(); return [t.length, t.slice(-3)]; },
	headers: async () => { const r = await fetch(`${AT}/cookies`); return [r.headers.getSetCookie(), r.headers.get("x-latin"), r.headers.get("x-two"), r.headers.has("X-TWO")]; },
	...Object.fromEntries([301, 302, 303, 307, 308].map((s) => [`redirect ${s}`, async () => seen(await fetch(`${AT}/to/${s}?/echo`, { method: "POST", body: "b", headers: { authorization: "Bearer k", "x-own": "1" } }))])),
	"redirect elsewhere": async () => seen(await fetch(`${AT}/to/307?${OTHER}/echo`, { method: "POST", body: "b", headers: { authorization: "Bearer k", cookie: "c=1", "x-own": "1" } })),
	"redirect by hand": async () => { const r = await fetch(`${AT}/to/302?/echo`, { redirect: "manual" }); return [r.status, r.type, r.headers.get("location")]; },
	"redirect refused": async () => fetch(`${AT}/to/302?/echo`, { redirect: "error" }).catch(why),
	"redirect for ever": async () => fetch(`${AT}/to/302?/to/302`).catch((e) => e.cause.message),
	stream: async () => { const r = await fetch(`${AT}/slow/4`), reader = r.body.getReader(), d = new TextDecoder(), out = []; let t = Date.now(), gaps = 0; for (;;) { const { value, done } = await reader.read(); if (done) break; if (Date.now() - t > 60) gaps++; t = Date.now(); out.push(d.decode(value, { stream: true })); } return [out.join(""), gaps >= 2]; },
	"stream by for": async () => { let n = 0; for await (const part of (await fetch(`${AT}/slow/3`)).body) n += part.length; return n; },
	"stream left": async () => { const r = await fetch(`${AT}/slow/200`), reader = r.body.getReader(); await reader.read(); await reader.cancel(); return (await reader.read()).done; },
	"stream left by for": async () => { for await (const part of (await fetch(`${AT}/slow/200`)).body) return part.length > 0; },
	"stopped before": async () => { const c = new AbortController(); c.abort(); return fetch(`${AT}/models`, { signal: c.signal }).catch(why); },
	"stopped for a reason": async () => { const c = new AbortController(); c.abort("enough"); return fetch(`${AT}/models`, { signal: c.signal }).catch(why); },
	"stopped while waiting": async () => { const c = new AbortController(), t = Date.now(); setTimeout(() => c.abort(), 150); return [await fetch(`${AT}/hangs`, { signal: c.signal }).catch(why), Date.now() - t < 1000]; },
	"stopped while reading": async () => { const c = new AbortController(), r = await fetch(`${AT}/slow/200`, { signal: c.signal }); setTimeout(() => c.abort(), 150); return r.text().catch(why); },
	"stopped while sending": async () => { const c = new AbortController(), t = Date.now(), body = new ReadableStream({ start(own) { own.enqueue(new Uint8Array(3)); } }); setTimeout(() => c.abort(), 150); return [await fetch(`${AT}/echo`, { method: "POST", body, duplex: "half", signal: c.signal }).catch(why), Date.now() - t < 1000]; },
	"stopped before sending": async () => { const c = new AbortController(); let told; const body = new ReadableStream({ cancel(e) { told = why(e); } }); c.abort(); return [await fetch(`${AT}/echo`, { method: "POST", body, duplex: "half", signal: c.signal }).catch(why), told]; },
	"post a stream": async () => { let n = 0; const body = new ReadableStream({ async pull(own) { await sleep(20); n++ < 3 ? own.enqueue(n === 2 ? "é" : new Uint8Array([n])) : own.close(); } }); return (await (await fetch(`${AT}/echo`, { method: "POST", body, duplex: "half" })).json()).body; },
	"a stream that fails": async () => fetch(`${AT}/echo`, { method: "POST", duplex: "half", body: new ReadableStream({ pull() { throw new Error("mine"); } }) }).catch(why),
	"a stream to a blocked port": async () => fetch("http://127.0.0.1:22/", { method: "POST", duplex: "half", body: new ReadableStream() }).catch(why),
	"takes too long": async () => fetch(`${AT}/hangs`, { signal: AbortSignal.timeout(150) }).catch(why),
	"cut off": async () => { const r = await fetch(`${AT}/breaks`); return [r.status, await r.text().catch((e) => `${e.name}: ${e.message}`)]; },
	"no server": async () => fetch("http://127.0.0.1:CLOSED/").catch((e) => [e.name, e.message, e.cause?.code]),
	"blocked ports": async () => Promise.all([1, 22, 6667, 10080].map((p) => fetch(`http://127.0.0.1:${p}/`).catch((e) => e.cause?.message))),
	"no such name": async () => fetch("http://nowhere.invalid/").catch((e) => [e.name, e.message, e.cause?.code]),
	"bad addresses": async () => Promise.all(["/models", "nope", "foo://x", "http://u:p@h/"].map((u) => fetch(u).catch((e) => [e.name, e.message, e.cause?.message]))),
	"bad options": async () => Promise.all([{ body: "x" }, { method: "a b" }, { headers: { "a b": "c" } }, { method: "TRACE" }].map((o) => fetch(`${AT}/echo`, o).catch((e) => e.name))),
	many: async () => { const t = Date.now(), all = await Promise.all(Array.from({ length: 20 }, () => fetch(`${AT}/slow/2`).then((r) => r.text()))); return [all.length, new Set(all).size, Date.now() - t < 2500]; },
	"own response": async () => [await new Response("x").text(), await Response.json({ a: 1 }).json(), new Response(null, { status: 204 }).status],
};
export default async function (pi) {
	const out = {};
	for (const [name, run] of Object.entries(cases)) out[name] = await Promise.race([run().catch((e) => `THREW ${why(e)}`), sleep(8000).then(() => "NO ANSWER")]);
	writeFileSync(process.env.SEEN, JSON.stringify(out));
}
'''
# As in Pi's `docs/extensions.md`.
LISTS = '''export default async function (pi) {
	const response = await fetch("http://localhost:PORT/models");
	const payload = await response.json();
	pi.registerProvider("local-openai", { baseUrl: "http://localhost:PORT/v1", apiKey: "k", api: "openai-completions", models: payload.data.map((model) => ({
		id: model.id, name: model.id, reasoning: false, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 128000, maxTokens: 4096 })) });
}'''
PROXIED = '''import { writeFileSync } from "node:fs";
export default async function (pi) { const r = await fetch("http://models.example/list?a=1", { headers: { "x-own": "1" } }); writeFileSync(process.env.SEEN, JSON.stringify([r.status, await r.text()])); }'''


# What Blood's HTTP client can't do. It's in `docs/CLONE-MAP.md`.
KNOWN = ["post bytes of no type", "a header with an accent"]


class Server(http.server.ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 64

    def __init__(self):
        super().__init__(("127.0.0.1", 0), Handler)
        self.cut = []
        self.sent = 0
        threading.Thread(target=self.serve_forever, daemon=True).start()

    def handle_error(self, *_):
        pass


class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *_):
        pass

    def answer(self, status, body=b"", headers=()):
        self.send_response(status)
        for name, value in headers:
            self.send_header(name, value)
        if status not in (204, 304):
            self.send_header("content-length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD" and status not in (204, 304):
            self.wfile.write(body)

    def handle_all(self):
        body = self.rfile.read(int(self.headers.get("content-length") or 0))
        while self.headers.get("transfer-encoding") == "chunked":
            size = int(self.rfile.readline() or b"0", 16)
            body += self.rfile.read(size)
            self.rfile.readline()
            if size == 0:
                break
        path, _, query = self.path.partition("?")
        if self.headers.get("host") == "models.example":
            self.answer(200, f"by proxy: {self.command} {self.path} {self.headers.get('x-own')}".encode())
        elif path == "/models":
            self.answer(200, json.dumps({"data": [{"id": "one"}, {"id": "two"}]}).encode(), [("content-type", "application/json")])
        elif path == "/echo":
            seen = {"method": self.command, "path": self.path, "body": base64.b64encode(body).decode(), "headers": {k.lower(): v for k, v in self.headers.items()}}
            self.answer(200, json.dumps(seen).encode())
        elif path.startswith("/status/"):
            self.answer(int(path[8:]), b"about it")
        elif path.startswith("/to/"):
            self.answer(int(path[4:]), b"", [("location", query or self.path)])
        elif path == "/bytes":
            self.answer(200, bytes(range(256)) * 3)
        elif path == "/large":
            self.answer(200, b"x" * 8_000_000 + b"end")
        elif path == "/cookies":
            self.answer(200, b"", [("set-cookie", "a=1"), ("set-cookie", "b=2"), ("x-latin", "\xe9"), ("x-two", "1"), ("x-two", "2")])
        elif path == "/endless":
            self.send_response(200)
            self.send_header("transfer-encoding", "chunked")
            self.end_headers()
            try:
                while self.server.sent < 400:
                    self.wfile.write(b"100000\r\n" + b"x" * 1048576 + b"\r\n")
                    self.server.sent += 1
            except OSError:
                self.close_connection = True
        elif path == "/sent":
            self.answer(200, json.dumps({"sent": self.server.sent}).encode())
        elif path == "/hangs":
            time.sleep(3)
        elif path == "/breaks":
            self.send_response(200)
            self.send_header("content-length", "100")
            self.end_headers()
            self.wfile.write(b"half")
            self.close_connection = True
        elif path.startswith("/slow/"):
            self.send_response(200)
            self.send_header("transfer-encoding", "chunked")
            self.end_headers()
            # The character is cut in two.
            try:
                for part in [b"a\xe2", b"\x82\xac"] * int(path[6:]):
                    self.wfile.write(b"%x\r\n%s\r\n" % (len(part), part))
                    self.wfile.flush()
                    time.sleep(0.1)
                self.wfile.write(b"0\r\n\r\n")
            except OSError:
                self.server.cut.append(path)
                self.close_connection = True

    def do_CONNECT(self):
        # It's the server as well, so the rest of this connection is for it.
        self.send_response(200)
        self.end_headers()
        self.close_connection = False

    do_GET = do_POST = do_PUT = do_PATCH = do_DELETE = do_HEAD = handle_all


def run(program, code, *args, **env):
    """Starts `program` with the extension, and gives back what the extension wrote, and what the program said."""
    with socket.socket() as free:
        free.bind(("127.0.0.1", 0))
        closed = free.getsockname()[1]
    server, root = Server(), Path(tempfile.mkdtemp(prefix="serum-fetch-")).resolve()
    try:
        (root / "agent/extensions").mkdir(parents=True)
        (root / "work").mkdir()
        (root / "agent/extensions/x.ts").write_text(code.replace("PORT", str(server.server_port)).replace("CLOSED", str(closed)))
        own = {"HOME": str(root), "PATH": os.environ["PATH"], "SEEN": str(root / "seen.json"), "TERM": "dumb"}
        for name in ("PI", "SERUM"):
            own |= {f"{name}_CODING_AGENT_DIR": str(root / "agent"), f"{name}_SKIP_VERSION_CHECK": "1", f"{name}_OFFLINE": "1"}
        own |= {k: v.replace("PORT", str(server.server_port)) for k, v in env.items()}
        done = subprocess.run([program, *args], cwd=root / "work", env=own, stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=100)
        seen = root / "seen.json"
        # A stream that nobody reads any more has to end at the server as well.
        end = time.time() + 2
        while len(server.cut) < 3 and code is CASES and time.time() < end:
            time.sleep(0.05)
        return json.loads(seen.read_text()) if seen.exists() else None, done.stdout + done.stderr, len(server.cut)
    finally:
        server.shutdown()
        shutil.rmtree(root, ignore_errors=True)


if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("--pi", required=True)
    a.add_argument("--serum", required=True)
    o = a.parse_args()
    jobs = [(CASES, ("--list-models",), {}), (LISTS, ("--list-models", "local"), {}), (PROXIED, ("--list-models",), {"HTTP_PROXY": "http://127.0.0.1:PORT"})]
    with ThreadPoolExecutor(6) as pool:
        going = [[pool.submit(run, program, code, *args, **env) for program in (o.pi, o.serum)] for code, args, env in jobs]
        (pi, pi_out, pi_cut), (serum, serum_out, serum_cut) = (one.result() for one in going[0])
        lists = [one.result()[1] for one in going[1]]
        proxied = [one.result()[0] for one in going[2]]
    if pi is None or serum is None:
        sys.exit(f"failed: the extension never ran\n{pi_out if pi is None else serum_out}")
    rows = [(name, pi.get(name), serum.get(name)) for name in pi]
    rows += [("streams cut at the server", pi_cut, serum_cut), ("through a proxy", *proxied)]
    rows += [("models of pi's docs", *(sorted(w for w in ("one", "two") if f" {w} " in f"{text} ".replace("\n", " \n ")) for text in lists))]
    wrong = 0
    for name, ours, theirs in rows:
        same = ours == theirs and ours not in (None, [])
        wrong += not same and name not in KNOWN
        print(name, "same" if same else f"different{' as written down' if name in KNOWN else ''}\n  pi    {json.dumps(ours, ensure_ascii=False)}\n  serum {json.dumps(theirs, ensure_ascii=False)}", flush=True)
    sys.exit(1 if wrong else 0)
