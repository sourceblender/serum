// Tools that change what the model sees of all tools, and answer for those it doesn't have. `chief` and `faulty` are off at first.
const text = (said: string) => ({ content: [{ type: "text", text: said }], details: {} });
const names = (tools: any[]) => tools.map(({ name }) => name).join();
export default function (pi: any) {
	let seen = "", calls = 0;
	const add = (name: string, more = {}) =>
		pi.registerTool({ name, label: name, description: `Does ${name}`, promptSnippet: `snippet of ${name}`, parameters: { type: "object", properties: {} }, execute: async () => text(`${name} ran`), ...more });
	add("helper", { exposure: "codemode", promptGuidelines: ["Use helper well."], namespace: { name: "kit", description: "The kit" } });
	add("later", { exposure: "deferred" });
	add("secret", { exposure: "hidden" });
	add("plain", { promptGuidelines: ["Use plain well."] });
	add("quiet", { promptGuidelines: ["Use quiet well."] });
	add("seen", { execute: async () => text(seen) });
	add("pick", { parameters: { type: "object", properties: { names: { type: "string" } } }, execute: async (_id: string, { names }: any) => { pi.setActiveTools(names.split(",")); return text("picked"); } });
	const boss = (name: string, more = {}) => add(name, {
		exposure: "model-only",
		prepareLoadout(all: any) {
			if (name === "boss") seen = [`declared ${names(all.declared)}`, `callable ${names(all.callable)}`, `registered ${names(all.registered)}`,
				["helper", "later", "secret", "plain", "nope"].map(all.getExposure).join(), `${all.getNamespace("helper").name} ${all.getNamespace("plain")}`,
				JSON.stringify([all.getPromptGuidelines("helper"), all.getPromptGuidelines("nope")]), all.declared.find((tool: any) => tool.name === name).description].join("\n");
			return { descriptions: { [name]: `${name} ${++calls > 0}: ${names(all.callable)}`, plain: `plain, says ${name}`, nope: "x", seen: 5 }, hiddenDeclarations: ["quiet", "nope"] };
		},
		directCallError: (missed: string, { declared }: any) => missed === "helper" || missed.startsWith("mcp__") ? `ask ${name} for ${missed}, with ${names(declared)}` : undefined,
		...more,
	});
	boss("boss");
	boss("chief", { defaultActive: false });
	boss("faulty", { defaultActive: false, prepareLoadout() { throw new Error("can't prepare"); }, directCallError() { throw new Error("can't say"); } });
}
