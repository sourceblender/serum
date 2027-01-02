// Brings a provider with its own sign-in, `corp`, and one that also takes an API key, `both`. Nothing here asks a server.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const model = (id: string) => ({ id, name: id, reasoning: false, input: ["text"] as any, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 128000, maxTokens: 4096 });
let renewals = 0;

export default function (pi: ExtensionAPI) {
	const oauth = {
		name: "Corp Plan",
		isSubscription: true,
		async login(calls: any) {
			calls.onAuth({ url: "https://corp.test/authorize", instructions: "Use your work account." });
			const code = await calls.onPrompt({ message: "Paste the code:", placeholder: "abc" });
			if (code === "bad") throw new Error("Corp says no");
			calls.onProgress("Looking you up");
			const team = await calls.onSelect({ message: "Which team?", options: [{ id: "t1", label: "Red" }, { id: "t2", label: "Blue" }] });
			return { access: `${code}-${team}`, refresh: "r0", expires: Date.now() + 3_600_000, team };
		},
		async refreshToken(old: any) {
			if (old.refresh === "spent") throw new Error("Corp forgot you");
			renewals += 1;
			return { ...old, access: `new${renewals}`, refresh: `r${renewals}`, expires: Date.now() + 3_600_000 };
		},
		getApiKey: (now: any) => `${now.team}:${now.access}`,
	};
	const corp = { name: "Corp", baseUrl: "https://corp.test/v1", api: "openai-completions", models: [model("m")], oauth } as any;
	pi.registerProvider("corp", corp);
	pi.registerProvider("both", { name: "Both Ways", baseUrl: "https://both.test/v1", apiKey: "$BOTH_KEY", api: "openai-completions", models: [model("n")], oauth: { ...oauth, name: "Both Plan" } } as any);
	// Shows a code, and is let in a moment later. "never" isn't, and doesn't listen to its signal either.
	pi.registerProvider("device", { name: "Device", baseUrl: "https://device.test/v1", api: "openai-completions", models: [model("d")], oauth: { ...oauth, name: "Device Plan", async login(calls: any) {
		const domain = await calls.onPrompt({ message: "Enterprise domain (blank for device.test)" });
		if (domain === "never") calls.onDeviceCode({ userCode: "WXYZ", verificationUri: "file:///tmp/a\u0007b", openBrowserOnConfirm: false, copyCodeOnConfirm: false });
		else calls.onDeviceCode({ userCode: "ABCD-EFGH", verificationUri: "https://device.test/go\u001b]52", copyCodeOnConfirm: domain !== "page" });
		await new Promise((done) => domain !== "never" && setTimeout(done, 50));
		if (domain === "ask") await calls.onPrompt({ message: "Name this login:" });
		return { access: "a", refresh: "r", expires: Date.now() + 3_600_000 };
	} } } as any);
	pi.registerCommand("corp-key", {
		handler: async (_args, ctx) => {
			const auth = await ctx.modelRegistry.getApiKeyAndHeaders(ctx.modelRegistry.find("corp", "m") as any) as any;
			console.error(`key ${auth.ok ? auth.apiKey : auth.error}`);
		},
	});
	// Registers it once more, and says at once whether it can be used.
	pi.registerCommand("corp-again", {
		handler: async (_args, ctx) => {
			pi.registerProvider("corp", corp);
			console.error(`again: ${ctx.modelRegistry.hasConfiguredAuth(ctx.modelRegistry.find("corp", "m") as any)}`);
		},
	});
}
