// Corners that the other fixtures left out. Run with Node 24 to write `node_edges.txt` again.
import assert from "node:assert";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { PassThrough, Readable } from "node:stream";
import { once } from "node:events";
import { deprecate } from "node:util";

export default async function () {
	const say = (name: string, ...all: unknown[]) => console.error("@", name, ...all.map((one) => JSON.stringify(one)));
	const fails = (run: () => unknown) => { try { run(); return "no"; } catch (error: any) { return error.code ?? error.message; } };
	const folder = fs.mkdtempSync(path.join(os.tmpdir(), "edges-")), file = path.join(folder, "file");

	// --- Alike, or not
	class Named { a = 1; }
	say("another kind", fails(() => assert.deepStrictEqual(new Named(), { a: 1 })), fails(() => assert.deepEqual(new Named(), { a: 1 })), fails(() => assert.deepStrictEqual(Object.create(null), {})));
	const round: any = { x: 1 }, other: any = { x: 1, me: { x: 2 } }, same: any = { x: 1 };
	round.me = round; same.me = same; other.me.me = other;
	say("round", fails(() => assert.deepStrictEqual(round, same)), fails(() => assert.deepStrictEqual(round, other)), fails(() => assert.deepStrictEqual(round, { x: 1, me: { x: 1, me: { x: 1, me: 3 } } })));

	// --- Streams over files
	fs.writeFileSync(file, "0123456789");
	const middle = fs.createWriteStream(file, { flags: "r+", start: 3 });
	middle.write("ab"); middle.write("cd"); middle.end("e");
	const [fd] = await once(middle, "open") as [number];
	await once(middle, "close");
	say("in the middle", fs.readFileSync(file, "utf8"), middle.bytesWritten, fails(() => fs.fstatSync(fd)));
	const hex = fs.createWriteStream(file, { encoding: "hex" });
	hex.end("68656c6c6f");
	await once(hex, "close");
	say("in hex", fs.readFileSync(file, "utf8"));
	const reader = fs.createReadStream(file), [read] = await once(reader, "open") as [number];
	reader.resume();
	await once(reader, "close");
	say("closed", fails(() => fs.fstatSync(read)));

	// --- Streams of the web
	let why: unknown = "nothing";
	const web = Readable.fromWeb(new ReadableStream({ pull(to) { to.enqueue("a"); }, cancel(reason) { why = reason?.message ?? reason; } }) as any);
	web.on("error", () => {});
	await once(web, "readable");
	web.destroy(new Error("enough"));
	await new Promise((done) => setTimeout(done, 20));
	say("given up", why);
	const early: unknown[] = [], idle = new TransformStream({ start(to) { early.push(to.desiredSize); }, transform(one, to) { early.push(`transform ${one}`); to.enqueue(one); } }), push = idle.writable.getWriter();
	early.push(push.desiredSize); void push.write(1); await new Promise((done) => setTimeout(done, 20));
	early.push(push.desiredSize, "reading"); early.push((await idle.readable.getReader().read()).value);
	say("not before somebody reads", early);
	const order: string[] = [], through = new TransformStream({ transform(one, to) { order.push(`transform ${one}`); to.enqueue(one); } }, undefined, { highWaterMark: 1 }), into = through.writable.getWriter();
	for (const one of ["a", "b", "c"]) void into.write(one).then(() => order.push(`written ${one}`));
	await new Promise((done) => setTimeout(done, 20));
	order.push("reading");
	const from = through.readable.getReader();
	for (let i = 0; i < 3; i++) { await from.read(); await new Promise((done) => setTimeout(done, 5)); }
	say("one at a time", order);
	let go = () => {};
	const slow = new WritableStream({ write: () => new Promise<void>((done) => { go = done; }) }).getWriter(), steps: string[] = [];
	await slow.ready;
	steps.push(`free ${slow.desiredSize}`);
	void slow.write("a");
	void slow.ready.then(() => steps.push(`ready ${slow.desiredSize}`));
	await new Promise((done) => setTimeout(done, 10));
	steps.push(`busy ${slow.desiredSize}`);
	go();
	await new Promise((done) => setTimeout(done, 10));
	say("ready", steps);

	const pause = (time = 10) => new Promise((done) => setTimeout(done, time));
	for (const [name, strategy] of [["usual", undefined], ["nothing held", { highWaterMark: 0 }], ["three held", { highWaterMark: 3 }], ["by size", { highWaterMark: 5, size: (one: string) => one.length }], ["counted", new CountQueuingStrategy({ highWaterMark: 2 })]] as [string, any][]) {
		const seen: string[] = [];
		let n = 0, own: any;
		const counted = new ReadableStream({ start(one) { own = one; seen.push(`start ${one.desiredSize}`); }, pull(one) { one.enqueue("x".repeat(++n)); seen.push(`pull ${n} ${one.desiredSize}`); if (n === 7) one.close(); } }, strategy);
		await pause();
		seen.push("reading");
		const reader = counted.getReader();
		seen.push((await reader.read()).value!);
		await pause();
		seen.push(`left ${own.desiredSize}`);
		for (;;) { const { value, done } = await reader.read(); if (done) break; seen.push(value!); }
		await reader.closed;
		seen.push(`over ${own.desiredSize}`);
		say(`held: ${name}`, seen);
	}
	const broken = new ReadableStream({ start(one) { one.enqueue(1); one.enqueue(2); one.error(new Error("broke")); } }).getReader();
	say("broken", await broken.read().catch((error) => error.message), await broken.closed.catch((error) => `closed ${error.message}`));
	const late: string[] = [], empty = new ReadableStream({ pull() { late.push("pull"); } }), waiting = empty.getReader().read();
	await pause();
	say("pulled once", late, await Promise.race([waiting, pause(5).then(() => "waits")]));
	say("pull fails", await new ReadableStream({ pull() { throw new Error("no more"); } }).getReader().read().catch((error) => error.message), await new ReadableStream({ start: () => Promise.reject(new Error("no start")) }).getReader().read().catch((error) => error.message));
	let pulls = 0;
	const [one, two] = new ReadableStream({ pull(to) { to.enqueue(++pulls); if (pulls === 4) to.close(); } }).tee(), all = async (from: ReadableStream) => { const list = []; for await (const each of from as any) list.push(each); return list; };
	say("twice", await all(one), await all(two), pulls);
	const sized = new WritableStream({ write: () => pause(1) as Promise<void> }, { highWaterMark: 4, size: (one: string) => one.length }).getWriter(), sizes = [sized.desiredSize];
	void sized.write("abc"); sizes.push(sized.desiredSize); void sized.write("de"); sizes.push(sized.desiredSize); await sized.ready; sizes.push(sized.desiredSize); await sized.close(); sizes.push(sized.desiredSize);
	say("written by size", sizes);
	say("through two", await all(new ReadableStream({ start(to) { for (const each of ["a", "b", "c"]) to.enqueue(each); to.close(); } }).pipeThrough(new TransformStream({ transform: (each, to) => { to.enqueue(each); to.enqueue(each.toUpperCase()); } })).pipeThrough(new TransformStream({ transform: async (each, to) => { await pause(1); if (each !== "B") to.enqueue(`${each}!`); }, flush: (to) => to.enqueue("end") }))));
	say("nothing to do", await all(new ReadableStream({ start(to) { to.enqueue(1); to.enqueue(2); to.close(); } }).pipeThrough(new TransformStream())));
	say("wrong", fails(() => new ReadableStream({}, { highWaterMark: -1 })), fails(() => new ReadableStream({}, { highWaterMark: NaN })));

	// --- Old names, missing names, the cursor
	const told: string[] = [], listen = (one: Error) => { told.push(one.message); };
	process.on("warning", listen);
	const old = deprecate((a: number) => a + 1, "old is old");
	say("old", old(1), old(2));
	await new Promise((done) => setTimeout(done, 20));
	process.off("warning", listen);
	say("told", told);
	say("missing", typeof (os as any).nope, "nope" in os, typeof (fs as any).nope);
	const to = new PassThrough();
	readline.moveCursor(to, 0, -2); readline.moveCursor(to, -1, 3); readline.moveCursor(to, 0, 0); readline.cursorTo(to, 2, 1);
	say("moves", String(to.read()));

	// --- Node's modules in packages that esbuild bundled
	const toESM = (module: any) => { const made: any = module.__esModule ? {} : Object.defineProperty({}, "default", { value: module, enumerable: true }); for (const key of Object.getOwnPropertyNames(module)) if (!Object.hasOwn(made, key)) Object.defineProperty(made, key, { get: () => module[key], enumerable: Object.getOwnPropertyDescriptor(module, key)!.enumerable }); return made; };
	for (const [name, key] of [["path", "join"], ["fs", "readFileSync"], ["os", "homedir"], ["events", "once"], ["util", "inspect"], ["stream", "Readable"], ["url", "parse"], ["assert", "ok"], ["crypto", "createHash"], ["child_process", "spawn"], ["buffer", "Buffer"], ["fs/promises", "readFile"], ["readline", "createInterface"], ["tty", "isatty"], ["process", "cwd"]]) {
		const made = toESM(process.getBuiltinModule(name));
		say(`bundled ${name}`, typeof made.default?.[key], typeof made[key], Object.keys(made).includes(key));
	}

	// --- Folders
	const tree = path.join(folder, "tree"), deep = path.join(tree, "a", "b");
	fs.mkdirSync(deep, { recursive: true });
	for (const one of [path.join(tree, "x.ts"), path.join(tree, "a", "y.ts"), path.join(deep, "z.ts"), path.join(deep, "z.js")]) fs.writeFileSync(one, "");
	fs.chmodSync(path.join(tree, "a"), 0o711);
	fs.cpSync(tree, path.join(folder, "copy"), { recursive: true });
	say("the same mode", (fs.statSync(path.join(folder, "copy", "a")).mode & 0o777).toString(8));
	const glob = (...all: any[]) => (fs as any).globSync(...all).map((one: any) => typeof one === "string" ? one : one.name).sort();
	say("without", glob("**/*.ts", { cwd: tree }), glob("**/*.ts", { cwd: tree, exclude: (one: string) => path.basename(one) === "b" }), glob("**/*.ts", { cwd: tree, withFileTypes: true, exclude: (one: any) => one.name === "a" }), glob("**/*.ts", { cwd: tree, exclude: ["a/b/**"] }), glob("*/*.ts", { cwd: tree }));
	fs.rmSync(folder, { recursive: true });
}
