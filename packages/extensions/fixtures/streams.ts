// Node's streams, files as streams, programs and web streams: what an extension sees has to be what it sees in Node.
import { spawn } from "node:child_process";
import { EventEmitter, once } from "node:events";
import fs from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import stream, { Duplex, PassThrough, Readable, Transform, Writable, pipeline as pipe } from "node:stream";
import { buffer, json, text } from "node:stream/consumers";
import { finished, pipeline } from "node:stream/promises";

export default async function () {
	const say = (name: string, ...all: unknown[]) => console.error("@", name, ...all.map((one) => typeof one === "string" ? one : JSON.stringify(one)));
	const tried = async (name: string, run: () => unknown) => { try { say(name, await run()); } catch (error: any) { say(name, "threw", error.name, error.code ?? "", error.message); } };
	const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
	const heard = (one: EventEmitter, names: string[], out: string[], who = "") => { for (const name of names) one.on(name, (...all) => out.push(who + name + (all.length && !(all[0] instanceof Object) ? `=${String(all[0])}` : ""))); };
	const top = fs.mkdtempSync(join(tmpdir(), "serum-streams-"));

	say("the module", typeof stream, (stream as any).Stream === stream, stream.Readable === Readable, new Readable() instanceof stream, new Readable() instanceof EventEmitter, Object.keys(stream.promises));
	await tried("a list", async () => { const out = []; for await (const one of Readable.from(["a", "b", 3, { c: 1 }])) out.push(one); return out; });
	await tried("a text is one piece", async () => { const out = []; for await (const one of Readable.from("hello")) out.push(one); return out; });
	await tried("helpers", async () => [await Readable.from([1, 2, 3, 4]).filter((n) => n % 2 === 0).map(async (n) => n * 10).toArray(), await Readable.from([1, 2, 3]).reduce((a, b) => a + b, 0), await Readable.from([1, 2, 3]).take(2).toArray(), await Readable.from([1, 2, 3]).some((n) => n > 2), await Readable.from([[1, 2], [3]]).flatMap((n) => n).toArray()]);
	await tried("read by hand", async () => {
		const from = new Readable({ read() {} }), out: unknown[] = [];
		from.push("abc"); from.push("defg"); from.push(null);
		await once(from, "readable");
		out.push(from.readableLength, String(from.read(2)), String(from.read(5)), from.read(1), from.readableEnded);
		return out;
	});
	await tried("letters that come in halves", async () => { const from = new Readable({ read() {} }); from.setEncoding("utf8"); const all = Buffer.from("aé€😀z"); for (const byte of all) from.push(Buffer.of(byte)); from.push(null); const out = []; for await (const one of from) out.push(one); return out.join("|"); });
	await tried("full and drained", async () => {
		const out: string[] = [], to = new Writable({ highWaterMark: 4, write(data, _encoding, done) { out.push(String(data)); setTimeout(done, 5); } });
		heard(to, ["drain", "finish", "close"], out);
		out.push(String(to.write("ab")), String(to.write("cd")), String(to.writableNeedDrain), String(to.writableLength));
		await once(to, "drain");
		to.end("x"); await once(to, "close");
		return out;
	});
	await tried("several at once", async () => { const out: unknown[] = [], to = new Writable({ writev(all, done) { out.push(all.map((one) => String(one.chunk))); done(); } }); to.cork(); to.write("a"); to.write("b"); to.uncork(); to.end("c"); await finished(to); return out; });
	await tried("write after end", () => new Promise((done) => { const to = new PassThrough(); to.on("error", (error: any) => done([error.code, error.message])); to.end(); to.write("x"); }));
	await tried("null isn't a piece", () => new PassThrough().write(null as any));
	await tried("a number isn't a piece", () => new PassThrough().write(5 as any));
	await tried("no _write", () => new Promise((done) => { const to = new Writable(); to.on("error", (error: any) => done([error.code, error.message])); to.write("x"); }));
	await tried("a pipeline", async () => {
		const out: string[] = [];
		await pipeline(Readable.from(["a", "b", "c"]), new Transform({ transform(data, _encoding, done) { done(null, String(data).toUpperCase()); }, flush(done) { this.push("!"); done(); } }), async function* (from) { for await (const one of from) yield `<${one}>`; }, new Writable({ write(data, _encoding, done) { out.push(String(data)); done(); } }));
		return out;
	});
	await tried("a pipeline that breaks", () => { const from = new PassThrough(), to = new PassThrough(); from.write("x"); setTimeout(() => from.destroy(new RangeError("no more")), 5); return pipeline(from, to); });
	await tried("a pipeline that's stopped", () => { const stop = new AbortController(); setTimeout(() => stop.abort(), 5); return pipeline(new PassThrough(), new PassThrough(), { signal: stop.signal }); });
	await tried("with a callback", () => new Promise((done) => pipe(Readable.from(["q"]), new PassThrough().resume(), (error) => done(error ?? "no error"))));
	await tried("closed too early", () => { const from = new PassThrough(); setTimeout(() => from.destroy(), 5); return finished(from); });
	await tried("the order of it all", async () => {
		const out: string[] = [], from = new PassThrough(), to = new PassThrough();
		heard(from, ["pipe", "end", "finish", "close", "unpipe"], out, "from "); heard(to, ["pipe", "data", "end", "finish", "close", "unpipe"], out, "to ");
		from.pipe(to); from.write("one"); from.end("two"); await finished(to);
		await wait(5);
		return out;
	});
	await tried("destroyed", async () => { const out: string[] = [], one = new Duplex({ read() {}, write(_data, _encoding, done) { done(); }, destroy(error, done) { out.push(`_destroy ${error?.message}`); done(error); } }); heard(one, ["close"], out); one.on("error", (error) => out.push(error.message)); one.destroy(new Error("bye")); one.destroy(new Error("again")); out.push(String(one.destroyed)); await once(one, "close").catch(() => {}); await wait(5); return [...out, one.errored?.message, one.closed]; });
	await tried("objects", async () => { const one = new Transform({ readableObjectMode: true, transform(data, _encoding, done) { done(null, { size: data.length }); } }); one.end("four"); return [await one.toArray(), one.readableObjectMode, one.writableObjectMode, one.readableHighWaterMark, one.writableHighWaterMark]; });
	await tried("older ways", async () => { function Old(this: any) { (Transform as any).call(this); } Object.setPrototypeOf(Old.prototype, Transform.prototype); Object.setPrototypeOf(Old, Transform); Old.prototype._transform = function (data: any, _encoding: any, done: any) { done(null, `${data}${data}`); }; const one = new (Old as any)(); one.end("ab"); return [await text(one), one instanceof Transform, one instanceof Readable]; });
	await tried("gathered", async () => [await text(Readable.from(["a", "é"])), await json(Readable.from(['{"a":', "1}"])), (await buffer(Readable.from([Buffer.from("xy")]))).toString("hex")]);
	await tried("paused", async () => { const from = Readable.from(["a", "b"]), out: unknown[] = [from.readableFlowing]; from.on("data", (one) => out.push(one)); out.push(from.readableFlowing); from.pause(); out.push(from.isPaused(), from.readableFlowing); await wait(10); from.resume(); await once(from, "end"); return out; });
	await tried("compose", async () => { const both = (stream as any).compose(async function* (from: any) { for await (const one of from) yield String(one) + "1"; }, async function* (from: any) { for await (const one of from) yield String(one) + "2"; }); both.end("a"); return await text(both); });

	// Files
	const file = join(top, "a.txt");
	await tried("into a file", async () => { const out: string[] = [], to = fs.createWriteStream(file); heard(to, ["ready", "finish", "close", "error"], out); to.on("open", (fd) => out.push(typeof fd)); to.write("héllo "); to.end("wörld\n"); await once(to, "close"); return [out, to.bytesWritten, to.path === file, to.pending, fs.readFileSync(file, "utf8")]; });
	await tried("out of a file", async () => { const out: string[] = [], from = fs.createReadStream(file, { encoding: "utf8", highWaterMark: 4 }); heard(from, ["ready", "end", "close", "data"], out); await once(from, "close"); return [out, from.bytesRead]; });
	await tried("a part of a file", () => text(fs.createReadStream(file, { start: 1, end: 5 })));
	await tried("at the end of a file", async () => { const to = fs.createWriteStream(file, { flags: "a" }); to.end("more"); await finished(to); return fs.readFileSync(file, "utf8"); });
	await tried("in the middle of a file", async () => { const to = fs.createWriteStream(file, { flags: "r+", start: 2 }); to.end("XX"); await finished(to); return fs.readFileSync(file, "latin1"); });
	await tried("no such file", () => new Promise((done) => fs.createReadStream("/no/such/file").on("error", (error: any) => done([error.code, error.syscall, error.path, error.message]))));
	await tried("no such folder", () => new Promise((done) => fs.createWriteStream("/no/such/file").on("error", (error: any) => done([error.code, error.message]))));
	await tried("a wrong range", () => fs.createReadStream(file, { start: 5, end: 2 }));
	await tried("a copy", async () => { await pipeline(fs.createReadStream(file), fs.createWriteStream(join(top, "b.txt"))); return fs.readFileSync(join(top, "b.txt")).equals(fs.readFileSync(file)); });
	await tried("with a callback, a number", () => new Promise((done) => fs.open(file, "r", (error, fd) => { const made = typeof fd; fs.close(fd, () => done([error, made])); })));
	await tried("a handle's stream", async () => { const handle = await fs.promises.open(file); return await text(handle.createReadStream({ start: 0, end: 1 })); });

	// Programs
	await tried("a program", async () => {
		const child = spawn("sh", ["-c", "cat; echo problem >&2; exit 3"]), out: string[] = [];
		for (const name of ["spawn", "exit", "close"]) child.on(name, (...all) => out.push(`${name} ${all.join()}`));
		child.stdin.write("in "); child.stdin.end("and out");
		const [said, trouble] = await Promise.all([text(child.stdout), text(child.stderr), once(child, "close")]);
		return [out, said, trouble, child.stdin instanceof Writable, child.stdout instanceof Readable, child.stdio.length];
	});
	await tried("through a program", async () => { const child = spawn("tr", ["a-z", "A-Z"]), to = join(top, "c.txt"); await Promise.all([pipeline(Readable.from(["abc", "def"]), child.stdin), pipeline(child.stdout, fs.createWriteStream(to))]); return fs.readFileSync(to, "utf8"); });
	await tried("one that nobody reads", async () => { const child = spawn("echo", ["hi"]); return [await once(child, "close"), child.stdout.destroyed, child.stdin.destroyed]; });
	await tried("no such program", async () => { const child = spawn("/no/such/program"); const [error]: any = await once(child, "error"); return [error.code, error.syscall, child.pid ?? "no pid"]; });
	await tried("much to read", async () => { const child = spawn("sh", ["-c", "i=0; while [ $i -lt 20000 ]; do echo line$i; i=$((i+1)); done"]); let size = 0, last = ""; for await (const one of child.stdout) { size += one.length; last = String(one).slice(-10); } return [size, last]; });

	// Web streams
	await tried("to the web and back", async () => [await text(Readable.fromWeb(new ReadableStream({ start(one) { one.enqueue(new TextEncoder().encode("web")); one.close(); } }) as any)), await new Response(Readable.toWeb(Readable.from([Buffer.from("node")])) as any).text()]);
	await tried("a web transform", async () => { const out: string[] = []; await new ReadableStream({ start(one) { one.enqueue("a"); one.enqueue("b"); one.close(); } }).pipeThrough(new TransformStream({ transform(one, to) { to.enqueue(one + one); }, flush(to) { to.enqueue("end"); } })).pipeTo(new WritableStream({ write(one) { out.push(one); }, close() { out.push("closed"); } })); return out; });
	await tried("a web transform that breaks", async () => { await new ReadableStream({ start(one) { one.enqueue("a"); } }).pipeThrough(new TransformStream({ transform() { throw new RangeError("not that"); } })).pipeTo(new WritableStream()); });
	await tried("text through the web", async () => { const out: string[] = []; for await (const one of new ReadableStream({ start(to) { for (const byte of new TextEncoder().encode("é€")) to.enqueue(Uint8Array.of(byte)); to.close(); } }).pipeThrough(new TextDecoderStream() as any) as any) out.push(one); return out; });
	await tried("a writer", async () => { const out: unknown[] = [], to = new WritableStream({ write(one) { out.push(one); } }, { highWaterMark: 2 } as any), writer = to.getWriter(); out.push(to.locked, writer.desiredSize); writer.write(1); out.push(writer.desiredSize); await writer.ready; await writer.close(); out.push(writer.desiredSize); await writer.closed; return out; });
	fs.rmSync(top, { recursive: true });
}
