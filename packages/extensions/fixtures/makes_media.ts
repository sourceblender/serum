// Brings `studio`, whose pictures and judgements the extension makes by itself. /make asks for what the user says, and tells
// what its code was given and what came of it.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const cost = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
const say = (...words: any[]) => console.error(...words.map((word) => (typeof word === "string" ? word : JSON.stringify(word))));
const seen = (what: string, model: any, context: any, { signal, apiKey, headers, ...options }: any = {}) =>
	say(what, { id: model.id, provider: model.provider, api: model.api, baseUrl: model.baseUrl, note: model.note, apiKey, operation: headers?.["X-Operation"], stopped: signal?.aborted ?? false, size: options.size, aspectRatio: options.aspectRatio, temperature: options.temperature, context });

export default function (pi: ExtensionAPI) {
	const studio = {
		baseUrl: "https://studio.test/v1", apiKey: "$STUDIO_KEY",
		models: [
			{ type: "image", id: "shared", name: "Painter", api: "studio-images", input: ["text"], output: ["image"], cost, headers: { "X-Operation": "image" }, note: "mine" },
			{ type: "image", id: "orphan", name: "Orphan", api: "nobody-images", input: ["text"], output: ["image"], cost },
			{ type: "classifier", id: "shared", name: "Judge", api: "studio-judge", baseUrl: "https://judge.test/v1", input: ["text"], cost, contextWindow: 1000, headers: { "X-Operation": "classifier" } },
		],
		images: {
			"studio-images": {
				async generateImages(model: any, context: any, options: any) {
					seen("painting", model, context, options);
					const wish = context.input[0]?.text;
					if (wish === "throw") throw new Error("the paint is dry");
					if (wish === "nothing") return undefined;
					if (wish === "wait") {
						await new Promise((resolve) => options.signal.addEventListener("abort", resolve));
						return { api: model.api, provider: model.provider, model: model.id, output: [], stopReason: "aborted", errorMessage: "put down the brush", timestamp: 0 };
					}
					return { api: model.api, provider: model.provider, model: model.id, output: [{ type: "text", text: wish }, { type: "image", data: "aGk=", mimeType: "image/png" }], usage: { input: 3, output: 4, cacheRead: 0, cacheWrite: 0, totalTokens: 7, cost: { ...cost, total: 0.5 } }, responseId: "r1", stopReason: "stop", timestamp: 0 };
				},
			},
		},
		classifiers: {
			"studio-judge": {
				async classify(model: any, context: any, options: any) {
					seen("judging", model, context, options);
					return { api: model.api, provider: model.provider, model: model.id, answers: { fine: { type: "bool", probability: 0.9 } }, stopReason: "stop", timestamp: 0 };
				},
			},
		},
	} as any;
	pi.registerProvider("studio", studio);
	const tell = (result: any) => say("made", { ...result, timestamp: undefined });
	pi.registerCommand("make", {
		handler: async (args, ctx) => {
			const all = ctx.modelRegistry as any, { wish = "a fox", id = "shared", kind = "image", stop, images, ...options } = JSON.parse(args || "{}");
			const model = all.findOfType(kind, "studio", id);
			if (!model) return say("no such model");
			if (stop) options.signal = AbortSignal.timeout(50);
			tell(kind === "image" ? await all.generateImages(model, { input: [{ type: "text", text: wish }] }, options)
				: await all.classify(model, { state: { wish }, questions: { fine: { type: "bool", instructions: "Is it?", criteria: { true: "yes", false: "no" } } }, images }, options));
		},
	});
	// Says something else about the provider, and keeps its code.
	pi.registerCommand("move", { handler: async () => { pi.registerProvider("studio", { baseUrl: "https://moved.test/v1" }); } });
	// Has other code for the pictures alone.
	pi.registerCommand("replace", {
		handler: async () => {
			pi.registerProvider("studio", { images: { "nobody-images": { generateImages: async (model: any) => ({ api: model.api, provider: model.provider, model: model.id, output: [], stopReason: "stop", timestamp: 0 }) } } } as any);
		},
	});
	pi.registerCommand("gone", { handler: async () => pi.unregisterProvider("studio") });
}
