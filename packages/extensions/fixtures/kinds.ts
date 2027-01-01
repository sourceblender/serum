/** A tool for each answer to "who can call it", three of them in one group, and one that switches tools. */
export default function (pi: any) {
	const text = (said: string) => ({ content: [{ type: "text", text: said }], details: {} });
	const shop = { name: "shop", aliases: ["store"], description: "Things to buy", instructions: "Ask for the price first." };
	const add = (name: string, more: any) => pi.registerTool({
		name, description: `Does ${name}`, promptSnippet: `It is ${name}`, promptGuidelines: [`Mind ${name}`],
		parameters: { type: "object", properties: { n: { type: "number" } } },
		async execute(_id: string, { n }: any) { return text(`${name} ${n ?? "-"}`); },
		...more,
	});
	add("plain", { exposure: "direct" });
	add("talker", { exposure: "model-only", outputSchema: { type: "object", properties: { said: { type: "string" } } } });
	add("coder", { exposure: "codemode" });
	add("later", { exposure: "deferred" });
	add("gone", { exposure: "hidden" });
	add("odd", { exposure: "nonsense" });
	add("off", { defaultActive: false });
	add("buy", { exposure: "deferred", namespace: shop });
	add("sell", { exposure: "codemode", namespace: shop });
	add("look", {
		namespace: shop,
		annotations: { readOnlyHint: true },
		outputSchema: { type: "object", properties: { price: { type: "number" } }, required: ["price"] },
		async execute() { return { ...text("nine"), structuredContent: { price: 9 } }; },
	});
	add("switch", {
		promptSnippet: undefined, promptGuidelines: undefined,
		async execute(_id: string, { spec }: any) {
			if (spec) {
				const on = new Set(pi.getActiveTools());
				for (const one of spec.split(",")) one[0] === "-" ? on.delete(one.slice(1)) : on.add(one.slice(1));
				pi.setActiveTools([...on]);
				return text("now " + pi.getActiveTools().join());
			}
			return text(pi.getAllTools().slice(7).map((tool: any) => [tool.name, tool.exposure, tool.namespace?.name, tool.namespace?.aliases, JSON.stringify(tool.annotations)].filter(Boolean).join(" ")).join("\n"));
		},
	});
	// Providers refuse the name of this argument.
	add("awkward", { exposure: "codemode", parameters: { type: "object", properties: { "what now": { type: "number" } } } });
	pi.on("before_agent_start", (event: any) => {
		if (event.prompt === "ask for gone") event.systemPromptOptions.selectedTools.push("gone");
	});
}
