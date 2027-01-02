// What `node:zlib` does. Run with Node 24 to write `node_zip.txt` again.
import zlib from "node:zlib";
import { Readable, Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createHash } from "node:crypto";

export default async function () {
	const say = (name: string, ...all: unknown[]) => console.error("@", name, ...all.map((one) => typeof one === "string" ? one : JSON.stringify(one)));
	const fails = (run: () => unknown) => { try { const got: any = run(); return `no ${got?.length}`; } catch (error: any) { return `${error.name} ${error.code} ${error.errno} ${error.message}`; } };
	// The tenth byte of gzip names the system it was written on.
	const anywhere = (data: any) => { const copy = Buffer.from(data); if (copy[0] === 0x1f && copy[1] === 0x8b) copy[9] = 0; return copy; };
	const sum = (data: any) => `${data.length} ${createHash("sha1").update(anywhere(data)).digest("hex").slice(0, 10)}`;
	const ask = (name: string, ...args: any[]) => new Promise<string>((done) => (zlib as any)[name](...args, (error: any, data: any) => done(error ? `${error.name} ${error.code} ${error.errno} ${error.message}` : sum(data))));
	const short = Buffer.from("the quick brown fox, the quick brown dog, the lazy fox"), none = Buffer.alloc(0);
	// The same on every run, and neither all alike nor all different.
	let seed = 7;
	const long = Buffer.from(Array.from({ length: 200000 }, () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % 3 ? 97 + seed % 5 : (seed >> 8) & 255; }));
	const ways = { Deflate: "Inflate", Gzip: "Gunzip", DeflateRaw: "InflateRaw" }, low = (name: string) => name[0].toLowerCase() + name.slice(1), z = zlib as any;

	for (const [to, from] of Object.entries(ways)) {
		const small = z[`${low(to)}Sync`](short);
		say(to, anywhere(small).toString("hex"), z[`${low(from)}Sync`](small).equals(short));
		for (const data of [none, long]) { const packed = z[`${low(to)}Sync`](data); say(`${to} ${data.length}`, z[`${low(from)}Sync`](packed).equals(data), await ask(low(from), packed), from === "InflateRaw" ? "" : sum(zlib.unzipSync(packed)), packed.length < data.length + 30); }
		for (const options of [{ level: 0 }, { level: 1 }, { level: 9 }, { windowBits: 9 }, { memLevel: 1 }, { strategy: 2 }, { strategy: 3 }, { strategy: 4 }, { chunkSize: 64 }, { dictionary: Buffer.from("the quick brown fox") }]) {
			if (to === "Gzip" && "dictionary" in options) continue;
			const packed = z[`${low(to)}Sync`](long, options), read = "dictionary" in options ? { dictionary: options.dictionary } : undefined;
			say(`${to} ${JSON.stringify(options).slice(0, 20)}`, z[`${low(from)}Sync`](packed, read).equals(long), anywhere(z[`${low(to)}Sync`](short, options)).toString("hex"));
		}
		for (const wrong of [small.subarray(0, 12), small.subarray(0, small.length - 3), Buffer.concat([small, Buffer.from("more")]), Buffer.from("not at all packed"), none]) say(`${from} wrong`, fails(() => z[`${low(from)}Sync`](wrong)), await ask(low(from), wrong), fails(() => z[`${low(from)}Sync`](wrong, { finishFlush: zlib.constants.Z_SYNC_FLUSH })), fails(() => z[`${low(from)}Sync`](wrong, { rejectGarbageAfterEnd: true })));
	}
	const two = Buffer.concat([zlib.gzipSync("one "), zlib.gzipSync("two")]);
	say("several", zlib.gunzipSync(two).toString(), zlib.unzipSync(two).toString(), zlib.gunzipSync(Buffer.concat([two, Buffer.alloc(20)])).toString(), fails(() => zlib.gunzipSync(Buffer.concat([two, Buffer.from([1, 2])]))));
	const secret = zlib.deflateSync(short, { dictionary: Buffer.from("fox") });
	say("dictionary", fails(() => zlib.inflateSync(secret)), fails(() => zlib.inflateSync(secret, { dictionary: Buffer.from("dog") })), fails(() => zlib.inflateRawSync(zlib.deflateRawSync(long, { dictionary: long.subarray(0, 999) }), { dictionary: none }).length > 0), zlib.inflateSync(secret, { dictionary: new Uint8Array(Buffer.from("fox")).buffer }).toString());
	say("most", fails(() => zlib.gunzipSync(zlib.gzipSync(long), { maxOutputLength: 1000 })), await ask("gunzip", zlib.gzipSync(long), { maxOutputLength: 1000 }));
	say("kinds", zlib.deflateSync("text").toString("hex"), zlib.deflateSync(new Uint16Array([1, 2, 3])).toString("hex"), zlib.deflateSync(new DataView(new ArrayBuffer(4))).toString("hex"), zlib.deflateSync(new ArrayBuffer(3)).toString("hex"));
	const info = zlib.deflateSync(short, { info: true } as any) as any;
	say("info", info.buffer.length, info.engine.constructor.name, info.engine.bytesWritten);

	for (const [name, args] of Object.entries<any[]>({ level: [{ level: 10 }], "level text": [{ level: "9" }], "level NaN": [{ level: NaN }], "level endless": [{ level: Infinity }], bits: [{ windowBits: 7 }], "no bits": [{ windowBits: 0 }], memory: [{ memLevel: 0 }], strategy: [{ strategy: 5 }], chunk: [{ chunkSize: 10 }], flush: [{ flush: 6 }], finish: [{ finishFlush: -1 }], dictionary: [{ dictionary: "text" }], most: [{ maxOutputLength: 0 }], garbage: [{ rejectGarbageAfterEnd: 1 }] })) say(`options ${name}`, fails(() => zlib.deflateSync(short, ...args)), fails(() => zlib.createInflate(...args) && "1"));
	say("gzip bits", fails(() => zlib.gzipSync(short, { windowBits: 8 })), zlib.deflateRawSync(short, { windowBits: 8 }).toString("hex"));
	say("wrong", fails(() => zlib.gzipSync(5 as any)), fails(() => zlib.gzipSync(undefined as any)), fails(() => (zlib.gzip as any)("x")), fails(() => (zlib.gzip as any)("x", {}, 1)), await ask("gzip", "x").then((got) => got.length > 10));
	say("crc32", zlib.crc32("hello"), zlib.crc32(long), zlib.crc32("lo", zlib.crc32("hel")), zlib.crc32(none), fails(() => zlib.crc32(1 as any)), fails(() => zlib.crc32("a", -1)), fails(() => zlib.crc32("a", 1.5)), fails(() => zlib.crc32("a", "1" as any)));
	say("codes", zlib.codes, zlib.codes.Z_BUF_ERROR, (zlib as any).Z_BEST_SPEED, Object.keys(zlib).filter((name) => !/Zstd|zstd|Brotli|brotli/.test(name)).sort());
	say("constants", zlib.constants, Object.isFrozen(zlib.constants));

	// --- As streams
	const gather = () => { const pieces: Buffer[] = []; return Object.assign(new Writable({ write(piece, _, done) { pieces.push(piece); setTimeout(done, pieces.length % 7 ? 0 : 1); } }), { pieces }); };
	for (const [to, from] of Object.entries(ways)) {
		const out = gather(), pack = z[`create${to}`](), unpack = z[`create${from}`]();
		await pipeline(Readable.from([long.subarray(0, 70000), long.subarray(70000, 70001), long.subarray(70001)]), pack, unpack, out);
		say(`stream ${to}`, Buffer.concat(out.pieces).equals(long), pack.bytesWritten, out.pieces.length, [...new Set(out.pieces.map((one) => one.length))].slice(0, 2), pack._closed, pack.destroyed);
	}
	const drop = gather(), slowly = zlib.createUnzip(), packed = zlib.gzipSync(short);
	await pipeline(Readable.from([...packed].map((one) => Buffer.from([one]))), slowly, drop);
	say("byte by byte", Buffer.concat(drop.pieces).toString(), slowly.bytesWritten, packed.length);
	const line = zlib.createDeflate(), parts: string[] = [];
	line.on("data", (piece) => parts.push(piece.toString("hex")));
	line.write("one"); await new Promise<void>((done) => line.flush(() => done())); const first = parts.length;
	line.write("two"); await new Promise<void>((done) => line.flush(zlib.constants.Z_SYNC_FLUSH, () => done())); const second = parts.length;
	await new Promise<void>((done) => line.params(9, zlib.constants.Z_DEFAULT_STRATEGY, () => done()));
	line.end("three"); await new Promise((done) => line.on("end", done));
	say("flush", parts.join(" "), first, second, zlib.inflateSync(Buffer.concat(parts.map((one) => Buffer.from(one, "hex")))).toString(), fails(() => line.flush(9)), fails(() => line.params(10, 0)));
	const after = (stream: any, run: (stream: any) => void) => new Promise<string>((done) => { const heard: string[] = []; for (const name of ["data", "end", "error", "finish", "close"]) stream.on(name, (one: any) => { heard.push(one?.code ? `${name} ${one.code} ${one.message}` : name); if (name === "close") done(heard.join(", ")); }); run(stream); });
	say("events", await after(zlib.createGunzip(), (one) => one.end(packed)), "|", await after(zlib.createGunzip(), (one) => one.end("nonsense")), "|", await after(zlib.createGunzip(), (one) => one.end(packed.subarray(0, 20))), "|", await after(zlib.createGunzip(), (one) => one.close()), "|", await after(zlib.createInflateRaw(), (one) => { one.write(Buffer.concat([zlib.deflateRawSync("a"), Buffer.from("xyz")])); one.end(); }));
	const twice = zlib.createDeflate(); twice.reset(); twice.end("x");
	say("reset", (await Array.fromAsync(twice)).map((one) => one.toString("hex")).join(""), twice instanceof zlib.Deflate, zlib.createGzip().constructor.name, zlib.Gunzip.length);
	const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms)), all = async (stream: any) => Buffer.concat(await Array.fromAsync(stream) as Buffer[]);
	const full = zlib.createGunzip(); full.end(zlib.gzipSync(Buffer.alloc(3000000, "a"))); await sleep(30);
	say("nobody reads", full.readableLength, full.bytesWritten > 0, (await all(full)).length);
	const ended = zlib.createDeflate({ flush: zlib.constants.Z_FINISH, finishFlush: zlib.constants.Z_SYNC_FLUSH }); ended.end(short); say("stronger", (await all(ended)).toString("hex"));
	let unwritten: any; say("destroyed", await after(zlib.createGzip(), (one) => { one.write(long); one.write("more", (error: any) => { unwritten = error?.code; }); one.destroy(); }), await sleep(5), unwritten);
	say("part of a buffer", zlib.deflateSync(new DataView(Buffer.from("0123456789").buffer.slice(0), 2, 3)).toString("hex") === zlib.deflateSync(new Uint8Array(Buffer.from("0123456789").buffer.slice(2, 5))).toString("hex"), zlib.deflateSync(new Uint16Array([1, 2, 3, 4]).subarray(1, 3)).toString("hex"));
	const turned = zlib.createDeflate({ level: 0 }), much = all(turned); turned.write(long); await new Promise<void>((done) => turned.params(9, zlib.constants.Z_FILTERED, () => done())); turned.end(long); say("other level", sum(await much), zlib.inflateSync(await much).length);
	const again = zlib.createDeflateRaw({ dictionary: Buffer.from("the quick brown fox") }); again.reset(); again.end(short); say("dictionary again", (await all(again)).toString("hex"));
	say("two, byte by byte", (await all(Readable.from([...two].map((one) => Buffer.from([one]))).pipe(zlib.createUnzip()))).toString());
	const made = (zlib as any).Inflate.call(Object.create(zlib.Inflate.prototype));
	say("without new", made === undefined, typeof new (class extends (zlib as any).Inflate {})()._processChunk);

	// --- Brotli and Zstandard, read
	const br = Buffer.from("G2RDIB0Hdixm9q1FrJk32LySBDhpobS7UgJ18oVeKZTx9P09CmD59tdycMUzE8oUuIbFZ714sVgCb1nc5z99RqkSvRYFvn4Xkl4vgX6+icK7Qr//v7/v+Uh4/Hv8Pv5+/9n9c/fL92/vR/d3Fh4gwAlIAfdEq+QnDMwZmBgQDciu2MAqsAmYAf8VBPhAGEgC1RUXOP/FA5UTSMGcBXmBGqwLJIHjCAOBDHhrJBqWTqwjMDFjgLAwCwsjmJgzMu4MPASCPr/jIyoaoFkgCmgNpCRkoCdQBFSDRRNLsHtgFbAm2HdiCwwBT4CXwPqEDfwPXAIQAJVAgDPgCUhAcIkQZAtyBnmBlIkOKAMqg1qg2cQBHAecAM4AF2w8wM4DuxOChFGQcWHAI8MVUoUtkEyBAxAuxUniXdC6sOSR1QmnoFRB42lIQMQCiQo3bOP2Lcy7JAUP2/BGwhpQQPy48aKEU9BzIeSRqODdQiE1uhxhIJD8x2CsJCEV/Lox4IkdC6OgUIPEiAOOJAo7UGOFgh8XBB7RrrAKahWOmcYZSJQFU2r4XJC68OSRvwNJCyHVyHlAAVGq0YtWyu5hTbybMA/03ZhlgaMGoRECwHsaO5RQCnJuiDxxNajbuJXAcxoeQCgDYjWeKvC6EfCExiBoo4RmjGOGE0AIYUCgxhAFHjcIntAaRG0sLeBMQwOI44BKjVsXfN0wecDnxiMVR4F6GhEAommU0ZE/3DGCcQZGBibmbHhqw5QNsza8a8MbGxZtWG/EZ8NnG/bYsG3DPzb8tuHAhnM2XNhwzwiwAc4GAxvM2YAg4AkWgj2BINBFOMGdwBD4BA/BW5ARxIKOoI4EIniRochEhCvCiqxEtiI6kcM1EfGI+EWeIh+RSCQV6YkConCkIzovyhVlRfdENaKy6FH0ImpF+qJv0VA0eW4r", "base64"), zst = Buffer.from("KLUv/WBlQs0YACbyZhigqdABRZ/aP1BYXeg+vFvKJFNKYlkNp0ZxAFkAVgA+mXfZU9ND/FFXSX3LfWu2azcoRSHKORRTSiE3Csdq9H3ccdtkso/hKiLRT8Mp295rdtSQH+M2ZSt/+B1+wzskEAwEAAIIEBYSCg4KCIYDIqHQMHBIKCwkKA6IwwKhWBwSBwaLQ0KxOBQkHOSQQDAQCCTJMY7rSBIKJxwbQ0YNVw0iE+3vX7N1tll597x5o3vnrhscccOV42r75o3bVrLLTBGZ1JAP8RiHjFb5dVexVhxkog+NEmmEqk765775knMM0XzIw05tLDMCm9nIRmYyNMzhKpcHechC/n3TuONhj22/Zl20afoz5xJb7I9ytKquVk8ltV6/e2na6XDHdat1u5ZYs8J+7TqkUkoHZ3CwWGSROETWefIcDmeYbm0quwYeVVWsOhWVXzXFqbtc0xqssmi1upRIzaBRVFREJKLTTkMyNKZRcolUUo04IiGhj2/89dXpQp9f/pnPxxd/eukv/Oyyj1w+Y2TM1EgNzWj+2eczM+ShpzrtcMwZAYEsqBGASLz9Yw7BhiIiQucBEkgQ+P//EfwBUuaaMLNGHDFlzHgzJ76cGW/mxJcz482c+HJmnEOMXDFipIkTX86MN3Piy5nxZk58OTO6mRNfzoxlXjWEkCtGhJgY8c2JmTMjBr0acVzTtlbJ/cx7TGUnMmn4FK5g3n0ph+bqClFuGetLFOfiNwnULhLo2GdHr9vnzPMRs9NVjSXVtVaXl3A90x0X5ZuG7mebvSeS/ATVFQxv5zu0VPmj95Zsz9M9F8q8SOsFIjx660vIu7b1a0pPl/SrrNf63rd/9mRWZpYozTM5l7EAGTZiUgPL0xlp1g2W6aRyO060hPXwFUR8gCdnyJQbbcEdshO6zK4yVOv4/oL1vTnTWbtxz9q8e3buXZt3z869a/Pu2bl32dqsbbRmrWAPi11gts/CvqUNc5ANoStyqps2KY7YqD2DQ/sQC+9IkQXfd1yJNY1BcEZFKobzjy9U25Ry/nnCqiq1SZPJBHoFVmWSpooBeRU=", "base64");
	for (const [name, data] of [["brotliDecompress", br], ["zstdDecompress", zst]] as const) {
		say(name, z[`${name}Sync`](data).toString().slice(0, 40), sum(z[`${name}Sync`](data)), await ask(name, data), sum(z[`${name}Sync`](data, { chunkSize: 64 })), sum(Buffer.concat(await Array.fromAsync(Readable.from([data.subarray(0, 9), data.subarray(9)]).pipe(z[`create${name[0].toUpperCase()}${name.slice(1)}`]())) as Buffer[])));
		say(`${name} wrong`, fails(() => z[`${name}Sync`](data.subarray(0, 30))), await ask(name, data.subarray(0, 30)), fails(() => z[`${name}Sync`](Buffer.from("not at all packed"))), await ask(name, Buffer.from("not at all packed")), fails(() => z[`${name}Sync`](none)), fails(() => z[`${name}Sync`](Buffer.concat([data, Buffer.from("more")]))), fails(() => z[`${name}Sync`](Buffer.concat([data, data]))), fails(() => z[`${name}Sync`](data, { params: { 999: 1 } })), fails(() => z[`${name}Sync`](data, { params: { [name[0] === "b" ? 1 : 100]: "x" } })), fails(() => z[`${name}Sync`](data, { flush: 7 })), fails(() => z[`${name}Sync`](data, { maxOutputLength: 50 })));
	}
	const one = Buffer.from(zst), skip = Buffer.from([0x50, 0x2a, 0x4d, 0x18, 2, 0, 0, 0, 9, 9]), strict = { rejectGarbageAfterEnd: true }, count = (...pieces: Buffer[]) => fails(() => zlib.zstdDecompressSync(Buffer.concat(pieces)));
	say("behind the end", fails(() => zlib.gunzipSync(two, strict)), fails(() => zlib.zstdDecompressSync(Buffer.concat([one, one]), strict)), fails(() => zlib.zstdDecompressSync(Buffer.concat([one, Buffer.from("more")]), strict)), count(one, Buffer.alloc(9)), count(one, one.subarray(0, 3)), count(one, one.subarray(0, 5)), count(one, skip, one), count(skip, one), fails(() => zlib.zstdDecompressSync(Buffer.concat([one, Buffer.from("more")]), { chunkSize: 17253 })));
	say("in pieces", sum(Buffer.concat(await Array.fromAsync(Readable.from([one, one.subarray(0, 2), one.subarray(2)]).pipe(zlib.createZstdDecompress())) as Buffer[])));
	say("window", fails(() => zlib.zstdDecompressSync(zst, { params: { [zlib.constants.ZSTD_d_windowLogMax]: 10 } })));

	// --- The web's
	for (const format of ["gzip", "deflate", "deflate-raw"] as const) {
		const back = new Response(new Response(long).body!.pipeThrough(new CompressionStream(format)).pipeThrough(new DecompressionStream(format)));
		say(`web ${format}`, Buffer.from(await back.arrayBuffer()).equals(long));
	}
	say("web, more behind", await new Response(new Response(Buffer.concat([zlib.gzipSync("a"), Buffer.from("more")])).body!.pipeThrough(new DecompressionStream("gzip"))).text().catch((error) => `${error.name} ${error.code}`));
	say("web wrong", fails(() => new CompressionStream("zip" as any)), await new Response(new Response("nonsense").body!.pipeThrough(new DecompressionStream("gzip"))).text().catch((error) => `${error.name} ${error.code}`), String(new CompressionStream("gzip")));
	// A reset keeps what was asked for, and the dictionary.
	const words = Buffer.from("hello world, hello there, and everyone else who says hello".repeat(3));
	const reset = async (stream: any, packed: string) => {
		const out: string[] = [], put = () => new Promise<void>((done) => stream.write(Buffer.from(packed, "hex"), () => done()));
		stream.on("data", (data: any) => out.push(String(data))); stream.on("error", (error: any) => out.push(error.message));
		await put(); stream.reset(); await put();
		return out;
	};
	say("after a reset", await reset(zlib.createBrotliDecompress({ params: { [zlib.constants.BROTLI_DECODER_PARAM_LARGE_WINDOW]: 1 } }), "111608000268656c6c6f03"), await reset(zlib.createBrotliDecompress({ dictionary: words } as any), "1b2500f02500c2984802"), await reset(zlib.createZstdDecompress({ dictionary: words }), "28b52ffd2026350000000100fba380"), await reset(zlib.createInflateRaw({ dictionary: Buffer.from("the quick brown fox") }), zlib.deflateRawSync(short, { dictionary: Buffer.from("the quick brown fox") }).toString("hex")));
}
