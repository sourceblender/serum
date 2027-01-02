// A function of WebAssembly that never ends. Nothing in the script may hold on to it: no `catch`, and no `finally`.
export default function () {
	const loop = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 4, 1, 0x60, 0, 0, 3, 2, 1, 0, 7, 5, 1, 1, 102, 0, 0, 10, 9, 1, 7, 0, 3, 0x40, 0x0c, 0, 11, 11]);
	const { f } = new WebAssembly.Instance(new WebAssembly.Module(loop)).exports as { f(): void };
	console.error("@ begins");
	try { f(); } catch { console.error("@ caught"); } finally { console.error("@ finally"); }
	console.error("@ goes on");
}
