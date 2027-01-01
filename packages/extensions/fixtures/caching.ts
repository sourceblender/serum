// Asks every model of `models.json` with each choice of caching: the models at once, the choices of each in turn.
const message = (role: string, text: string) => ({ role, content: [{ type: "text", text }], timestamp: 0 });

export default (pi: any) => {
	pi.on("session_start", async (_event: any, ctx: any) => {
		const tools = [{ name: "look", description: "Looks", parameters: { type: "object", properties: { at: { type: "string" } } } }];
		const models = ctx.modelRegistry.getAvailable().filter(({ provider }: any) => provider.startsWith("c-"));
		await Promise.all(models.map(async (model: any) => {
			for (const cacheRetention of [undefined, "short", "long", "none"]) {
				await ctx.modelRegistry.complete(model, { systemPrompt: "Be short.", messages: [message("user", "hi")], tools }, { cacheRetention, sessionId: "s".repeat(70), maxTokens: 50, maxRetries: 0 });
			}
		}));
	});
};
