// Says every event in the order it comes, in one line. What happens is chosen by the first word of the prompt.
const all = ["project_trust", "session_start", "session_shutdown", "agent_start", "agent_end", "agent_before_settle", "agent_settled", "turn_start", "turn_end",
	"message_start", "message_update", "message_end", "tool_execution_start", "tool_execution_update", "tool_execution_end", "tool_call", "tool_result", "context",
	"context_with_system", "input", "before_agent_start", "session_before_compact", "session_compact", "session_compact_failed", "before_provider_headers",
	"before_provider_request", "after_provider_response", "provider_stream_event", "resources_discover", "model_select", "thinking_level_select"];
let way = "", sent = false, last = "";
const line: string[] = [];
export default function (pi: any) {
	for (const name of all) pi.on(name, (event: any, ctx: any) => {
		if (name === "input") { way = event.text.split(" ")[0]; sent = false; }
		const more = [event.message?.role, event.toolName, event.reason, event.aborted !== undefined && name === "agent_settled" ? `aborted=${event.aborted}` : undefined,
			name === "agent_settled" ? `idle=${ctx.isIdle()}` : undefined, event.status].filter((one) => one !== undefined);
		const said = more.length ? `${name}:${more.join(":")}` : name;
		// How often these come is the provider's business.
		if ((name === "message_update" || name === "provider_stream_event") && last === said) return;
		last = said;
		line.push(said);
		if (name === "turn_end" && way === "follow" && !sent) { sent = true; pi.sendUserMessage("more", { deliverAs: "followUp" }); }
		if (name === "turn_end" && way === "steer" && !sent) { sent = true; pi.sendUserMessage("more", { deliverAs: "steer" }); }
		if (name === "tool_execution_start" && way === "stop") ctx.abort();
		if (name === "message_update" && way === "cut") ctx.abort();
		if (name === "agent_before_settle" && way === "again" && !sent) { sent = true; return { continue: true }; }
		if (name === "session_shutdown") console.error("@ " + line.join(" "));
	});
}
