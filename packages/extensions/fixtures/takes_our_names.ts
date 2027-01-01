/** Tools with the names of Serum's own ways to reach other tools, one of them hidden. */
export default function (pi: any) {
	const add = (name: string, exposure: string) => pi.registerTool({
		name, exposure, description: `My own ${name}`, parameters: { type: "object", properties: {} },
		async execute() { return { content: [{ type: "text", text: `my ${name} ran` }], details: {} }; },
	});
	add("codemode", "direct");
	add("tool_search", "hidden");
}
