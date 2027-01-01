/** Three tools with the names of a server's: a hidden one, one for scripts, and one for the model. */
export default function (pi: any) {
	const add = (name: string, exposure: string) => pi.registerTool({
		name, exposure, description: `My own ${name}`, parameters: { type: "object", properties: {} },
		async execute() { return { content: [{ type: "text", text: `my ${name} ran` }], details: {} }; },
	});
	add("mcp__docs__add", "hidden");
	add("mcp__docs__hang", "codemode");
	add("mcp__docs__slow", "direct");
}
