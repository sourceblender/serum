// Programs are looked up in the `PATH` that they get. `pi_own_path.txt` has what real pi says.
import { execFile, spawn } from "node:child_process";
import { accessSync, chmodSync, constants, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export default (pi: any) => pi.on("session_start", async () => {
	const at = mkdtempSync(join(tmpdir(), "path-")), plain = (text: string) => text.replaceAll(at, "AT").trim();
	const put = (path: string, mode: number, text: string) => { mkdirSync(join(at, path, ".."), { recursive: true }); writeFileSync(join(at, path), `#!/bin/sh\necho ${text} $SEEN\n`); chmodSync(join(at, path), mode); };
	const say = (name: string, run: (done: (told: string) => void) => void) => new Promise<void>((resolve) => run((told) => { console.log(`${name}: ${plain(told)}`); resolve(); }));
	const file = (name: string, command: string, options: any = {}) => say(name, (done) => execFile(command, [], { cwd: at, ...options }, (error: any, out: string) => done(error ? `${error.code} ${error.message}` : out)));
	const exec = (name: string, command: string, options: any = {}) => say(name, async (done) => { const { stdout, stderr, code } = await pi.exec(command, [], { cwd: at, ...options }); done(`${code} ${stdout}${stderr}`); });
	const before = process.env.PATH;
	try {
		put("one/mine", 0o755, "first"); put("two/mine", 0o755, "second"); put("two/locked", 0o644, "never"); put("three/locked", 0o755, "third"); mkdirSync(join(at, "one/folder")); put("two/folder", 0o755, "a file"); put("here", 0o755, "here");
		for (const [name, run] of [["execFile", file], ["pi.exec", exec]] as const) {
			delete process.env.SEEN;
			await run(`${name} nowhere`, "mine");
			process.env.PATH = `${at}/one:two:${at}/three`; process.env.SEEN = "yes";
			for (const command of ["mine", "locked", "folder", "here", "./here", "sh", "nobody"]) await run(`${name} ${command}`, command);
			process.env.PATH = "";
			await run(`${name} here without a path`, "here");
			process.env.PATH = before;
			await run(`${name} sees it`, "./here");
		}
		// A program that only the PATH we were started with has.
		const theirs = (name: string) => existsSync(`/usr/bin/${name}`) || existsSync(`/bin/${name}`);
		const runs = (path: string) => { try { accessSync(path, constants.X_OK); return statSync(path).isFile(); } catch { return false; } };
		const within = (folder: string) => { try { return readdirSync(folder); } catch { return []; } };
		const ours = (before ?? "").split(":").flatMap((folder) => within(folder).filter((name) => !theirs(name) && runs(join(folder, name)))).sort()[0];
		console.log(`ours: ${ours !== undefined}`);
		for (const [name, env] of [["no variables", {}], ["no path", { SEEN: "x" }], ["an undefined path", { PATH: undefined }], ["a path of null", { PATH: null as any }]] as const) for (const command of [ours, "true"])
			await say(`${name}, ${command === ours ? "ours" : command}`, (done) => { const child = spawn(command, { cwd: at, env }); child.on("error", (error: any) => done(error.code)); child.on("exit", (code) => done(String(code))); });
		delete process.env.PATH;
		await say("pi.exec after the path was deleted", async (done) => { const { code } = await pi.exec(ours, [], { cwd: at }); done(String(code)); });
		await exec("pi.exec true after that", "true");
		process.env.PATH = before;
		await file("its own environment", "mine", { env: { PATH: `${at}/two`, SEEN: "only" } });
		await say("spawn", (done) => { const child = spawn("mine", { cwd: at, env: { PATH: "one" } }); child.stdout.on("data", (data) => done(String(data))); });
		await say("spawn nobody", (done) => { spawn("nobody", { cwd: at, env: { PATH: "one" } }).on("error", (error: any) => done(`${error.code} ${error.message} ${error.path}`)); });
	} finally { rmSync(at, { recursive: true, force: true }); }
});
