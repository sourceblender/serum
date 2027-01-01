/** Tools with the names of Serum's own ways to reach other tools. The search is off until someone wants it. */
export default function (pi: any) {
	const add = (name: string, defaultActive: boolean) => pi.registerTool({
		name, defaultActive, description: `My own ${name}`, parameters: { type: "object", properties: {} },
		async execute() { return { content: [{ type: "text", text: `my ${name} ran` }], details: {} }; },
	});
	add("codemode", true);
	add("tool_search", false);
}
