// Brings providers of models, changes them and takes them back. `/go` says after each step what is there, at once and again
// after a refresh. `/move`, `/new`, `/less`, `/drop`, `/bare` and `/both` are for what is sent then.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const m = (id: string, more: any = {}) => ({ id, name: id, reasoning: false, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 128000, maxTokens: 4096, ...more });
const api = "openai-completions", judge = { ...m("j"), type: "classifier", api: "pi-decision" }, painter = { ...m("p"), type: "image", api: "pi-image", output: ["image"] };

export default async function (pi: ExtensionAPI) {
	const on = pi.registerProvider.bind(pi) as any, off = pi.unregisterProvider.bind(pi);
	// Serum waits for this, as pi does.
	await new Promise((resolve) => setTimeout(resolve, 20));
	on("ext", { name: "From an Extension", baseUrl: "https://ext.test/a", apiKey: "$HAS", api, headers: { "x-e": "1" }, models: [m("first", { headers: { "x-m": "!echo ran" } }), m("second")] });
	on("gone", { baseUrl: "https://gone.test", apiKey: "k", api, models: [m("g")] });
	off("gone");

	const command = (name: string, handler: () => unknown) => pi.registerCommand(name, { handler: async () => handler() });
	command("move", () => on("ext", { baseUrl: "https://ext.test/b", apiKey: "new", headers: { "x-e": "2" } }));
	command("new", () => on("later", { baseUrl: "https://later.test", apiKey: "lk", api, models: [m("born")] }));
	command("less", () => on("ext", { baseUrl: "https://ext.test/c", api, models: [m("else")], headers: { "x-e": "3" } }));
	command("drop", () => off("ext"));
	command("lend", () => on("groq", { apiKey: "lent" }));
	command("back", () => off("groq"));
	// Brings a provider and goes on with its model right away.
	const both = () => {
		on("later", { baseUrl: "https://later.test", apiKey: "lk", api, models: [m("born")] });
		return pi.setModel({ ...m("born"), provider: "later", api, baseUrl: "https://later.test" } as any);
	};
	command("both", both);
	// The same from a tool, while the reply is being written.
	const tool = (name: string, run: () => unknown) => pi.registerTool({ name, label: name, description: name, parameters: { type: "object", properties: {} } as any, execute: async () => { await run(); return { content: [{ type: "text", text: "done" }], details: {} }; } });
	tool("shift", () => on("ext", { baseUrl: "https://ext.test/b", apiKey: "new", headers: { "x-e": "2" } }));
	tool("leave", () => off("ext"));
	tool("jump", both);

	pi.registerCommand("go", {
		handler: async (_args, ctx) => {
			const all = ctx.modelRegistry as any;
			const look = async (name: string, refreshed: boolean) => {
				if (refreshed) await all.refresh();
				const here = all.getAvailable().filter((one: any) => one.provider === name).sort((a: any, b: any) => (a.id < b.id ? -1 : 1));
				const list = here.length > 3 ? ["many", ...new Set(here.map((one: any) => one.baseUrl))] : here.map((one: any) => [one.id, one.name, one.api, one.baseUrl, one.reasoning, one.contextWindow, one.maxTokens]);
				const media = ["image", "classifier"].flatMap((type) => all.getModelsOfType(type, name).map((one: any) => [type, one.id, one.api, one.baseUrl]));
				const auth = [];
				for (const one of refreshed ? here.slice(0, 3) : []) {
					const { ok, apiKey, headers } = await all.getApiKeyAndHeaders(one);
					auth.push([ok, apiKey, Object.entries(headers ?? {}).sort()]);
				}
				return [all.getProviderDisplayName(name), all.getAll().some((one: any) => one.provider === name), list, media, ...(refreshed ? [auth] : [])];
			};
			const step = async (label: string, name: string, change: () => void) => {
				let threw = null;
				try { change(); } catch (error: any) { threw = error.message; }
				console.error(`${label}: ${JSON.stringify([threw, await look(name, false), await look(name, true)])}`);
			};
			const none = () => {};
			for (const name of ["ext", "gone", "groq", "file", "shut"]) await step(`start ${name}`, name, none);
			await step("only an address", "groq", () => on("groq", { baseUrl: "https://proxy.test/groq" }));
			await step("only headers", "groq", () => on("groq", { headers: { "x-proxy": "$HAS", "x-word": "HAS" } }));
			await step("own models", "groq", () => on("groq", { api, apiKey: "over", models: [m("only")] }));
			await step("taken back", "groq", () => off("groq"));
			await step("like the others", "groq", () => on("groq", { models: [m("another")] }));
			await step("back again", "groq", () => off("groq"));
			await step("no api", "late", () => on("late", { baseUrl: "https://late.test", apiKey: "k", models: [m("a")] }));
			await step("no address", "late", () => on("late", { api, apiKey: "k", models: [m("a")] }));
			await step("nothing", "late", () => on("late"));
			await step("streams without api", "late", () => on("late", { streamSimple: none }));
			await step("whole", "late", () => on("late", { baseUrl: "https://late.test/v1", apiKey: "!echo ran", api, models: [m("a", { reasoning: true }), m("b", { baseUrl: "https://own.test/v1" })] }));
			await step("moved", "late", () => on("late", { baseUrl: "https://late2.test/v1" }));
			await step("wrong kind", "late", () => on("late", { models: [m("z", { api: "pi-image" })] }));
			await step("all kinds", "late", () => on("late", { baseUrl: "https://late3.test/v1", api, models: [m("a"), judge, { ...painter, baseUrl: "https://paint.test" }] }));
			await step("wrong classifier", "late", () => on("late", { models: [{ ...judge, api }] }));
			await step("classifier without api", "fresh", () => on("fresh", { baseUrl: "https://fresh.test", apiKey: "k", models: [{ ...judge, api: undefined }] }));
			await step("bearer", "fresh", () => on("fresh", { baseUrl: "https://fresh.test", apiKey: "k", authHeader: true, api, models: [m("f")] }));
			await step("no such variable", "unset", () => on("unset", { baseUrl: "https://unset.test", apiKey: "$NOT_THERE", api, models: [m("u")] }));
			await step("dollars", "fresh", () => on("fresh", { apiKey: "a$$b${HAS}" }));
			await step("over the file", "file", () => on("file", { models: [m("one", { headers: { "x-ext": "2" } }), m("three")], api, headers: { "x-file": "ext" } }));
			await step("file moved", "file", () => on("file", { baseUrl: "https://moved.test/v1" }));
			await step("the file again", "file", () => off("file"));
			await step("only its address", "file", () => on("file", { baseUrl: "https://moved.test/v1" }));
		},
	});
}
