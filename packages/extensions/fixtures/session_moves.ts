// Writes down what it hears of changes to another session, and can have its say about them.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { mkdirSync, writeFileSync } from "node:fs";

export default function (pi: ExtensionAPI) {
	let mode = "", commands = 0;
	const tell = (text: string) => pi.appendEntry("told", { text });
	const named = (file: any) => (file ? String(file).split("/").pop() : "-");
	const ask = async (text: string) => {
		tell(text);
		if (mode === "break") throw new Error("broken");
		if (mode.startsWith("slow")) await new Promise((done) => setTimeout(done, 300));
		return { cancel: mode.endsWith("no") };
	};
	pi.on("session_start", ({ reason, previousSessionFile }, ctx) => tell(`start ${reason} ${named(previousSessionFile)} in ${named(ctx.cwd) === "other" ? "other" : "here"} ${commands}`));
	pi.on("session_shutdown", ({ reason, targetSessionFile }: any) => tell(`end ${reason} ${named(targetSessionFile)}`));
	pi.on("session_before_switch", ({ reason, targetSessionFile }) => ask(`switch? ${reason} ${named(targetSessionFile)}`));
	pi.on("session_before_fork", ({ entryId, position }, ctx) => ask(`fork? ${position} ${ctx.sessionManager.getLeafId() === entryId}`));
	pi.registerCommand("mode", {
		description: "Says what to do when it's asked",
		handler: async (args) => {
			mode = args;
			commands += 1;
		},
	});
	pi.registerCommand("again", { description: "Reloads", handler: async (_args, ctx) => ctx.reload() });
	pi.registerCommand("send", { description: "Sends a command that reloads", handler: async () => { pi.sendUserMessage("/again", { expandPromptTemplates: true } as any); } });
	pi.registerCommand("think", { description: "Thinks harder", handler: async (_args, ctx) => { pi.setThinkingLevel("high"); await ctx.reload(); } });
	// The settings in a folder get a skill, or break.
	pi.registerCommand("settings", {
		description: "Changes the settings",
		handler: async (args, ctx) => {
			const [folder, how] = args.split(" ");
			mkdirSync(`${folder}/brought/fresh`, { recursive: true });
			writeFileSync(`${folder}/brought/fresh/SKILL.md`, "---\nname: fresh\ndescription: Fresh\n---\nBe fresh.\n");
			writeFileSync(`${folder}/settings.json`, how === "broken" ? "{ nope" : JSON.stringify(how === "good" ? { skills: [`${folder}/brought`] } : {}));
			await ctx.reload();
		},
	});
	pi.registerCommand("names", { description: "Tells which skills there are", handler: async () => tell(`skills ${pi.getCommands().filter(({ source }: any) => source === "skill").map(({ name }) => name).join()}`) });
}
