// Lines of a file, and the head of a Markdown file.
import { createReadStream } from "node:fs";
import * as readline from "node:readline";
import { createInterface } from "node:readline";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { parseFrontmatter, stripFrontmatter } from "@earendil-works/pi-coding-agent";

const say = (...x: any[]) => console.error("@", ...x.map((y) => typeof y === "string" ? y : JSON.stringify(y)));
const at = (name: string) => join(import.meta.dirname, name);
const heads = [
	"---\nname: a\ndescription: \"b: c\"\ntools: read, grep\n---\n\nbody\n", "no head\r\nat all", "---\nname: never closed\n", "---\n---\nempty", "\uFEFF---\r\na: 1\r\nb: [x, 'y', 2.5, true, null, ~]\r\n---\r\nbody\r\n",
	"---\nlist:\n  - one\n  - two: 2\n    three: 3\ntext: |\n  kept\n  lines\nfolded: >-\n  put\n  together\n---\nx", "---\nbase: &b { k: v }\nagain: *b\ndate: 2026-01-02\noct: 0o17\nhex: 0xff\n---", "---\njust text\n---\nbody", "---\n# only a note\n---\nbody", "---name: x\n---\ny",
	"---\na: b: c\n---\nbody", "---\nkey: [1, 2\n---\nbody", "---\na: 1\na: 2\n---\n",
];
export default async function () {
	const read = async (input: any) => { const lines: string[] = []; for await (const line of createInterface({ input })) lines.push(line); return lines; };
	say("iterated", await read(createReadStream(at("lines.txt"), "utf-8")));
	say("as bytes", await read(createReadStream(at("lines.txt"))));
	say("empty", await read(createReadStream(at("empty.txt"))));
	say("gone", await read(createReadStream(at("gone.txt"))).catch((error: any) => `threw ${error.code}`));
	say("of a program", await read(spawn("/bin/sh", ["-c", "echo a; sleep 0.05; printf 'b\\nc'"]).stdout));
	say("heard", await new Promise((done) => { const lines: string[] = [], all = readline.createInterface({ input: createReadStream(at("lines.txt"), { encoding: "utf8", start: 5, end: 9 }), crlfDelay: Infinity }); all.on("line", (line) => lines.push(line)); all.on("close", () => done([...lines, "closed"])); }));
	say("events", await new Promise((done) => { const told: string[] = [], file = createReadStream(at("lines.txt")); for (const name of ["open", "data", "end", "close"]) file.on(name, (x: any) => { told.push(name === "data" ? `data ${x.length}` : name); if (name === "close") done(told); }); }));
	say("error", await new Promise((done) => createReadStream(at("gone.txt")).on("error", (error: any) => done([error.code, error.syscall]))));
	for (const text of heads) {
		try { say("head", parseFrontmatter(text), [stripFrontmatter(text)]); } catch (error: any) { say("head", "THREW", error.name, error.message); }
	}
}
