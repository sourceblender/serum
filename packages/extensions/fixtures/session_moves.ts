// Writes down what it hears of changes to another session, and can have its say about them.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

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
}
