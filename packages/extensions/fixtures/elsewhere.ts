// Serum's tools on files that are somewhere else: what is asked for in `near` is in the folder `far` beside it. What they
// ask for stands below each result.
import { spawn } from "node:child_process";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { createBashToolDefinition, createEditToolDefinition, createFindToolDefinition, createGrepToolDefinition, createLocalBashOperations, createLsToolDefinition, createReadToolDefinition, createWriteToolDefinition } from "@earendil-works/pi-coding-agent";

export default (pi: any) => {
	const here = process.cwd(), far = (at: string) => at.replace("/near", "/far");
	let asked: string[] = [];
	const ask = (name: string, run: (...args: any[]) => any) => (...args: any[]) => { asked.push(`${name} ${path.basename(args[0])}`); return run(...args); };
	const access = ask("access", (at) => fs.access(far(at))), readFile = ask("read", (at) => fs.readFile(far(at)));
	const writeFile = ask("write", (at, text) => fs.writeFile(far(at), text));
	const exists = ask("exists", (at) => fs.access(far(at)).then(() => true, () => false));
	const stat = ask("stat", (at) => fs.stat(far(at)));
	const exec = (command: string, cwd: string, { onData, signal, timeout, env }: any) => new Promise((resolve, reject) => {
		if (command === "breaks") return reject(new Error("no way there"));
		if (command === "nothing") return resolve({ exitCode: null });
		const child = spawn("/bin/sh", ["-c", command], { cwd: far(cwd), env, stdio: ["ignore", "pipe", "pipe"] });
		let late = false;
		const timer = timeout ? setTimeout(() => { late = true; child.kill(); }, timeout * 1000) : undefined;
		child.stdout.on("data", onData);
		child.stderr.on("data", onData);
		child.on("error", reject);
		child.on("close", (code: number) => { clearTimeout(timer); if (signal?.aborted) reject(new Error("aborted")); else if (late) reject(new Error(`timeout:${timeout}`)); else resolve({ exitCode: code }); });
	});
	const kinds: any = {
		read: createReadToolDefinition(here, { operations: { access, readFile, detectImageMimeType: async (at: string) => at.endsWith(".png") ? "image/png" : null } }),
		write: createWriteToolDefinition(here, { operations: { writeFile, mkdir: ask("mkdir", (at) => fs.mkdir(far(at), { recursive: true })) } }),
		edit: createEditToolDefinition(here, { operations: { access, readFile, writeFile } }),
		ls: createLsToolDefinition(here, { operations: { exists, stat, readdir: ask("readdir", (at) => fs.readdir(far(at))) } }),
		find: createFindToolDefinition(here, { operations: { exists, glob: ask("glob", async (pattern, at, options) => { asked.push(JSON.stringify(options)); return pattern === "none" ? [] : pattern === "many" ? Array.from({ length: options.limit }, (_, i) => `${at}/f${i}`) : [path.join(at, "a.txt"), "sub/", path.join(at, "sub/b.txt")]; }) } as any }),
		grep: createGrepToolDefinition(here, { operations: { isDirectory: ask("isDirectory", async (at) => (await fs.stat(at)).isDirectory()), readFile: ask("never", () => "") } as any }),
		bash: createBashToolDefinition(here, { operations: { exec } as any, commandPrefix: "true", spawnHook: (run: any) => ({ ...run, command: run.command.replace(/^true\n(breaks|nothing)$/, "$1"), env: { ...run.env, HOOKED: "yes" } }) }),
		local_bash: { ...createBashToolDefinition(here, { spawnHook: ({ command, cwd, env }: any) => ({ command: `echo hooked\n${command}`, cwd: "/", env: { ...env, HOOKED: "yes" } }) }), name: "local_bash" },
		wrapped: { ...createBashToolDefinition(here, { operations: { exec: (command: string, cwd: string, options: any) => createLocalBashOperations().exec(`echo wrapped; ${command}`, cwd, options) } }), name: "wrapped" },
	};
	for (const tool of Object.values<any>(kinds))
		pi.registerTool({ ...tool, async execute(...args: any[]) {
			asked = [];
			try { const result = await tool.execute(...args); return asked.length ? { ...result, content: [...result.content, { type: "text", text: `(${asked.join(", ")})` }] } : result; }
			catch (error: any) { throw asked.length ? new Error(`${error.message}\n(${asked.join(", ")})`) : error; }
		} });
};
