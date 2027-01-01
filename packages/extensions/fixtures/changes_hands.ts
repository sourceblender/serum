// Providers of which another one of the same name is registered, or none, while the first is still asked for a key.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	const cost = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
	const model = (provider: string) => ({ id: "m", name: "m", api: "echo", provider, baseUrl: "https://hands.test/v1", reasoning: false, input: ["text"], cost, contextWindow: 1000, maxTokens: 100 });
	const nobody = () => { throw new Error("nobody asks it"); };
	const whole = (id: string, auth: any): any => ({ id, name: id, getModels: () => [model(id)], auth, stream: nobody, streamSimple: nobody });
	const next = (id: string) => pi.registerProvider(whole(id, { apiKey: { name: id, check: async () => true, resolve: async () => ({ auth: { apiKey: "the next one's" } }) } }));
	const key = (id: string, then: () => void) => whole(id, { apiKey: { name: id, check: async () => true, resolve: async () => { then(); return { auth: { apiKey: "the old one's" } }; } } });
	const login = (id: string, at: string) => whole(id, {
		oauth: {
			name: id, login: nobody,
			refresh: async (old: any) => { if (at === "refresh") next(id); return { ...old, access: "renewed" }; },
			toAuth: async () => { if (at === "toAuth") next(id); else console.error(`${id} makes a key all the same`); return { apiKey: "the old one's" }; },
		},
	});
	pi.registerProvider(key("by-key", () => next("by-key")));
	pi.registerProvider(key("gone", () => pi.unregisterProvider("gone")));
	pi.registerProvider(login("renews", "refresh"));
	pi.registerProvider(login("makes", "toAuth"));
	pi.registerProvider("named", {
		baseUrl: "https://hands.test/v1", api: "openai-completions", models: [{ ...model("named"), api: undefined }],
		oauth: { name: "named", login: nobody, refreshToken: async (old: any) => { next("named"); return { ...old, access: "renewed" }; }, getApiKey: () => "the old one's" },
	} as any);
}
