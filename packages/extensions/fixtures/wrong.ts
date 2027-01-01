// Everything goes wrong in this one.
export default function (pi: any) {
	const events = ["session_start", "input", "before_agent_start", "agent_start", "turn_start", "message_start", "message_end", "context",
		"before_provider_headers", "before_provider_request", "after_provider_response", "tool_call", "tool_result", "tool_execution_start", "tool_execution_end",
		"turn_end", "agent_end", "agent_settled", "session_before_compact", "session_shutdown", "model_select", "thinking_level_select"];
	for (const name of events) pi.on(name, () => { throw new Error(`no ${name}`); });
	pi.events.on("bus", () => { throw new Error("no bus"); });
	pi.registerTool({
		name: "odd", label: "Odd", description: "Odd", parameters: { type: "object", properties: {} },
		prepareLoadout() { throw new Error("no loadout"); },
		directCallError() { throw new Error("no advice"); },
		async execute() { return { content: [{ type: "text", text: "fine" }], details: {} }; },
	});
	const command = (name: string, handler: any) => pi.registerCommand(name, { handler });
	command("bad", async () => { throw new Error("no command"); });
	command("plain", async () => { throw "only text"; });
	command("bus", async () => { pi.events.emit("bus", 1); });
	command("twice", async () => { pi.sendUserMessage("one"); pi.sendUserMessage("two"); });
	command("bye", async (_args: string, ctx: any) => { ctx.shutdown(); });
}
