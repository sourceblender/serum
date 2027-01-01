// Has the conversation summed up where the prompt says, and tells what it hears of it.
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

export default function (pi: ExtensionAPI) {
	let at = "", stops = false, sent = 0;
	const shorten = (ctx: ExtensionContext, done: (how: string) => void = () => {}) => {
		const idle = ctx.isIdle();
		ctx.compact({
			customInstructions: "mind the gap",
			onComplete: (result) => { console.log(`complete ${Object.keys(result).sort()} idle=${ctx.isIdle()}`); done("well"); },
			onError: (error) => { console.log(`error ${error.message} idle=${ctx.isIdle()}`); done("badly"); },
		});
		console.log(`asked idle=${idle}`);
	};
	pi.registerCommand("short", { handler: async (how, ctx) => {
		if (how === "stop") stops = true;
		if (how === "bare") return ctx.compact();
		if (how === "throw") return ctx.compact({ onComplete: () => { throw new Error("no thanks"); }, onError: (error) => console.log(`error ${error.message}`) });
		if (how === "then") return ctx.compact({ onComplete: () => pi.sendUserMessage("go on") });
		if (how === "wait") console.log(`went ${await new Promise((resolve) => shorten(ctx, resolve))}`);
		else shorten(ctx);
		if (how === "twice") shorten(ctx);
		console.log("command over");
	} });
	pi.on("session_before_compact", ({ reason, customInstructions }, ctx) => { console.log(`before ${reason} ${customInstructions}`); if (stops) { stops = false; ctx.abort(); } });
	pi.on("session_compact", ({ reason, fromExtension }) => console.log(`shortened ${reason} ${fromExtension}`));
	pi.on("session_compact_failed", ({ reason, aborted }) => console.log(`failed ${reason} ${aborted}`));
	pi.on("input", ({ text }) => { at = text; });
	for (const name of ["before_agent_start", "turn_start", "turn_end", "agent_end", "agent_settled"] as const)
		pi.on(name as any, async (_event: any, ctx: ExtensionContext) => { if (at === name) { at = ""; shorten(ctx); } });
	pi.registerTool({ name: "ask", label: "Ask", description: "Asks", parameters: Type.Object({}),
		async execute(_id, _args, _signal, _update, ctx) { if (at === "tool") { at = ""; shorten(ctx); } return { content: [{ type: "text", text: "done" }], details: {} }; } });
	pi.on("message_end", ({ message }) => { if (message.role === "assistant") console.log(`reply ${message.stopReason}`); });
	pi.on("before_provider_request", () => { sent += 1; });
	pi.on("session_shutdown", (_event, ctx) => console.log(`${ctx.sessionManager.getEntries().filter((entry) => !["model_change", "thinking_level_change"].includes(entry.type)).map((entry: any) => entry.message?.role ?? entry.type).join(" ")}, ${sent} sent`));
}
