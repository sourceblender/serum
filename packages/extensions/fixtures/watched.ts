// Files that change meanwhile, and what is written to the output itself.
import * as fs from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const say = (...x: any[]) => console.error("@", ...x.map((y) => typeof y === "string" ? y : JSON.stringify(y)));
export default async () => {
	const dir = mkdtempSync(join(tmpdir(), "w-")), file = join(dir, "a.txt");
	try { fs.watch(file, () => {}); } catch (error: any) { say("none", error.code, error.syscall, error.message.replace(dir, "DIR")); }
	fs.writeFileSync(file, "one");
	await wait(300);
	const heard = new Set<string>(), one = fs.watch(file, (type, name) => heard.add(`${type} ${name}`));
	one.on("close", () => say("closed"));
	await wait(300); fs.writeFileSync(file, "three"); await wait(500);
	say("file", [...heard]); one.close(); await wait(50);
	heard.clear(); fs.writeFileSync(file, "four four"); await wait(300); say("after", [...heard]);
	say("polled", await new Promise((done) => { fs.watchFile(file, { interval: 60 }, (now, old) => { fs.unwatchFile(file); done([old.size, now.size]); }); setTimeout(() => fs.writeFileSync(file, "x"), 200); }));
	process.stdout.write("@ out "); process.stdout.write(Buffer.from("bytes\n")); process.stderr.write("@ err\n");
	say("tty", !!process.stdout.isTTY, process.stdout.fd, process.stderr.fd, typeof process.stdout.on, await new Promise((done) => process.stdout.write("", () => done("told"))));
	fs.rmSync(dir, { recursive: true });
};
