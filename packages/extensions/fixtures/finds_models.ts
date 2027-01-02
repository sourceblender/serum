// What pi's coding agent exports to find a model, a key and a project's instructions, and to run PowerShell. `pi_finds_models.txt`
// has what real pi says.
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { createLocalPowerShellOperations, createPowerShellTool, createPowerShellToolDefinition, getPowerShellConfig, loadProjectContextFiles, readStoredCredential, resolveCliModel, resolveModelScopeWithDiagnostics } from "@earendil-works/pi-coding-agent";

const say = (name: string, value: unknown) => console.log(`${name}: ${JSON.stringify(value)}`);
const tried = async (name: string, run: () => unknown) => { try { say(name, await run()); } catch (error: any) { say(name, `${error.name}: ${error.message}`); } };

const model = (provider: string, id: string, name = id, reasoning = false) => ({ provider, id, name, api: "openai-completions", baseUrl: "https://example.com", reasoning, input: ["text"], cost: { input: 1, output: 2, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1000, maxTokens: 100 });
const models = [model("one", "fast-1", "Fast One"), model("one", "deep-1", "Deep One", true), model("two", "fast-1"), model("two", "maker/deep-2", "Deep Two", true), model("two", "deep-2-20260101", "Deep Two", true), model("three", "maker/fast:free")];
const runtime = (keys: string[], all = models): any => ({ getModels: () => all, getAvailable: async () => all.filter((one) => keys.includes(one.provider)), hasConfiguredAuth: (provider: string) => keys.includes(provider) });
const short = ({ model, scopedModels, ...rest }: any) => ({ ...(model && { model: `${model.provider}/${model.id} ${model.name} ${model.reasoning}` }), ...(scopedModels && { models: scopedModels.map((one: any) => `${one.model.provider}/${one.model.id}${one.thinkingLevel ? `:${one.thinkingLevel}` : ""}`) }), ...rest });

export default async function () {
	for (const keys of [["one"], ["one", "two"], []])
		for (const cliModel of [undefined, "fast-1", "one/fast-1", "two/deep", "deep-1:high", "deep-1:loud", "ONE/FAST-1", "maker/deep-2", "fast:free", "maker/fast:free:low", "none", "one/none", "one/none:high", "deep"])
			for (const more of [{}, { cliProvider: "two" }, { cliThinking: "low" }, { inlineApiKey: true }] as any[])
				await tried(`model ${cliModel} ${keys} ${JSON.stringify(more)}`, () => short(resolveCliModel({ cliModel, ...more, modelRuntime: runtime(keys) })));
	await tried("no such provider", () => short(resolveCliModel({ cliModel: "x", cliProvider: "nobody", modelRuntime: runtime([]) })));
	await tried("no models", () => short(resolveCliModel({ cliModel: "x", modelRuntime: runtime([], []) })));
	for (const patterns of [["one/*"], ["*"], ["*deep*:high"], ["fast-1"], ["deep-1:loud", "none"], ["two/deep-2"], ["[", "one/*", "one/fast-1"], []])
		for (const keys of [["one", "two", "three"], ["two"]]) await tried(`scope ${patterns} ${keys}`, async () => short(await resolveModelScopeWithDiagnostics(patterns, runtime(keys))));

	const home = realpathSync(mkdtempSync(join(tmpdir(), "names-"))), plain = (value: unknown) => JSON.parse(JSON.stringify(value ?? null).replaceAll(home, "~"));
	try {
		const auth = join(home, "auth.json");
		writeFileSync(auth, `\uFEFF${JSON.stringify({ one: { type: "api_key", key: "!echo never" }, two: { type: "oauth", access: "a", refresh: "r", expires: 1 } })}`);
		for (const provider of ["one", "two", "three"]) say(`credential ${provider}`, readStoredCredential(provider, auth) ?? null);
		say("no file", readStoredCredential("one", join(home, "none.json")) ?? null);
		writeFileSync(auth, "{"); say("broken file", readStoredCredential("one", auth) ?? null);

		const put = (path: string, text: string) => { mkdirSync(join(home, path, ".."), { recursive: true }); writeFileSync(join(home, path), text); };
		put("agent/AGENTS.md", "of the user"); put("AGENTS.md", "above"); put("w/CLAUDE.md", "theirs"); put("w/a/AGENTS.md", "both"); put("w/a/CLAUDE.md", "second"); put("w/a/b/AGENTS.local.md", "local"); put("w/a/b/c/AGENTS.md", "small");
		symlinkSync(join(home, "AGENTS.md"), join(home, "w/a/b/AGENTS.md"));
		for (const cwd of ["w/a/b/c", "w/a", "agent", "none"]) say(`instructions ${cwd}`, plain(loadProjectContextFiles({ cwd: join(home, cwd), agentDir: join(home, "agent") }).filter((one) => one.path.startsWith(home))));
		const git = (cwd: string, ...args: string[]) => promisify(execFile)("git", ["-c", "user.name=x", "-c", "user.email=x@example.com", ...args], { cwd: join(home, cwd) });
		put("main/AGENTS.md", "of main"); await git("main", "init", "-q"); await git("main", "add", "."); await git("main", "commit", "-qm", "x"); await git("main", "worktree", "add", "-q", join(home, "main/trees/t"));
		say("instructions of a worktree inside", plain(loadProjectContextFiles({ cwd: join(home, "main/trees/t"), agentDir: join(home, "agent") }).filter((one) => one.path.startsWith(home))));
	} finally { rmSync(home, { recursive: true, force: true }); }

	process.env.PATH = "/usr/bin:/bin";
	await tried("powershell", () => getPowerShellConfig());
	await tried("powershell runs", () => createLocalPowerShellOperations().exec("1", "/", { onData: () => {} } as any));
	const { parameters, ...definition }: any = createPowerShellToolDefinition("/"), tool: any = createPowerShellTool("/", { operations: { exec: async (command: string, cwd: string, { onData }: any) => { onData(Buffer.from(`${cwd}> ${command}\n`)); return { exitCode: command === "bad" ? 3 : 0 }; } } });
	say("definition", definition); say("parameters", parameters); say("tool", Object.keys(tool));
	for (const command of ["Get-Date", "bad"]) await tried(`runs ${command}`, () => tool.execute("1", { command }));
}
