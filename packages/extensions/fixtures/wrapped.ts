// Reaches everything by names that its source never spells out, as a wrapper from another file would.
const named = (...parts: string[]) => parts.join("");
export default function (pi: any) {
	const text = (said: string) => ({ content: [{ type: "text", text: said }], details: {} });
	const add = pi[named("register", "Tool")];
	const plain = { parameters: { type: "object", properties: {} } };
	add({ ...plain, name: "begin", description: "Begins", async execute(_id: string, _input: any, _signal: any, _update: any, ctx: any) {
		add({ ...plain, name: "late", description: "Late", async execute() { return text("late ran"); } });
		pi[named("append", "Entry")]("noted", 1);
		const seen = ctx[named("session", "Manager")].getEntries().length > 0;
		const { result } = await ctx[named("execute", "Tool")]("late", {});
		return text(`${seen} ${result.content[0].text}`);
	}, [named("direct", "CallError")]: (name: string) => `no ${name} here` });
}
