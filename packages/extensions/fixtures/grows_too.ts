// The second extension of a conversation, with a tool that `grows.ts` registers too, later.
export default function (pi: any) {
	const add = (name: string, said: string, more: any = {}) => pi.registerTool({
		name, label: name, description: said, parameters: { type: "object", properties: {} },
		async execute() { return { content: [{ type: "text", text: `${said} ran` }], details: {} }; }, ...more,
	});
	// Calls in one message with it run one after another.
	add("theirs", "Theirs", { executionMode: "sequential" });
	// The first one has it already, so this one doesn't count.
	pi.on("session_start", () => add("plain", "Another"));
}
