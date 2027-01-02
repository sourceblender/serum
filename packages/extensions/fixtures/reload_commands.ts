// A command that reloads, in the way that its first word says. This file runs in pi as well, where it wrote the same lines.
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";

const say = (...words: any[]) => console.error("@ " + words.map((word) => (typeof word === "string" ? word : JSON.stringify(word))).join(" "));
const tried = async (name: string, work: () => any) => {
	try {
		say(name, "gave", (await work()) ?? "nothing");
	} catch (error: any) {
		say(name, "threw", String(error.message).split("\n")[0].replace(/\/\S*\//g, ""));
	}
};
// Where its settings are: pi's here, or Serum's.
const folder = (ctx: any) => [`${ctx.cwd}/../agent`, `${ctx.cwd}/../.serum/agent`].find((path) => existsSync(path));
let loaded = 0;

export default function (pi: any) {
	say("loaded", ++loaded);
	let asks = false;
	pi.registerTool({ name: "mine", label: "Mine", description: "Mine", parameters: { type: "object", properties: {} }, execute: async () => ({ content: [{ type: "text", text: "ok" }] }) });
	for (const name of ["session_start", "session_shutdown", "session_before_switch", "session_before_fork", "resources_discover", "agent_start", "agent_settled"])
		pi.on(name, (event: any, ctx: any) => {
			say(name, ...[event.reason].filter(Boolean), "previousSessionFile" in event ? "previous" : "");
			if (name === "session_start") say("tools", pi.getActiveTools(), ctx.isIdle(), ctx.sessionManager.getEntries().filter((entry: any) => entry.type === "message").length);
			if (name === "agent_start") say("prompt", pi.getActiveTools(), ctx.getSystemPrompt().includes("NEW RULES"), ctx.getSystemPrompt().includes("fresh-skill"));
			if (name === "agent_start" && !/"id": ?"m"/.test(readFileSync(`${folder(ctx)}/models.json`, "utf8"))) say("still", ctx.model?.id);
			if (name === "agent_settled" && asks) { asks = false; pi.sendUserMessage("/go plain", { expandPromptTemplates: true }); }
			if (name === "session_shutdown" && event.reason === "reload") pi.appendEntry("left", {});
		});

	const ways: Record<string, (ctx: any) => any> = {
		plain: (ctx) => ctx.reload(),
		after: async (ctx) => {
			const old = ctx.sessionManager;
			await ctx.reload();
			await tried("cwd", () => ctx.cwd);
			await tried("old", () => old.getEntries().map((entry: any) => entry.customType ?? entry.message?.role ?? entry.type).filter((kind: string) => !/change|system/.test(kind)));
			await tried("say", () => pi.sendUserMessage("lost"));
			await tried("tools", () => pi.getActiveTools());
			await tried("again", () => ctx.reload());
		},
		throws: async (ctx) => { await ctx.reload(); throw new Error("after all"); },
		tools: async (ctx) => { pi.setActiveTools(["read"]); await ctx.reload(); },
		none: async (ctx) => { pi.setActiveTools([]); await ctx.reload(); },
		model: async (ctx) => { pi.setThinkingLevel("high"); await ctx.reload(); },
		files: async (ctx) => {
			writeFileSync(`${ctx.cwd}/AGENTS.md`, "NEW RULES\n");
			const home = `${folder(ctx)}`;
			mkdirSync(`${home}/prompts`, { recursive: true });
			writeFileSync(`${home}/prompts/greet.md`, "Say hello to $1\n");
			mkdirSync(`${home}/skills/fresh-skill`, { recursive: true });
			writeFileSync(`${home}/skills/fresh-skill/SKILL.md`, "---\nname: fresh-skill\ndescription: Fresh\n---\nBe fresh.\n");
			await ctx.reload();
		},
		settings: async (ctx) => {
			const file = `${folder(ctx)}/settings.json`;
			writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")), defaultTools: ["read", "bash", "edit", "write", "grep"] }));
			await ctx.reload();
		},
		broken: async (ctx) => { writeFileSync(`${folder(ctx)}/settings.json`, "{ nope"); await ctx.reload(); },
		// The first time its settings bring a skill, the second time the file is broken.
		keeps: async (ctx) => {
			const file = `${folder(ctx)}/settings.json`, settings = JSON.parse(readFileSync(file, "utf8")), skill = `${ctx.cwd}/../brought/fresh-skill`;
			mkdirSync(skill, { recursive: true });
			writeFileSync(`${skill}/SKILL.md`, "---\nname: fresh-skill\ndescription: Fresh\n---\nBe fresh.\n");
			writeFileSync(file, settings.skills ? "{ nope" : JSON.stringify({ ...settings, skills: [`${ctx.cwd}/../brought`] }));
			await ctx.reload();
		},
		waiting: async (ctx) => { pi.sendUserMessage("late"); await ctx.reload(); },
		settled: () => { asks = true; },
		busy: async (ctx) => { pi.sendUserMessage("work"); await new Promise((resolve) => setTimeout(resolve, 1)); await tried("busy", () => ctx.reload()); await ctx.waitForIdle(); },
		sums: async (ctx) => { ctx.compact(); await new Promise((resolve) => setTimeout(resolve, 1)); await tried("sums", () => ctx.reload()); },
		// The first time it leaves a note for the next prompt, the second time it reloads.
		later: async (ctx) => {
			if (ctx.sessionManager.getEntries().some((entry: any) => entry.customType === "asked")) return ctx.reload();
			pi.appendEntry("asked", {});
			pi.sendMessage({ customType: "n", content: "noted", display: true }, { deliverAs: "nextTurn" });
		},
		// The model that is in use is no longer in its file.
		gone: async (ctx) => {
			const file = `${folder(ctx)}/models.json`;
			writeFileSync(file, readFileSync(file, "utf8").replace(/"id": ?"m"/, '"id":"n"'));
			await ctx.reload();
		},
		missing: async (ctx) => { unlinkSync(`${ctx.cwd}/../ext.ts`); await ctx.reload(); },
		note: async (ctx) => { pi.sendMessage({ customType: "n", content: "noted", display: true }, { deliverAs: "nextTurn" }); await ctx.reload(); },
		breaks: async (ctx) => { writeFileSync(`${ctx.cwd}/../ext.ts`, "export default function (pi) { throw new Error('now broken'); }\n"); await ctx.reload(); },
		changes: async (ctx) => {
			const file = `${ctx.cwd}/../ext.ts`;
			writeFileSync(file, readFileSync(file, "utf8").replace(/name: "mine"/, 'name: "other"').replace(/"Mine"/g, '"Other"'));
			await ctx.reload();
		},
		twice: async (ctx) => { const one = ctx.reload(); await tried("two", () => ctx.reload()); await one; },
	};
	pi.registerCommand("go", {
		handler: async (args: string, ctx: any) => {
			say("go", args);
			await ways[args](ctx);
			say("came");
		},
	});
}
