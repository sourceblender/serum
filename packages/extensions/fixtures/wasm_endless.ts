// A function of WebAssembly that never ends, after it asked a script that called it in turn. Nothing in the script may hold on
// to it: no `catch`, and no `finally`.
export default function () {
	const loop = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 4, 1, 0x60, 0, 0, 2, 7, 1, 1, 101, 1, 102, 0, 0, 3, 3, 2, 0, 0, 7, 13, 2, 4, 108, 111, 111, 112, 0, 1, 2, 110, 111, 0, 2, 10, 14, 2, 9, 0, 0x10, 0, 3, 0x40, 0x0c, 0, 11, 11, 2, 0, 11]);
	const it = new WebAssembly.Instance(new WebAssembly.Module(loop), { e: { f() { it.no(); console.error("@ asked"); } } }).exports as { loop(): void; no(): void };
	console.error("@ begins");
	try { it.loop(); } catch { console.error("@ caught"); } finally { console.error("@ finally"); }
	console.error("@ goes on");
}
