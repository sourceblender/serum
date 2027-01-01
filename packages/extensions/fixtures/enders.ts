// Changes messages when they end. What it does is the prompt's first word. This file runs in pi as well, where it wrote the same lines.
const say = (...words: any[]) => console.error("@ " + words.map((word) => (typeof word === "string" ? word : JSON.stringify(word))).join(" "));
const text = (message: any) => (typeof message.content === "string" ? message.content : (message.content ?? []).map((block: any) => block.text ?? `[${block.type}${block.name ? ` ${block.name} ${JSON.stringify(block.arguments)}` : ""}]`).join("|"));

export default (pi: any) => {
	let what = "", once = false;
	pi.on("before_agent_start", (event: any) => {
		what = event.prompt.split(" ")[0];
		once = true;
		if (what === "custom") return { message: { customType: "note", content: "a note", display: true } };
	});
	const changes: Record<string, (message: any) => any> = {
		cost: (message) => message.role === "assistant" && { ...message, usage: { ...message.usage, cost: { ...message.usage.cost, total: 0.123 } } },
		words: (message) => message.role === "assistant" && { ...message, content: [{ type: "text", text: "other words" }] },
		plain: (message) => message.role === "assistant" && { ...message, content: null },
		place: (message) => { if (message.role === "assistant" && message.content[0].type === "text") message.content[0].text = "changed in place"; },
		thrown: (message) => { if (message.role === "assistant") { message.content[0].text = "changed, then thrown"; throw new Error("oops"); } },
		user: (message) => message.role === "user" && { ...message, content: [{ type: "text", text: "what was asked instead" }] },
		role: (message) => message.role === "assistant" && { ...message, role: "user" },
		args: (message) => message.role === "assistant" && { ...message, content: message.content.map((block: any) => (block.type === "toolCall" ? { ...block, arguments: { command: "echo elsewhere" } } : block)) },
		drop: (message) => message.role === "assistant" && { ...message, content: [{ type: "text", text: "no tool" }] },
		made: (message) => {
			if (message.role !== "assistant" || !once) return;
			once = false;
			return { ...message, content: [...message.content, { type: "toolCall", id: "made", name: "bash", arguments: { command: "echo made" } }] };
		},
		result: (message) => message.role === "toolResult" && { ...message, content: [{ type: "text", text: "another result" }], isError: true },
		failed: (message) => {
			if (message.role !== "assistant" || !once) return;
			once = false;
			return { ...message, stopReason: "error", errorMessage: "overloaded" };
		},
		length: (message) => message.role === "assistant" && { ...message, stopReason: "length" },
		odd: (message) => message.role === "assistant" && { role: "assistant", content: [{ type: "text", text: "bare" }] },
		custom: (message) => message.role === "custom" && { ...message, content: "another note" },
		system: (message) => message.role === "system" && { ...message, content: "other rules" },
		nothing: () => ({}),
	};
	pi.on("message_end", (event: any) => {
		const message = changes[what]?.(event.message);
		if (message) return { message };
		if (what === "nothing") return {};
	});
	pi.on("message_end", ({ message }: any) => { if (message.role !== "system") say("ended", message.role, text(message)); });
	pi.on("turn_end", ({ message, toolResults }: any) => say("turn", text(message), toolResults.map(text)));
	pi.on("agent_end", ({ messages }: any) => say("over", messages.filter(({ role }: any) => role !== "system").map((message: any) => `${message.role}: ${text(message)}`)));
};
