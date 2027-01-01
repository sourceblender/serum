/** Switches tools in every place an extension can. A change is `+name` or `-name`, several with commas. */
export default function (pi: any) {
	const change = (spec: string) => {
		const on = new Set(pi.getActiveTools());
		for (const one of spec.split(",")) one[0] === "-" ? on.delete(one.slice(1)) : on.add(one.slice(1));
		pi.setActiveTools([...on]);
	};
	let again = false;
	pi.on("session_start", () => pi.appendEntry("seen", pi.getActiveTools().join()));
	pi.on("before_agent_start", (event: any) => {
		const options = event.systemPromptOptions;
		if (event.prompt === "live") change("+grep,-write");
		if (event.prompt === "off") change("-codemode,-write");
		if (event.prompt === "edit") {
			change("+find");
			options.selectedTools = ["read", "pick", "ls"];
		}
		if (event.prompt === "section") options.sections = { ...options.sections, mine: "Mine stays" };
		if (event.prompt === "seen") return { systemPrompt: event.systemPrompt + "\nThat is all" };
		if (event.prompt === "forced") return { systemPrompt: "Only this" };
	});
	pi.on("agent_end", () => {
		if (again) pi.sendMessage({ customType: "more", content: "And now?", display: true }, { triggerTurn: true, deliverAs: "followUp" });
		if (again) change("+ls");
		again = false;
	});
	pi.registerCommand("pick", { handler: (spec: string) => change(spec) });
	pi.registerTool({
		name: "pick",
		label: "Pick",
		description: "Switches tools",
		promptSnippet: "Switch tools",
		executionMode: "sequential",
		parameters: { type: "object", properties: { spec: { type: "string" } } },
		async execute(_id: string, { spec }: any) {
			if (spec === "again") again = true;
			else if (spec === "list") {
				const all = pi.getAllTools().map((tool: any) => `${tool.name} ${tool.exposure} ${tool.sourceInfo.path.split("/").pop()} ${tool.reachesTools?.({}) ?? "-"}`);
				const { name, namespace } = pi.getAllTools().find((tool: any) => tool.name === "mcp__docs__add") ?? {};
				return { content: [{ type: "text", text: [...all, JSON.stringify({ name, namespace })].join("\n") }], details: {} };
			} else change(spec);
			return { content: [{ type: "text", text: "now " + pi.getActiveTools().join() }], details: {} };
		},
	});
}
