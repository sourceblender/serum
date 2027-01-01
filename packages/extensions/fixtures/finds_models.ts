// Brings `shelf`, which looks up its models with a key, and `club`, which does so with a login. /look does what the user
// says to `shelf` first, and then asks for a new search. Nothing here asks a server.
import { writeFileSync } from "node:fs";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const model = (id: string, more = {}) => ({ id, name: id, reasoning: false, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 128000, maxTokens: 4096, ...more });
const say = (...words: any[]) => console.error(...words.map((word) => (typeof word === "string" ? word : JSON.stringify(word))));

export default function (pi: ExtensionAPI) {
	let mode = "find", searches = 0, letGo = () => {};
	const look = (name: string) => async ({ allowNetwork, credential, stored, force, baseUrl, signal, publish }: any) => {
		const by = credential && { ...credential, expires: undefined };
		say(`${name} ${allowNetwork ? "online" : "offline"}`, { by, kept: stored?.note, force, baseUrl });
		// Somebody changes a file of Serum's meanwhile: `edit` says which, and when.
		const change = (when: string) => { if (mode === "edit" && stored?.edit?.when === when) writeFileSync(stored.edit.path, stored.edit.text); };
		if (!allowNetwork) {
			change("offline");
			return stored?.models;
		}
		const search = ++searches;
		if (mode === "fail") throw new Error(`${name} is closed`);
		if (mode === "odd") return [model("odd", { api: "nope" })];
		if (mode === "none") return [];
		if (mode === "nothing") return undefined;
		if (mode === "kept" && search === 1) {
			say("kept first", await publish({ persist: { models: [model("late")], note: "late" } }));
			await new Promise<void>((resolve) => { letGo = resolve; });
			return [model("late")];
		}
		if (mode === "wait" && search === 1) {
			await new Promise<void>((resolve) => { letGo = resolve; });
			say("late", signal.aborted, await publish({ persist: { models: [model("late")], note: "late" }, update: () => say("updated late") }));
			return [model("late")];
		}
		letGo();
		const models = [model(`${name}-found`)];
		if (mode === "forget") await publish({ persist: null });
		else say("kept", await publish({ persist: { models, note: name }, update: () => say("updated") }));
		change("online");
		return models;
	};
	const shelf = { name: "Shelf", baseUrl: "https://shelf.test/v1", apiKey: "$SHELF_KEY", api: "openai-completions", models: [model("old")], refreshModels: look("shelf") } as any;
	pi.registerProvider("shelf", shelf);
	pi.registerProvider("club", {
		name: "Club", baseUrl: "https://club.test/v1", api: "openai-completions", models: [model("old")], refreshModels: look("club"),
		oauth: { name: "Club", login: async () => { throw new Error("closed"); }, refreshToken: async (old: any) => ({ ...old, access: "new", refresh: "r2", expires: Date.now() + 3_600_000 }), getApiKey: (now: any) => now.access },
	} as any);
	const there = (ctx: any) => ["shelf", "club"].map((name) => ctx.modelRegistry.getAll().filter((one: any) => one.provider === name).map((one: any) => one.id).join(",") || "-").join(" ");
	pi.registerCommand("look", {
		handler: async (args, ctx) => {
			const { mode: wanted, stop, ...options } = JSON.parse(args || "{}");
			mode = wanted ?? "find";
			searches = 0;
			if (stop) options.signal = AbortSignal.abort();
			const both = [ctx.modelRegistry.refresh(options)] as Promise<any>[];
			if (mode === "wait") {
				while (!searches) await new Promise((resolve) => setTimeout(resolve, 5));
				both.push(ctx.modelRegistry.refresh(options));
			}
			for (const { aborted, errors } of await Promise.all(both)) say("done", aborted, [...errors].map(([name, why]: any) => `${name}: ${why.message}`), there(ctx));
		},
	});
	// Waits for the search that Serum starts by itself.
	pi.registerCommand("searched", {
		handler: async (_args, ctx) => {
			for (let i = 0; i < 400 && !there(ctx).includes("found"); i++) await new Promise((resolve) => setTimeout(resolve, 5));
			say("searched", there(ctx));
		},
	});
	// Brings a provider that has its address and key from the user's file.
	pi.registerCommand("annex", {
		handler: async (_args, ctx) => {
			const options = { providers: ["annex"], allowNetwork: false } as any;
			pi.registerProvider("annex", { refreshModels: look("annex") } as any);
			await ctx.modelRegistry.refresh(options);
			mode = "edit";
			await ctx.modelRegistry.refresh({ ...options, allowNetwork: true });
		},
	});
	// Registers `shelf` once more, or removes it, while a search goes on.
	for (const [name, change] of [["swap", () => pi.registerProvider("shelf", shelf)], ["remove", () => pi.unregisterProvider("shelf")]] as const)
		pi.registerCommand(name, {
			handler: async (args, ctx) => {
				mode = args || "wait";
				searches = 0;
				const search = ctx.modelRegistry.refresh({ providers: ["shelf"] } as any);
				while (!searches) await new Promise((resolve) => setTimeout(resolve, 5));
				await new Promise((resolve) => setTimeout(resolve, 20));
				change();
				letGo();
				await search;
				say(name, there(ctx));
			},
		});
	// Registers `shelf` once more, and says what is there at once and a little later.
	pi.registerCommand("shelf-again", {
		handler: async (_args, ctx) => {
			pi.registerProvider("shelf", { ...shelf, models: [model("other")] });
			say("again", there(ctx));
			await new Promise((resolve) => setTimeout(resolve, 300));
			say("later", there(ctx));
		},
	});
}
