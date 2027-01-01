// Sends prompts from commands, timers and events, waits for the answers, and tells what it hears.
import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	let at = "", begun = () => {};
	const say = (...all: unknown[]) => console.error(...all);
	const start = () => new Promise<void>((resolve) => { begun = resolve; });
	const roles = (ctx: any) => ctx.sessionManager.getBranch().filter((entry: any) => entry.message && entry.message.role !== "system").length;
	// pi begins a moment after it was asked.
	const settled = async (ctx: ExtensionCommandContext) => { await start(); await ctx.waitForIdle(); say("idle", ctx.isIdle(), roles(ctx)); };
	const later = { deliverAs: "followUp" } as const, expand = { deliverAs: "followUp", expandPromptTemplates: true } as any;
	const ways: Record<string, (ctx: ExtensionCommandContext) => unknown> = {
		wait: async (ctx) => { pi.sendUserMessage("a"); await settled(ctx); },
		loop: async (ctx) => { for (const text of ["a", "b"]) { pi.sendUserMessage(text); await settled(ctx); } },
		two: () => { pi.sendUserMessage("a"); pi.sendUserMessage("b", later); },
		eaten: () => { pi.sendUserMessage("eaten"); pi.sendUserMessage("b", later); },
		unsaid: () => { pi.sendUserMessage("a"); pi.sendUserMessage("b"); },
		during: async (ctx) => { pi.sendUserMessage("a"); await start(); say("idle", ctx.isIdle()); pi.sendUserMessage("b", later); pi.sendUserMessage("c"); await ctx.waitForIdle(); say("idle", ctx.isIdle(), roles(ctx)); },
		outer: () => { pi.sendUserMessage("/go inner", expand); pi.sendUserMessage("b", later); },
		last: () => { pi.sendUserMessage("a", expand); pi.sendUserMessage("/go inner", expand); },
		inner: () => { pi.sendUserMessage("i", later); },
		slowly: () => { pi.sendUserMessage("/go slow", expand); },
		slow: async () => { await new Promise((resolve) => setTimeout(resolve, 150)); pi.sendUserMessage("s"); },
		throws: async (ctx) => { pi.sendUserMessage("a"); await settled(ctx); throw new Error("too bad"); },
		aborts: async (ctx) => { pi.sendUserMessage("a"); await start(); ctx.abort(); await ctx.waitForIdle(); say("idle", ctx.isIdle(), roles(ctx)); },
		shorts: async (ctx) => { pi.sendUserMessage("a"); await settled(ctx); await new Promise<void>((resolve) => ctx.compact({ onComplete: () => { say("shorter"); resolve(); }, onError: (error) => { say(error.message); resolve(); } })); pi.sendUserMessage("b"); await settled(ctx); },
		timer: () => { setTimeout(() => { say("timer"); pi.sendUserMessage("t"); }, 60); },
		message: async (ctx) => { pi.sendMessage({ customType: "note", content: "m", display: true }, { triggerTurn: true }); await settled(ctx); },
		bus: () => { pi.events.emit("go", 1); },
	};
	pi.events.on("go", () => pi.sendUserMessage("e"));
	pi.registerCommand("go", { handler: async (way, ctx) => { await ways[way](ctx); say("command over"); } });
	pi.on("agent_start", () => begun());
	pi.on("input", ({ text }) => { at = text; if (text === "eaten") return { action: "handled" as const }; });
	for (const name of ["agent_end", "agent_settled"] as const)
		pi.on(name as any, () => { if (name === "agent_settled") say("settled"); if (at === name) { at = ""; say("asks"); pi.sendUserMessage("z", later); } });
	pi.on("message_end", ({ message }: any) => { if (message.role === "user") say("user", message.content.map(({ text }: any) => text).join()); if (message.role === "assistant") say("reply", message.stopReason); });
}
