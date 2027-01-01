// A stream of its own that answers with the choice of caching it was given.
export default (pi: any) => {
	pi.registerProvider("words", {
		baseUrl: "https://w.test", apiKey: "k", api: "words-api",
		models: [{ id: "m", name: "m", reasoning: false, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1000, maxTokens: 100 }],
		streamSimple: (model: any, _context: any, options: any) => {
			const message = { role: "assistant", content: [{ type: "text", text: "cacheRetention" in options ? String(options.cacheRetention) : "absent" }], api: model.api, provider: model.provider, model: model.id, usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } }, stopReason: "stop", timestamp: 0 };
			return { async *[Symbol.asyncIterator]() { yield { type: "start", partial: message }; yield { type: "done", reason: "stop", message }; }, result: async () => message };
		},
	});
	pi.on("session_start", async (_event: any, ctx: any) => {
		const model = ctx.modelRegistry.find("words", "m"), said: string[] = [];
		for (const options of [{}, { cacheRetention: "short" }, { cacheRetention: "long" }, { cacheRetention: "none" }]) {
			said.push((await ctx.modelRegistry.complete(model, { messages: [{ role: "user", content: "hi", timestamp: 0 }] }, options)).content[0].text);
		}
		console.error(`@ asked ${said.join(" ")}`);
	});
};
