// A tool that starts programs in the ways Node has for that, and says what it heard of each.
import { exec, execFile, spawn } from "node:child_process";
import { EventEmitter } from "node:events";
import { promisify } from "node:util";

const heard = (command: string, args: string[] = [], options: any = {}, use: (child: any) => void = () => {}) => new Promise<string>((resolve) => {
	const child = spawn(command, args, options), told: string[] = [], parts: any = { out: "", err: "" };
	child.stdout?.on("data", (data: any) => { parts.out += data; });
	child.stderr?.on("data", (data: any) => { parts.err += data; });
	child.on("spawn", () => told.push("spawn"));
	child.on("error", (error: any) => { told.push(`error ${error.name} ${error.code} ${error.message}`); if (child.pid === undefined) resolve(told.join("; ")); });
	child.on("exit", (code: any, signal: any) => told.push(`exit ${code} ${signal}`));
	child.on("close", (code: any, signal: any) => { told.push(`close ${code} ${signal}`, JSON.stringify(parts), `${child.exitCode} ${child.signalCode} ${child.killed}`); resolve(told.join("; ")); });
	use(child);
});
const failed = (run: Promise<any>) => run.then((value) => JSON.stringify(value), (error) => `${error.name} ${error.code} ${error.killed} ${error.signal} ${error.cmd} | ${error.message} | ${error.stdout} | ${error.stderr}`);

const tries: Record<string, () => Promise<string>> = {
	plain: () => heard("/bin/sh", ["-c", "echo out; echo err >&2; exit 3"]),
	input: () => heard("cat", [], {}, (child) => { child.stdin.write("one "); child.stdin.end("two"); }),
	"many inputs": () => heard("cat", [], {}, (child) => { for (let part = 0; part < 40; part++) child.stdin.write(`${part} `); child.stdin.end(); }),
	"much input": () => heard("/bin/sh", ["-c", "wc -c | tr -d ' '"], {}, (child) => child.stdin.end("x".repeat(300_000))),
	"no input": () => heard("cat", [], { stdio: ["ignore", "pipe", "pipe"] }),
	place: () => heard("pwd", [], { cwd: "/usr" }),
	environment: () => heard("/bin/sh", ["-c", "echo $MINE $HOME."], { env: { MINE: "yes", GONE: undefined } }),
	missing: () => heard("no-such-program"),
	"no folder": () => heard("pwd", [], { cwd: "/no/such" }),
	killed: () => heard("sleep", ["9"], {}, (child) => child.on("spawn", () => child.kill())),
	"killed at once": () => heard("sleep", ["9"], {}, (child) => child.kill("SIGKILL")),
	"too slow": () => heard("sleep", ["9"], { timeout: 100 }),
	stopped: () => { const stop = new AbortController(); setTimeout(() => stop.abort(), 100); return heard("sleep", ["9"], { signal: stop.signal }); },
	"stopped before": () => heard("sleep", ["9"], { signal: AbortSignal.abort() }),
	"stopped, and not there": () => { const stop = new AbortController(), ended = heard("no-such-program", [], { signal: stop.signal }); stop.abort(); return ended; },
	shell: () => heard("echo $((1 + 2)) |", ["cat"], { shell: true }),
	apart: () => heard("/bin/sh", ["-c", "echo apart"], { detached: true }),
	"in characters": () => heard("/bin/sh", ["-c", "printf '\\303'; sleep 0.1; printf '\\251'"], {}, (child) => child.stdout.setEncoding("utf8")),
	iterated: async () => { const child = spawn("/bin/sh", ["-c", "echo a; sleep 0.1; echo b"]); let all = ""; for await (const part of child.stdout) all += part; return all; },
	exec: () => failed(promisify(exec)("echo hi; echo there >&2")),
	"exec fails": () => failed(promisify(exec)("echo hi; echo oh >&2; exit 4")),
	"exec too slow": () => failed(promisify(exec)("sleep 9", { timeout: 100 })),
	execFile: () => failed(promisify(execFile)("echo", ["a b", "c"], { encoding: "utf8" })),
	"execFile missing": () => failed(promisify(execFile)("no-such-program", ["x"])),
	"too much": () => failed(promisify(execFile)("echo", ["abcdef"], { maxBuffer: 3 })),
	"called back": () => new Promise((resolve) => execFile("/bin/sh", ["-c", "exit 2"], (error: any, out: any, err: any) => resolve(`${error.code} ${JSON.stringify([out, err])}`))),
	promisify: async () => String(await promisify((value: number, done: any) => done(null, value + 1))(1)),
	events: async () => {
		const all: string[] = [], events = new EventEmitter(), hear = (word: string) => all.push(word);
		events.on("a", hear); events.once("a", () => all.push("once")); events.emit("a", "1"); events.emit("a", "2"); events.off("a", hear);
		try { events.emit("error", new Error("nobody hears")); } catch (error: any) { all.push(error.message); }
		return `${all.join()} ${events.emit("a")} ${events.listenerCount("a")}`;
	},
};

export default (pi: any) => pi.registerTool({
	name: "programs", label: "programs", description: "Starts programs", parameters: { type: "object", properties: {} },
	async execute() {
		const all = await Promise.all(Object.entries(tries).map(async ([name, run]) => `${name}: ${await run().catch((error) => `threw ${error}`)}`));
		return { content: [{ type: "text", text: all.join("\n") }], details: {} };
	},
});
