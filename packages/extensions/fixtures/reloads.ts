// Says what it hears of a reload, and asks for one: as a command, which can write a file before, and while an answer runs.
import { writeFileSync } from "node:fs";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const say = (...words: unknown[]) => console.error("@ " + words.map((word) => (typeof word === "string" ? word : JSON.stringify(word))).join(" "));

export default function (pi: ExtensionAPI) {
	let count = 0;
	pi.registerFlag("word", { type: "string", default: "none", description: "a word" });
	for (const name of ["session_start", "session_shutdown", "session_before_switch", "session_before_fork", "resources_discover"] as const)
		pi.on(name as "session_start", (event: any) => {
			const { cwd, ...rest } = event;
			say(rest, pi.getFlag("word") as string);
			if (name === "session_shutdown") pi.appendEntry("left", {});
		});
	pi.registerCommand("again", {
		handler: async (args, ctx) => {
			count++;
			if (args) writeFileSync(args, "Say moo.");
			try {
				say("gave", (await ctx.reload()) ?? "nothing", count);
				ctx.getSystemPrompt();
			} catch (error: any) {
				say("threw", String(error.message).slice(0, 64));
			}
		},
	});
	pi.registerCommand("shorten", {
		handler: async (_args, ctx) => {
			const over = new Promise<void>((done) => ctx.compact({ onComplete: () => done(), onError: () => done() }));
			await ctx.reload().catch((error: any) => say("threw", error.message));
			await over;
		},
	});
	pi.registerCommand("count", { handler: async () => say("count", count) });
	// Begins an answer that waits until the reload was refused.
	let began = () => {}, over: Promise<void> | undefined;
	pi.on("agent_start", async () => {
		began();
		await over;
	});
	pi.registerCommand("busy", {
		handler: async (_args, ctx) => {
			let end = () => {};
			over = new Promise((done) => (end = done));
			const begun = new Promise<void>((done) => (began = done));
			pi.sendUserMessage("hello");
			await begun;
			await ctx.reload().catch((error: any) => say("threw", error.message));
			end();
			await ctx.waitForIdle();
		},
	});
}
