// Programs that an extension waits for. `node_waits.txt` is what Node 24 answers to the same file.
import { execFileSync, execSync, spawnSync } from "node:child_process";
import { chmodSync, closeSync, mkdirSync, mkdtempSync, openSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const at = realpathSync(mkdtempSync(join(tmpdir(), "waits-")));
const told = (value: any, seen = new Set()): string => {
	if (typeof value === "string") return JSON.stringify(value.length > 120 ? `${value.slice(0, 20)}… ${value.length}` : value.replaceAll(at, "AT"));
	if (value === null || typeof value !== "object") return String(value);
	if (Buffer.isBuffer(value)) return `<${JSON.stringify(value.toString().slice(0, 40))} ${value.length}>`;
	if (seen.has(value)) return "(again)";
	seen.add(value);
	if (Array.isArray(value)) return `[${value.map((one) => told(one, seen)).join(", ")}]`;
	// The system's own numbers are others elsewhere.
	const own = (key: string) => key === "pid" ? value.pid > 0 : key === "errno" ? value.errno < 0 : value[key];
	return `${value instanceof Error ? `${value.name}: ${told(value.message)} ` : ""}{ ${Object.keys(value).map((key) => `${key}: ${told(own(key), seen)}`).join(", ")} }`;
};
const tried = (name: string, run: () => any) => {
	let got;
	try { got = told(run()); } catch (error) { got = `threw ${told(error)}`; }
	console.error("@", name, got);
};
const env = { PATH: "/usr/bin:/bin" }, text = { env, encoding: "utf8" } as const;

export default () => {
	try {
		const put = (name: string, mode: number, code: string) => { mkdirSync(join(at, name, ".."), { recursive: true }); writeFileSync(join(at, name), code); chmodSync(join(at, name), mode); };
		put("one/locked", 0o644, "#!/bin/sh\necho never\n"); put("two/locked", 0o755, "#!/bin/sh\necho second\n"); put("here", 0o755, "#!/bin/sh\necho here $0\n"); mkdirSync(join(at, "one/folder"));
		const among = { ...text, cwd: at, env: { PATH: `${at}/one:two:/usr/bin:/bin` } };

		tried("bytes", () => spawnSync("echo", ["hi"], { env }));
		tried("text", () => spawnSync("sh", ["-c", "echo out; echo err >&2; exit 3"], text));
		tried("no arguments", () => spawnSync("echo", text));
		tried("arguments of null", () => spawnSync("echo", null as any, text));
		tried("other arguments", () => spawnSync("echo", [5, true, null] as any, text));
		tried("killed", () => spawnSync("sh", ["-c", "kill -9 $$"], text));
		tried("killed by USR1", () => spawnSync("sh", ["-c", "kill -USR1 $$"], text));
		tried("nobody", () => spawnSync("nobody-there", ["a"], text));
		tried("no such path", () => spawnSync("./nobody", [], text));
		tried("no folder", () => spawnSync("echo", [], { ...text, cwd: join(at, "nowhere") }));
		tried("folder", () => spawnSync("pwd", [], { ...text, cwd: at }).stdout);
		tried("may not run", () => spawnSync(join(at, "one/locked"), [], text));
		tried("a folder to run", () => spawnSync(at, [], text));
		tried("without a path", () => spawnSync("echo", ["a"], { env: {}, encoding: "utf8" }));
		tried("the next one that may run", () => spawnSync("locked", [], among));
		tried("only one that may not", () => spawnSync("locked", [], { ...among, env: { PATH: `${at}/one` } }));
		tried("only a folder", () => spawnSync("folder", [], { ...among, env: { PATH: `${at}/one` } }));
		tried("from the folder", () => spawnSync("./here", [], among));
		tried("an empty path", () => spawnSync("here", [], { ...among, env: { PATH: "" } }).stdout.trim().length > 0);
		tried("environment", () => spawnSync("sh", ["-c", "echo $A-$B-$C"], { ...text, env: { ...env, A: "a b", B: undefined, C: 5 } as any }).stdout);
		tried("argv0", () => spawnSync("/bin/sh", ["-c", "echo $0"], { ...text, argv0: "another" }).stdout);

		tried("input", () => spawnSync("cat", { ...text, input: "héy" }).stdout);
		tried("input of bytes", () => execFileSync("cat", { env, input: new Uint8Array([65, 66]) }));
		tried("input in hex", () => execFileSync("cat", { env, encoding: "hex", input: "4142" }));
		tried("much input", () => execFileSync("wc", ["-c"], { ...text, input: "x".repeat(3_000_000) }).trim());
		tried("much both ways", () => execFileSync("cat", { ...text, input: "y".repeat(3_000_000), maxBuffer: 4_000_000 }).length);
		tried("input nobody reads", () => spawnSync("true", { ...text, input: "x".repeat(3_000_000) }));
		tried("no input", () => execFileSync("cat", text));

		tried("too long", () => { const { stdout, ...rest } = spawnSync("sh", ["-c", "printf 1234567890; sleep 5"], { ...text, maxBuffer: 4 }); return { stdout, error: rest.error, status: rest.status, signal: rest.signal }; });
		tried("too long in both", () => spawnSync("sh", ["-c", "printf 123; sleep 0.2; printf 4567 >&2; sleep 5"], { ...text, maxBuffer: 5 }));
		tried("any length", () => [0, Infinity].map((maxBuffer) => spawnSync("sh", ["-c", "head -c 2000000 /dev/zero"], { env, maxBuffer }).stdout.length));
		tried("the usual length", () => (spawnSync("sh", ["-c", "head -c 2000000 /dev/zero"], { env }).error as any)?.code);
		tried("too slow", () => spawnSync("sleep", ["5"], { ...text, timeout: 60 }));
		tried("too slow, by another signal", () => [spawnSync("sleep", ["5"], { ...text, timeout: 60, killSignal: "SIGKILL" }).signal, spawnSync("sleep", ["5"], { ...text, timeout: 60, killSignal: 2 }).signal]);
		tried("quick enough", () => spawnSync("echo", ["a"], { ...text, timeout: 20_000 }));
		tried("what it leaves behind", () => { const began = Date.now(), { stdout } = spawnSync("sh", ["-c", "sleep 0.4 & echo a"], text); return [stdout, Date.now() - began > 300]; });
		// Serum stops a script that computes for ten seconds. Waiting isn't computing.
		tried("much later", () => spawnSync("sleep", ["10.5"], text).status);

		tried("nothing connected", () => spawnSync("sh", ["-c", "echo a; echo b >&2; cat"], { ...text, stdio: "ignore" }));
		tried("some connected", () => spawnSync("sh", ["-c", "echo a; echo b >&2; cat"], { ...text, stdio: ["ignore", "pipe", "ignore"] }));
		tried("the rest", () => spawnSync("echo", ["a"], { ...text, stdio: ["pipe"] }));
		tried("inherited", () => spawnSync("true", [], { ...text, stdio: "inherit" }));
		tried("files", () => {
			writeFileSync(join(at, "in"), "from a file\n");
			const from = openSync(join(at, "in"), "r"), to = openSync(join(at, "out"), "w");
			const result = spawnSync("sh", ["-c", "cat; echo and more >&2"], { ...text, stdio: [from, to, to] });
			closeSync(from); closeSync(to);
			return [result, readFileSync(join(at, "out"), "utf8")];
		});

		// A folder with the name of a program is no program.
		for (const one of ["a", "b"]) mkdirSync(join(at, one));
		mkdirSync(join(at, "a", "tool")); writeFileSync(join(at, "b", "tool"), "#!/bin/sh\necho found\n"); chmodSync(join(at, "b", "tool"), 0o755);
		tried("a folder before it", () => spawnSync("tool", [], { ...text, env: { PATH: `${at}/a:${at}/b:/bin` } }));
		tried("only a folder", () => spawnSync("tool", [], { ...text, env: { PATH: `${at}/a` } }));

		execSync("echo '@ execSync passes on' complaints >&2", { env });
		execSync("echo '@ execSync keeps' complaints >&2", { env, stdio: "pipe" });
		tried("execSync", () => execSync("echo a | tr a b", { env }));
		tried("execSync in text", () => execSync("echo $0 a b", text));
		tried("execSync, another shell", () => execSync("echo $0", { ...text, shell: "/bin/bash" }));
		tried("execSync fails", () => execSync("echo out; echo bad >&2; exit 3", { ...text, stdio: "pipe" }));
		tried("execSync fails in silence", () => execSync("exit 4", { env, stdio: "pipe" }));
		tried("execSync too slow", () => execSync("sleep 5", { ...text, timeout: 60 }));
		tried("execSync too long", () => execSync("printf 1234567890; sleep 5", { ...text, maxBuffer: 4 }));
		tried("execSync without output", () => execSync("echo a", { ...text, stdio: "ignore" }));
		tried("execFileSync", () => execFileSync("echo", ["a", "$b"], text));
		tried("execFileSync in a shell", () => execFileSync("echo a; echo", ["b"], { ...text, shell: true }));
		tried("execFileSync fails", () => execFileSync("sh", ["-c", "exit 5"], text));
		tried("execFileSync, nobody", () => execFileSync("nobody-there", ["a"], text));
		for (const encoding of ["base64", "buffer", "latin1", null] as any[]) tried(`encoding ${encoding}`, () => execFileSync("echo", ["a"], { env, encoding }));

		const wrongs: [string, any, any?, any?][] = [["file", 5], ["empty file", ""], ["NUL", "a\0b"], ["NUL in an argument", "a", ["b", "\0"]], ["arguments", "ls", 5], ["options", "ls", [], null], ["options of text", "ls", [], "x"],
			["cwd", "ls", { cwd: 5 }], ["shell", "ls", { shell: 5 }], ["argv0", "ls", { argv0: 5 }], ["timeout", "ls", { timeout: -1 }], ["part of a timeout", "ls", { timeout: 1.5 }], ["maxBuffer", "ls", { maxBuffer: -1 }], ["maxBuffer of text", "ls", { maxBuffer: "5" }],
			["signal", "ls", { killSignal: "SIGX" }], ["signal of another kind", "ls", { killSignal: {} }], ["stdio", "ls", { stdio: "weird" }], ["ipc", "ls", { stdio: ["pipe", "pipe", "pipe", "ipc"] }], ["input", "ls", { input: 5 }], ["encoding", "echo", { encoding: "nope" }]];
		for (const [name, ...args] of wrongs) tried(`wrong ${name}`, () => (spawnSync as any)(...args));
		tried("wrong command", () => execSync(5 as any));
		tried("no command", () => execSync(""));
	} finally { rmSync(at, { recursive: true, force: true }); }
};
