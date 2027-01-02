// The parts of pi that its package for the coding agent exports, used without the app around them. `pi_parts.txt` has what real
// pi says. Lines that name keys are left out, because pi has no keys before its chat starts.
import * as pi from "@earendil-works/pi-coding-agent";
import { getKeybindings } from "@earendil-works/pi-tui";
import { closeSync, fstatSync, ftruncateSync, mkdirSync, mkdtempSync, openSync, readFileSync, readSync, rmSync, statSync, utimesSync, writeFileSync, writeSync } from "node:fs";
import { open } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, win32 } from "node:path";
import { StringDecoder } from "node:string_decoder";

const a = pi as any, at = mkdtempSync(join(tmpdir(), "parts-")), none = () => {};
const told = (value: any) => (typeof value === "string" ? value : JSON.stringify(value ?? null)).replaceAll(at, "AT")
	.replace(/"(id|parentId|timestamp|firstKeptEntryId|targetId|leafId)":("[^"]*"|\d+)/g, '"$1":"-"');
const HINTS = /to expand|external editor|cycles|as default|branch ·|time · filters|^ *cancel|^ *to cancel|cycle|sort/;
async function tried(name: string, run: () => any) {
	try {
		const got = await run();
		for (const one of Array.isArray(got) && got.every((line) => typeof line === "string") ? got : [got]) if (!HINTS.test(String(one).replace(/\x1b\[[0-9;]*m/g, ""))) console.error("@", name, told(one).replaceAll("\x1b", "^"));
	} catch (error: any) { console.error("@", name, "threw", error.message); }
}
const usage = { input: 1, output: 2, cacheRead: 0, cacheWrite: 0, totalTokens: 3, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0.5 } };
const user = (content: string) => ({ role: "user", content, timestamp: 1 });
const assistant = (text: string) => ({ role: "assistant", content: [{ type: "text", text }], api: "x", provider: "p", model: "m", usage, stopReason: "stop", timestamp: 1 });
const model = { id: "alpha", name: "Alpha", provider: "stand", contextWindow: 128000 };

async function files() {
	const file = join(at, "f");
	await tried("fd", () => {
		const fd = openSync(file, "w+"), into = Buffer.alloc(5);
		const counts = [writeSync(fd, "hello wörld"), writeSync(fd, Buffer.from("J"), 0, 1, 0), readSync(fd, into, 0, 5, 0), fstatSync(fd).size];
		ftruncateSync(fd, 4);
		closeSync(fd);
		return { counts, into: into.toString(), left: readFileSync(file, "utf8") };
	});
	await tried("not open", () => closeSync(99));
	await tried("handle", async () => {
		const handle = await open(file), { bytesRead, buffer } = await handle.read(Buffer.alloc(2), 0, 2, 0);
		await handle.close();
		return { bytesRead, got: buffer.toString() };
	});
	await tried("times", () => { utimesSync(file, 1, 2.5); return statSync(file).mtimeMs; });
	await tried("decoder", () => { const decoder = new StringDecoder("utf8"); return { said: [decoder.write(Buffer.from([0xc3])), decoder.write(Buffer.from([0xa4, 0xe2])), decoder.end()] }; });
	await tried("windows", () => [win32.join("C:\\a", "..", "b"), win32.normalize("c:/x//y/.."), String(win32.isAbsolute("\\\\host\\share"))]);
}

async function kept() {
	await tried("session", async () => {
		const made = a.SessionManager.create(at, join(at, "s"));
		made.appendMessage(user("hi"));
		const said = made.appendMessage(assistant("yo"));
		made.appendSessionInfo("named");
		made.appendLabelChange(said, "mark");
		const again = a.SessionManager.open(made.getSessionFile()), all = await a.SessionManager.list(at, join(at, "s"));
		return { entries: again.getEntries(), name: again.getSessionName(), messages: again.buildSessionContext().messages, all: all.map(({ messageCount, firstMessage, name, cwd }: any) => ({ messageCount, firstMessage, name, cwd })) };
	});
	await tried("settings", async () => {
		const settings = a.SettingsManager.create(at, join(at, "agent"));
		settings.setDefaultThinkingLevel("high");
		settings.setTheme("light");
		await settings.flush();
		return { now: settings.getGlobalSettings(), file: JSON.parse(readFileSync(join(at, "agent/settings.json"), "utf8")), compaction: settings.getCompactionSettings() };
	});
	await tried("trust", () => { const trust = new a.ProjectTrustStore(join(at, "agent")); trust.set(at, true); return { trusted: trust.get(at), asks: a.hasTrustRequiringProjectResources(at) }; });
	await tried("skills", () => {
		mkdirSync(join(at, "skills/one"), { recursive: true });
		writeFileSync(join(at, "skills/one/SKILL.md"), "---\nname: one\ndescription: does one\n---\nBody\n");
		const { skills, diagnostics } = a.loadSkillsFromDir({ dir: join(at, "skills"), source: "user" });
		return { skills: skills.map(({ name, description, filePath }: any) => ({ name, description, filePath })), diagnostics, prompt: a.formatSkillsForPrompt(skills) };
	});
}

async function worked() {
	await tried("arguments", () => { const { unknownFlags, ...rest } = a.parseArgs(["-p", "--model", "a/b", "--tools", "read,bash", "@x.txt", "hello"]); return rest; });
	await tried("diff", () => ({ diff: a.generateDiffString("a\nb\nc\n", "a\nB\nc\n"), patch: a.generateUnifiedPatch("f", "a\nb\n", "a\nc\n") }));
	const entries = [1, 2, 3].flatMap((n) => [
		{ type: "message", id: `u${n}`, parentId: n > 1 ? `a${n - 1}` : null, timestamp: "2026-01-01T00:00:00Z", message: user(`question ${n} `.repeat(20)) },
		{ type: "message", id: `a${n}`, parentId: `u${n}`, timestamp: "2026-01-01T00:00:00Z", message: assistant(`answer ${n}`) }]);
	await tried("cut", () => a.findCutPoint(entries, 0, entries.length, 60));
	await tried("turn", () => a.findTurnStartIndex(entries, 3, 0));
	await tried("branch", () => { const { messages, totalTokens } = a.prepareBranchEntries(entries, 0); return { count: messages.length, totalTokens }; });
	await tried("picture", async () => { const file = join(at, "p.png"); writeFileSync(file, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64")); return a.detectSupportedImageMimeTypeFromFile(file); });
	await tried("size", () => a.formatDimensionNote({ originalWidth: 4000, originalHeight: 2000, width: 2000, height: 1000, wasResized: true }));
	await tried("lines", () => a.truncateToVisualLines("a b c d e f g h i j", 2, 5));
	await tried("numbers", () => [(12345.678).toLocaleString(), (0.5).toLocaleString(undefined, { minimumFractionDigits: 2 })]);
}

async function drawn() {
	a.initTheme("dark");
	const style = a.getMarkdownTheme(), ui: any = { requestRender: none, setFocus: none, terminal: { rows: 30, columns: 60 } };
	const draw = (part: any, width = 60) => { const lines = part.render(width); part.dispose?.(); return lines; };
	const typed = (part: any, ...keys: string[]) => { for (const key of keys) part.handleInput(key); return part; };
	const both = (part: any) => { const short = part.render(60); part.setExpanded(true); return [...short, ...draw(part)]; };
	await tried("user", () => draw(new a.UserMessageComponent("**hi** there", style)));
	await tried("assistant", () => draw(new a.AssistantMessageComponent(assistant("# T\n\n- x"), false, style)));
	await tried("own", () => draw(new a.CustomMessageComponent({ role: "custom", customType: "note", content: "**hello**", display: true, timestamp: 1 }, undefined, style)));
	await tried("summed up", () => both(new a.CompactionSummaryMessageComponent({ role: "compactionSummary", summary: "we did\n\n- x", tokensBefore: 12345, timestamp: 1 }, style)));
	await tried("branched", () => both(new a.BranchSummaryMessageComponent({ role: "branchSummary", summary: "left", fromId: "x", timestamp: 1 }, style)));
	await tried("skill", () => both(new a.SkillInvocationMessageComponent({ name: "one", location: "/x/SKILL.md", content: "Body", userMessage: "go" }, style)));
	await tried("changes", () => a.renderDiff(a.generateDiffString("a\nb\nc\n", "a\nB\nc\n").diff).split("\n"));
	await tried("command", () => { const part = new a.BashExecutionComponent("ls -l", ui); part.appendOutput("one\ntwo\n"); part.setComplete(1, false); return draw(part); });
	for (const [tool, args] of [["read", { path: "a.ts", offset: 2 }], ["bash", { command: "ls" }], ["edit", { path: "a.ts", edits: [{ oldText: "a", newText: "b" }] }], ["mine", { a: 1 }]] as const)
		await tried(`tool ${tool}`, () => { const part = new a.ToolExecutionComponent(tool, "c1", args, {}, undefined, ui, "/x"); part.updateResult({ content: [{ type: "text", text: "a\nb" }], isError: false }); return both(part); });
	let got: any;
	const chose = (value: any) => { got = value; };
	await tried("choice", () => { const part = new a.ExtensionSelectorComponent("Pick", ["one", "two", "three"], chose, none), lines = draw(typed(part, "\x1b[B")); typed(part, "\r"); return [...lines, got]; });
	await tried("question", () => { const part = new a.ExtensionInputComponent("Say", "ph", chose, none), lines = draw(typed(part, "h", "i")); typed(part, "\r"); return [...lines, got]; });
	await tried("text", () => { const part = new a.ExtensionEditorComponent(ui, getKeybindings(), "Write", "start", chose, none), lines = draw(typed(part, "!")); typed(part, "\r"); return [...lines, got]; });
	await tried("thinking", () => draw(new a.ThinkingSelectorComponent("low", ["off", "low", "high"], none, none)));
	await tried("pictures", () => draw(new a.ShowImagesSelectorComponent(true, none, none)));
	await tried("messages", () => draw(new a.UserMessageSelectorComponent([{ id: "1", text: "first" }, { id: "2", text: "second" }], none, none)));
	const session = a.SessionManager.inMemory("/x"), first = session.appendMessage(user("hello"));
	session.appendMessage(assistant("there"));
	session.branch(first);
	session.appendMessage(assistant("other"));
	session.appendLabelChange(first, "mark");
	await tried("tree", () => draw(typed(new a.TreeSelectorComponent(session.getTree(), session.getLeafId(), 30, none, none), "\x1b[A"), 70));
	await tried("accounts", () => draw(new a.OAuthSelectorComponent("login", [{ id: "x", name: "X", authType: "oauth" }], none, none)));
	await tried("footer", () => draw(new a.FooterComponent(
		{ state: { model, thinkingLevel: "off", messages: [] }, model, sessionManager: session, autoCompactionEnabled: true, getContextUsage: () => ({ contextWindow: 128000, percent: 1, tokens: 1280 }), modelRegistry: { isUsingOAuth: () => false }, modelRuntime: { isUsingOAuth: () => false, isUsingSubscription: () => false } },
		{ getGitBranch: () => "main", getExtensionStatuses: () => new Map([["a", "busy"]]), getAvailableProviderCount: () => 1, onBranchChange: () => none }), 80));
}

export default async () => {
	await files();
	await kept();
	await worked();
	await drawn();
	rmSync(at, { recursive: true });
};
