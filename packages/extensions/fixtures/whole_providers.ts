// Brings four complete providers. `works` is made with `createProvider`, answers by itself and draws and judges too. `vault`
// is written by hand and finds its own key, address and headers. `corp` has a login. Each tells what it was given.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { createAssistantMessageEventStream, createProvider, envApiKeyAuth } from "@earendil-works/pi-ai";

const cost = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
const say = (...words: any[]) => console.error(...words.map((word) => (typeof word === "string" ? word : JSON.stringify(word))));
const model = (provider: string, id: string, more = {}) => ({ id, name: id, api: "echo", provider, baseUrl: `https://${provider}.test/v1`, reasoning: false, input: ["text"], cost, contextWindow: 128000, maxTokens: 4096, ...more });
const given = ({ apiKey, env, headers }: any = {}) => ({ apiKey, env, headers: Object.fromEntries(Object.entries(headers ?? {}).filter(([name]) => /^x-/i.test(name)).sort()) });

const echo = (name: string) => (model: any, _context: any, options: any) => {
	say(`${name} asked`, { id: model.id, name: model.name, baseUrl: model.baseUrl, maxTokens: model.maxTokens, note: model.compat?.note }, given(options));
	const stream = createAssistantMessageEventStream();
	const message: any = {
		role: "assistant", content: [{ type: "text", text: `${name} says hi` }], api: model.api, provider: model.provider, model: model.id,
		usage: { input: 1, output: 2, cacheRead: 0, cacheWrite: 0, totalTokens: 3, cost: { ...cost, total: 0 } }, stopReason: "stop", timestamp: 0,
	};
	stream.push({ type: "start", partial: message });
	stream.push({ type: "done", reason: "stop", message });
	return stream;
};
const streams = (name: string) => ({ stream: echo(name), streamSimple: echo(name) }) as any;
const made = (what: string, model: any, options: any, more: any) => {
	say(what, model.id, model.baseUrl, given(options));
	return { api: model.api, provider: model.provider, model: model.id, stopReason: "stop", timestamp: 0, ...more };
};

const works = (more = {}) => createProvider({
	id: "works", name: "The Works", baseUrl: "https://works.test/v1", headers: { "X-Provider": "never sent" },
	auth: { apiKey: envApiKeyAuth("Works key", ["WORKS_KEY"]) },
	models: [
		model("works", "first", { headers: { "X-Model": "$5 & !more" } }), model("works", "second"),
		{ type: "image", id: "paint", name: "Paint", api: "works-images", provider: "works", baseUrl: "https://works.test/v1", input: ["text"], output: ["image"], cost },
		{ type: "classifier", id: "judge", name: "Judge", api: "works-judge", provider: "works", baseUrl: "https://works.test/v1", input: ["text"], cost, contextWindow: 1000 },
	],
	api: { echo: streams("works") },
	images: { "works-images": { generateImages: async (model: any, _context: any, options: any) => made("paint", model, options, { output: [{ type: "text", text: "a cat" }] }) } },
	classifiers: { "works-judge": { classify: async (model: any, _context: any, options: any) => made("judge", model, options, { answers: { good: { type: "bool", value: true, probability: 0.9 } } }) } },
	...more,
} as any);

const vault = {
	id: "vault", name: "Vault", baseUrl: "https://vault.test/v1", getModels: () => [model("vault", "safe", { headers: { "X-Both": "model" } })],
	auth: {
		apiKey: {
			name: "Vault",
			async resolve({ ctx, credential }: any) {
				const door = credential?.key ?? (await ctx.env("VAULT_DOOR"));
				if (door === "jammed") throw new Error("the door is jammed");
				if (!door) return undefined;
				return { auth: { ...(door !== "open" && { apiKey: `key of ${door}` }), headers: { "X-Auth": "$auth", "X-Both": "auth" }, baseUrl: "https://inside.test/v1" }, env: { VAULT_ROOM: "7" }, source: "the door" };
			},
		},
	},
	...streams("vault"),
};

