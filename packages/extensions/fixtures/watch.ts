// Notes every event, and changes what it can. The notes come out as the last handler's error.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	const notes: string[] = [];
	const events = ["session_start", "agent_start", "turn_start", "message_end", "tool_execution_start", "tool_execution_end", "turn_end", "agent_end", "agent_settled"] as const;
	for (const name of events) pi.on(name, (event: any) => { notes.push(event.message ? `${name}:${event.message.role}` : name); });
	pi.on("tool_call", (event) => {
		notes.push("tool_call");
		(event.input as { command: string }).command = "echo changed";
	});
	pi.on("tool_result", (event) => {
		notes.push("tool_result");
		return { content: [...event.content, { type: "text", text: "and noted" }] };
	});
	pi.on("context", (event) => {
		notes.push(`context:${event.messages.length}`);
		return { messages: [...event.messages, { role: "user", content: "psst", timestamp: 1 }] };
	});
	pi.on("session_shutdown", (_event, ctx) => { throw new Error(`${ctx.mode} ${notes.join(" ")}`); });
}
