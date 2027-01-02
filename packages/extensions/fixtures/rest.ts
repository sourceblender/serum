// `assert`, the old `url`, files, `os`, `process`, timers and the smaller modules: the same in Node.
import assert, { AssertionError } from "node:assert";
import strict from "node:assert/strict";
import { isAscii, isUtf8, constants as sizes } from "node:buffer";
import channels from "node:diagnostics_channel";
import fs from "node:fs";
import os from "node:os";
import path, { join } from "node:path";
import { performance } from "node:perf_hooks";
import proc from "node:process";
import querystring from "node:querystring";
import readline from "node:readline";
import { PassThrough } from "node:stream";
import { setTimeout as later, setInterval as ticks, setImmediate as soon } from "node:timers/promises";
import url from "node:url";
import { isMainThread, threadId } from "node:worker_threads";

export default async function () {
	const top = fs.mkdtempSync(join(fs.realpathSync(os.tmpdir()), "serum-rest-"));
	const plain = (one: unknown) => (typeof one === "string" ? one : JSON.stringify(one) ?? "undefined").replaceAll(top, "<top>");
	const say = (name: string, ...all: unknown[]) => console.error("@", name, ...all.map(plain));
	const tried = async (name: string, run: () => unknown) => { try { say(name, await run()); } catch (error: any) { say(name, "threw", error.name, error.code ?? "", error.message); } };

	// assert
	for (const [name, run] of Object.entries({
		ok: () => assert(1), "not ok": () => assert(0, "nothing"), "its own error": () => assert.ok(false, new RangeError("mine")), equal: () => assert.equal(1, "1"), "not equal": () => assert.equal(1, 2), "strictly equal": () => assert.strictEqual(NaN, NaN), "not strictly equal": () => assert.strictEqual(1, 2), "not the same": () => assert.notStrictEqual(1, 1),
		"deep": () => assert.deepEqual({ a: 1 }, { a: "1" }), "deep and strict": () => strict.deepEqual({ a: 1 }, { a: 1 }), "a strict one": () => strict.equal(1, "1", "not alike"), fail: () => assert.fail(), "fail with words": () => assert.fail("words"),
		throws: () => assert.throws(() => { throw new TypeError("x"); }, TypeError), "throws that": () => assert.throws(() => { throw new TypeError("x"); }, { name: "TypeError", message: /x/ }), "throws like": () => assert.throws(() => { throw new Error("abc"); }, /b/), "doesn't throw": () => assert.throws(() => {}, TypeError), "throws another": () => assert.throws(() => { throw new RangeError("other"); }, TypeError), "must not throw": () => assert.doesNotThrow(() => { throw new Error("did"); }, "please"),
		rejects: () => assert.rejects(Promise.reject(new Error("y")), /y/), "doesn't reject": () => assert.rejects(async () => 1), "no promise": () => assert.rejects((() => 1) as any), "if error": () => assert.ifError(null), "if an error": () => assert.ifError(new Error("e")), match: () => assert.match("abc", /b/), "no match": () => assert.match("abc", /x/), "partly": () => (assert as any).partialDeepStrictEqual({ a: 1, b: { c: 2, d: 3 } }, { b: { c: 2 } }),
	})) await tried(`assert ${name}`, async () => { await run(); return "fine"; });
	await tried("an assertion", () => { try { assert.strictEqual(1, 2); } catch (error: any) { return [error instanceof AssertionError, error instanceof Error, error.actual, error.expected, error.operator, error.generatedMessage]; } });

	const upTo = (n: number) => Array.from({ length: n }, (_, i) => i);
	for (const [actual, expected] of [[{ a: 1, b: 2 }, { a: 1, b: 3 }], [[1, 2, 3], [1, 3]], [{ a: 1 }, { a: 1, c: 2 }], [1, { a: 1 }], ["a\nb\nc", "a\nx\nc"], [upTo(60), [...upTo(59), 7]], [{ a: upTo(3), z: "q" }, { a: upTo(4), z: "q" }], [new Map([[1, 2]]), new Map([[1, 3]])], [null, undefined], ["a".repeat(50), "b"], [[1, 2, [3, 4]], [1, 2, [3, "4"]]], [{ a: 1 }, { a: 1 }], [{}, []], [-0, 0], ["abc", "abd"], [[1, 2, 3, 4, 5, 6, 7], [1, 2, 3, 4, 5, 6, 8]], [[1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 8]], [[1, 2, 3, 4, 5, 6, 7, 8, 9], [0, 2, 3, 4, 5, 6, 7, 8, 1]], [[1, [2, 3], { x: 1, y: [1] }], [[2, 3], 1, { y: [1, 2], x: 1 }]]])
		for (const [name, words] of [["deepStrictEqual"], ["strictEqual"], ["deepStrictEqual", "said"], ["notDeepStrictEqual"], ["deepEqual"]] as [string, string?][]) await tried(`${name} ${words ?? ""}`, () => { (assert as any)[name](actual, expected, words); return "fine"; });

	// url
	for (const one of ["http://user:pass@host.com:8080/p/a/t/h?query=string#hash", "//host/path", "/a/b?x=1&y=2", "mailto:a@b.c", "HTTP://EXAMPLE.com", "http://a.b/ c?d e", "javascript:alert(1)", "a.b:80/x", "file:///etc/passwd", "http://[::1]:3000/x"]) await tried(`parse ${one}`, () => ({ ...url.parse(one) }));
	await tried("parse with the query", () => url.parse("/a?x=1&x=2&y", true).query);
	await tried("resolve", () => [["/one/two/three", "four"], ["http://example.com/", "/one"], ["http://example.com/one", "../two"], ["http://a.com/b/c/d", "//x.y/z"], ["http://a.com/b", "?q"], ["http://a.com/b?c", "#h"]].map(([a, b]) => url.resolve(a, b)));
	await tried("format", () => [url.format({ protocol: "https", hostname: "x.y", port: 3, pathname: "a", query: { b: 1, c: ["d", "e"] } }), url.format(new URL("https://u:p@x.y/a?b#c"), { auth: false, fragment: false, search: false }), url.format({ host: "x", pathname: "/p", search: "q=1", hash: "h" })]);
	await tried("for a request", () => ({ ...url.urlToHttpOptions(new URL("https://a:b@x.y:81/p?q#h")) }));
	await tried("querystring", () => [querystring.parse("a=1&b=2&a=3&c=%20x+y&d"), querystring.stringify({ a: [1, "b c"], d: "é", e: true, f: null, g: NaN }), querystring.escape("a b&ü"), querystring.unescape("%41%zz"), querystring.parse("a:1;b:2", ";", ":")]);

	// Files
	const at = (name: string) => join(top, name), made = (name: string) => { try { return fs.readdirSync(at(name), { recursive: true }).map(String).sort(); } catch (error: any) { return error.code; } };
	fs.mkdirSync(at("a/b/.hidden"), { recursive: true }); fs.writeFileSync(at("a/one.txt"), "1"); fs.writeFileSync(at("a/b/two.js"), "2"); fs.writeFileSync(at("a/b/.hidden/three.js"), "3"); fs.symlinkSync("one.txt", at("a/link"));
	await tried("cp", () => { fs.cpSync(at("a"), at("c"), { recursive: true }); return [made("c"), fs.readlinkSync(at("c/link")) === at("a/one.txt")]; });
	await tried("cp a folder alone", () => fs.cpSync(at("a"), at("d")));
	await tried("cp with a filter", async () => { await fs.promises.cp(at("a"), at("e"), { recursive: true, filter: async (from) => !from.endsWith(".js") }); return made("e"); });
	await tried("cp into itself", () => fs.cpSync(at("a"), at("a/x"), { recursive: true }));
	await tried("cp what's there", () => fs.cpSync(at("a/one.txt"), at("c/one.txt"), { force: false, errorOnExist: true }));
	for (const [from, to, options] of [["a", "d"], ["a", "a/x", { recursive: true }], ["v", "v"], ["v", "a/one.txt", { force: false, errorOnExist: true }], ["a", "v", { recursive: true }], ["v", "a"], ["no", "x"]] as [string, string, any][]) { fs.writeFileSync(at("v"), ""); await tried(`cp ${from} to ${to}`, () => fs.cpSync(at(from), at(to), options)); await tried(`cp ${from} to ${to}, later`, () => fs.promises.cp(at(from), at(to), options)); }
	await tried("cp with a callback", () => new Promise((done) => fs.cp(at("a"), at("f"), { recursive: true }, (error) => done([error, made("f").length]))));
	await tried("opendir", async () => { const out = []; for await (const one of await fs.promises.opendir(at("a"))) out.push([one.name, one.isDirectory(), one.isSymbolicLink()]); const folder = fs.opendirSync(at("a")); folder.closeSync(); let code; try { folder.readSync(); } catch (error: any) { code = error.code; } return [out.sort(), code]; });
	await tried("glob", async () => { const all = async (pattern: string) => { const out = []; for await (const one of (fs.promises as any).glob(pattern, { cwd: top })) out.push(one); return out.sort(); }; return [await all("a/*.txt"), await all("**/*.js"), await all("a/b/{two,x}.js"), await all("a/b/.hidden/*"), (fs as any).globSync("a/o[mn]e.?xt", { cwd: top })]; });
	await tried("matchesGlob", () => [["/a/b.js", "/a/*.js"], ["a/b/c.js", "a/**/*.js"], ["a/.b.js", "a/*.js"], ["a/b", "a/[!c]"], ["a", "{a,b}"]].map(([name, pattern]) => (path as any).matchesGlob(name, pattern)));
	await tried("exists", () => new Promise((done) => fs.exists(at("a"), (is) => done([is, fs.existsSync(at("no"))]))));
	await tried("several parts", () => { const fd = fs.openSync(at("v"), "w+"), a = Buffer.alloc(2), b = Buffer.alloc(4); const wrote = fs.writevSync(fd, [Buffer.from("ab"), Buffer.from("cde")]), got = fs.readvSync(fd, [a, b], 0); fs.closeSync(fd); return [wrote, got, String(a), b.toString("latin1")]; });
	await tried("a disk", () => { const disk = fs.statfsSync(top); return [Object.keys(disk), disk.bsize > 0, disk.blocks >= disk.bfree]; });
	await tried("whose", () => { const { uid, gid } = fs.statSync(at("v")); fs.chownSync(at("v"), uid, gid); return uid === process.getuid!(); });

	// os, process
	await tried("os", () => [os.cpus().length > 0, Object.keys(os.cpus()[0]), Object.keys(os.cpus()[0].times), os.totalmem() > os.freemem(), os.loadavg().length, os.uptime() > 0, os.endianness(), os.version().length > 5, Object.keys(os.userInfo()), os.userInfo().uid === process.getuid!(), os.constants.signals.SIGTERM, os.constants.errno.ENOENT, os.availableParallelism() === os.cpus().length]);
	await tried("the network", () => Object.values(os.networkInterfaces()).flat().filter((one) => one!.address === "127.0.0.1"));
	await tried("process", () => [proc === process, typeof process.hrtime.bigint(), process.hrtime().length, process.hrtime([0, 0])[0] > 0, process.uptime() > 0, Object.keys(process.memoryUsage()), process.memoryUsage.rss() > 0, Object.keys(process.cpuUsage()), Object.keys(process.resourceUsage()).length, process.umask() === process.umask(), process.getgid!() >= 0, (process as any).nothing, (process as any).type, process.release.name, (process as any).getBuiltinModule("fs") === fs, (process as any).getBuiltinModule("no")]);
	await tried("a signal to nobody", () => process.kill(999999999, 0));
	await tried("a signal there isn't", () => process.kill(process.pid, "SIGNOPE" as any));
	await tried("itself", () => process.kill(process.pid, 0));
	await tried("told", () => { const out: unknown[] = []; process.once("something" as any, (one: unknown) => out.push(one)); process.emit("something" as any, 5 as any); process.emit("something" as any, 6 as any); return [out, process.listenerCount("something")]; });
	await tried("a warning", () => new Promise((done) => { process.once("warning", (one: any) => done([one.name, one.code, one.message])); process.emitWarning("careful", { type: "Mine", code: "M1" }); }));

	// The smaller ones
	await tried("timers", async () => { const out: unknown[] = [await later(1, "a"), await soon("b")]; for await (const one of ticks(1, "c")) { out.push(one); if (out.length > 3) break; } return out; });
	await tried("a timer that's stopped", () => later(1000, 1, { signal: AbortSignal.abort() }));
	await tried("performance", () => [typeof performance.now(), performance.now() < performance.now() + 1, performance.timeOrigin > 1e12, performance.mark("x").name, performance.getEntriesByName("x").length, performance.measure("y", "x").entryType]);
	await tried("channels", () => { const out: unknown[] = [], one = channels.channel("c"); const hear = (message: unknown, name: unknown) => out.push([message, name]); out.push(one.hasSubscribers); one.subscribe(hear); one.publish({ a: 1 }); out.push(channels.hasSubscribers("c"), one.unsubscribe(hear), one.hasSubscribers); return out; });
	await tried("bytes", () => [isAscii(Buffer.from("a")), isAscii(Buffer.from("é")), isUtf8(Buffer.from("é")), isUtf8(Buffer.of(0xff)), sizes.MAX_LENGTH, sizes.MAX_STRING_LENGTH]);
	await tried("threads", () => [isMainThread, threadId]);
	await tried("the cursor", async () => { const to = new PassThrough(); readline.cursorTo(to, 3); readline.cursorTo(to, 3, 4); readline.clearLine(to, 0); readline.clearLine(to, -1); readline.moveCursor(to, -2, 1); readline.clearScreenDown(to); return String(to.read()).replaceAll("\x1b", "^"); });
	await tried("lines", async () => { const from = new PassThrough(), out = []; from.end("a\r\nb\n\nc"); for await (const one of readline.createInterface({ input: from })) out.push(one); return out; });
	fs.rmSync(top, { recursive: true });
}
