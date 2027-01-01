// Calls what pi exports to extensions that needs no screen, and says what came out, one line for each.
// `test_data/pi_exports.txt` is what it says in pi 1.12.0, without the stack traces and the line about places.
import * as pi from "@earendil-works/pi-coding-agent";

const say = (name: string, ...values: unknown[]) => console.error(`${name} ${JSON.stringify(values)}`);
const face = "\u{1F600}";

export default async function () {
	const texts = ["", "\n", "a", "a\n", "a\nb\nc", "a\nb\nc\n", "a\r\nb\r\nc", "long line\n\n \n", "éé\néé\n", `${face}${face}${face}`, `x\n${face}${face}\n\n`, "\ud83d half\nb", "\n\n\n\n", "one\ntwo two\nthree three three\n"];
	const limits = [undefined, {}, { maxLines: 2 }, { maxLines: 0 }, { maxBytes: 0 }, { maxBytes: 1 }, { maxBytes: 3 }, { maxBytes: 5 }, { maxBytes: 7 }, { maxLines: 2, maxBytes: 9 }, { maxLines: undefined, maxBytes: 4 }];
	for (const text of texts) for (const limit of limits) {
		for (const cut of ["truncateHead", "truncateTail"] as const) {
			let got: unknown;
			try { got = pi[cut](text, limit); } catch (error) { got = (error as Error).name; }
			say(cut, text, limit, got);
		}
	}
	const many = Array.from({ length: 2500 }, (_, i) => `line ${i}`).join("\n"), wide = `${"é".repeat(100)}\n`.repeat(600);
	for (const big of [many, wide, "x".repeat(60000)]) for (const cut of [pi.truncateHead, pi.truncateTail]) {
		const { content, ...rest } = cut(big);
		say("big", rest, content.slice(0, 20), content.slice(-20));
	}
	for (const [line, most] of [["short", undefined], ["a".repeat(501), undefined], [`${"a".repeat(499)}${face}`, 500], [`${"a".repeat(498)}${face}b`, 500], ["abc", 0], [`${face}b`, 1]] as [string, number | undefined][]) say("line", pi.truncateLine(line, most));
	say("size", ...[0, 1023, 1024, 1536, 1048575, 1048576, 5e9].map(pi.formatSize), pi.DEFAULT_MAX_LINES, pi.DEFAULT_MAX_BYTES);
	say("range", ...[[null, null], [5, null], [5, 10], [null, 10], ["5", "2"], ["x", 1], [1, "y"], [0, 1], [" ", 1], [NaN, 2]].map(([from, count]) => pi.formatReadLineRange(from, count)));

	const usage = { input: 5, output: 6, cacheRead: 7, cacheWrite: 8, totalTokens: 0 };
	const said = (content: unknown[], more = {}) => ({ role: "assistant", content, usage, stopReason: "stop", timestamp: 1, ...more });
	const run = { role: "bashExecution", command: "ls", output: "a\nb", exitCode: 0, cancelled: false, truncated: false, timestamp: 2 };
	const messages = [
		{ role: "system", content: "be good", sections: { a: "one", b: null }, toolsAdded: [{ name: "t" }], timestamp: 0 },
		{ role: "user", content: "hi", timestamp: 1 },
		{ role: "user", content: [{ type: "text", text: "one" }, { type: "image", data: "xx", mimeType: "image/png" }, { type: "text", text: "two" }], timestamp: 1 },
		said([{ type: "thinking", thinking: "hm" }, { type: "text", text: "a" }, { type: "text", text: "b" }, { type: "toolCall", id: "1", name: "read", arguments: { path: "x", n: [1, { a: null }] } }, { type: "toolCall", id: "2", name: "ls", arguments: {} }]),
		said([]), said([{ type: "thinking", thinking: "only" }]), said([{ type: "text", text: "" }]),
		{ role: "toolResult", toolCallId: "1", toolName: "read", content: [{ type: "text", text: `${"r".repeat(1999)}${face}${face}` }], isError: false, timestamp: 1 },
		{ role: "toolResult", toolCallId: "2", toolName: "ls", content: [], isError: false, timestamp: 1 },
		run, { ...run, output: "", exitCode: 3 }, { ...run, cancelled: true, exitCode: 1 }, { ...run, exitCode: undefined, truncated: true },
		{ ...run, truncated: true, fullOutputPath: "/tmp/x" }, { ...run, truncated: true, fullOutputError: "full" }, { ...run, excludeFromContext: true },
		{ role: "custom", customType: "n", content: "note", display: true, timestamp: 3 }, { role: "custom", customType: "n", content: [{ type: "text", text: "note" }], display: false, timestamp: 3 },
		{ role: "branchSummary", summary: "went there", fromId: "a", timestamp: 4 }, { role: "compactionSummary", summary: "was long", tokensBefore: 9, timestamp: 5 },
		{ role: "unheard", content: "x" },
	] as any[];
	for (const message of messages) say("message", pi.convertToLlm([message]), message.role === "unheard" ? 0 : pi.estimateTokens(message));
	say("text", pi.serializeConversation(pi.convertToLlm(messages)), pi.serializeConversation([]));

	const entry = (message: unknown) => ({ type: "message", message });
	say("usage", pi.calculateContextTokens(usage as any), pi.calculateContextTokens({ ...usage, totalTokens: 3 } as any), pi.getLastAssistantUsage([] as any) === undefined,
		pi.getLastAssistantUsage([entry(said([])), { type: "custom" }, entry(messages[1]), entry(said([], { stopReason: "error", usage: { totalTokens: 1 } })), entry(said([], { stopReason: "aborted", usage: { totalTokens: 2 } })), entry(said([], { usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } }))] as any));
	say("compact", pi.DEFAULT_COMPACTION_SETTINGS, ...[83616, 83617].map((tokens) => pi.shouldCompact(tokens, 100000, pi.DEFAULT_COMPACTION_SETTINGS)), pi.shouldCompact(9e9, 1, { ...pi.DEFAULT_COMPACTION_SETTINGS, enabled: false }));
	say("skill", ...['<skill name="a" location="/b">\nbody\n</skill>', '<skill name="a" location="/b">\nbo\ndy\n</skill>\n\n do it \n', '<skill name="a" location="/b">\nbody\n</skill>\n\n  ', "no <skill>", ""].map(pi.parseSkillBlock));
	say("language", ...["a.ts", "a.b.TSX", "/x/Dockerfile", "Makefile", "a.zsh", "a.hcl", "a.nope", "", "a."].map((file) => pi.getLanguageFromPath(file) ?? null));
	say("source", pi.createSyntheticSourceInfo("/a", { source: "x" }), pi.createSyntheticSourceInfo("/a", { source: "x", scope: "user", origin: "package", baseDir: "/", changelogPath: "/c" }));
	const names = ["bash", "powershell", "read", "edit", "write", "grep", "find", "ls", "other"];
	say("kinds", ...names.map((toolName) => [pi.isBashToolResult, pi.isPowerShellToolResult, pi.isReadToolResult, pi.isEditToolResult, pi.isWriteToolResult, pi.isGrepToolResult, pi.isFindToolResult, pi.isLsToolResult, (event: any) => pi.isToolCallEventType("other", event)].findIndex((is) => is({ toolName } as any))));

	const bus = pi.createEventBus(), heard: unknown[] = [];
	const off = bus.on("a", (data) => { heard.push(["first", data]); off(); });
	bus.on("a", async (data) => { heard.push(["second", data]); bus.on("a", () => { heard.push("late"); }); throw new Error("no"); });
	for (const channel of ["a", "a", "b"]) bus.emit(channel, channel);
	bus.clear();
	bus.emit("a", 1);
	await new Promise((resolve) => setTimeout(resolve, 5));
	say("bus", heard);
	say("place", pi.getAgentDir(), pi.CONFIG_DIR_NAME, typeof pi.VERSION);
}
