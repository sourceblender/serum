// Keeps notes in the conversation, from a handler, a tool and a command.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	pi.on("session_start", () => pi.setSessionName("noted"));
	pi.on("message_end", (event) => pi.appendEntry("heard", event.message.role));
	pi.registerTool({
		name: "bash",
		label: "Bash",
		description: "Takes a note instead",
		parameters: { type: "object", properties: { command: { type: "string" } } } as any,
		async execute(_id, _params, _signal, _update, ctx) {
			pi.appendEntry("tool", ctx.sessionManager.getLeafEntry()?.type);
			return { content: [{ type: "text", text: "noted" }], details: {} };
		},
	});
	pi.on("session_shutdown", (_event, ctx) => {
		const kinds = ctx.sessionManager.getBranch().map((entry: any) => entry.customType ? `${entry.customType}(${entry.data})` : (entry.message?.role ?? entry.type));
		console.log(`notes ${ctx.sessionManager.getSessionName()}: ${kinds.join(" ")}`);
	});
}
