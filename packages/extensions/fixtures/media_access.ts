// What a picture goes out with: Serum's own key, or one that comes along.
import { generateImages } from "@earendil-works/pi-ai/compat";

export default (pi: any) => {
	pi.registerCommand("access", {
		handler: async () => {
			const model: any = { type: "image", id: "p", name: "P", api: "openrouter-images", provider: "mine", baseUrl: "https://mine.test/v1", input: ["text"], output: ["image"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } };
			const context: any = { input: [{ type: "text", text: "a cat" }] };
			for (const options of [{ headers: { "x-team": "a" } }, { env: { A: "b" } }, { apiKey: "own", headers: { "x-team": "a", gone: null } }]) {
				const { stopReason, errorMessage } = await generateImages(model, context, options as any);
				console.error("@", JSON.stringify([stopReason, errorMessage.includes("no, thanks") ? "sent" : errorMessage]));
			}
		},
	});
};
