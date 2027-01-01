// Registers tools after it was loaded: in `session_start`, in `before_agent_start` and in a tool.
const text = (said: string) => ({ content: [{ type: "text", text: said }], details: {} });
export default function (pi: any) {
	const add = (name: string, more: any = {}) => pi.registerTool({
		name, label: name, description: `Does ${name}`, parameters: { type: "object", properties: {} },
		promptSnippet: `snippet  of ${name}`, promptGuidelines: [`Use ${name} well.`], async execute() { return text(`${name} ran`); }, ...more,
	});
	const state = () => `${pi.getActiveTools().join()} of ${pi.getAllTools().map((tool: any) => tool.name + (tool.sourceInfo.source === "builtin" ? "" : "*")).join()}`;
	const ways: any = {
		fresh: () => add("fresh"),
		again: () => add("fresh", { description: "Does fresh again", promptSnippet: undefined, async execute() { return text("fresh ran again"); } }),
		bash: () => add("bash", { description: "Mine" }),
		off: () => add("off", { defaultActive: false }),
		script: () => add("script", { exposure: "codemode" }),
		hide: () => add("plain", { exposure: "hidden" }),
		show: () => add("plain"),
		quiet: () => add("plain", { promptSnippet: undefined, promptGuidelines: undefined }),
		theirs: () => add("theirs", { description: "Stolen" }),
		on: () => pi.setActiveTools([...pi.getActiveTools(), "off"]),
		drop: () => pi.setActiveTools(pi.getActiveTools().filter((name: string) => name !== "fresh")),
		extra: () => { add("extra"); pi.setActiveTools(pi.getActiveTools().filter((name: string) => name !== "extra")); },
		bad: () => pi.registerTool({ name: "bad", parameters: 5 }),
	};
	add("plain");
	add("grow", {
		parameters: { type: "object", properties: { ways: { type: "string" } } },
		async execute(_id: string, input: any, _signal: any, _update: any, ctx: any) {
			const said = [];
			for (const way of input.ways.split(",")) {
				if (way.startsWith("call ")) { const { result, isError } = await ctx.executeTool(way.slice(5), {}); said.push(`${isError} ${result.content[0].text}`); continue; }
				try { ways[way](); said.push(state()); } catch (error: any) { said.push(error.message.replace(/"\/.*\//, '"')); }
			}
			return text(said.join("\n"));
		},
	});
	// Each time a conversation is opened.
	pi.on("session_start", () => { ways.fresh(); ways.extra(); ways.off(); });
	pi.on("before_agent_start", ({ prompt }: any) => { if (prompt === "earlier") add("earlier"); });
}
