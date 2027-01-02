// What `node:tls` and `node:https` do between the two ends of this machine. Run with Node 24 to write `node_tls.txt` again.
import { createHash } from "node:crypto";
import * as http from "node:http";
import * as http2 from "node:http2";
import * as https from "node:https";
import * as net from "node:net";
import { duplexPair } from "node:stream";
import * as tls from "node:tls";
import { forged, ca, guest, here, hereRevoked, locked, narrow, nothingRevoked, old, own, pfx, rsa } from "./tls_keys.ts";

export default async function () {
	const say = (name: string, ...rest: unknown[]) => console.error("@", name, ...rest.map((one) => JSON.stringify(one, (_, value) => value === undefined ? "undefined" : value?.type === "Buffer" ? `${value.data.length} bytes` : value)));
	// Of what OpenSSL says, only what went wrong: its numbers and the names of its files are its own matter.
	const failed = (error: any) => error ? `${error.name} ${error.code}: ${String(error.message).replace(/:\d{4,5}\b/g, ":PORT").replace("; if the root CA is installed locally, try running Node.js with --use-system-ca", "").replace(/^(?:[0-9A-F]{16}:)?error:[0-9A-F]{8}:([^:]*):[^:]*:([^:]*)[^]*$/, "$1: $2")}` : `${error}`;
	const attempt = (name: string, run: () => unknown) => { try { say(name, run()); } catch (error) { say(name, failed(error)); } };
	const once = (one: any, name: string) => new Promise<any[]>((done) => one.once(name, (...args: any[]) => done(args)));
	const text = async (from: any) => { let all = ""; from.setEncoding("utf8"); for await (const part of from) all += part; return all; };
	// A server for a while, and one connection to it: what both sides say.
	const pair = async (serves: tls.TlsOptions, asks: tls.ConnectionOptions, run?: (client: tls.TLSSocket, server: tls.TLSSocket) => unknown) => {
		const server = tls.createServer(serves), told: string[] = [];
		server.on("tlsClientError", (error) => told.push(`refused ${failed(error)}`));
		server.listen(0, "127.0.0.1"); await once(server, "listening");
		const at = once(server, "secureConnection"), client = tls.connect({ port: (server.address() as any).port, host: "127.0.0.1", servername: "here.test", ca: ca.cert, ...asks });
		const over = new Promise((done) => { client.once("error", (error) => done(failed(error))); client.once("close", () => done("closed")); });
		const result = await Promise.race([Promise.all([once(client, "secureConnect"), at]), over]);
		let out: unknown = result;
		if (Array.isArray(result)) { const [peer] = result[1] as any; peer.on("error", (error: any) => told.push(`later ${failed(error)}`)); out = await (run ? run(client, peer) : [client.authorized, client.authorizationError]); peer.destroy(); }
		client.destroy(); server.close(); await once(server, "close"); await new Promise((done) => setTimeout(done, 15));
		return [out, ...told];
	};

	attempt("names", () => [Object.keys(tls).filter((one) => one !== "default").sort(), Object.keys(https).filter((one) => one !== "default").sort(), tls.DEFAULT_MIN_VERSION, tls.DEFAULT_MAX_VERSION, tls.DEFAULT_ECDH_CURVE, tls.DEFAULT_CIPHERS]);
	attempt("names of http2", () => [http2.constants, String(http2.sensitiveHeaders)]);
	attempt("trusted", () => [tls.rootCertificates.length, createHash("sha256").update(tls.rootCertificates.join()).digest("hex"), tls.getCACertificates("bundled").length, tls.rootCertificates.every((one) => one.startsWith("-----BEGIN CERTIFICATE-----\n")), Object.isFrozen(tls.rootCertificates), tls.getCACertificates().length >= tls.rootCertificates.length, tls.getCiphers().includes("ecdhe-rsa-aes128-gcm-sha256"), tls.getCiphers().includes("tls_aes_256_gcm_sha384")]);
	attempt("protocols", () => { const out: any = {}; tls.convertALPNProtocols(["h2", "http/1.1"], out); return [...out.ALPNProtocols]; });
	for (const [host, names, name] of [["a.b", "DNS:a.b"], ["a.b", "DNS:*.b"], ["x.a.b", "DNS:*.a.b"], ["y.x.a.b", "DNS:*.a.b"], ["A.B.", "DNS:a.b"], ["a.b", "DNS:c.d, DNS:e.f"], ["1.2.3.4", "IP Address:1.2.3.4"], ["1.2.3.4", "DNS:1.2.3.4"], ["::1", "IP Address:0:0:0:0:0:0:0:1"], ["a.b", "", "a.b"], ["a.b", "", "*.b"], ["a.b", "URI:http://a.b/", "a.b"], ["a.b", "DNS:\"a.b\", DNS:c"], ["xa.b", "DNS:x*.b"], ["a.b", "", ""]] as [string, string, string?][])
		attempt("whose", () => failed(tls.checkServerIdentity(host, { subject: name === undefined ? {} : { CN: name }, subjectaltname: names || undefined } as any)));

	say("echo", ...await pair({ ...here }, { ALPNProtocols: ["a"] }, async (client, peer) => {
		const about = [client.authorized, client.authorizationError, client.encrypted, client.getProtocol(), client.getCipher(), client.alpnProtocol, peer.alpnProtocol, peer.servername, client.servername, client.isSessionReused(), client.getEphemeralKeyInfo(), client instanceof net.Socket, client.remoteAddress, client.remotePort === peer.localPort, client.readyState];
		peer.pipe(peer); client.write("hello "); client.end("☃");
		return [await text(client), ...about, client.getProtocol()];
	}));
	say("who it is", ...await pair({ key: here.key, cert: here.cert + ca.cert }, {}, (client, peer) => {
		const one = client.getPeerCertificate(true) as any, short = client.getPeerCertificate() as any, mine = peer.getCertificate() as any;
		return [Object.keys(one), Object.keys(short), one.subject, one.issuer, one.subjectaltname, one.valid_from, one.valid_to, one.fingerprint256, one.serialNumber, one.ext_key_usage, one.bits, one.asn1Curve, one.nistCurve, one.ca, one.raw.length, one.issuerCertificate.subject, one.issuerCertificate.issuerCertificate === one.issuerCertificate, mine.subject, client.getCertificate(), peer.getPeerCertificate(), one.pubkey.length];
	}));
	say("an RSA key", ...await pair({ ...rsa }, { servername: "rsa.test", maxVersion: "TLSv1.2" }, (client) => { const one = client.getPeerCertificate() as any; return [Object.keys(one), one.bits, one.exponent, one.modulus.length, client.getProtocol(), client.getCipher().name, client.getCipher().version]; }));
	say("a bundle", ...await pair({ pfx: Buffer.from(pfx, "base64"), passphrase: "word" }, {}));
	say("a locked key", ...await pair({ cert: here.cert, key: locked, passphrase: "word" }, {}));
	for (const [name, serves, asks] of [
		["nobody known", here, { ca: undefined }], ["in a known name", forged, { ca: undefined }], ["made by itself", own, { servername: "own.test" }], ["itself trusted", own, { servername: "own.test", ca: own.cert }], ["another name", here, { servername: "there.test" }], ["a wild name", here, { servername: "a.wild.test" }], ["by address", here, { servername: undefined }], ["too old", old, { servername: "old.test", ca: old.cert }],
		["all the same", own, { rejectUnauthorized: false }], ["another name, all the same", here, { servername: "there.test", rejectUnauthorized: false }], ["my own look", here, { checkServerIdentity: (name: string) => new Error(`not ${name}`) }],
		["too new for it", { ...here, maxVersion: "TLSv1.2" }, { minVersion: "TLSv1.3" }], ["too old for it", { ...here, minVersion: "TLSv1.3" }, { maxVersion: "TLSv1.2" }], ["no cipher", { ...here, ciphers: "ECDHE-ECDSA-AES128-GCM-SHA256", maxVersion: "TLSv1.2" }, { ciphers: "ECDHE-ECDSA-AES256-GCM-SHA384" }],
		["nothing to show", { ...here, requestCert: true, ca: ca.cert, maxVersion: "TLSv1.2" }, {}], ["shown", { ...here, requestCert: true, ca: ca.cert }, guest], ["shown by a stranger", { ...here, requestCert: true, ca: ca.cert, maxVersion: "TLSv1.2" }, own], ["only for clients", narrow, {}], ["a client's own", { ...here, requestCert: true, ca: ca.cert }, narrow], ["nothing taken back", here, { crl: nothingRevoked }], ["taken back", here, { crl: hereRevoked }], ["not up to its root", here, { ca: here.cert }], ["not up to its root, and fine", here, { ca: here.cert, allowPartialTrustChain: true }],
		["no common protocol", { ...here, ALPNProtocols: ["a"] }, { ALPNProtocols: ["b"] }],
	] as [string, tls.TlsOptions, tls.ConnectionOptions][]) say(name, ...await pair(serves, asks, (client, peer) => [client.authorized, client.authorizationError && String(client.authorizationError), peer.authorized, String(peer.authorizationError), (peer.getPeerCertificate() as any).subject]));
	say("asked, not needed", ...await pair({ ...here, requestCert: true, rejectUnauthorized: false, ca: ca.cert }, own, (client, peer) => [client.authorized, peer.authorized, peer.authorizationError, (peer.getPeerCertificate() as any).subject]));

	say("by name, no context", ...await pair({ ...here, SNICallback: (_, done: any) => done(null, {}) }, {}));
	{ const choose = (name: string, done: any) => name === "bad.test" ? done(new Error("no such name")) : done(null, name === "rsa.test" ? tls.createSecureContext(rsa) : undefined);
		for (const servername of ["here.test", "rsa.test", "bad.test"]) say("by name", servername, ...await pair({ ...here, SNICallback: choose }, { servername }, (client, peer) => [(client.getPeerCertificate() as any).subject.CN, peer.servername]));
		const server = tls.createServer(here, (one) => one.end("x")); server.addContext("*.test", rsa); server.listen(0, "127.0.0.1"); await once(server, "listening");
		for (const servername of ["rsa.test", "a.b.c"]) { const one = tls.connect({ port: (server.address() as any).port, host: "127.0.0.1", servername, ca: ca.cert, rejectUnauthorized: false }); await once(one, "secureConnect"); say("added", servername, (one.getPeerCertificate() as any).subject.CN); one.destroy(); }
		server.close();
	}
	say("protocol", ...await pair({ ...here, ALPNProtocols: ["x", "b", "a"] }, { ALPNProtocols: ["a", "b"] }, (client, peer) => [client.alpnProtocol, peer.alpnProtocol]));
	say("protocol chosen", ...await pair({ ...here, ALPNCallback: ({ servername, protocols }) => { say("choose", servername, protocols); return "b"; } }, { ALPNProtocols: ["a", "b"] }, (client, peer) => [client.alpnProtocol, peer.alpnProtocol]));
	say("protocol refused", ...await pair({ ...here, ALPNCallback: () => undefined }, { ALPNProtocols: ["a", "b"] }));
	for (const maxVersion of ["TLSv1.2", "TLSv1.3"] as const) {
		const server = tls.createServer({ ...here, maxVersion }, (one) => { one.on("error", () => {}); one.end("hi"); }); server.listen(0, "127.0.0.1"); await once(server, "listening");
		const asks = { port: (server.address() as any).port, host: "127.0.0.1", servername: "here.test", ca: ca.cert };
		const first = tls.connect(asks), keeps: Buffer[] = []; first.on("session", (one) => keeps.push(one)); await text(first);
		const again = tls.connect({ ...asks, session: keeps.at(-1) }); await once(again, "secureConnect"); say("again", maxVersion, keeps.length > 0, Buffer.isBuffer(keeps[0]), first.isSessionReused(), again.isSessionReused(), again.authorized, await text(again));
		server.close();
	}
	for (const maxVersion of ["TLSv1.2", "TLSv1.3"] as const) { // Who wasn't trusted the first time isn't the second time either
		const server = tls.createServer({ ...own, maxVersion }, (one) => { one.on("error", () => {}); one.end("hi"); }); server.listen(0, "127.0.0.1"); await once(server, "listening");
		const asks = { port: (server.address() as any).port, host: "127.0.0.1", servername: "own.test", ca: ca.cert }, keeps: Buffer[] = [];
		const first = tls.connect({ ...asks, rejectUnauthorized: false }); first.on("session", (one) => keeps.push(one)); await text(first);
		const loose = tls.connect({ ...asks, rejectUnauthorized: false, session: keeps.at(-1) }); await once(loose, "secureConnect"); say("a stranger again", maxVersion, first.authorized, loose.isSessionReused(), loose.authorized, loose.authorizationError); loose.destroy();
		const again = tls.connect({ ...asks, session: keeps.at(-1) }); again.on("secureConnect", () => say("TRUSTED")); say("and refused", failed((await once(again, "error"))[0])); server.close();
	}
	say("much", ...await pair(here, {}, async (client, peer) => {
		const much = Buffer.alloc(3_000_000, "0123456789abcdef"); let got = 0, isSame = true, waits = 0;
		peer.on("data", (part) => { isSame &&= part.equals(much.subarray(got, got + part.length)); got += part.length; });
		for (let at = 0; at < much.length; at += 100_000) if (!client.write(much.subarray(at, at + 100_000))) { waits++; await once(client, "drain"); }
		client.end(); await once(peer, "end"); peer.end(); await once(client, "close");
		return [got, isSame, waits > 0, client.bytesWritten, peer.bytesRead, client.destroyed];
	}));
	say("the same secrets", ...await pair(here, {}, (client, peer) => [client.exportKeyingMaterial(32, "label", Buffer.from("x")).equals(peer.exportKeyingMaterial(32, "label", Buffer.from("x"))), client.exportKeyingMaterial(8, "label").length, client.getFinished()!.equals(peer.getPeerFinished()!), client.getPeerFinished()!.equals(peer.getFinished()!), client.setMaxSendFragment(1024), client.setMaxSendFragment(5)]));
	{ const lines: string[] = []; const server = tls.createServer(here, (one) => one.end("x")); server.on("keylog", (line) => lines.push(`server ${line}`)); server.listen(0, "127.0.0.1"); await once(server, "listening");
		const one = tls.connect({ port: (server.address() as any).port, host: "127.0.0.1", servername: "here.test", ca: ca.cert }); one.on("keylog", (line) => lines.push(`client ${line}`)); await text(one); server.close();
		say("keys told", [...new Set(lines.map((line) => line.split(" ").slice(0, 2).join(" ")))].sort(), lines.every((line) => line.endsWith("\n")));
	}
	{ // Others on one of the sides
		const plain = net.createServer((one) => { one.on("error", () => {}); one.once("data", () => one.end("I speak plainly\n")); }); plain.listen(0, "127.0.0.1"); await once(plain, "listening");
		const one = tls.connect((plain.address() as any).port, "127.0.0.1"); say("not encrypted", failed((await once(one, "error"))[0])); plain.close();
		const silent = net.createServer((one) => one.destroy()); silent.listen(0, "127.0.0.1"); await once(silent, "listening");
		const two = tls.connect((silent.address() as any).port, "127.0.0.1"); const [error] = await once(two, "error"); say("gone", failed(error).replace(/read ECONNRESET/, "Client network socket disconnected before secure TLS connection was established")); silent.close();
		const server = tls.createServer({ ...here, handshakeTimeout: 60 }); server.listen(0, "127.0.0.1"); await once(server, "listening");
		const told = once(server, "tlsClientError"), three = net.connect((server.address() as any).port, "127.0.0.1"); three.on("error", () => {}); three.write("GET / HTTP/1.1\r\n\r\n"); say("spoken to plainly", failed((await told)[0]));
		const late = once(server, "tlsClientError"), four = net.connect((server.address() as any).port, "127.0.0.1"); four.on("error", () => {}); say("too slow", failed((await late)[0])); server.close();
		const nobody = tls.connect(1, "127.0.0.1"); say("nobody there", failed((await once(nobody, "error"))[0]));
	}
	{ // Over something that's there already
		const server = tls.createServer(here, (one) => { one.write("first "); one.pipe(one); }); server.listen(0, "127.0.0.1"); await once(server, "listening");
		const below = net.connect((server.address() as any).port, "127.0.0.1"); await once(below, "connect");
		const over = tls.connect({ socket: below, servername: "here.test", ca: ca.cert }); await once(over, "secureConnect"); const where = [over.authorized, over.remotePort === (server.address() as any).port, over.remoteAddress]; over.end("then"); say("over a socket", await text(over), ...where);
		const early = net.connect((server.address() as any).port, "127.0.0.1"), soon = tls.connect({ socket: early, servername: "here.test", ca: ca.cert }); soon.end("then"); say("over one that isn't there yet", await text(soon)); server.close();
		const [a, b] = duplexPair(), left = tls.connect({ socket: a, servername: "here.test", ca: ca.cert } as any), right = new tls.TLSSocket(b as any, { isServer: true, ...here }); right.pipe(right); left.write("through "); left.end("a pair"); say("over a stream", await text(left), left.authorized);
		{ // Through something narrow, both ways at once
			const [c, d] = duplexPair({ highWaterMark: 1000 }), one = tls.connect({ socket: c, servername: "here.test", ca: ca.cert } as any), other = new tls.TLSSocket(d as any, { isServer: true, ...here });
			const much = Buffer.alloc(300_000, "0123456789abc"), all: Buffer[] = []; other.pipe(other); one.end(much); for await (const part of one) all.push(part as Buffer); say("through a narrow one", Buffer.concat(all).equals(much));
		}
		for (const kind of [{ encoding: "utf8" }, { readableObjectMode: true }] as any[]) { const [c, d] = duplexPair(kind), one = tls.connect({ socket: c, servername: "here.test", ca: ca.cert } as any); d.write("words"); say("over one that speaks words", failed((await once(one, "error"))[0])); d.destroy(); }
		const upgrade = net.createServer((one) => one.once("data", (what) => { one.write(`ok ${what}`); const safe = new tls.TLSSocket(one, { isServer: true, ...here }); safe.once("secure", () => safe.end("now safe")); })); upgrade.listen(0, "127.0.0.1"); await once(upgrade, "listening");
		const starts = net.connect((upgrade.address() as any).port, "127.0.0.1"); starts.write("STARTTLS"); const [answer] = await once(starts, "data"); starts.removeAllListeners("data"); const safe = tls.connect({ socket: starts, servername: "here.test", ca: ca.cert }); say("later on", String(answer), await text(safe)); upgrade.close();
	}
	for (const [name, options] of Object.entries({ "no certificate": { key: here.key, cert: "x" }, "another's key": { cert: here.cert, key: rsa.key }, "no ciphers": { ciphers: "nonsense" }, "a number": { ciphers: 5 }, "odd version": { minVersion: "TLSv9" }, "both": { minVersion: "TLSv1.2", secureProtocol: "TLS_method" }, "old method": { secureProtocol: "SSLv3_method" }, "odd method": { secureProtocol: "x" }, "odd curve": { ecdhCurve: "x" }, "fine": { ecdhCurve: "P-256:X25519", ciphers: "ECDHE-RSA-AES128-GCM-SHA256", honorCipherOrder: true, sessionTimeout: 5, sessionIdContext: "x", sigalgs: "ecdsa_secp256r1_sha256" }, "odd tickets": { ticketKeys: Buffer.alloc(5) }, "odd authority": { ca: 5 } } as any))
		attempt(`context, ${name}`, () => { const made = tls.createSecureContext(options as any); return [Object.keys(made), made instanceof tls.SecureContext]; });
	for (const options of [{ key: "x" }, { cert: here.cert, key: locked, passphrase: "no" }, { cert: here.cert, key: locked }, { pfx: Buffer.from(pfx, "base64"), passphrase: "no" }, { pfx: Buffer.from("x") }, { ca: "x" }, { crl: "x" }]) { let isRefused = false; try { tls.createSecureContext(options); } catch (error) { isRefused = error instanceof Error; } say("refused", Object.keys(options), isRefused); }
	attempt("server", () => { const one = tls.createServer({ ...here, ticketKeys: Buffer.alloc(48, 1) }); const keys = one.getTicketKeys(); one.setTicketKeys(Buffer.alloc(48, 2)); one.setSecureContext(rsa); return [keys.equals(Buffer.alloc(48, 1)), one.getTicketKeys().length, one instanceof net.Server, one.listening]; });
	attempt("names of a name", () => tls.createServer(here).addContext("", {}));

	{ const before = tls.getCACertificates(); tls.setDefaultCACertificates([ca.cert]); say("trusted from now on", ...await pair(here, { ca: undefined })); tls.setDefaultCACertificates([]); say("nobody any more", ...await pair(here, { ca: undefined })); tls.setDefaultCACertificates(before); }
	{ // https
		const server = https.createServer(here, (ask, answer) => { const { url, method, httpVersion } = ask, socket = ask.socket as tls.TLSSocket; if (url === "/post") return void text(ask).then((body) => answer.end(body.toUpperCase())); if (url === "/much") return void answer.end("y".repeat(300_000)); answer.setHeader("X-Port", socket.remotePort!); answer.end(JSON.stringify([method, url, httpVersion, socket.encrypted, socket.servername, socket.alpnProtocol])); });
		server.listen(0, "127.0.0.1"); await once(server, "listening");
		const port = (server.address() as any).port, ask = (path: string, options: https.RequestOptions = {}, body?: string) => new Promise<http.IncomingMessage>((done, fail) => { const one = https.request({ port, host: "127.0.0.1", servername: "here.test", ca: ca.cert, path, ...options }, done); one.on("error", fail); one.end(body); });
		say("https", await text(await ask("/a?b"))); say("posted", await text(await ask("/post", { method: "POST" }, "shout"))); say("long", (await text(await ask("/much"))).length);
		const agent = new https.Agent({ keepAlive: true, maxSockets: 1, ca: ca.cert, servername: "here.test" }), ports = []; for (let i = 0; i < 3; i++) { const got = await ask("/", { agent }); ports.push(got.headers["x-port"]); await text(got); } say("kept", new Set(ports).size, Object.keys(agent.freeSockets).map((name) => name.replace(String(port), "PORT").replace(/-----BEGIN[^]*-----\n/, "CA")).length); agent.destroy();
		const fresh = new https.Agent({ ca: ca.cert, servername: "here.test" }), reused = []; for (let i = 0; i < 2; i++) { const got = await ask("/", { agent: fresh }); reused.push((got.socket as tls.TLSSocket).isSessionReused()); await text(got); } say("session kept", reused);
		say("untrusted", failed(await ask("/", { ca: undefined, agent: false }).catch((error) => error))); say("other name", failed(await ask("/", { servername: "x.y", agent: false }).catch((error) => error)));
		say("plain to it", failed(await new Promise((done) => http.get({ port, host: "127.0.0.1" }, done).on("error", done)))); attempt("http with it", () => https.get("http://a.b/")); attempt("agent", () => [https.globalAgent instanceof https.Agent, https.globalAgent instanceof http.Agent, (https.globalAgent as any).defaultPort, (https.globalAgent as any).protocol, server instanceof tls.Server]);
		server.closeAllConnections(); server.close(); await once(server, "close");
	}
}
