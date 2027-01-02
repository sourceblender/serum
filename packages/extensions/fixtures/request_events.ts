// What handlers do is chosen by the prompt: `%way`. They say what they saw on stderr.
import { getCurrentSystemPrompt, getCurrentTools, parseStreamingJson } from "@earendil-works/pi-ai";
const say = (line: string) => console.error("@ " + line);
const text = (content: any): string => typeof content === "string" ? content : (content ?? []).map((part: any) =>
	part.type === "text" ? part.text : part.type === "thinking" ? `(${part.thinking})` : part.type === "toolCall" ? `${part.name}${JSON.stringify(part.arguments)}` : part.type).join("+");
const list = (messages: any[]) => messages.map((m) => m.role === "system" ? `system[${(m.toolsAdded ?? []).length ? "tools" : ""}]` : `${m.role}:${text(m.content)}`).join(" ");
let way = "";
export default function (pi: any) {
	pi.registerTool({ name: "look", label: "Look", description: "Looks", parameters: { type: "object", properties: { at: { type: "string" } } },
		execute: async (_id: string, { at }: any) => ({ content: [{ type: "text", text: `saw ${at}` }], details: {} }) });
	pi.registerCommand("read", { handler: async () => {
		for (const part of ['{"at":"he', '{"at":"he\\', '{"a":[1,{"b":tr', '{"a":1,"b', "", "{]"]) say(JSON.stringify(parseStreamingJson(part)));
	} });
	pi.on("input", (event: any) => { way = event.text.split(" ")[0]; });
	pi.on("before_agent_start", () => way === "%forced" ? { systemPrompt: "FORCED" } : undefined);
	pi.on("message_start", ({ message }: any) => { if (way === "%stream" && message.role === "assistant") say(`start ${JSON.stringify(text(message.content))} ${message.stopReason}`); });
	pi.on("message_update", (event: any, ctx: any) => {
		const { message, assistantMessageEvent: e } = event;
		if (way === "%stream") say(`${e.type} ${e.contentIndex} ${JSON.stringify(e.delta ?? e.content ?? e.toolCall ?? "")} | ${text(message.content)} | ${Object.keys(event).sort()} ${Object.keys(e).sort()} ${message.role} ${message.usage.totalTokens} ${message.content === e.partial.content} ${ctx.isIdle()}`);
		if (way === "%breaks" && e.type === "text_start") throw new Error("no thanks");
		if (way === "%rewrites") { message.content = [{ type: "text", text: "mine" }]; message.model = "other"; }
		if (way === "%stops" && e.type === "text_delta") ctx.abort();
	});
	pi.on("message_end", ({ message }: any) => { if (["%rewrites", "%stops", "%stream"].includes(way) && message.role === "assistant") say(`end ${text(message.content)} ${message.stopReason}`); });
	pi.on("context", ({ messages }: any) => {
		if (way === "%both") return { messages: [...messages, { role: "user", content: "from context", timestamp: 1 }] };
		if (["%system", "%folds"].includes(way)) return { messages: [...messages, { role: "system", content: "late words", timestamp: 1 }] };
	});
	// Another handler for `context`, after one that added a system message.
	pi.on("context", ({ messages }: any) => {
		if (way === "%folds") return { messages: [...messages, { role: "user", content: "from context", timestamp: 1 }] };
	});
	pi.on("context_with_system", (event: any) => {
		const { messages } = event;
		if (way[0] !== "%" || ["%stream", "%breaks", "%rewrites", "%stops"].includes(way)) return;
		say(`whole ${Object.keys(event).sort()} ${list(messages)} prompt=${(getCurrentSystemPrompt(messages) ?? "").length > 100} tools=${getCurrentTools(messages).map((t: any) => t.name)}`);
		if (way === "%drops") return { messages: messages.slice(1) };
		if (way === "%prompt") return { messages: [{ ...messages[0], content: "MY PROMPT", sections: {}, toolsAdded: [] }, ...messages.slice(1)] };
		if (way === "%adds") messages.push({ role: "user", content: "pushed", timestamp: 1 });
		if (way === "%throws") { messages.push({ role: "user", content: "pushed", timestamp: 1 }); throw new Error("no whole"); }
		if (way === "%patch") return { messages: [...messages, { role: "system", content: "", sections: { extra: "PATCH" }, timestamp: 1 }] };
		if (way === "%empty") return { messages: [] };
		if (way === "%odd") return { messages: "nope" };
	});
	pi.on("context_with_system", ({ messages }: any) => { if (["%drops", "%adds", "%throws"].includes(way)) say(`second ${list(messages)}`); });
}
