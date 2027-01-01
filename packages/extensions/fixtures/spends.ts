// A tool that asks models of its own: one for its answer, and one in a session that isn't this one.
export default function (pi: any) {
	const used = (input: number, output: number, total: number) => ({ input, output, cacheRead: 0, cacheWrite: 0, totalTokens: input + output, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total } });
	pi.registerTool({
		name: "ask",
		description: "Asks others",
		parameters: { type: "object", properties: {} },
		async execute() {
			pi.appendUsage({ kind: "subagent", provider: "house", model: "helper", usage: used(100, 20, 0.25), note: "explorer" });
			pi.appendUsage({ kind: "subagent", provider: "house", model: "helper", usage: used(1, 2, 0.5) });
			return { content: [{ type: "text", text: "asked" }], details: {}, usage: used(30, 4, 2) };
		},
	});
}
