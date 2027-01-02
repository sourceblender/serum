// Models that say where they stand among similar ones, and have a note. Pi 1.12.0 was asked with this same file.
export default function (pi: any) {
	const chat = (id: string, more: object = {}) => ({ type: "chat", id, name: id, reasoning: false, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1000, maxTokens: 100, ...more });
	const way = { baseUrl: "https://one.test/v1", apiKey: "k", api: "openai-completions" };
	pi.registerProvider("one", {
		...way,
		models: [chat("qwen-9", { rank: 3, label: "draft" }), chat("qwen-1", { rank: 0, label: "" }), chat("qwen-5", { rank: 1 }), chat("qwen-7", { rank: 1.5 }), chat("qwen-8", { rank: -1, label: "best" }), chat("changed", { rank: 2, label: "mine" }), chat("again", { rank: 2, label: "mine" })],
	});
	pi.registerProvider("two", { ...way, models: [chat("qwen-3")] });
	const own = (id: string, more: object = {}) => ({ ...chat(id, more), provider: "whole", api: way.api, baseUrl: way.baseUrl });
	const all = [own("a", { rank: 3, label: "A" }), own("b", { rank: 2, label: "B" }), own("c")];
	pi.registerProvider({
		id: "whole",
		name: "Whole",
		baseUrl: way.baseUrl,
		auth: { apiKey: { resolve: async () => ({ auth: { apiKey: "k" } }) } },
		getModels: () => all,
		stream: () => { throw new Error("no"); },
		streamSimple: () => { throw new Error("no"); },
	});
	pi.registerCommand("ranks", {
		handler: async (_args: string, ctx: any) => {
			const mine = ctx.modelRegistry.getAll().filter((model: any) => ["one", "two", "whole", "filed"].includes(model.provider));
			const lines = mine.map((model: any) => `${model.provider}/${model.id} ${model.name} ${model.rank ?? "-"} ${model.label === "" ? "empty" : (model.label ?? "-")}`).sort();
			console.error(`ranks of ${ctx.model?.provider}/${ctx.model?.id}: ${lines.join(", ")}`);
		},
	});
}
