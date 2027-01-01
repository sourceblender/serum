// Says at every event whether the run is idle and a prompt waits, and stops it at the event that the prompt names.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

export default async function (pi: ExtensionAPI) {
	// What a slow start registers is there in time.
	await new Promise((resolve) => setTimeout(resolve, 20));
	let stop = "", once = 0;
	const look = (name: string, ctx: any) => {
		console.log(`${name} ${ctx.isIdle()} ${ctx.hasPendingMessages()}`);
		if (stop !== name) return;
		ctx.abort();
		console.log(`stopped ${ctx.signal?.aborted} ${ctx.isIdle()}`);
	};
	for (const name of ["session_start", "before_agent_start", "agent_start", "turn_start", "tool_call", "tool_result", "turn_end", "agent_end", "agent_settled", "session_shutdown"])
		pi.on(name as any, (_event: any, ctx: any) => look(name, ctx));
	pi.on("input", ({ text, source, streamingBehavior }, ctx) => {
		if (source !== "extension") stop = text;
		look(`input ${source} ${streamingBehavior}`, ctx);
		if (text === "not this") return { action: "handled" };
	});
	const end = pi.on("turn_start", () => { console.log("heard once"); once++; end(); });
	pi.on("agent_settled", async () => {
		await new Promise((resolve) => setTimeout(resolve, 20));
		console.log("settled");
		if (stop !== "tool_result") return;
		stop = "";
		pi.sendMessage({ customType: "more", content: "more", display: false }, { triggerTurn: true });
	});
	// Nothing goes on, so there's nothing to stop.
	pi.registerCommand("free", {
		handler: async (_args, ctx) => {
			ctx.abort();
			const { stdout, killed } = await pi.exec("echo", ["still there"]);
			console.log(`${stdout.trim()} ${killed} ${ctx.isIdle()} ${await ctx.ui.confirm("Go on?", "")}`);
		},
	});
	pi.on("message_end", ({ message }, ctx) => {
		if (stop === "while it waits" && message.role === "assistant" && message.stopReason === "error") setTimeout(() => ctx.abort(), 100);
		if (message.role === "user") console.log(`user ${typeof message.content === "string" ? message.content : message.content.map((part: any) => part.text).join()}`);
		if (message.role === "assistant") console.log(`reply ${message.stopReason}`);
	});
	pi.registerTool({
		name: "ask", label: "Ask", description: "Asks", parameters: Type.Object({}),
		async execute(_id, _args, signal, _update, ctx) {
			pi.sendUserMessage("not this", { deliverAs: "steer" });
			pi.sendUserMessage("later", { deliverAs: "followUp" });
			pi.sendUserMessage("at once", { deliverAs: "steer" });
			pi.sendUserMessage("no time given");
			await new Promise((resolve) => setTimeout(resolve, 50));
			look("tool", ctx);
			return { content: [{ type: "text", text: `done ${signal?.aborted} ${once}` }], details: {} };
		},
	});
}
