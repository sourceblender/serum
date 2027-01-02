// What a `Buffer` can do, and the numbers it reads and writes. `node_buffers.txt` is what Node 24 answers to the same file.
const show = (value: any) => value instanceof Uint8Array ? Buffer.from(value).toString("hex") || "nothing" : typeof value === "bigint" ? `${value}n` : Object.is(value, -0) ? "-0" : typeof value === "string" ? value : JSON.stringify(value) ?? "undefined";
const tried = (name: string, run: (bytes: Buffer) => any) => {
	const bytes = Buffer.from("00ff80617f62c3a96162", "hex");
	let got;
	try { got = show(run(bytes)); } catch (error: any) { got = `${error.name} ${error.code} ${error.message}`; }
	console.error("@", name, got, "·", bytes.toString("hex"));
};
export default () => {
	const numbers: [string, number[]][] = [["Int8", [0, 127, -129]], ["UInt8", [255, 256, -1]], ["Int16", [-2, 32768]], ["UInt16", [65534, 1.9]], ["Int32", [-3, 2 ** 31]], ["UInt32", [2 ** 32 - 2, 2 ** 40]], ["Float", [1.5, NaN]], ["Double", [-0, 1e300]]];
	for (const [kind, values] of numbers) for (const end of kind.endsWith("8") ? [""] : ["LE", "BE"]) {
		for (const at of [0, 1, 9, -1, 1.5, "1", undefined] as any[]) tried(`read${kind}${end} ${at}`, (bytes: any) => bytes[`read${kind}${end}`](at));
		for (const value of values) tried(`write${kind}${end} ${value}`, (bytes: any) => bytes[`write${kind}${end}`](value, 1));
	}
	for (const end of ["LE", "BE"]) {
		for (const size of [1, 3, 5, 6, 7, undefined]) for (const sign of ["", "U"]) tried(`read${sign}Int${end} ${size}`, (bytes: any) => bytes[`read${sign}Int${end}`](1, size));
		for (const value of [-5, 2 ** 23, 2 ** 24]) for (const sign of ["", "U"]) tried(`write${sign}Int${end} ${value}`, (bytes: any) => bytes[`write${sign}Int${end}`](value, 1, 3));
		for (const value of [-1n, 2n ** 63n, 2n ** 64n]) for (const sign of ["", "U"]) tried(`writeBig${sign}Int64${end} ${value}`, (bytes: any) => [bytes[`writeBig${sign}Int64${end}`](value, 2), show(bytes[`readBig${sign}Int64${end}`](2))]);
	}
	tried("small letters", (bytes) => [bytes.readUint8(1), bytes.readUint16LE(1), bytes.writeUint32BE(7, 0)]);
	for (const what of ["a", "é", "ab", "", 0x61, -1, Buffer.from([0x7f, 0x62]), null] as any[]) for (const from of [undefined, 4, -2, 99, -99])
		tried(`find ${show(what)} from ${from}`, (bytes) => [bytes.indexOf(what, from), bytes.lastIndexOf(what, from), bytes.includes(what, from)]);
	tried("find hex", (bytes) => [bytes.indexOf("6162", "hex"), bytes.indexOf("6162", 1, "hex")]);
	tried("find wide", () => Buffer.from("xaby", "utf16le").indexOf("b", 0, "utf16le"));
	tried("find wide from in between", () => [0, 1, 3, 5].map((from) => { const wide = Buffer.from("babb", "utf16le"); return [wide.indexOf("b", from, "utf16le"), wide.lastIndexOf("b", from, "utf16le")]; }));
	for (const args of [["ab"], ["ab", 3], ["ab", 3, 6], ["6162", "hex"], ["zz", "hex"], [""], [300], [1, 99], [1, 0, 99], [Buffer.from("xy"), 1], ["a", 0, 2, "none"]] as any[]) tried(`fill ${args.map(show)}`, (bytes: any) => bytes.fill(...args));
	for (const args of [["hé"], ["hé", 9], ["é", 9], ["ab", 2, 1], ["6162", "hex"], ["6162", 1, "hex"], ["a", 11], ["ab", 0, 5, "utf16le"], [1]] as any[]) tried(`write ${args.map(show)}`, (bytes: any) => bytes.write(...args));
	for (const args of [[], [2], [0, 3, 5], [-1], [0, 11], [0, 5, 3], [9]] as any[]) tried(`copy ${args}`, (bytes: any) => { const into = Buffer.alloc(6); return [bytes.copy(into, ...args), into.toString("hex")]; });
	for (const args of [[], [0, 2], [0, 2, 0, 2], [5], [0, 99]] as any[]) tried(`compare ${args}`, (bytes: any) => bytes.compare(Buffer.from([0, 255, 3]), ...args));
	tried("compare two", () => [Buffer.compare(Buffer.from("a"), Buffer.from("b")), Buffer.compare(Buffer.from("b"), Buffer.from("a")), Buffer.compare(Buffer.from("a"), Buffer.from("a"))]);
	tried("compare text", () => Buffer.compare("a" as any, Buffer.from("a")));
	tried("equals", (bytes) => [bytes.equals(Buffer.from(bytes)), bytes.equals(Buffer.from([1]))]);
	tried("equals text", (bytes) => bytes.equals("a" as any));
	tried("swap16", (bytes) => bytes.swap16());
	tried("swap32", (bytes) => bytes.swap32());
	tried("swap64", (bytes) => bytes.subarray(1, 9).swap64());
	for (const size of [0, 3, 2.7, -1, NaN, "3"] as any[]) { tried(`alloc ${size}`, () => Buffer.alloc(size, "ab")); tried(`allocUnsafe ${size}`, () => Buffer.allocUnsafe(size).length); }
	tried("alloc more", () => [Buffer.alloc(3, 1).toString("hex"), Buffer.alloc(4, "6162", "hex").toString("hex"), Buffer.alloc(3, Buffer.from("xy")).toString(), Buffer.allocUnsafeSlow(2).length]);
	tried("concat", () => [Buffer.concat([Buffer.from("ab"), Buffer.from("c")]).toString(), Buffer.concat([Buffer.from("ab")], 4).toString("hex"), Buffer.concat([Buffer.from("ab")], 1).toString()]);
	tried("concat text", () => Buffer.concat(["ab" as any]));
	tried("concat one", () => Buffer.concat(Buffer.from("a") as any));
	tried("lengths", () => [["aé", "utf8"], ["abc", "hex"], ["YWJj", "base64"], ["YWI=", "base64"], ["ab", "utf16le"], ["é", "latin1"]].map(([text, kind]: any) => Buffer.byteLength(text, kind)));
	tried("length of 1", () => Buffer.byteLength(1 as any));
	tried("text", (bytes) => [bytes.toString("latin1", 3, 6), bytes.toString("hex", -3, 2), bytes.toString("hex", 8, 99), bytes.toString("hex", 5, 2), Buffer.from("aé", "utf16le").toString("ucs2"), bytes.toLocaleString("hex", 0, 2)]);
	const long = Buffer.from("héllo wörld") as any;
	tried("slices", () => ["ascii", "base64", "base64url", "latin1", "hex", "ucs2", "utf8"].map((name) => [long[`${name}Slice`](), long[`${name}Slice`](1, 5), long[`${name}Slice`](3, 1)]));
	for (const [from, to] of [[-1], [2, 99], [99], [13], [90, 80], ["1", "3"]] as any[]) tried("slice", () => long.latin1Slice(from, to));
	for (const [name, ...args] of [["utf8", "zz", 99], ["utf8", "zz", 1, 99], ["utf8", 5], ["latin1", "é", 2], ["hex", "ffee", 0, 1], ["ucs2", "ab", 4], ["utf8", "€", 11]] as any[]) tried(`${name}Write`, () => { const own = Buffer.from(long) as any; return [own[`${name}Write`](...args), own.toString("hex")]; });
	tried("of", () => [Buffer.of(1, 2).toString("hex"), Buffer.copyBytesFrom(new Uint16Array([1, 2, 3]), 1, 1).toString("hex"), Buffer.isEncoding("UCS-2"), Buffer.isEncoding("x"), Buffer.poolSize]);
};
