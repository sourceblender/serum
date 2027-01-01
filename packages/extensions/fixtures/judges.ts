// Finds models and asks them, in each place where an extension may.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const questions = { q: { type: "bool", instructions: "Ok?", criteria: { true: "y", false: "n" } } };
const said = (value: any) => JSON.stringify(value, (key, one) => (key === "timestamp" ? 0 : one));
const tell = (name: string, value: any) => console.error(`${name}: ${typeof value === "string" ? value : said(value)}`);

export default function (pi: ExtensionAPI) {
	pi.on("session_start", async (_event, ctx) => {
		const all = ctx.modelRegistry, judge = all.findOfType("classifier", "fake", "judge")!, ids = (list: readonly any[]) => list.filter((one) => ["fake", "locked", "only"].includes(one.provider)).map((one) => `${one.provider}/${one.id}`);
		tell("found", [judge, all.find("fake", "judge"), all.find("fake", "eye")?.id, all.find("fake", "nope"), all.getModelOfType("image", "fake", "painter")?.id]);
		tell("lists", [ids(all.getModelsOfType("classifier")), ids(await all.getAvailableOfType("classifier")), all.getModelsOfType("image", "fake").length, all.getModelsOfType("chat", "fake").length, all.getAvailable().length]);
		tell("keys", [all.hasConfiguredAuth(judge), all.hasConfiguredAuth(all.findOfType("classifier", "locked", "shut") as any), all.getProviderDisplayName("openai"), all.getProviderDisplayName("fake")]);
		tell("asked", await all.classify(judge, { state: { n: 1 }, questions } as any));
		tell("refused", await all.classify(judge, { state: { bad: 1 }, questions } as any, { maxRetries: 0 }));
		tell("drawn", await all.generateImages(all.findOfType("image", "fake", "painter")!, { input: [{ type: "text", text: "a fox" }] }, { aspectRatio: "16:9", size: "2K", sessionId: "s1" }));
		tell("wrong", [(await all.generateImages(judge as any, { input: [] })).errorMessage, (await all.classify(all.find("fake", "eye") as any, { state: {}, questions } as any)).errorMessage]);
		const soon = new AbortController();
		setTimeout(() => soon.abort(), 200);
		const from = Date.now(), { stopReason } = await all.classify(judge, { state: { slow: 1 }, questions } as any, { signal: soon.signal });
		const early = new AbortController();
		early.abort();
		tell("stopped", [stopReason, Date.now() - from < 2000, (await all.classify(judge, { state: {}, questions } as any, { signal: early.signal })).stopReason]);
		const eye = all.find("fake", "eye")!, { baseUrl, ...given } = await all.getApiKeyAndHeaders(eye) as any;
		tell("given", [given, await all.getApiKeyForProvider("fake"), await all.getApiKeyForProvider("locked"), await all.getApiKeyForProvider("nobody"), (await all.getProviderAuth("fake"))?.auth.apiKey, all.getProviderAuthStatus("fake").configured, all.getProviderAuthStatus("locked").configured]);
		await all.refresh();
		tell("again", ids(all.getModelsOfType("image")));
	});
	// Talks with the model of the conversation, in a command.
	pi.registerCommand("talks", {
		handler: async (_args, ctx) => {
			const all = ctx.modelRegistry, model = ctx.model!, message = (text: string) => ({ role: "user" as const, content: [{ type: "text" as const, text }], timestamp: Date.now() });
			const plain = ({ durationMs, ...rest }: any) => rest;
			const tools = [{ name: "look", description: "Looks", parameters: { type: "object", properties: { at: { type: "string" } } } }] as any;
			tell("reply", plain(await all.complete(model, { systemPrompt: "Be short.", messages: [message("hi")] }, { maxTokens: 50, temperature: 0.5, cacheRetention: "none", sessionId: "s2" })));
			tell("effort", plain(await all.complete(model, { messages: [message("hard")] }, { reasoningEffort: "high", samplingParams: { top_k: 3 } } as any)).stopReason);
			const events: any[] = [], stream = all.streamSimple(model, { messages: [message("call a tool")], tools }, { reasoning: "low", toolChoice: "auto" });
			let last: any;
			for await (const event of stream) { last = "partial" in event ? event.partial.content : last; events.push("partial" in event ? { ...event, partial: event.partial.content.length } : event.type); }
			tell("events", events);
			tell("last", last);
			tell("called", plain(await stream.result()));
			tell("failed", plain(await all.complete(model, { messages: [message("fail")] })));
			const first = await all.complete(model, { messages: [message("call a tool")], tools });
			tell("went on", plain(await all.complete(model, { messages: [message("call a tool"), first, { role: "toolResult", toolCallId: "t1", toolName: "look", content: [{ type: "text", text: "seen" }], isError: false, timestamp: 0 }], tools })).content);
			const stop = new AbortController(), from = Date.now();
			setTimeout(() => stop.abort(), 200);
			const { stopReason, errorMessage } = await all.complete(model, { messages: [message("slow")] }, { signal: stop.signal });
			tell("stopped", [stopReason, errorMessage, Date.now() - from < 2000]);
			tell("no chat", (await all.complete(all.findOfType("classifier", "fake", "judge") as any, { messages: [] })).errorMessage);
			tell("unknown", (await all.complete({ ...model, provider: "nobody" }, { messages: [message("hi")] })).errorMessage);
		},
	});
	pi.on("before_agent_start", async (_event, ctx) => {
		const judge = ctx.modelRegistry.findOfType("classifier", "fake", "judge")!, from = Date.now();
		const each = await Promise.all([1, 2, 3, 4, 5, 6].map((n) => ctx.modelRegistry.classify(judge, { state: { n }, questions } as any)));
		tell("together", [each.map((one) => one.stopReason), Date.now() - from < 1500]);
	});
}
