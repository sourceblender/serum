// What Node can and Serum can't: one module that takes what belongs to two others that never had anything to do with each other.
export default function () {
	const own = (...rest: number[]) => new WebAssembly.Instance(new WebAssembly.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, ...rest]))).exports as any;
	const a = own(5, 3, 1, 0, 1, 7, 5, 1, 1, 109, 2, 0), b = own(4, 4, 1, 0x70, 0, 1, 7, 5, 1, 1, 116, 1, 0);
	const both = new WebAssembly.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 2, 16, 2, 1, 101, 1, 109, 2, 0, 1, 1, 101, 1, 116, 1, 0x70, 0, 1]));
	try { new WebAssembly.Instance(both, { e: { m: a.m, t: b.t } }); console.error("@ joined"); } catch (error: any) { console.error("@", error.name, error.message); }
	try { new WebAssembly.Instance(both, { e: { m: new WebAssembly.Memory({ initial: 1 }), t: new WebAssembly.Table({ element: "anyfunc", initial: 1 }) } }); console.error("@ made alone: joined"); } catch (error: any) { console.error("@", error.name, error.message); }
}
