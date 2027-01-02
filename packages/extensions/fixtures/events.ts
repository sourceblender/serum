// Node's events and `util`: what an extension sees has to be what it sees in Node.
import { EventEmitter, errorMonitor, getEventListeners, on, once, setMaxListeners } from "node:events";
import events from "node:events";
import { Readable } from "node:stream";
import util, { inspect, isDeepStrictEqual, parseArgs, promisify, types } from "node:util";

export default async function () {
	const say = (name: string, ...all: unknown[]) => console.error("@", name, ...all.map((one) => typeof one === "string" ? one : JSON.stringify(one)));
	const tried = async (name: string, run: () => unknown) => { try { say(name, await run()); } catch (error: any) { say(name, "threw", error.name, error.code ?? "", error.message); } };
	const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

	await tried("the module", () => [typeof events, events === EventEmitter, (events as any).EventEmitter === EventEmitter, events.defaultMaxListeners, events.once === once]);
	await tried("nothing a class made of it would take for its own", () => { class Mine extends EventEmitter {} return ["default" in Mine, "__esModule" in Mine, "default" in Readable, "__esModule" in Readable]; });
	await tried("the order", () => { const one = new EventEmitter(), out: unknown[] = []; one.on("a", () => out.push(1)); one.prependListener("a", () => out.push(0)); one.once("a", () => out.push("once")); one.prependOnceListener("a", () => out.push("first")); out.push(one.emit("a", 1), one.emit("a"), one.emit("b")); return out; });
	await tried("who's listening", () => { const one = new EventEmitter(), run = () => {}, s = Symbol("s"); one.on("a", run).once("a", run).on(s, run); return [one.listenerCount("a"), one.listenerCount("a", run), one.eventNames().map(String), one.listeners("a").every((each) => each === run), one.rawListeners("a")[1] !== run, one.getMaxListeners(), one.setMaxListeners(3).getMaxListeners()]; });
	await tried("new and gone", () => { const one = new EventEmitter(), out: unknown[] = [], run = () => {}; one.on("newListener", (name) => out.push(`new ${name} ${one.listenerCount(name)}`)); one.on("removeListener", (name) => out.push(`gone ${name} ${one.listenerCount(name)}`)); one.on("a", run); one.off("a", run); one.once("a", run); one.emit("a"); one.on("b", run); one.removeAllListeners("b"); return out; });
	await tried("gone while it's told", () => { const one = new EventEmitter(), out: unknown[] = []; const b = () => out.push("b"); one.on("a", () => { out.push("a"); one.off("a", b); }); one.on("a", b); one.emit("a"); one.emit("a"); return out; });
	await tried("an error nobody hears", () => new EventEmitter().emit("error", new RangeError("oh")));
	await tried("an error that's a text", () => new EventEmitter().emit("error", "oh"));
	await tried("an error that's a thing", () => new EventEmitter().emit("error", { a: 1 }));
	await tried("no error at all", () => new EventEmitter().emit("error"));
	await tried("watched", () => { const one = new EventEmitter(), out: unknown[] = []; one.on(errorMonitor, (error) => out.push(`saw ${error.message}`)); try { one.emit("error", new Error("x")); } catch (error: any) { out.push(`threw ${error.message}`); } return out; });
	await tried("not a function", () => new EventEmitter().on("a", 5 as any));
	await tried("a wrong most", () => new EventEmitter().setMaxListeners(-1));
	await tried("older ways", () => { function Old(this: any) { EventEmitter.call(this); this.own = 1; } util.inherits(Old as any, EventEmitter); const one = new (Old as any)(); let heard = 0; one.on("x", () => heard++); one.emit("x"); return [heard, one.own, one instanceof EventEmitter, (Old as any).super_ === EventEmitter]; });
	await tried("mixed in", () => { const one: any = Object.assign({}, EventEmitter.prototype); let heard = 0; one.on("x", (n: number) => { heard += n; }); one.emit("x", 2); return heard; });
	await tried("rejections", async () => { const one = new EventEmitter({ captureRejections: true }); one.on("a", async () => { throw new Error("later"); }); const heard = once(one, "error"); one.emit("a"); return (await heard).map((error) => error.message); });
	await tried("once", async () => { const one = new EventEmitter(); setTimeout(() => one.emit("a", 1, 2), 1); return [await once(one, "a"), one.eventNames()]; });
	await tried("once, and an error", () => { const one = new EventEmitter(); setTimeout(() => one.emit("error", new Error("no")), 1); return once(one, "a"); });
	await tried("once, stopped", () => once(new EventEmitter(), "a", { signal: AbortSignal.abort() }));
	await tried("on", async () => { const one = new EventEmitter(), out: unknown[] = []; setTimeout(() => { one.emit("a", 1); one.emit("a", 2, 3); one.emit("end"); }, 1); for await (const all of on(one, "a", { close: ["end"] } as any)) out.push(all); return out; });
	await tried("on, stopped", async () => { const stop = new AbortController(), out: unknown[] = []; const one = new EventEmitter(); setTimeout(() => { one.emit("a", 1); stop.abort(); }, 1); try { for await (const all of on(one, "a", { signal: stop.signal })) out.push(all); } catch (error: any) { out.push(error.name, error.code); } return [out, one.listenerCount("a")]; });
	await tried("a target", () => { const one = new EventTarget(), out: unknown[] = []; const run = (event: Event) => out.push([event.type, event.target === one, event.eventPhase, event.cancelable]); one.addEventListener("a", run); one.addEventListener("a", run); one.addEventListener("a", { handleEvent: () => out.push("thing") }, { once: true }); out.push(one.dispatchEvent(new Event("a")), one.dispatchEvent(new Event("a"))); one.removeEventListener("a", run); out.push(one.dispatchEvent(new Event("a")), getEventListeners(one, "a").length); return out; });
	await tried("prevented", () => { const one = new EventTarget(), out: unknown[] = []; one.addEventListener("a", (event) => { event.preventDefault(); event.stopImmediatePropagation(); out.push(event.defaultPrevented); }); one.addEventListener("a", () => out.push("not me")); out.push(one.dispatchEvent(new Event("a", { cancelable: true }))); return out; });
	await tried("custom", () => { const one = new CustomEvent("a", { detail: { b: 1 } }); return [one.detail, one instanceof Event, one.isTrusted, one.bubbles, String(one)]; });
	await tried("a signal", () => { const stop = new AbortController(), out: unknown[] = []; stop.signal.onabort = (event) => out.push("on", event.type); stop.signal.addEventListener("abort", (event) => out.push("heard", event.target === stop.signal, event.isTrusted), { once: true }); stop.abort(new Error("why")); stop.abort(); return [out, stop.signal.aborted, (stop.signal.reason as Error).message, stop.signal instanceof EventTarget]; });
	await tried("a listener with a signal", () => { const one = new EventTarget(), stop = new AbortController(); let heard = 0; one.addEventListener("a", () => heard++, { signal: stop.signal }); one.dispatchEvent(new Event("a")); stop.abort(); one.dispatchEvent(new Event("a")); return heard; });
	await tried("disposable", () => { setMaxListeners(20, new EventTarget()); const one = new EventTarget(); const { dispose }: any = { dispose: (events as any).addAbortListener(new AbortController().signal, () => {}) }; return [typeof dispose[Symbol.dispose], getEventListeners(one, "a")]; });

	// util
	const tied: any = { a: 1 }; tied.self = tied;
	const broken = Promise.reject("no"); broken.catch(() => {});
	class Thing { #hidden = 1; shown = 2; get both() { return this.#hidden; } }
	for (const [name, value] of Object.entries({
		simple: { a: 1, "b-c": "it's", d: [1, , 3], e: undefined, f: null, g: -0, h: 10n, i: Symbol("x"), j: () => {}, k: class A {}, l: function named() {} },
		deep: { a: { b: { c: { d: 1 } } } }, tied, map: new Map<unknown, unknown>([["a", 1], [{ b: 1 }, new Set([1, "2"])]]), date: new Date(0), regexp: /a\/b/gi, bytes: Buffer.from("hi"), typed: new Uint16Array([1, 2]), thing: new Thing(),
		nothing: Object.create(null), getter: { get a() { return 1; }, set b(_: number) {}, get c() { return 1; }, set c(_: number) {} }, long: Array.from({ length: 120 }, (_, i) => i), text: "a\n'b'", texts: ["a".repeat(80), "b"], promise: Promise.resolve(4), broken, much: Buffer.alloc(60, 1), waiting: new Promise(() => {}), boxed: [new String("x"), new Number(3)], empty: [{}, [], new Map()], weak: new WeakMap(), tag: { [Symbol.toStringTag]: "Tag" }, own: { [inspect.custom]: (depth: number, options: any) => `own ${depth} ${typeof options.stylize}` },
	})) await tried(`inspect ${name}`, () => inspect(value));
	await tried("inspect with choices", () => [inspect({ a: { b: 1 }, c: "x" }, { colors: true }), inspect({ b: 1, a: 2 }, { sorted: true, compact: false }), inspect({ a: { b: { c: {} } } }, { depth: 0 }), inspect({ a: 1, b: 2 }, { breakLength: 5 }), inspect("x".repeat(20), { maxStringLength: 5 }), inspect({ get a() { return 1; } }, { getters: true }), inspect([1, 2, 3], { maxArrayLength: 1 })]);
	await tried("inspect an error", () => { const error: any = new TypeError("bad", { cause: "it" }); error.stack = "TypeError: bad\n    at here"; error.code = "E"; return inspect(error); });
	await tried("format", () => [util.format("%s %d %i %f %j %o %O %c %%", "a", "42.5", "42.5", "1.5", { a: 1 }, [1], { b: 2 }, "css"), util.format("%s", { a: { b: 1 } }, 5, "x"), util.format(1, "a", { c: 1 }), util.format("%s %s", "one"), util.format("%s", 12n, Symbol("q")), util.format("%d", "x"), util.format("a%", 1)]);
	await tried("alike", () => [[{ a: 1, b: [1, 2] }, { b: [1, 2], a: 1 }], [[1, 2], [1, 2, 3]], [new Set([1, { a: 1 }]), new Set([{ a: 1 }, 1])], [new Map([["a", { b: 1 }]]), new Map([["a", { b: 2 }]])], [NaN, NaN], [0, -0], [new Date(1), new Date(1)], [/a/g, /a/i], [{ a: undefined }, {}], [Object(1), Object(1)], [new Uint8Array([1]), new Uint8Array([1])], [new Uint8Array([1]), new Int8Array([1])], [[1], { 0: 1 }], [tied, tied], [new Error("a"), new Error("a")], [new Error("a"), new TypeError("a")]].map(([a, b]) => isDeepStrictEqual(a, b)));
	await tried("promisify", async () => { const later = promisify((a: number, done: (error: Error | null, value?: number) => void) => setTimeout(() => a < 0 ? done(new Error("less")) : done(null, a * 2), 0)); return [await later(4), await later(-1).catch((error) => error.message), await promisify(setTimeout)(1, "t")]; });
	await tried("promisify what it isn't", () => promisify(5 as any));
	await tried("callbackify", () => new Promise((done) => util.callbackify(async (a: number) => a + 1)(1, (error, value) => done([error, value]))));
	await tried("callbackify nothing", () => new Promise((done) => util.callbackify(async () => { throw null; })((error: any) => done([error.code, error.message]))));
	await tried("deprecate", async () => { const heard: string[] = [], hear = (warning: any) => heard.push(`${warning.name} ${warning.code} ${warning.message}`); process.on("warning", hear); const old = util.deprecate((a: number) => a + 1, "old is old", "OLD1"); const got = [old(1), old(2)]; await wait(5); process.off("warning", hear); return [got, heard]; });
	await tried("types", () => [types.isDate(new Date()), types.isDate({}), types.isRegExp(/a/), types.isPromise(Promise.resolve()), types.isPromise({ then() {} }), types.isMap(new Map()), types.isAsyncFunction(async () => {}), types.isGeneratorFunction(function* () {}), types.isNativeError(new TypeError()), types.isTypedArray(Buffer.alloc(1)), types.isUint8Array(new Uint8Array()), types.isBoxedPrimitive(Object("a")), types.isArrayBuffer(new ArrayBuffer(1)), types.isSetIterator(new Set().values()), types.isProxy({})]);
	await tried("words to choices", () => { const { values, positionals } = parseArgs({ args: ["-v", "--name=x", "--many", "1", "--many", "2", "rest", "--no-color"], options: { verbose: { type: "boolean", short: "v" }, name: { type: "string" }, many: { type: "string", multiple: true }, color: { type: "boolean" }, quiet: { type: "boolean", default: true } }, allowPositionals: true, allowNegative: true }); return [values, positionals]; });
	await tried("an unknown choice", () => parseArgs({ args: ["--what"], options: {} }));
	await tried("small ones", () => [util.stripVTControlCharacters("\x1b[31mred\x1b[0m"), util.styleText("red", "x", { validateStream: false } as any), util.styleText(["bold", "underline"], "y", { validateStream: false } as any), util.toUSVString("a\ud800"), util.parseEnv("A=1\n# no\nB='x y'\nC=\"a\\nb\"\nexport D=4 # five"), util.getSystemErrorName(-2), (util as any).isArray([])]);
	await tried("a wrong colour", () => util.styleText("nocolour" as any, "x"));
	await tried("aborted", async () => { const stop = new AbortController(), kept = {}; setTimeout(() => stop.abort(), 1); await util.aborted(stop.signal, kept); return stop.signal.aborted; });
	await tried("debuglog", () => { const log = util.debuglog("nothing-here"); log("unseen"); return log.enabled; });
}
