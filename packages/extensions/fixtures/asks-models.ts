// Asks models before the first prompt goes out, and waits for them.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	pi.on("before_agent_start", async (_event, ctx) => {
		const all = ctx.modelRegistry, questions = { q: { type: "bool", instructions: "Ok?", criteria: { true: "y", false: "n" } } }, picture = { type: "image" as const, data: "AAAA", mimeType: "image/png" };
		const judge = { type: "classifier", provider: "scorer", id: "judge" } as any, stop = new AbortController();
		setTimeout(() => stop.abort(), 100);
		const [reply, seen, waited, late] = await Promise.all([
			all.complete(ctx.model!, { messages: [{ role: "user", content: [picture], timestamp: 0 }] }),
			all.classify(judge, { state: {}, images: [picture], questions } as any, { temperature: 2.5 }),
			all.classify(judge, { state: { wait: 1 }, questions } as any, { signal: stop.signal }),
			all.classify(judge, { state: { wait: 1 }, questions } as any, { signal: AbortSignal.abort() }),
		]);
		console.error([reply.errorMessage ?? reply.stopReason, seen.errorMessage ?? seen.stopReason, waited.stopReason, late.stopReason, all.getProviderAuthStatus("scorer").configured ? "a key" : "no key"].join("; "));
	});
}
