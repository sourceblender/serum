// Fingerprints and chance, as Node has them.
import { createHash, createHmac, getHashes, getRandomValues, hash, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import * as all from "crypto";
const say = (...args: unknown[]) => console.error("@", ...args.map((one) => typeof one === "string" ? one : JSON.stringify(one)));
const tried = (run: () => unknown) => { try { return run(); } catch (error: any) { return `${error.name} ${error.code} ${error.message}`; } };
const KINDS = ["md5", "sha1", "sha224", "sha256", "sha384", "sha512"];
export default async () => {
	for (const kind of KINDS) {
		// Sizes around the ends of blocks, where the last one needs more room.
		let sum = "";
		for (const size of [0, 1, 3, 55, 56, 57, 63, 64, 65, 111, 112, 113, 127, 128, 129, 1000]) sum += createHash(kind).update(Buffer.alloc(size, "aé")).digest("hex");
		say(kind, createHash(kind).update(sum).digest("base64"), createHash(kind).digest("hex"));
		const pieces = createHash(kind);
		for (let size = 0; size < 150; size += 7) pieces.update(Buffer.alloc(size, size));
		const copy = pieces.copy().update("x");
		say(kind, pieces.digest("base64url"), copy.digest("hex").slice(0, 20), createHmac(kind, "key").update("one").update("two").digest("hex"), createHmac(kind, Buffer.alloc(200, 1)).update("").digest("base64"));
	}
	say("names", createHash("SHA256").update("a").digest("hex") === createHash("sha-256").update("a").digest("hex"), createHash("RSA-SHA1").digest("hex").length, hash("sha1", "a"), KINDS.every((kind) => getHashes().some((one) => one.toLowerCase().endsWith(kind))));
	say("wrong", tried(() => createHash("nothing")), tried(() => createHmac("nothing", "k")), tried(() => { const one = createHash("md5"); one.digest(); one.digest(); }), tried(() => createHash("md5").update(1 as any)));
	say("hex", createHash("sha256").update("6869", "hex").digest("hex"), createHash("sha256").digest().constructor.name);
	say("equal", timingSafeEqual(Buffer.from("ab"), Buffer.from("ab")), timingSafeEqual(Buffer.from("ab"), Buffer.from("ac")), tried(() => timingSafeEqual(Buffer.from("a"), Buffer.from("ab"))));
	say("uuid", /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(randomUUID()), new Set(Array.from({ length: 300 }, () => crypto.randomUUID())).size);
	say("bytes", randomBytes(1000).length, new Set(randomBytes(4000)).size > 200, randomBytes(0).length, await new Promise((done) => randomBytes(5, (error, bytes) => done([error, bytes.length]))), tried(() => randomBytes(-1)));
	say("numbers", new Set(Array.from({ length: 500 }, () => randomInt(3))).size, Array.from({ length: 200 }, () => randomInt(5, 9)).every((one) => one >= 5 && one < 9), tried(() => randomInt(3, 3)));
	const filled = getRandomValues(new Uint32Array(100));
	say("values", new Set(filled).size > 90, crypto.getRandomValues(filled) === filled, typeof all.createHash, all.webcrypto !== undefined);
	say("subtle", Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("abc"))).toString("hex"));
};
