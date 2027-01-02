// @ts-nocheck
// WebAssembly that shares things: memories that move while scripts look at them, tables and functions of several instances,
// calls back and forth, and what passes between both sides.
import { inspect } from "node:util";

export default async function () {
	const W = WebAssembly;
	const show = (value) => inspect(value, { breakLength: Infinity, compact: true });
	const say = (name, run) => {
		try { console.error("@", name, "=>", show(run())); } catch (error) { console.error("@", name, "=> !", error?.name, "|", error?.message); }
	};
	const str = (text) => [text.length, ...Buffer.from(text)];
	const section = (id, ...items) => { const body = [items.length, ...items.flat(9)]; return [id, body.length, ...body]; };
	const code = (...bodies) => section(10, ...bodies.map((body) => { const all = [0, body, 11].flat(9); return [all.length, ...all]; }));
	const module = (...sections) => new W.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, ...sections.flat(9)]));
	const run = (made, imports) => new W.Instance(made, imports).exports;
	const i32 = 127, i64 = 126, f32 = 125, f64 = 124, func = 0x70, extern = 0x6f;
	const type = (params, results) => [0x60, params.length, ...params, results.length, ...results];

	// A memory that grows under a script's hands, in the middle of a call.
	const grower = module(section(1, type([i32], []), type([], [i32])), section(2, [str("e"), str("look"), 0, 0]), section(3, [1]), section(5, [1, 1, 5]), section(7, [str("m"), 2, 0], [str("go"), 0, 1]),
		code([0x41, 1, 0x10, 0, 0x41, 1, 0x40, 0, 0x1a, 0x41, 2, 0x10, 0, 0x41, 0, 0x28, 2, 0]), section(11, [0, 0x41, 0, 11, 4, 7, 1, 0, 0]));
	say("grows in a call", () => {
		const seen = [], views = [];
		const it = run(grower, { e: { look(n) {
			const view = new Uint8Array(it.m.buffer);
			views.push(view);
			seen.push([n, view.length, view[0], views[0].length, views[0].buffer === it.m.buffer]);
			if (n === 2) { view[0] = 9; it.m.grow(1); seen.push([view.length, it.m.buffer.byteLength, new Uint8Array(it.m.buffer)[0]]); }
		} } });
		return [it.go(), seen, it.m.buffer.byteLength, it.m === it.m, views.map((one) => one.length)];
	});
	// What a script kept from before is empty in the first moment that it can look.
	say("empty at once in a call", () => {
		const seen = []; let kept;
		const it = run(grower, { e: { look(n) { seen.push([n, kept.length, kept[0], kept.buffer.detached]); } } });
		kept = new Uint8Array(it.m.buffer); it.go(); return [seen, kept.length];
	});
	say("empty at once after a call", () => {
		const it = run(module(section(1, type([i32], [i32])), section(3, [0]), section(5, [1, 1, 5]), section(7, [str("m"), 2, 0], [str("more"), 0, 0]), code([0x20, 0, 0x40, 0])));
		const kept = new Uint8Array(it.m.buffer), all = [it.more(1), kept.length, kept.buffer.byteLength], next = new Uint8Array(it.m.buffer);
		return [...all, next.length, it.more(9), next.length, it.more(0), it.m.buffer.byteLength];
	});
	say("empty at once after a start", () => {
		const m = new W.Memory({ initial: 1, maximum: 5 }), kept = new Uint8Array(m.buffer);
		run(module(section(1, type([], [])), section(2, [str("e"), str("m"), 2, 1, 1, 5]), section(3, [0]), [8, 1, 0], code([0x41, 1, 0x40, 0, 0x1a])), { e: { m } });
		return [kept.length, kept.buffer.detached, m.buffer.byteLength];
	});
	say("empty before and after", () => { const m = new W.Memory({ initial: 0 }), kept = m.buffer; return [m.grow(0), kept.detached, m.buffer === kept, m.buffer.byteLength]; });
	say("nobody takes it", () => { const memory = new W.Memory({ initial: 1 }); try { memory.buffer.transfer(); } catch (error) { return [error.name, memory.buffer.byteLength, memory.buffer.detached]; } });
	say("nobody hands it on", () => { const memory = new W.Memory({ initial: 1 }); try { structuredClone(memory.buffer, { transfer: [memory.buffer] }); } catch (error) { return [error.name, memory.buffer.byteLength]; } });
	say("a copy is fine", () => { const memory = new W.Memory({ initial: 1 }); new Uint8Array(memory.buffer)[3] = 4; return new Uint8Array(structuredClone(memory.buffer))[3]; });

	// One memory for two, each seeing the other's.
	const user = module(section(1, type([i32], [i32]), type([i32, i32], [])), section(2, [str("e"), str("m"), 2, 0, 1]), section(3, [0], [1]), section(7, [str("get"), 0, 0], [str("set"), 0, 1], [str("m"), 2, 0]),
		code([0x20, 0, 0x28, 2, 0], [0x20, 0, 0x20, 1, 0x36, 2, 0]));
	say("one memory for two", () => {
		const m = new W.Memory({ initial: 1, maximum: 3 }), a = run(user, { e: { m } }), b = run(user, { e: { m } });
		a.set(8, 1234); m.grow(1); b.set(65536, 5);
		return [b.get(8), a.get(65536), a.m === m, b.m === m, new Int32Array(m.buffer)[2], m.buffer.byteLength];
	});
	say("the memory of another", () => { const first = run(grower, { e: { look() {} } }), second = run(user, { e: { m: first.m } }); second.set(0, 77); first.go(); return [second.get(0), second.m === first.m]; });

	// Tables: functions of one called by another.
	const caller = module(section(1, type([i32], [i32]), type([i32, i32], [i32])), section(2, [str("e"), str("t"), 1, func, 0, 2]), section(3, [1], [0]), section(7, [str("call"), 0, 0], [str("double"), 0, 1], [str("t"), 1, 0]),
		section(9, [0, 0x41, 1, 11, 1, 1]), code([0x20, 1, 0x20, 0, 0x11, 0, 0], [0x20, 0, 0x41, 2, 0x6c]));
	const adder = module(section(1, type([i32], [i32])), section(3, [0]), section(7, [str("add"), 0, 0]), code([0x20, 0, 0x41, 10, 0x6a]));
	say("tables", () => {
		const t = new W.Table({ element: "anyfunc", initial: 2 }), a = run(caller, { e: { t } }), b = run(adder);
		const out = [t.get(1) === a.double, t.get(1).name, a.call(1, 21), a.t === t];
		t.set(0, b.add);
		out.push(t.get(0) === b.add, a.call(0, 5), t.get(0)(1), b.add(2));
		t.grow(1, a.double); out.push(t.length, a.call(2, 8), t.get(2) === a.double);
		return out;
	});
	say("past the end of a table", () => { const t = new W.Table({ element: "anyfunc", initial: 2 }), { add } = run(adder), out = []; for (const at of [2, 1000000, 4294967295]) for (const does of [() => t.set(at, add), () => t.set(at), () => t.get(at)]) { try { out.push(does()); } catch (error) { out.push(error.name, error.message); } } return [...out, t.length]; });
	say("an empty place", () => run(caller, { e: { t: new W.Table({ element: "anyfunc", initial: 2 }) } }).call(0, 1));
	say("another kind of function", () => { const t = new W.Table({ element: "anyfunc", initial: 2 }), it = run(caller, { e: { t } }); t.set(0, it.call); return it.call(0, 1); });
	say("past the end", () => run(caller, { e: { t: new W.Table({ element: "anyfunc", initial: 2 }) } }).call(2, 1));

	// Back and forth.
	const turns = module(section(1, type([i32], [i32])), section(2, [str("e"), str("f"), 0, 0]), section(3, [0]), section(7, [str("go"), 0, 1], [str("f"), 0, 0]), code([0x20, 0, 0x10, 0, 0x41, 1, 0x6a]));
	say("in turns", () => { const it = run(turns, { e: { f: (n) => (n > 0 ? it.go(n - 1) : 100) } }); return [it.go(20), it.f(0), it.f.name, it.f.length]; });
	say("a function that comes back", () => { const inner = run(adder).add, it = run(turns, { e: { f: inner } }); return [it.f === inner, it.go(1)]; });
	say("an error on its way", () => { const mine = new RangeError("mine"); const it = run(turns, { e: { f: (n) => { if (n === 0) throw mine; return it.go(n - 1); } } }); try { it.go(5); } catch (error) { return [error === mine, error.message]; } });
	say("an array as an error", () => { const it = run(turns, { e: { f() { throw ["run", "unreachable"]; } } }); try { it.go(1); } catch (error) { return error; } });
	say("caught on the way", () => { const it = run(turns, { e: { f: (n) => { if (n === 0) throw new Error("x"); try { return it.go(n - 1); } catch { return 50; } } } }); return it.go(3); });
	say("too deep", () => { const it = run(turns, { e: { f: (n) => it.go(n) } }); try { it.go(1); } catch (error) { return error.name; } });
	say("what's given becomes", () => { const seen = []; const it = run(turns, { e: { f: (n) => { seen.push(n); return "7.9"; } } }); return [it.go("3"), it.go(), it.go(4294967295), it.go(2.9), it.go(null), it.go({ valueOf: () => 6 }), it.go(1, 2, 3), seen]; });
	say("this", () => { let self; run(turns, { e: { f() { "use strict"; self = this; return 0; } } }).go.call(5, 1); return self; });

	// All the kinds of values.
	const pass = (kind) => module(section(1, type([kind], [kind])), section(2, [str("e"), str("f"), 0, 0]), section(3, [0]), section(7, [str("go"), 0, 1]), code([0x20, 0, 0x10, 0]));
	for (const [name, kind, values] of [["i64", i64, [5n, -1n, 2n ** 63n, 2n ** 64n + 3n, true, "12"]], ["f32", f32, [1.1, NaN, -0, Infinity, 1e300]], ["f64", f64, [1.1, NaN, -0, "2", 5e-324]], ["extern", extern, [null, undefined, 0, -0, "a", Symbol.iterator]], ["func", func, [null]]]) {
		say(name, () => { const seen = [], it = run(pass(kind), { e: { f: (one) => { seen.push(one); return one; } } }); return [values.map((one) => it.go(one)), seen]; });
	}
	say("the same object", () => { const thing = {}, it = run(pass(extern), { e: { f: (one) => one } }); return [it.go(thing) === thing, it.go(it) === it]; });
	say("the same function", () => { const add = run(adder).add, it = run(pass(func), { e: { f: (one) => one } }); return [it.go(add) === add, it.go(it.go) === it.go]; });
	say("no function of ours", () => { const it = run(pass(func), { e: { f: (one) => one } }); return it.go(() => 1); });
	say("i64 from a number", () => run(pass(i64), { e: { f: () => 1 } }).go(1n));
	say("i64 from nothing", () => run(pass(i64), { e: { f() {} } }).go(1n));

	// Globals
	const counter = module(section(1, type([], [])), section(2, [str("e"), str("g"), 3, i32, 1]), section(3, [0]), section(6, [i64, 0, 0x42, 9, 11]), section(7, [str("up"), 0, 0], [str("g"), 3, 0], [str("nine"), 3, 1]), code([0x23, 0, 0x41, 1, 0x6a, 0x24, 0]));
	say("globals", () => { const g = new W.Global({ value: "i32", mutable: true }, 5), a = run(counter, { e: { g } }), b = run(counter, { e: { g } }); a.up(); b.up(); g.value++; a.up(); return [g.value, a.g === g, a.nine.value, a.nine === a.nine, a.nine]; });
	// Numbers with the byte that ends such a start among theirs.
	const starts = module(section(6, [f32, 0, 0x43, 11, 0, 0, 11, 11], [f64, 1, 0x44, 11, 0, 11, 0, 0, 0, 0, 0x40, 11], [i64, 0, 0x42, 11, 11], [i32, 1, 0x41, 7, 11]), section(7, [str("a"), 3, 0], [str("b"), 3, 1], [str("c"), 3, 2], [str("d"), 3, 3]));
	say("what they start with", () => { const it = run(starts); const first = it.b.value; it.b.value = 2.5; it.d.value = 8; return [it.a.value, first, it.b.value, it.c.value, it.d.value]; });
	say("bytes that change later", () => { const bytes = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, ...section(6, [i32, 0, 0x41, 7, 11]), ...section(7, [str("a"), 3, 0])].flat(9)), made = new W.Module(bytes); bytes.fill(0); return run(made).a.value; });
	say("starts by itself", () => { const seen = []; run(module(section(1, type([], [])), section(2, [str("e"), str("f"), 0, 0]), [8, 1, 0]), { e: { f: () => seen.push(1) } }); return seen; });
	say("a class of errors", () => { class Mine extends W.RuntimeError {} const it = new Mine("a"); return [it instanceof W.RuntimeError, it instanceof Error, it.message, String(it), W.RuntimeError.name, new W.LinkError().message]; });
	say("names", () => [Object.keys(run(grower, { e: { look() {} } })), Object.isFrozen(run(adder))]);
	const streamed = await W.instantiateStreaming(new Response(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]), { headers: { "content-type": "application/wasm" } }));
	console.error("@ streamed =>", Object.keys(streamed).join(), streamed.instance instanceof W.Instance);
	for (const [name, source] of [["kind", new Response("x")], ["status", new Response("x", { status: 404, headers: { "content-type": "application/wasm" } })]]) await W.compileStreaming(source).catch((error) => console.error("@ streamed", name, "=> !", error.name, error.code, error.message));
	console.error("@ THE END");
}
