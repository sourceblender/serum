// What `node:http` does between a server and a client on this machine. Run with Node 24 to write `node_http.txt` again.
import * as http from "node:http";
import * as net from "node:net";
import { Readable, pipeline } from "node:stream";
import { promisify } from "node:util";

export default async function () {
	const say = (name: string, ...rest: unknown[]) => console.error("@", name, ...rest.map((one) => JSON.stringify(one, (_, value) => value === undefined ? "undefined" : value)));
	const failed = (error: any) => `${error?.name} ${error?.code}: ${String(error?.message).replace(/:\d{4,5}\b/g, ":PORT")}`;
	const attempt = (name: string, run: () => unknown) => { try { say(name, run()); } catch (error) { say(name, failed(error)); } };
	const once = (one: any, name: string) => new Promise<any[]>((done) => one.once(name, (...args: any[]) => done(args)));
	const without = (headers: any, ...names: string[]) => Object.fromEntries(Object.entries(headers).filter(([name]) => !["date", ...names].includes(name)));
	const text = async (from: any) => { let all = ""; from.setEncoding("utf8"); for await (const part of from) all += part; return all; };

	const seen: unknown[] = [];
	const server = http.createServer(async (ask, answer) => {
		const { pathname, searchParams } = new URL(ask.url!, "http://x");
		if (pathname === "/echo") { const body = await text(ask); answer.setHeader("Content-Type", "application/json"); answer.end(JSON.stringify({ method: ask.method, url: ask.url, version: ask.httpVersion, headers: without(ask.headers, "host"), raw: ask.rawHeaders.filter((_, i) => i % 2 === 0), body, trailers: ask.trailers })); return; }
		if (pathname === "/big") { pipeline(Readable.from((function* () { for (let i = 0; i < 40; i++) yield Buffer.alloc(50000, 97 + i % 26); })()), answer, () => {}); return; }
		if (pathname === "/status") { answer.writeHead(Number(searchParams.get("code")), searchParams.get("why") ?? undefined, { "X-One": ["a", "b"], "Set-Cookie": ["c=1", "d=2"] }); answer.end(); return; }
		if (pathname === "/length") { const all = Buffer.from("héllo"); answer.writeHead(200, { "content-length": all.length }); answer.end(all); return; }
		if (pathname === "/old") { answer.shouldKeepAlive = false; answer.write("one,"); setTimeout(() => answer.end("two"), 5); return; }
		if (pathname === "/trailers") { answer.writeHead(200, { Trailer: "X-Sum" }); answer.write("body"); answer.addTrailers({ "X-Sum": "4" }); answer.end(); return; }
		if (pathname === "/hints") { answer.writeEarlyHints({ link: "</a.css>; rel=preload; as=style" }); answer.end("hinted"); return; }
		if (pathname === "/cut") { answer.writeHead(200, { "content-length": 100 }); answer.write("part"); setTimeout(() => answer.destroy(), 10); return; }
		if (pathname === "/slow") return;
		if (pathname === "/errors") { const wrong: string[] = []; const tries: [string, () => unknown][] = [["name", () => answer.setHeader("bad name", "x")], ["value", () => answer.setHeader("x", "a\nb")], ["none", () => answer.setHeader("x", undefined as any)], ["status", () => answer.writeHead(99)], ["message", () => answer.writeHead(200, "a\nb")]]; for (const [, run] of tries) { try { run(); wrong.push("no"); } catch (error) { wrong.push(failed(error)); } } answer.statusMessage = "Fine"; answer.write(" "); try { answer.setHeader("late", "1"); } catch (error) { wrong.push(failed(error)); } try { answer.writeHead(200); } catch (error) { wrong.push(failed(error)); } answer.end(JSON.stringify(wrong)); return; }
		answer.end(`${ask.method} ${ask.url}`);
	});
	server.listen(0, "127.0.0.1"); await once(server, "listening");
	const { port } = server.address() as any, base = `http://127.0.0.1:${port}`;
	const ask = (path: string, options: any = {}, body?: any) => new Promise<http.IncomingMessage>((done, fail) => { const one = http.request(`${base}${path}`, options, done); one.on("error", fail); one.end(body); });

	{ const got = await ask("/plain"); say("plain", got.statusCode, got.statusMessage, got.httpVersion, without(got.headers), got.rawHeaders.filter((_, i) => i % 2 === 0), got.complete); say("plain body", await text(got), got.complete); }
	for (const [options, body] of [[{ method: "POST", headers: { "Content-Type": "text/plain", "X-Many": ["1", "2"] } }, "hello ☃"], [{ method: "PUT" }, Buffer.from("bytes")], [{ method: "DELETE" }, undefined], [{ method: "GET", auth: "me:secret", agent: false }, undefined], [{ method: "POST", headers: { "Transfer-Encoding": "chunked" } }, "in pieces"], [{ headers: { Cookie: ["a=1", "b=2"], Accept: "x" } }, undefined]] as any[]) say("echo", JSON.parse(await text(await ask("/echo?q=1", options, body))));
	{ const one = http.request({ host: "127.0.0.1", port, path: "/echo", method: "POST" }), came = once(one, "response"); one.setHeader("X-Later", "yes"); say("request", one.method, one.path, one.host, one.protocol, one.getHeaders()["x-later"], one.headersSent, one.writableEnded); one.write("first "); one.write("second"); one.addTrailers({ "X-End": "1" }); one.end(" third"); say("pieces", JSON.parse(await text((await came)[0]))); say("sent", one.headersSent, one.writableEnded, one.finished, one.reusedSocket); }
	{ const got = await ask("/big"); let size = 0; for await (const part of got) size += part.length; say("big", size, got.headers["transfer-encoding"]); }
	for (const path of ["/status?code=204", "/status?code=304", "/status?code=404", "/status?code=299&why=So", "/status?code=500"]) { const got = await ask(path); say("status", got.statusCode, got.statusMessage, without(got.headers), await text(got)); }
	{ const got = await ask("/length", { method: "HEAD" }); say("head", got.statusCode, without(got.headers), await text(got)); say("length", await text(await ask("/length"))); say("old", await text(await ask("/old"))); }
	{ const got = await ask("/trailers"); say("trailers", await text(got), got.trailers, got.rawTrailers); }
	{ const one = http.get(`${base}/hints`), hints: unknown[] = []; one.on("information", (info) => hints.push(info.statusCode, info.headers)); const [got] = await once(one, "response"); say("hints", hints, await text(got)); }
	{ const got = await ask("/cut"); say("cut", await text(got).then(() => "whole", failed), got.complete, got.destroyed); }
	say("errors", JSON.parse(await text(await ask("/errors"))));
	{ const one = http.get(`${base}/slow`, { timeout: 30 }); await once(one, "timeout"); one.destroy(new Error("too slow")); say("timeout", failed((await once(one, "error"))[0]), one.destroyed); }
	{ const stop = new AbortController(), one = http.get(`${base}/slow`, { signal: stop.signal }); setTimeout(() => stop.abort(), 10); say("aborted", failed((await once(one, "error"))[0])); }
	{ // Connections that are kept
		const agent = new http.Agent({ keepAlive: true, maxSockets: 1 }), ports = new Set(), reused: unknown[] = [];
		await Promise.all([1, 2, 3].map(() => new Promise<void>((done) => { const one = http.get({ host: "127.0.0.1", port, path: "/", agent }, (got) => { ports.add(one.socket!.localPort); reused.push(one.reusedSocket); got.resume().on("end", done); }); })));
		await new Promise((done) => setTimeout(done, 5));
		say("agent", ports.size, reused, Object.keys(agent.freeSockets).map((one) => one.replace(String(port), "PORT")), Object.keys(agent.sockets).length, agent.getName({ host: "a", port: 1, family: 4 } as any));
		agent.destroy();
		const own = new http.Agent(); let asked = 0; (own as any).createConnection = (options: any, done: any) => { asked++; return net.connect(options, done); };
		say("own connection", await text(await ask("/x", { agent: own })), asked);
	}
	{ // Upgrades and tunnels
		server.on("upgrade", (got, socket, head) => { seen.push("upgrade", got.headers.upgrade, head.toString()); socket.write("HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: echo\r\n\r\nhi "); socket.on("data", (part: Buffer) => socket.end(part)); });
		const one = http.get(`${base}/`, { headers: { Connection: "Upgrade", Upgrade: "echo" } }), [got, socket, head] = await once(one, "upgrade");
		socket.write("there"); let all = head.toString(); socket.on("data", (part: Buffer) => { all += part; }); await once(socket, "close");
		say("upgrade", got.statusCode, got.headers.upgrade, all, seen);
		server.on("connect", (ask, socket) => { socket.end(`HTTP/1.1 200 Fine\r\n\r\nto ${ask.url}`); });
		const two = http.request({ host: "127.0.0.1", port, method: "CONNECT", path: "a.b:443" }); two.end(); const [answer, tunnel, first] = await once(two, "connect"); let said = first.toString(); tunnel.on("data", (part: Buffer) => { said += part; }); await once(tunnel, "close");
		say("connect", answer.statusCode, said);
	}
	{ // What isn't HTTP
		const raw = async (what: string) => { const socket = net.connect(port, "127.0.0.1"); let all = ""; socket.on("data", (part) => { all += part; }); socket.write(what); await once(socket, "close"); return all.replace(/Date: [^\r]*/g, "Date: D"); };
		for (const what of ["nonsense\r\n\r\n", "GET / HTTP/1.1\r\n\r\n", "GET / HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n", "GET /a HTTP/1.1\r\nHost: x\r\n\r\nGET /b HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n", "GET / HTTP/1.0\r\n\r\n", "GET / HTTP/1.1\r\nHost: x\r\nX: " + "y".repeat(20000) + "\r\n\r\n", "POST / HTTP/1.1\r\nHost: x\r\nTransfer-Encoding: chunked\r\nContent-Length: 3\r\n\r\n"]) say("raw", await raw(what));
		const odd = net.createServer((socket) => { socket.on("error", () => {}); socket.once("data", () => socket.end("nothing like it\r\n\r\n")); }); odd.listen(0, "127.0.0.1"); await once(odd, "listening");
		const one = http.get({ port: (odd.address() as any).port, host: "127.0.0.1" }), [error] = await once(one, "error"); say("bad answer", failed(error), error.bytesParsed, error.reason); odd.close();
		const gone = net.createServer((socket) => { socket.on("error", () => {}); socket.once("data", () => socket.destroy()); }); gone.listen(0, "127.0.0.1"); await once(gone, "listening");
		say("hung up", failed((await once(http.get({ port: (gone.address() as any).port, host: "127.0.0.1" }), "error"))[0])); gone.close();
	}
	attempt("bad protocol", () => http.get("https://a.b/")); attempt("bad path", () => http.get({ path: "/a b" })); attempt("bad method", () => http.request({ method: "A B" })); attempt("bad header", () => http.request({ headers: { "a b": "1" } })); attempt("bad url", () => http.get("nonsense")); attempt("bad host", () => http.request({ host: 5 as any }));
	attempt("names ok", () => [http.validateHeaderName("x-a"), http.validateHeaderValue("x", "y")]); attempt("name", () => http.validateHeaderName("a b")); attempt("value", () => http.validateHeaderValue("x", "\u0001"));
	say("lists", http.METHODS, http.STATUS_CODES[418], http.maxHeaderSize, Object.keys(http).filter((one) => one !== "default").sort());
	const closed = promisify(server.close.bind(server))(); server.closeAllConnections(); await closed; say("closed", server.listening);
	say("after", await ask("/").catch(failed));
}