// Lets everyone in.
const hall = { ...vault, id: "hall", name: "Hall", getModels: () => [model("hall", "door")], auth: { apiKey: { name: "Hall", resolve: async () => ({ auth: { headers: { "X-Auth": "hall" } } }) } }, ...streams("hall") };

const corp = {
	id: "corp", name: "Corp", getModels: () => [model("corp", "desk"), model("corp", "roof")],
	// The roof is for the boss.
	filterModels: (models: any[], credential: any) => models.filter(({ id }) => id !== "roof" || credential?.access?.startsWith("boss")),
	auth: {
		oauth: {
			name: "Corp account",
			async login({ notify, prompt }: any) {
				notify({ type: "info", message: "Ask your manager.", links: [{ url: "https://corp.test/help", label: "Help" }] });
				notify({ type: "progress", message: "Knocking" });
				const who = await prompt({ type: "text", message: "Who are you?" });
				const floor = await prompt({ type: "select", message: "Which floor?", options: [{ id: "1", label: "First" }, { id: "2", label: "Second" }] });
				return { type: "oauth", access: `${who}@${floor}`, refresh: "r1", expires: Date.now() + 3_600_000 };
			},
			async refresh(old: any) { say("corp renews", old.refresh); return { ...old, access: "renewed", refresh: "r2", expires: Date.now() + 3_600_000 }; },
			async toAuth({ access }: any) { return { apiKey: `badge ${access}`, headers: { "X-Floor": "3" }, baseUrl: "https://corp.test/login/v1" }; },
		},
	},
	...streams("corp"),
};

export default function (pi: ExtensionAPI) {
	for (const one of [works(), vault, hall, corp]) pi.registerProvider(one as any);
	const there = (ctx: any) => ["works", "vault", "hall", "corp", "late"].map((name) => `${name}:${ctx.modelRegistry.getAvailable().filter((one: any) => one.provider === name).map((one: any) => one.id).join(",") || "-"}`).join(" ");
	pi.registerCommand("there", { handler: async (_args, ctx) => say("there", there(ctx), ctx.modelRegistry.getProviderDisplayName("works")) });
	// Changes what is registered, in the way the user names.
	pi.registerCommand("change", {
		handler: async (args, ctx) => {
			const ways: any = {
				empty: () => pi.registerProvider({ ...vault, id: " " } as any),
				"no-auth": () => pi.registerProvider({ ...vault, id: "late", auth: {} } as any),
				"no-api": () => createProvider({ id: "late", auth: vault.auth, models: [], api: {} } as any),
				late: () => pi.registerProvider({ ...vault, id: "late", getModels: () => [model("late", "owl")] } as any),
				again: () => pi.registerProvider({ ...works(), getModels: () => [model("works", "third")], getAllModels: undefined } as any),
				"by-name": () => pi.registerProvider("works", { baseUrl: "https://named.test/v1", apiKey: "plain", api: "openai-completions", models: [model("works", "named", { api: undefined })] } as any),
				gone: () => pi.unregisterProvider("works"),
			};
			try { ways[args](); } catch (error: any) { say("no", error.message); }
			await new Promise((resolve) => setTimeout(resolve, 200));
			say(args, there(ctx));
		},
	});
	pi.registerCommand("make", {
		handler: async (_args, ctx) => {
			const { modelRegistry } = ctx as any, [paint] = await modelRegistry.getAvailableOfType("image", "works"), [judge] = await modelRegistry.getAvailableOfType("classifier", "works");
			const picture = await modelRegistry.generateImages(paint, { input: [{ type: "text", text: "cat" }] });
			const word = await modelRegistry.classify(judge, { state: { wish: "cat" }, questions: { good: { type: "bool", instructions: "Is it?", criteria: { true: "yes", false: "no" } } } });
			say("made", picture.output, word.answers, word.errorMessage);
		},
	});
}
