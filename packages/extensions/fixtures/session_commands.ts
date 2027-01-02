// A command that changes the session, in the way that its first word says. This file runs in pi as well, where it wrote the
// same lines.
const say = (...words: any[]) => console.error("@ " + words.map((word) => (typeof word === "string" ? word : JSON.stringify(word))).join(" "));
const text = (content: any): string => (typeof content === "string" ? content : (content ?? []).map((block: any) => block.text ?? `<${block.type}>`).join(""));
const short = (file: any) => (file === undefined ? "-" : String(file).split("/").pop()!.replace(/^20.*/, "new"));
const where = (ctx: any) => short(ctx.sessionManager.getSessionFile());
const entries = (ctx: any) =>
	ctx.sessionManager
		.getEntries()
		.filter((entry: any) => !["model_change", "thinking_level_change"].includes(entry.type) && entry.message?.role !== "system")
		.map((entry: any) => (entry.type === "message" ? `${entry.message.role}:${text(entry.message.content)}` : `${entry.type}:${entry.customType ?? entry.name ?? entry.label ?? ""}`))
		.join("|");
const tried = async (name: string, work: () => any) => {
	try {
		say(name, "gave", (await work()) ?? "nothing");
	} catch (error: any) {
		say(name, "threw", String(error.message).split("\n")[0].replace(/\/\S*\//g, ""));
	}
};

export default function (pi: any) {
	let refuses = false, grows = false, asks = "", free: any;
	for (const name of ["session_start", "session_shutdown", "session_before_switch", "session_before_fork", "agent_start", "agent_settled"])
		pi.on(name, (event: any, ctx: any) => {
			const files = [event.previousSessionFile, event.targetSessionFile].filter(Boolean).map(short);
			say(where(ctx), name, ...[event.reason, event.position, ...files].filter(Boolean));
			if (asks && name === "agent_settled") {
				const way = asks;
				asks = "";
				pi.sendUserMessage(`/go ${way}`, { expandPromptTemplates: true });
				if (way === "with") pi.sendMessage({ customType: "c", content: "late", display: true }, { triggerTurn: true });
			}
			if (grows && name === "session_shutdown") pi.appendEntry("grown", {});
			if (refuses && name.startsWith("session_before")) return { cancel: true };
			if (free && name === "session_before_switch") {
				free();
				free = undefined;
				return new Promise((done) => setTimeout(() => done(undefined), 50));
			}
		});

	const ways: Record<string, (ctx: any) => any> = {
		new: (ctx) => ctx.newSession(),
		again: async (ctx) => {
			await ctx.reload();
			say("still here");
		},
		with: (ctx) =>
			ctx.newSession({
				withSession: async (next: any) => {
					say("with", where(next), entries(next), next.isIdle(), next.mode);
					await next.sendUserMessage("hello");
					say("sent", entries(next));
				},
			}),
		message: (ctx) =>
			ctx.newSession({
				withSession: async (next: any) => {
					await next.sendMessage({ customType: "c", content: "note", display: true });
					say("one", entries(next));
					await next.sendMessage({ customType: "c", content: "turn", display: true }, { triggerTurn: true });
					say("two", entries(next));
				},
			}),
		setup: (ctx) =>
			ctx.newSession({
				parentSession: "/some/parent.jsonl",
				setup: async (manager: any) => {
					say("setup", manager.getEntries().length, manager.getHeader()?.parentSession);
					say("id", typeof manager.appendMessage({ role: "user", content: [{ type: "text", text: "before" }], timestamp: 1 }));
					manager.appendCustomMessageEntry("n", "noted", true);
					manager.appendCustomEntry("k", { v: 1 });
					manager.appendSessionInfo("named");
				},
				withSession: async (next: any) => say("with", entries(next), next.sessionManager.getSessionName()),
			}),
		"with-throws": (ctx) => tried("new", () => ctx.newSession({ withSession: async () => { throw new Error("no with"); } })),
		"throws-out": (ctx) => ctx.newSession({ withSession: async () => { throw new Error("no with"); } }),
		stale: async (ctx) => {
			const old = ctx.sessionManager;
			await ctx.newSession();
			await tried("cwd", () => ctx.cwd);
			await tried("manager", () => ctx.sessionManager);
			await tried("old", () => [short(old.getSessionFile()), old.getEntries().length]);
			await tried("idle", () => ctx.isIdle());
			await tried("say", () => pi.sendUserMessage("lost"));
			await tried("again", () => ctx.newSession());
		},
		twice: (ctx) =>
			ctx.newSession({
				withSession: async (next: any) => {
					say("one", where(next));
					await next.newSession({ withSession: async (last: any) => { say("two", where(last)); await last.sendUserMessage("deep"); } });
					await tried("one", () => next.cwd);
				},
			}),
		refused: (ctx) => { refuses = true; return ctx.newSession({ setup: async () => say("setup"), withSession: async () => say("with") }); },
		fork: (ctx) => ctx.fork(asked(ctx), { withSession: async (next: any) => say("with", entries(next)) }),
		"fork-at": (ctx) =>
			ctx.fork(ctx.sessionManager.getLeafId(), { position: "at", withSession: async (next: any) => { say("with", entries(next)); await next.sendUserMessage("more"); } }),
		"fork-at-user": (ctx) => ctx.fork(asked(ctx), { position: "at" }),
		"fork-wrong": async (ctx) => {
			await tried("none", () => ctx.fork("nope"));
			await tried("at", () => ctx.fork("nope", { position: "at" }));
			await tried("reply", () => ctx.fork(ctx.sessionManager.getLeafId()));
		},
		"fork-refused": (ctx) => { refuses = true; return ctx.fork(asked(ctx)); },
		switch: (ctx) => ctx.switchSession(beside(ctx, "other"), { withSession: async (next: any) => { say("with", where(next), entries(next)); await next.sendUserMessage("more"); } }),
		"switch-none": (ctx) => ctx.switchSession(beside(ctx, "none"), { withSession: async (next: any) => say("with", where(next), entries(next)) }),
		"switch-bad": async (ctx) => {
			await tried("bad", () => ctx.switchSession(beside(ctx, "bad")));
			await tried("lost", () => ctx.switchSession(beside(ctx, "lost")));
			await tried("still", () => where(ctx));
		},
		"switch-same": (ctx) => ctx.switchSession(ctx.sessionManager.getSessionFile(), { withSession: async (next: any) => say("with", entries(next)) }),
		"switch-grown": (ctx) => { grows = true; return ctx.switchSession(ctx.sessionManager.getSessionFile(), { withSession: async (next: any) => say("with", entries(next)) }); },
		"said-before": (ctx) => { pi.sendUserMessage("late"); return ctx.newSession({ withSession: async (next: any) => say("with", entries(next)) }); },
		expands: (ctx) => { pi.sendUserMessage("/go with", { expandPromptTemplates: true }); },
		"expands-two": (ctx) => { pi.sendUserMessage("/go with", { expandPromptTemplates: true }); pi.sendUserMessage("late"); },
		settled: () => { asks = "with"; },
		"settled-again": () => { asks = "again"; },
		beaten: (ctx) => {
			pi.appendEntry("k", { text: "waits" });
			return new Promise((go) => { free = go; }).then(() => ctx.newSession());
		},
		hangs: () => {
			pi.appendEntry("k", { text: "waits" });
			return new Promise((done) => setTimeout(done, 600000));
		},
		"setup-throws": (ctx) => tried("new", () => ctx.newSession({ setup: async () => { throw new Error("no setup"); }, withSession: async () => say("with") })),
		"switch-refused": (ctx) => { refuses = true; return ctx.switchSession(beside(ctx, "other")); },
	};
	const asked = (ctx: any) => ctx.sessionManager.getEntries().findLast((entry: any) => entry.message?.role === "user").id;
	const beside = (ctx: any, name: string) => ctx.sessionManager.getSessionFile().replace(/[^/]*$/, `${name}.jsonl`);
	pi.registerCommand("go", {
		handler: async (args: string, ctx: any) => {
			say("go", where(ctx));
			say("came", (await ways[args](ctx)) ?? "nothing");
		},
	});
}
