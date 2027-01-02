// Newer JavaScript and what TypeScript makes of classes. Says what it finds, so that it can be compared with pi.
import { createRequire } from "node:module";
import { "left-hand" as left, "right hand" as right, "gpt-5.1" as model, plain } from "./newer_words/quoted.mjs";
import * as quoted from "./newer_words/quoted.mjs";

const say = (name: string, value: unknown) => console.error("@", name, JSON.stringify(value));

class Base {
	kind = "base";
	n: number;
	constructor() { this.n = 1; this.start(); }
	start() {}
}
class Late extends Base {
	n: number;
	late: string;
	declare said: string;
	start() { this.late = "set"; this.said = "set"; }
}
class Point {
	static made = 0;
	static { this.made = 5; }
	static #count = 0;
	#secret = 3;
	constructor(private x: number, public readonly y = 2, protected z?: string) { Point.#count++; }
	get sum() { return this.x + this.y + this.#secret; }
	static has(value: object) { return #secret in value; }
	static get count() { return Point.#count; }
}
abstract class Shape { abstract name: string; protected size?: number; }
class Square extends Shape { name = "square"; }
enum Color { Red, Green = "g" }

function* counts(held?: number) {
	const got = held ?? (yield "asked");
	return [got, held?.toFixed(1) ?? (yield "again")];
}
const waits = async (held?: { left?: Promise<number> }) => (await held?.left) ?? (await Promise.resolve(7));

export default async () => {
	say("names in quotes", [left, right, model, plain, Object.keys(quoted).sort()]);
	say("a whole module under such a name", (quoted as any)["the whole"].default);
	say("required", typeof createRequire(import.meta.url)("./newer_words/quoted.mjs"));
	say("fields of a class", [Object.keys(new Base()), new Base()]);
	say("fields that come after", [Object.keys(new Late()), new Late()]);
	say("parameters that are fields", [new Point(1).sum, new Point(1, 4).sum, Object.keys(new Point(1))]);
	say("private and static", [Point.has(new Point(1)), Point.has({}), Point.made, Point.count]);
	say("abstract", Object.keys(new Square()));
	say("enum", Color);
	const one = counts(), two = counts(4);
	say("?? and yield", [one.next(), one.next(5), one.next(6), two.next(), two.next()]);
	say("?? and await", [await waits(), await waits({ left: Promise.resolve(1) }), await waits({})]);
	let a: any, b: any = 1, c: any = null;
	a ??= 1; b &&= 2; c ||= 3;
	say("with =", [a, b, c, 1_000, 2n ** 64n > 1n, a?.b?.c, a?.["x"], a.f?.(1)]);
	say("without a name", (() => { try { throw 1; } catch { return "caught"; } })());
	delete a?.b;
	say("patterns", ["aXbX".replaceAll("X", "-"), "2027-01".match(/(?<year>\d+)/)?.groups?.year, [..."a1b2".matchAll(/\d/g)].length]);
};
