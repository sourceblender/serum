// @ts-nocheck
// What's weakly held: for the turn in which somebody asked for it, it stays, and after that it may go. When Node lets go is
// its own affair; Serum lets go at once when the turn is over, and that's said here.
const turn = () => new Promise((done) => setTimeout(done, 5));
export default async function () {
	console.error("@ new", new WeakRef({ a: 1 }).deref()?.a);
	let weak;
	(() => { weak = new WeakRef({ b: 2 }); })();
	console.error("@ same turn", weak.deref()?.b);
	await undefined;
	console.error("@ after a microtask", weak.deref()?.b);
	await turn();
	console.error("@ next turn", weak.deref());
	const held = { c: 3 }, holds = new WeakRef(held);
	await turn(); await turn();
	console.error("@ held elsewhere", holds.deref() === held);
	// Asking keeps it for the turn, and only for that one.
	let strong = { d: 4 }; const asked = new WeakRef(strong);
	await turn();
	const again = asked.deref()?.d; strong = undefined; void held.c;
	await undefined;
	console.error("@ asked", again, asked.deref()?.d);
	await turn();
	console.error("@ asked no more", asked.deref());
	const many = Array.from({ length: 100_000 }, (_, i) => new WeakRef({ i }));
	console.error("@ many", many.reduce((sum, one) => sum + one.deref().i, 0));
	await turn();
	console.error("@ many, later", many.filter((one) => one.deref()).length);
	const left = [], list = new FinalizationRegistry((word) => left.push(word));
	(() => { list.register({}, "one"); const kept = {}; list.register(kept, "two", kept); list.unregister(kept); })();
	await turn(); await turn();
	console.error("@ told", left.join());
	const symbol = Symbol("s"); console.error("@ a symbol", new WeakRef(symbol).deref() === symbol);
	try { new WeakRef(1); } catch (error) { console.error("@ a number", error.name); }
}
