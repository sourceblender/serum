// Moves in the session's tree from a command, waits for answers there, and tells what it hears.
import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	let refuses = false, sent = 0, again = false;
	const say = (...all: unknown[]) => console.log(...all.map((one) => (typeof one === "string" ? one : JSON.stringify(one))));
	const roles = (entries: any[]) => entries.filter((entry) => !["model_change", "thinking_level_change"].includes(entry.type)).map((entry) => entry.message?.role ?? entry.type).join(" ");
	const entry = (ctx: ExtensionCommandContext, role: string, last = false) => {
		const all = ctx.sessionManager.getBranch().filter((one: any) => one.message?.role === role);
		return (last ? all[all.length - 1] : all[0])?.id ?? "nothing";
	};
	const go = async (ctx: ExtensionCommandContext, id: string, options?: any) => {
		try { say("moved", await ctx.navigateTree(id, options)); } catch (error: any) { say("refused", error.message.replace(id, "ID")); }
		say("branch", roles(ctx.sessionManager.getBranch()), "idle", ctx.isIdle());
	};
	const wait = async (ctx: ExtensionCommandContext) => { await ctx.waitForIdle(); say("idle", ctx.isIdle(), roles(ctx.sessionManager.getBranch())); };
	const ways: Record<string, (ctx: ExtensionCommandContext) => Promise<unknown>> = {
		user: (ctx) => go(ctx, entry(ctx, "user")),
		reply: (ctx) => go(ctx, entry(ctx, "assistant")),
		leaf: (ctx) => go(ctx, ctx.sessionManager.getLeafId() ?? ""),
		gone: (ctx) => go(ctx, "nowhere"),
		label: async (ctx) => { const id = entry(ctx, "assistant"); await go(ctx, id, { label: "here" }); say("label", ctx.sessionManager.getLabel(id)); },
		summary: (ctx) => go(ctx, entry(ctx, "assistant"), { summarize: true, customInstructions: "mind the gap", label: "sum" }),
		own: (ctx) => go(ctx, entry(ctx, "assistant"), { summarize: true, customInstructions: "only this", replaceInstructions: true }),
		refuse: (ctx) => { refuses = true; return go(ctx, entry(ctx, "user")); },
		again: (ctx) => { again = true; return go(ctx, entry(ctx, "user", true)); },
		twice: async (ctx) => { const id = entry(ctx, "user"); await Promise.all([go(ctx, id), go(ctx, id)]); },
		idle: wait,
		ask: async (ctx) => { pi.sendUserMessage("from the command"); say("sent", ctx.isIdle()); await wait(ctx); },
		busy: async (ctx) => { pi.sendUserMessage("from the command"); await go(ctx, entry(ctx, "user")); await wait(ctx); },
		back: async (ctx) => { pi.sendUserMessage("from the command"); await wait(ctx); await go(ctx, entry(ctx, "user", true)); pi.sendUserMessage("another way"); await wait(ctx); },
		queue: async (ctx) => { pi.sendUserMessage("one"); pi.sendUserMessage("two", { deliverAs: "followUp" }); await wait(ctx); },
		short: async (ctx) => { ctx.compact({ onComplete: () => say("shorter"), onError: (error) => say("not shorter", error.message) }); await go(ctx, entry(ctx, "user")); await wait(ctx); },
		after: async (ctx) => { const id = entry(ctx, "user"); await new Promise<void>((resolve) => ctx.compact({ onComplete: () => resolve(), onError: () => resolve() })); await go(ctx, id); },
	};
	pi.registerCommand("go", { handler: async (way, ctx) => { await ways[way](ctx); say("command over"); } });
	pi.on("session_before_tree", ({ preparation }) => {
		const { entriesToSummarize, userWantsSummary, customInstructions, replaceInstructions, label } = preparation;
		say("before", roles(entriesToSummarize), { userWantsSummary, customInstructions, replaceInstructions, label });
		if (refuses) { refuses = false; return { cancel: true }; }
	});
	pi.on("session_tree", async ({ summaryEntry, fromExtension }, ctx: any) => { say("tree", summaryEntry?.type ?? "none", fromExtension ?? "none", "idle", ctx.isIdle(), typeof ctx.navigateTree); if (again) { again = false; say("still here"); } });
	pi.on("before_provider_request", () => { sent += 1; });
	pi.on("message_end", ({ message }) => { if (message.role === "assistant") say("reply", message.stopReason); });
	pi.on("agent_settled", () => say("settled"));
	pi.on("session_shutdown", (_event, ctx) => say(roles(ctx.sessionManager.getEntries()), `${sent} sent`));
}
