// What `node:net` and `node:dns` do with connections between the two ends of this machine. Run with Node 24 to write
// `node_net.txt` again.
import * as dns from "node:dns";
import * as fs from "node:fs";
import * as net from "node:net";
import * as os from "node:os";
import * as path from "node:path";

export default async function () {
	const say = (name: string, ...rest: unknown[]) => console.error("@", name, ...rest.map((one) => JSON.stringify(one, (_, value) => value === undefined ? "undefined" : typeof value === "bigint" ? `${value}n` : value)));
	const once = (one: any, name: string) => new Promise<any[]>((done) => one.once(name, (...args: any[]) => done(args)));
	const failed = (error: any) => `${error?.name} ${error?.code}: ${String(error?.message).replace(/:\d{4,5}\b/g, ":PORT")}`;
	const attempt = (name: string, run: () => unknown) => { try { say(name, run()); } catch (error) { say(name, failed(error)); } };
	const open = async (heard: (socket: net.Socket) => void, options: any = {}) => { const server = net.createServer(options, heard); server.listen(0, "127.0.0.1"); await once(server, "listening"); return [server, (server.address() as any).port] as const; };

	say("ip", ["127.0.0.1", "256.1.1.1", "01.2.3.4", "1.2.3", "::1", "::", "fe80::1%en0", "1::2::3", "::ffff:127.0.0.1", "abcd:ef01:2345:6789:abcd:ef01:2345:6789", "1:2:3:4:5:6:7:8:9", "", "localhost", "12345::"].map((one) => net.isIP(one)), net.isIPv4("1.1.1.1"), net.isIPv6("1.1.1.1"));
	for (const port of [70000, -1, 1.5, NaN, null]) attempt("bad port", () => { new net.Socket().connect(port as any, "127.0.0.1"); });
	attempt("nothing to connect to", () => (net as any).connect({}));
	attempt("bad listen", () => (net.createServer() as any).listen({}));
	attempt("bad listen", () => (net.createServer() as any).listen({ port: 99999 }));
	attempt("bad listener", () => (net as any).createServer("x"));
	attempt("bad timeout", () => new net.Socket().setTimeout("5" as any));
	attempt("bad timeout", () => new net.Socket().setTimeout(-5));

	{ // There and back
		const events: string[] = [], [server, port] = await open((socket) => { events.push("connection"); socket.on("end", () => events.push("server end")).on("close", (bad) => events.push(`server close ${bad}`)); socket.write("hi "); socket.pipe(socket); });
		say("address", { ...(server.address() as any), port: typeof port }, server.listening);
		const socket = net.connect(port, "127.0.0.1");
		say("before", socket.connecting, socket.pending, socket.readyState, socket.remoteAddress, socket.localPort);
		for (const name of ["lookup", "connectionAttempt", "connect", "ready", "end", "finish", "close"]) socket.on(name, (...args) => events.push([name, ...args.map((one) => one === port ? "PORT" : one)].join(" ")));
		let text = "";
		socket.setEncoding("utf8").on("data", (part) => { text += part; });
		say("write", socket.write("early,"), socket.bytesWritten);
		await once(socket, "connect");
		say("there", socket.connecting, socket.readyState, socket.remoteAddress, socket.remoteFamily, socket.remotePort === port, socket.localAddress, typeof socket.localPort, { ...(socket.address() as any), port: 0 });
		socket.end("bye");
		await once(socket, "close");
		say("text", text, socket.bytesRead, socket.bytesWritten, socket.destroyed, socket.readyState, socket.remoteAddress);
		const closed = once(server, "close"); server.close();
		await closed;
		// Two ends of one line: who of them notices first is up to the system.
		say("events", events.filter((one) => !/^(connection$|server)/.test(one)), events.filter((one) => /^(connection$|server)/.test(one)), server.listening, server.address());
		server.close((error) => say("closed twice", failed(error)));
		await new Promise((done) => setTimeout(done, 20));
	}
	{ // Much of it
		const [server, port] = await open((socket) => { let size = 0, sum = 0; socket.on("data", (part: Buffer) => { size += part.length; for (let i = 0; i < part.length; i += 997) sum = (sum + 1) % 65536; }).on("end", () => socket.end(String(size))); }, { allowHalfOpen: true });
		const socket = net.connect({ port, host: "127.0.0.1" }), piece = Buffer.alloc(1 << 20, 7);
		let waits = 0, text = "";
		socket.on("data", (part) => { text += part; });
		for (let i = 0; i < 6; i++) if (!socket.write(piece)) { waits++; await once(socket, "drain"); }
		socket.end();
		await once(socket, "close");
		say("much", text, waits > 0, socket.bytesWritten);
		server.close();
	}
	{ // Slow readers
		const [server, port] = await open((socket) => { socket.end(Buffer.alloc(3 << 20, 1)); });
		const socket = net.connect(port);
		await once(socket, "connect");
		say("localhost", ["127.0.0.1", "::1"].includes(socket.remoteAddress!));
		let size = 0;
		for await (const part of socket) { size += part.length; if (size < 1 << 20) await new Promise((done) => setTimeout(done, 1)); }
		say("slow", size);
		server.close();
	}
	{ // Refused, and no such name
		const [server, port] = await open(() => {});
		server.close(); await once(server, "close");
		const socket = net.connect(port, "127.0.0.1"), [error] = await once(socket, "error");
		say("refused", failed(error), error.syscall, error.address, error.port === port, error.errno < 0, Object.keys(error));
		say("refused close", (await once(socket, "close"))[0], socket.destroyed);
		const unix = net.connect({ path: "/no/such/socket" }), [gone] = await once(unix, "error");
		say("no socket", failed(gone), gone.address, Object.keys(gone));
		const custom = net.connect({ host: "somewhere.test", port: 1, lookup: ((host: string, options: any, done: any) => { say("lookup", host, { ...options, hints: options.hints === dns.ADDRCONFIG }); done(Object.assign(new Error("not today"), { code: "EWHY" })); }) as any });
		custom.on("lookup", (bad, address, family, host) => say("lookup event", failed(bad), address, family, host));
		say("lookup failed", failed((await once(custom, "error"))[0]));
		const odd = net.connect({ host: "somewhere.test", port: 1, lookup: ((_: string, options: any, done: any) => { if (options.all) done(null, [{ address: "nonsense", family: 4 }]); else done(null, "nonsense", 4); }) as any });
		say("lookup nonsense", failed((await once(odd, "error"))[0]));
	}
	{ // A name with two addresses, of which one answers
		const [server, port] = await open((socket) => socket.end("found"));
		const tries: unknown[] = [], socket = net.connect({ host: "two.test", port, lookup: ((_: string, options: any, done: any) => done(null, [{ address: "::1", family: 6 }, { address: "127.0.0.1", family: 4 }])) as any });
		socket.on("connectionAttempt", (address, _, family) => tries.push([address, family])).on("connectionAttemptFailed", (address, _, family, error) => tries.push([address, family, failed(error)]));
		let text = ""; socket.on("data", (part) => { text += part; });
		await once(socket, "close");
		say("two addresses", text, tries, socket.autoSelectFamilyAttemptedAddresses?.map((one) => one.replace(`:${port}`, ":PORT")));
		server.close();
		await once(server, "close");
		const both = net.connect({ host: "two.test", port, lookup: ((_: string, options: any, done: any) => done(null, [{ address: "::1", family: 6 }, { address: "127.0.0.1", family: 4 }])) as any }), [error] = await once(both, "error");
		say("none answers", error.name, error.code, error.message, error.errors?.map(failed));
	}
	{ // A socket with a path
		const at = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "net-")), "s"), server = net.createServer((socket) => { say("path server", socket.remoteAddress, socket.address()); socket.end("by path"); });
		server.listen(at); await once(server, "listening");
		say("path", server.address() === at, fs.existsSync(at));
		const again = net.createServer().listen(at);
		say("taken", failed((await once(again, "error"))[0]).replace(at, "PATH"));
		const socket = net.connect(at); let text = ""; socket.on("data", (part) => { text += part; });
		await once(socket, "close");
		say("path said", text);
		server.close(); await once(server, "close");
		say("path gone", fs.existsSync(at));
	}
	{ // A port that's taken
		const [server, port] = await open(() => {}), other = net.createServer().listen(port, "127.0.0.1"), [error] = await once(other, "error");
		say("port taken", failed(error), error.syscall, error.address, error.port === port, Object.keys(error), other.listening);
		attempt("listens already", () => server.listen(0));
		server.close();
	}
	{ // Time, and giving up
		const [server, port] = await open((socket) => { socket.on("error", () => {}); });
		const socket = net.connect({ port, host: "127.0.0.1", timeout: 30 });
		await once(socket, "timeout");
		say("timeout", socket.timeout, socket.destroyed);
		socket.destroy(new Error("enough"));
		say("destroyed", failed((await once(socket, "error"))[0]), (await once(socket, "close"))[0]);
		say("write after", await new Promise((done) => socket.write("x", (error) => done(failed(error)))));
		const stop = new AbortController(), aborted = net.connect({ port, host: "127.0.0.1", signal: stop.signal } as any);
		stop.abort();
		say("aborted", failed((await once(aborted, "error"))[0]));
		const reset = net.connect(port, "127.0.0.1"), [[peer]] = await Promise.all([once(server, "connection"), once(reset, "connect")]);
		peer.resetAndDestroy();
		say("reset", failed((await once(reset, "error"))[0]));
		server.maxConnections = 1;
		const first = net.connect(port, "127.0.0.1"); await once(server, "connection");
		const second = net.connect(port, "127.0.0.1"); const [dropped] = await once(server, "drop");
		say("dropped", Object.keys(dropped).sort(), dropped.remoteAddress);
		say("connections", await new Promise((done) => server.getConnections((_, count) => done(count))));
		first.destroy(); second.destroy(); server.close();
	}
	const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
	{ // Nobody reads
		const held: net.Socket[] = [], [server, port] = await open((socket) => { socket.on("error", () => {}); held.push(socket); socket.write(Buffer.alloc(8 << 20, 1)); });
		const socket = net.connect(port, "127.0.0.1"); await once(socket, "connect"); await wait(60);
		say("not read", socket.bytesRead > 0, socket.bytesRead < 1 << 20);
		const given = new Promise((done) => socket.write(Buffer.alloc(16 << 20, 1), (error) => done(failed(error)))); await wait(20); socket.destroy();
		say("never sent", await given); held[0].destroy(); server.close();
	}
	{ const [server, port] = await open(() => {}); let times = 0; const socket = net.connect({ port, host: "127.0.0.1", timeout: 15 }); socket.on("timeout", () => times++); await wait(90); say("how often", times); socket.write("x"); await wait(60); say("and after a word", times); socket.destroy(); server.close(); }
	{ const long = net.connect({ path: `/${"x".repeat(300)}` }); say("long path", failed((await once(long, "error"))[0]).replace(/x+/, "x")); const server = net.createServer().listen(`/${"x".repeat(300)}`); say("long path to hear at", failed((await once(server, "error"))[0]).replace(/x+/, "x")); }
	{ // dns
		const all = (run: (done: (...args: any[]) => void) => void) => new Promise<any[]>((done) => run((...args) => done(args)));
		say("dns", await all((done) => dns.lookup("127.0.0.1", done)), await all((done) => dns.lookup("::1", { all: true }, done)), await all((done) => dns.lookup("", done)), await dns.promises.lookup("127.0.0.1"));
		const found = await dns.promises.lookup("localhost", { all: true });
		for (const order of ["ipv4first", "ipv6first"] as const) { const all = (await dns.promises.lookup("localhost", { all: true, order })).map((one) => order === "ipv4first" ? one.family : -one.family); say(order, all.every((one, i) => i === 0 || all[i - 1] <= one)); }
		say("localhost", found.some((one) => one.address === "127.0.0.1" && one.family === 4), (await dns.promises.lookup("localhost", 4)));
		const nobody = await dns.promises.lookup("nobody.invalid").catch((error) => error);
		say("nobody", failed(nobody), nobody.hostname, nobody.syscall, nobody.errno, Object.keys(nobody));
		attempt("bad name", () => dns.lookup(5 as any, () => {})); attempt("no callback", () => (dns as any).lookup("x")); attempt("bad family", () => dns.lookup("x", 5, () => {}));
		attempt("bad order", () => dns.setDefaultResultOrder("x" as any));
		say("order", dns.getDefaultResultOrder(), dns.NOTFOUND, net.getDefaultAutoSelectFamily());
	}
	console.error("@ THE END");
}
