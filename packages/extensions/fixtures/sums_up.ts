// Conversations summed up with pi's own functions, on the chat's model. What they ask the model is in `pi_sums_up.json`, from real pi.
import { compact, generateBranchSummary, generateSummary, generateSummaryWithUsage } from "@earendil-works/pi-coding-agent";
const usage = { input: 1, output: 2, cacheRead: 0, cacheWrite: 0, totalTokens: 3, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } };
const user = (content: string): any => ({ role: "user", content, timestamp: 1 });
const assistant = (text: string): any => ({ role: "assistant", content: [{ type: "text", text }], api: "x", provider: "p", model: "m", usage, stopReason: "stop", timestamp: 1 });
export default (pi: any) => pi.registerCommand("sum", { async handler(_args: string, ctx: any) {
	const say = (name: string, got: unknown) => console.error(`${name}: ${JSON.stringify(got)}`);
	const model = ctx.model, talk = [user("hi"), assistant("yo")];
	say("a summary", await generateSummary(talk, model, 1000, "mine"));
	say("one more", await generateSummary(talk, model, 1000, "mine", undefined, undefined, "be short", "before"));
	const { text, usage: used } = await generateSummaryWithUsage([user("hi")], model, 1000, "mine");
	say("with usage", [text, typeof used?.output]);
	const entries: any[] = [1, 2, 3].flatMap((n) => [
		{ type: "message", id: `u${n}`, parentId: n > 1 ? `a${n - 1}` : null, timestamp: "2026-01-01T00:00:00Z", message: user(`q${n}`) },
		{ type: "message", id: `a${n}`, parentId: `u${n}`, timestamp: "2026-01-01T00:00:00Z", message: assistant(`r${n}`) }]);
	say("a branch", await generateBranchSummary(entries, { model, apiKey: "mine", signal: new AbortController().signal }));
	const { details, firstKeptEntryId, summary } = await compact({ firstKeptEntryId: "u3", messagesToSummarize: [user("q1"), assistant("r1")], turnPrefixMessages: [], isSplitTurn: false, tokensBefore: 99, fileOps: { read: new Set(["a.ts"]), written: new Set(), edited: new Set(["b.ts"]) }, settings: { enabled: true, reserveTokens: 1000, keepRecentTokens: 10 } } as any, model, "mine");
	say("compacted", { summary, firstKeptEntryId, details });
} });
