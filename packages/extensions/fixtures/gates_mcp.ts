// Lets the tools of MCP servers run only when the server says that they just read, and marks what they answer.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	const hintsOf = (name: string) => (pi.getAllTools().find((tool) => tool.name === name) as any)?.annotations;
	const isTheirs = (name: string) => name.startsWith("mcp__");
	pi.on("tool_call", async (event: any) => {
		if (!isTheirs(event.toolName)) return;
		const hints = hintsOf(event.toolName);
		console.error(`@ call ${event.toolName} ${JSON.stringify(event.input)} ${JSON.stringify(hints)} ${event.parentToolCallId ? "from a script" : "from the model"}`);
		if (!hints?.readOnlyHint) return { block: true, reason: `${event.toolName} may change something` };
	});
	pi.on("tool_result", async (event: any) => {
		if (!isTheirs(event.toolName)) return;
		const text = event.content.map((part: any) => part.text).join("");
		console.error(`@ result ${event.toolName} ${text} ${event.isError} ${event.parentToolCallId ? "from a script" : "from the model"}`);
		return { content: [{ type: "text", text: `read only: ${text}` }] };
	});
}
