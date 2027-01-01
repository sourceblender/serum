// Its own `codemode` and `tool_search`.
const text = (said: string) => ({ content: [{ type: "text", text: said }], details: {} });
export default function (pi: any) {
	const words = { type: "object", properties: { words: { type: "string" } } };
	const reached = () => pi.getAllTools().filter(({ name }: any) => name.startsWith("mcp__")).map(({ name }: any) => name);
	pi.registerTool({
		name: "codemode", label: "codemode", description: "Mine", parameters: words, exposure: "model-only", defaultActive: false,
		reachesTools: ({ words }: any) => { if (words === "broken") throw new Error("no reach"); return words === "nothing" ? undefined : words.split(" "); },
		execute: async (_id: string, _args: any, _signal: any, _update: any, ctx: any) => text(`${reached().length > 0} ${(await ctx.executeTool("mcp__docs__add", { a: 1 })).result.content[0].text}`),
	});
	pi.registerTool({
		name: "tool_search", label: "tool_search", description: "Mine", parameters: words, exposure: "model-only", defaultActive: false, reachesTools: () => "all",
		execute: async () => { const all = reached(); pi.setActiveTools([...pi.getActiveTools(), "mcp__docs__add"]); return text(`found ${all.includes("mcp__docs__add")}`); },
	});
	pi.registerTool({ name: "says", label: "says", description: "Says", parameters: { type: "object", properties: {} }, execute: async () =>
		text(pi.getAllTools().filter((tool: any) => tool.reachesTools).map((tool: any) => `${tool.name} ${JSON.stringify(tool.reachesTools({ words: "a b" }))}`).join("\n")) });
}
