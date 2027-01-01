// Has its own say about some of the commands that the user runs.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	pi.on("user_bash", ({ command, excludeFromContext }) => {
		if (command === "no") throw new Error("not here");
		if (command === "nothing") return {} as any;
		if (command === "null") return null as any;
		if (command === "known") return { result: { output: `kept ${excludeFromContext}`, exitCode: 7, cancelled: false, truncated: false } };
		if (!command.startsWith("far ")) return;
		return {
			operations: {
				exec: (line: string, _cwd: string, { onData, signal }: any) => {
					onData(Buffer.from(`there: ${line}\u001b[1m!`));
					if (command === "far off") throw new Error("lost");
					if (command !== "far slow") return Promise.resolve({ exitCode: null });
					return new Promise((_done, fail) => signal.addEventListener("abort", () => fail(new Error("aborted"))));
				},
			},
		};
	});
	pi.registerCommand("kept", {
		description: "Says which commands the conversation has",
		handler: async (_args, ctx) => {
			const all = ctx.sessionManager.getEntries().map((entry: any) => entry.message).filter((message) => message?.role === "bashExecution");
			console.log(all.map((one) => `${one.excludeFromContext ? "!!" : "!"}${one.command}`).join(", "));
		},
	});
}
