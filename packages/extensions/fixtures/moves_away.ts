// Brings `mover`, which is registered again with another address, key and code: by /move, and while the headers of the first
// request are made.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { createAssistantMessageEventStream } from "@earendil-works/pi-ai";

const cost = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };

export default function (pi: ExtensionAPI) {
	const register = (name: string) => pi.registerProvider("mover", {
		baseUrl: `https://${name}.test/v1`, apiKey: `k-${name}`, api: "mover-chat",
		models: [
			{ id: "m", name: "M", reasoning: false, input: ["text"], cost, contextWindow: 128000, maxTokens: 4096 },
			{ type: "image", id: "p", name: "P", api: "mover-images", input: ["text"], output: ["image"], cost },
		],
		streamSimple: (model: any, _context: any, options: any) => {
			console.error(`${name} asked ${model.baseUrl} ${options.apiKey}`);
			const stream = createAssistantMessageEventStream();
			const message: any = {
				role: "assistant", content: [{ type: "text", text: "hi" }], api: model.api, provider: model.provider, model: model.id,
				usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { ...cost, total: 0 } }, stopReason: "stop", timestamp: 0,
			};
			stream.push({ type: "start", partial: message });
			stream.push({ type: "done", reason: "stop", message });
			return stream;
		},
		images: {
			"mover-images": {
				async generateImages(model: any, _context: any, options: any) {
					console.error(`${name} painted ${model.baseUrl} ${options.apiKey}`);
					return { api: model.api, provider: model.provider, model: model.id, output: [], stopReason: "stop", timestamp: 0 };
				},
			},
		},
	} as any);
	register("old");
	let isOld = true;
	const move = async () => { if (isOld) { isOld = false; register("new"); } };
	pi.registerCommand("move", { handler: move });
	pi.on("before_provider_headers", move);
}
