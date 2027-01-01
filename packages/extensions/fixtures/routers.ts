// Virtual models that send each request to a real one. This file runs in pi as well, where it wrote the same lines.
const say = (...words: any[]) => console.error("@ " + words.map((word) => (typeof word === "string" ? word : JSON.stringify(word))).join(" "));
const named = (model: any) => (model ? `${model.provider}/${model.id}` : "none");
const heard = (request: any) => {
	const past = (one: any) => (one ? `${one.model.id}:${one.thinkingLevel}` : "-");
	const roles = request.messages.map((message: any) => message.role).filter((role: string) => role !== "system").join(",");
	say("asked", request.model.id, request.reason, request.thinkingLevel, "previous", past(request.previous), "failed", past(request.failed) + (request.failed ? ` ${request.failed.message.errorMessage.includes("overloaded")}` : ""), "state", request.state ?? null, "roles", roles, !!request.signal);
};

export default (pi: any) => {
	const virtual = (id: string, route: (request: any, find: (id: string, provider?: string) => any) => any, more: any = {}) => ({
		provider: "router",
		id,
		name: `The ${id}`,
		thinkingLevels: ["low", "high"],
		contextWindow: 1000,
		route: (request: any, ctx: any) => {
			heard(request);
			return route(request, (name, provider = "phys") => ctx.modelRegistry.find(provider, name));
		},
		...more,
	});
	const usual = (request: any, find: any) => {
		if (request.messages.at(-1).content?.[0]?.text === "get lost") throw new Error("lost");
		if (request.reason === "direct") return { model: find("large"), thinkingLevel: "low" };
		const same = request.failed ?? request.previous;
		if (request.reason !== "user" && same) return { model: same.model, thinkingLevel: same.thinkingLevel ?? "high" };
		return request.thinkingLevel === "high" ? { model: find("large"), thinkingLevel: "high" } : { model: find("small"), thinkingLevel: "off" };
	};
	pi.registerVirtualModel(virtual("auto", usual));
	pi.registerVirtualModel(virtual("count", (request, find) => ({ model: find("large"), thinkingLevel: "low", state: request.reason === "user" ? { turns: (request.state?.turns ?? 0) + 1 } : request.state })));
	pi.registerVirtualModel(virtual("broken", () => { throw new Error("no idea"); }));
	pi.registerVirtualModel(virtual("self", (request) => ({ model: request.model, thinkingLevel: "low" })));
	pi.registerVirtualModel(virtual("nowhere", () => ({ model: { provider: "no", id: "where" }, thinkingLevel: "low" })));
	pi.registerVirtualModel(virtual("shut", (_, find) => ({ model: find("shut", "locked"), thinkingLevel: "low" })));
	pi.registerVirtualModel(virtual("most", (request, find) => ({ model: find(request.thinkingLevel === "high" ? "large" : "small"), thinkingLevel: "max" })));
	pi.registerVirtualModel(virtual("slow", (request) => new Promise((_, no) => request.signal.addEventListener("abort", () => no(new Error("too late"))))));
	pi.registerVirtualModel({ provider: "plain", id: "plain", name: "Plain", route: () => {} });
	// Of a provider with real models: one with a key, and one without.
	pi.registerVirtualModel(virtual("mix", usual, { provider: "phys" }));
	pi.registerVirtualModel(virtual("mix", usual, { provider: "locked" }));

	pi.registerTool({ name: "echo", label: "Echo", description: "Echoes", parameters: { type: "object", properties: {} }, execute: async () => ({ content: [{ type: "text", text: "echoed" }], details: {} }) });
	pi.on("message_end", (event: any) => {
		const { message } = event;
		if (message.role !== "assistant") return;
		say("reply", named({ provider: message.provider, id: message.model }), message.api, message.thinkingLevel ?? "-", message.stopReason, message.errorMessage?.includes("overloaded") ? "overloaded" : (message.errorMessage ?? "-"));
	});
	pi.on("session_compact", (event: any) => say("shortened", event.reason, event.compactionEntry.tokensBefore));
	pi.on("agent_end", (_: any, ctx: any) => say("then", named(ctx.model), ctx.getContextUsage()?.contextWindow));

	pi.registerCommand("list", {
		handler: async (_: any, ctx: any) => {
			const ours = (model: any) => ["phys", "router", "locked"].includes(model.provider);
			say("now", named(ctx.model), ctx.getContextUsage()?.contextWindow);
			for (const model of ctx.modelRegistry.getAll().filter(ours)) if (model.provider !== "router" || model.id === "auto") say("has", named(model), model.api, model.name);
			say("available", ctx.modelRegistry.getAvailable().filter(ours).map(named).join(" "));
			for (const [provider, id] of [["router", "auto"], ["plain", "plain"]]) {
				const { api, baseUrl, reasoning, thinkingLevelMap, input, contextWindow, maxTokens, cost } = ctx.modelRegistry.find(provider, id);
				say(id, api, [baseUrl], reasoning, Object.entries(thinkingLevelMap).sort(), input, contextWindow, maxTokens, cost.input);
			}
		},
	});
	pi.registerCommand("ask", {
		handler: async (_: any, ctx: any) => {
			const model = ctx.modelRegistry.find("router", "auto");
			const context = { systemPrompt: "Be brief.", messages: [{ role: "user", content: "one thing", timestamp: 1 }] };
			for (const reply of [await ctx.modelRegistry.streamSimple(model, context, { maxTokens: 9000, reasoning: "high", apiKey: "the caller's", headers: { "x-mine": "1" } }).result(), await ctx.modelRegistry.stream(model, context, {}).result()])
				say("direct", reply.provider, reply.model, reply.stopReason, reply.errorMessage ?? "-");
		},
	});
	pi.registerCommand("change", {
		handler: async (_: any, ctx: any) => {
			const look = (what: string) => say(what, ctx.modelRegistry.getAll().filter((model: any) => model.provider === "router" && ["auto", "born", "real"].includes(model.id)).map((model: any) => `${model.id}=${model.name}`).sort().join(" "));
			const attempt = (what: string, act: () => void) => { try { act(); look(what); } catch (error: any) { say(what, error.message); } };
			attempt("clash", () => pi.registerVirtualModel(virtual("small", usual, { provider: "phys" })));
			attempt("empty", () => pi.registerVirtualModel(virtual(" ", usual)));
			attempt("born", () => pi.registerVirtualModel(virtual("born", usual)));
			attempt("renamed", () => pi.registerVirtualModel(virtual("born", usual, { name: "Newer" })));
			attempt("gone", () => pi.unregisterVirtualModel("router", "born"));
			attempt("gone again", () => pi.unregisterVirtualModel("router", "born"));
			const real = (id: string) => ({ id, name: "A real one", reasoning: false, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 9, maxTokens: 9 });
			attempt("hidden", () => pi.registerProvider("router", { baseUrl: "https://real.test", apiKey: "rk", api: "openai-completions", models: [real("auto"), real("real")] }));
		},
	});
};
