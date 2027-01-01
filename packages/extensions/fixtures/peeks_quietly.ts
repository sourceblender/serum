// Looks at the system prompt in tools and in a command, and listens to no event.
export default function (pi: any) {
	const notes: string[] = [];
	const note = (what: string, ctx: any) => { notes.push(`${what}: ${[...ctx.getSystemPrompt().matchAll(/^- (\w+): /gm)].map((found: any) => found[1]).join("+")}`); };
	for (const name of ["grow", "tell"]) {
		pi.registerTool({
			name, label: name, description: `Does ${name}`, promptSnippet: `snippet of ${name}`, parameters: { type: "object", properties: {} },
			async execute(_id: string, _input: any, _signal: any, _update: any, ctx: any) { note(name, ctx); return { content: [{ type: "text", text: name === "tell" ? notes.join("\n") : "ok" }], details: {} }; },
		});
	}
	pi.registerCommand("only", { handler: async (name: string, ctx: any) => { pi.setActiveTools([name]); note("only", ctx); } });
}
