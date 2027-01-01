// Finds models and asks them, in each place where an extension may.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const questions = { q: { type: "bool", instructions: "Ok?", criteria: { true: "y", false: "n" } } };
const said = (value: any) => JSON.stringify(value, (key, one) => (key === "timestamp" ? 0 : one));
const tell = (name: string, value: any) => console.error(`${name}: ${typeof value === "string" ? value : said(value)}`);

export default function (pi: ExtensionAPI) {
	pi.on("session_start", async (_event, ctx) => {
		const all = ctx.modelRegistry, judge = all.findOfType("classifier", "fake", "judge")!, ids = (list: readonly any[]) => list.filter((one) => ["fake", "locked"].includes(one.provider)).map((one) => `${one.provider}/${one.id}`);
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
		await all.refresh();
		tell("again", ids(all.getModelsOfType("image")));
	});
	pi.on("before_agent_start", async (_event, ctx) => {
		const judge = ctx.modelRegistry.findOfType("classifier", "fake", "judge")!, from = Date.now();
		const each = await Promise.all([1, 2, 3, 4, 5, 6].map((n) => ctx.modelRegistry.classify(judge, { state: { n }, questions } as any)));
		tell("together", [each.map((one) => one.stopReason), Date.now() - from < 1500]);
	});
}
