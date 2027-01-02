// What goes along with work that's started: `node:async_hooks`. Run with Node 24 to write `node_along.txt` again.
import { AsyncLocalStorage, AsyncResource, createHook } from "node:async_hooks";
import { EventEmitter, on, once } from "node:events";
import fs from "node:fs";
import { execFile } from "node:child_process";
import { Readable } from "node:stream";
import { setTimeout as sleep } from "node:timers/promises";

export default async function () {
	const say = (name: string, ...all: unknown[]) => console.error("@", name, ...all.map((one) => JSON.stringify(one)));
	const fails = (run: () => unknown) => { try { run(); return "no"; } catch (error: any) { return `${error.code ?? error.name} ${error.message}`; } };
	const mine = new AsyncLocalStorage<any>(), other = new AsyncLocalStorage<any>({ defaultValue: "usual", name: "other" }), has = () => [mine.getStore(), other.getStore()];
	say("nobody", has(), other.name, mine.name);
	say("inside", mine.run(1, (a: number, b: number) => [a + b, has(), mine.run(2, has), has()], 3, 4), has());
	say("thrown", fails(() => mine.run(1, () => { throw new Error("out"); })), has());

	const ways: Record<string, (done: (what: unknown) => void) => void> = {
		timer: (done) => void setTimeout(() => done(has()), 1), immediate: (done) => void setImmediate(() => done(has())), microtask: (done) => queueMicrotask(() => done(has())), tick: (done) => process.nextTick(() => done(has())),
		then: (done) => void Promise.resolve().then(() => done(has())), caught: (done) => void Promise.reject(new Error("x")).catch(() => done(has())), finally: (done) => void Promise.resolve().finally(() => done(has())),
		awaited: async (done) => { await null; await sleep(1); done(has()); }, thenable: async (done) => { const seen = await { then: (give: any) => give(has()) }; done([seen, has()]); },
		file: (done) => fs.readFile("/dev/null", () => done(has())), promised: async (done) => { await fs.promises.stat("/"); done(has()); }, program: (done) => void execFile("/bin/echo", ["hi"], () => done(has())),
		interval: (done) => { let n = 0; const ticks = setInterval(() => { if (++n === 2) { clearInterval(ticks); done(has()); } }, 1); }, each: async (done) => { const seen = []; for await (const one of Readable.from([1, 2])) seen.push([one, mine.getStore()]); done(seen); },
		generator: async (done) => { async function* give() { yield mine.getStore(); await null; yield mine.getStore(); } const seen = []; for await (const one of give()) seen.push(one); done(seen); },
		all: async (done) => done(await Promise.all([1, 2].map((one) => mine.run(one, async () => { await sleep(3 - one); return mine.getStore(); })))),
	};
	for (const [name, way] of Object.entries(ways)) say(name, await new Promise((done) => mine.run(name, () => other.run("too", () => way(done)))), has());

	// It's who asked that counts, not who answers.
	let give = (_: unknown) => {};
	const asked = new Promise((done) => { give = done; }), waits = mine.run("asker", () => asked.then(() => mine.getStore()));
	mine.run("giver", () => give(1));
	say("asked", await waits);
	const bell = new EventEmitter(), heard: unknown[] = [];
	mine.run("listener", () => bell.on("ring", () => heard.push(mine.getStore())));
	mine.run("ringer", () => bell.emit("ring"));
	const kept = mine.run("maker", () => new AsyncResource("Bell"));
	kept.runInAsyncScope(function (this: unknown, a: number) { heard.push([this, a, mine.getStore()]); }, "self", 5);
	heard.push(mine.run("binder", () => AsyncResource.bind((a: number) => [a, mine.getStore()]))(7), mine.run("static", () => AsyncLocalStorage.bind((a: number) => [a, mine.getStore()]))(8), mine.run("shot", () => AsyncLocalStorage.snapshot())((a: number) => [a, mine.getStore()], 9));
	say("heard", heard, typeof kept.asyncId(), kept.emitDestroy() === kept, AsyncResource.bind((_a: unknown, _b: unknown) => 1).length);

	// `enterWith` lasts for the rest of this work, and for what it starts.
	const entered = async () => { mine.enterWith("entered"); const here = mine.getStore(); await null; const after = mine.getStore(); await sleep(1); return [here, after, mine.getStore()]; };
	const outside = mine.run("outer", async () => { await null; const made = await entered(); return [made, mine.getStore()]; });
	say("entered", await outside, mine.getStore());
	await new Promise<void>((done) => setTimeout(() => { mine.enterWith("timer"); setTimeout(() => { heard.length = 0; heard.push(mine.getStore()); done(); }, 1); }, 1));
	say("from a timer", heard, mine.getStore(), await new Promise((done) => setTimeout(() => done(mine.getStore()), 1)));
	say("exit", mine.run(1, () => [mine.exit(has), has()]), other.run("stays", () => mine.run(1, () => mine.exit(has))), mine.run(1, () => { mine.disable(); return has(); }), other.run("stays", () => mine.run(1, () => { mine.disable(); return has(); })), other.run(undefined, has));
	// Who waits with the same map loses the value; who made a map of its own before keeps it.
	const waiting = (run: (see: () => void) => void) => new Promise((done) => mine.run("old", () => run(() => setTimeout(() => done([mine.getStore(), other.getStore()]), 1))));
	say("disabled while it waits", await waiting((see) => { see(); mine.disable(); }), await waiting((see) => { other.run(1, see); mine.disable(); }), await waiting((see) => { see(); other.run(1, () => mine.disable()); }), await waiting((see) => { see(); mine.disable(); mine.enterWith("new"); }), await new Promise((done) => mine.run("old", async () => { Promise.resolve().then(() => done(mine.getStore())); mine.disable(); })), mine.run(1, () => { mine.run(1, () => mine.disable()); return mine.getStore(); }), mine.run(1, () => { mine.run(2, () => mine.disable()); return mine.getStore(); }));
	const third = new AsyncLocalStorage({ name: 5 as any });
	say("entered inside", mine.run(1, () => { third.enterWith("stays"); return 3; }), mine.getStore(), third.getStore(), third.name);
	{ const scope = (mine as any).withScope(7), at = mine.getStore(); scope[Symbol.dispose](); const after = mine.getStore(); mine.enterWith("later"); scope.dispose(); say("a scope", at, after, mine.getStore(), scope.constructor.name, Object.keys(scope)); mine.enterWith(undefined as any); }
	say("many", await Promise.all(Array.from({ length: 200 }, (_, i) => mine.run(i, async () => { for (let n = 0; n < 5; n++) { await (n % 2 ? sleep(0) : null); if (mine.getStore() !== i) return "mixed up"; } return "own"; }))).then((all) => new Set(all).size === 1 && all[0]));
	const failing = mine.run("failing", async () => { try { await Promise.reject(new Error("no")); } catch { return mine.getStore(); } });
	say("failing", await failing);
	say("wrong", fails(() => new AsyncLocalStorage(1 as any)), fails(() => new AsyncResource(1 as any)), fails(() => AsyncResource.bind(1 as any)), fails(() => createHook({ init: 1 as any })), typeof createHook({}).enable().disable);
	setTimeout(() => bell.emit("late", 1), 1);
	say("once", await mine.run("waits", async () => [await once(bell, "late"), mine.getStore()]), typeof on);
}
