// Announces a namespace whose tools come later. The argument of `bring` says how that ends.
export default function (pi: any) {
	const text = (said: string) => ({ content: [{ type: "text", text: said }], details: {} });
	const later = (ms: number) => new Promise((done) => setTimeout(done, ms));
	const lab = { name: "lab", description: "Lab tools" };
	const add = (name: string, exposure = "codemode") => pi.registerTool({ name: `lab__${name}`, description: `Does ${name}`, exposure, namespace: lab, parameters: { type: "object", properties: {} },
		async execute() { return text(`${name} ran`); } });
	// Isn't announced, so a script that runs already doesn't hear of it.
	const solo = () => pi.registerTool({ name: "solo", description: "Works alone", exposure: "codemode", parameters: { type: "object", properties: {} }, async execute() { return text("solo ran"); } });
	const listed = () => pi.getPendingNamespaces().map(({ namespace, ready }: any) => `${namespace.name}:${namespace.description}:${typeof ready.then}`).join() || "none";
	const ways: Record<string, () => void> = {
		comes: () => pi.registerPendingNamespace(lab, later(300).then(() => { add("run"); add("look_at"); solo(); })),
		fails: () => pi.registerPendingNamespace(lab, later(300).then(() => { throw new Error("no power"); })),
		// One is there soon, and the rest never comes.
		trickles: () => { pi.registerPendingNamespace(lab, new Promise(() => {})); setTimeout(() => add("run"), 200); },
		empty: () => pi.registerPendingNamespace(lab, later(300)),
		// The first one fails, and only the second counts.
		twice: () => { pi.registerPendingNamespace({ name: "lab" }, later(50).then(() => { throw new Error("the first"); })); ways.comes(); },
	};
	pi.registerCommand("soon", { description: "Brings them", handler: async () => ways.comes() });
	pi.registerTool({ name: "bring", description: "Brings them", parameters: { type: "object", properties: {} }, async execute(_id: string, input: any) { ways[input.how]?.(); if (input.how === "twice") await later(100); return text(listed()); } });
}
