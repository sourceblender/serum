// Notes what it's told of the system prompt at each event, and changes it from a command.
export default function (pi: any) {
	const notes: string[] = [];
	const brief = (ctx: any) => {
		const text = ctx.getSystemPrompt();
		const tools = [...text.matchAll(/^- (\w+): /gm)].map((found: any) => found[1]).join("+");
		return [tools, ...["Use early well.", "be sneaky", "<sneaky>", "only for this run", "the model Other"].filter((part) => text.includes(part)), ...(text === "just this" ? [text] : [])].join(",");
	};
	const note = (what: string, ctx: any) => { notes.push(`${what}: ${brief(ctx)}`); };
	const tool = (name: string, more: any = {}) => ({
		name, label: name, description: `Does ${name}`, promptSnippet: `snippet of ${name}`, promptGuidelines: [`Use ${name} well.`], parameters: { type: "object", properties: {} },
		async execute() { return { content: [{ type: "text", text: `${name} ran` }], details: {} }; }, ...more,
	});
	pi.registerTool(tool("early"));
	pi.registerTool(tool("grow", {
		async execute(_id: string, _input: any, _signal: any, _update: any, ctx: any) { pi.registerTool(tool("late")); note("registered", ctx); return { content: [{ type: "text", text: "grown" }], details: {} }; },
	}));
	// The model is told what was noted.
	pi.registerTool(tool("tell", { async execute() { return { content: [{ type: "text", text: notes.splice(0).join("\n") }], details: {} }; } }));
	pi.registerCommand("sneak", {
		handler: async (_args: string, ctx: any) => {
			const options = ctx.getSystemPromptOptions();
			options.sections.sneaky = "x";
			options.promptGuidelines.push("be sneaky");
			options.toolSnippets.early = "sneaky early";
			options.selectedTools.pop();
			note("sneaked", ctx);
		},
	});
	pi.registerCommand("drop", { handler: async (_args: string, ctx: any) => { pi.setActiveTools(["tell"]); note("dropped", ctx); } });
	pi.registerCommand("swap", {
		handler: async (_args: string, ctx: any) => {
			pi.setActiveTools(["read", "grow", "tell"]);
			ctx.getSystemPromptOptions().promptGuidelines.push("be sneaky");
			note("swapped", ctx);
		},
	});
	pi.registerCommand("learn", { handler: async (_args: string, ctx: any) => { pi.registerTool(tool("learned")); note("learned", ctx); } });
	pi.on("before_agent_start", (event: any, ctx: any) => {
		if (typeof ctx.getSystemPromptOptions !== "undefined") notes.push("an event has the options");
		if (event.prompt.startsWith("force")) return { systemPrompt: "just this" };
		if (event.prompt.startsWith("change")) event.systemPromptOptions.appendSystemPrompt = "only for this run";
		note("asked", ctx);
	});
	for (const name of ["session_start", "agent_start", "agent_settled", "model_select"]) pi.on(name, (_event: any, ctx: any) => note(name, ctx));
}
