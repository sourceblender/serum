// What `TextEncoder` and `TextDecoder` make of text and bytes, also of broken ones and of pieces.
const say = (...args: unknown[]) => console.error("@", args.map((one) => typeof one === "string" ? JSON.stringify(one) : String(one)).join(" "));
const tried = (run: () => unknown) => { try { return run(); } catch (error: any) { return `${error.name} ${error.code}`; } };
let seed = 7;
const any = (below: number) => (seed = seed * 48271 % 2147483647) % below;
export default () => {
	const text = "a\0é€😀\ud800z", bytes = new TextEncoder().encode(text);
	say("encode", bytes, bytes.constructor.name, new TextEncoder().encoding, new TextEncoder().encode().length);
	const into = new Uint8Array(6), { read, written } = new TextEncoder().encodeInto("é€😀", into);
	say("into", read, written, into);
	for (const label of ["utf-8", " UTF8 ", "utf-16le", "utf-16be", "latin1", "ascii", "nothing"]) say(label, tried(() => new TextDecoder(label).encoding));
	for (const label of ["utf-8", "utf-16le", "utf-16be", "latin1"]) for (let run = 0; run < 12; run++) {
		// Bytes that often begin a character, so that many end in the middle of one.
		const some = Uint8Array.from({ length: any(9) }, () => [0x41, 0xc3, 0xa9, 0xe2, 0x82, 0xac, 0xf0, 0x9f, 0x98, 0x80, 0xd8, 0x3d, 0xde, 0xed, 0xff, 0xfe, 0][any(17)]);
		const whole = new TextDecoder(label).decode(some), pieces = new TextDecoder(label), cut = any(some.length + 1);
		let said = pieces.decode(some.subarray(0, cut), { stream: true });
		for (const byte of some.subarray(cut)) said += pieces.decode(Uint8Array.of(byte), { stream: true });
		said += pieces.decode();
		say(label, some, whole, said === whole ? "same in pieces" : said, tried(() => new TextDecoder(label, { fatal: true }).decode(some)));
	}
	const marked = Uint8Array.of(0xef, 0xbb, 0xbf, 0x61, 0xef, 0xbb, 0xbf), held = new TextDecoder();
	say("mark", new TextDecoder().decode(marked), new TextDecoder("utf-8", { ignoreBOM: true }).decode(marked), held.decode(marked.subarray(0, 2), { stream: true }) + held.decode(marked.subarray(2)), held.decode(marked));
	say("buffer", new TextDecoder().decode(marked.buffer), new TextDecoder().decode(new DataView(marked.buffer, 3, 1)), new TextDecoder().decode());
	say("its own", new TextDecoder("utf-8", { fatal: true }).decode(new TextEncoder().encode("\ufffd")), typeof global, global === globalThis);
};
