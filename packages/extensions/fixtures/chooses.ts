// Changes the model and the thinking level where the prompt says, and tells what it hears of it.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

export default function (pi: ExtensionAPI) {
	let at = "";
	const now = (ctx: any) => `${ctx.model?.id} ${pi.getThinkingLevel()}`;
	const change = async (ctx: any) => {
		const find = (id: string) => ctx.modelRegistry.find("fake", id);
		console.log(`from ${now(ctx)}`);
		const going = pi.setModel(find("nose"));
		console.log(`asked ${now(ctx)}`);
		console.log(`nose ${await going} ${now(ctx)}`);
		pi.setThinkingLevel("high"); console.log(`high ${now(ctx)}`);
		pi.setThinkingLevel("high"); console.log(`again ${now(ctx)}`);
		console.log(`ear ${await pi.setModel(find("ear"))} ${now(ctx)}`);
		pi.setThinkingLevel("low"); console.log(`low ${now(ctx)}`);
		console.log(`locked ${await pi.setModel({ ...find("ear"), provider: "nokey", id: "x" })} ${now(ctx)}`);
		console.log(`nose ${await pi.setModel(find("nose"))} ${now(ctx)}`);
		pi.setThinkingLevel("xhigh"); console.log(`xhigh ${now(ctx)}`);
		try { pi.setThinkingLevel("odd" as any); console.log(`odd ${now(ctx)}`); } catch (error: any) { console.log(`odd threw ${error.message}`); }
		pi.setThinkingLevel("low"); console.log(`end ${now(ctx)}`);
		console.log(`same ${await pi.setModel(find("nose"))} ${now(ctx)}`);
	};
	pi.on("model_select", ({ model, previousModel, source }, ctx) => console.log(`heard ${previousModel?.id} > ${model.id} ${source} ${now(ctx)}`));
	pi.on("thinking_level_select", ({ level, previousLevel }, ctx) => console.log(`level ${previousLevel} > ${level} ${now(ctx)}`));
	// To a provider with an address, a key and a level of its own.
	pi.on("turn_start", async (_event, ctx) => {
		if (at !== "other") return;
		at = "";
		console.log(`toe ${await pi.setModel(ctx.modelRegistry.find("other", "toe")!)} ${now(ctx)}`);
	});
	// Once a request has its model, a change is for the next one.
	for (const name of ["context", "before_provider_headers", "before_provider_request"] as const)
		pi.on(name as any, async (event: any, ctx: any) => {
			if (at !== `${name} other`) return;
			at = "";
			console.log(`${name} toe ${await pi.setModel(ctx.modelRegistry.find("other", "toe")!)} ${now(ctx)}`);
		});
	pi.on("model_select", ({ model }) => { if (model.id === "toe") pi.setThinkingLevel("low"); });
	pi.registerCommand("strange", { handler: async (_args, ctx) => {
		const nose = ctx.modelRegistry.find("fake", "nose")!;
		await pi.setModel({ ...nose, id: "gone" }).catch((error) => console.log(error.message, now(ctx)));
	} });
	pi.registerCommand("change", { handler: async (_args, ctx) => change(ctx) });
	pi.on("input", ({ text }) => { at = text; });
	for (const name of ["before_agent_start", "turn_start", "turn_end", "agent_end"] as const)
		pi.on(name as any, async (_event: any, ctx: any) => { console.log(`${name} ${now(ctx)}`); if (at === name) { at = ""; await change(ctx); } });
	pi.registerTool({ name: "ask", label: "Ask", description: "Asks", parameters: Type.Object({}),
		async execute(_id, _args, _signal, _update, ctx) { if (at === "tool") await change(ctx); return { content: [{ type: "text", text: "done" }], details: {} }; } });
	pi.on("session_shutdown", (_event, ctx) => { console.log(ctx.sessionManager.getEntries().map((entry: any) => entry.type === "model_change" ? `M:${entry.modelId}` : entry.type === "thinking_level_change" ? `T:${entry.thinkingLevel}` : entry.message?.role ?? entry.type).join(" ")); });
}
