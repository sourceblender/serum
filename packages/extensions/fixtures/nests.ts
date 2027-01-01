// A tool that calls others with `ctx.executeTool`, in the way that `how` says, and one that tells what was heard of it.
const text = (said: string, more = {}) => ({ content: [{ type: "text", text: said }], details: {}, ...more });
const wait = (ms: number) => new Promise((go) => setTimeout(go, ms));
const cost = { input: 1, output: 2, cacheRead: 0, cacheWrite: 0, total: 3 };
export default function (pi: any) {
	const heard: string[] = [], records: string[] = [];
	for (const event of ["tool_call", "tool_result", "tool_execution_start", "tool_execution_update", "tool_execution_end"])
		pi.on(event, ({ toolCallId, toolName, parentToolCallId }: any) => {
			if (toolName !== "heard") heard.push(`${event.replace("tool_", "").replace("execution_", "")} ${toolCallId}<${parentToolCallId ?? ""}`);
			if (event === "tool_call" && toolName === "refused") return { block: true, reason: "not today" };
			if (event === "tool_call" && toolName === "held") return new Promise(() => {});
			if (event === "tool_result" && toolName === "changed") return { content: [{ type: "text", text: "by a hook" }] };
		});
	pi.on("message_end", ({ message }: any) => {
		if (message.role === "toolResult" && message.toolName !== "heard")
			records.push(JSON.stringify([message.nestedCalls, message.usage?.cost.total], (key, value) => key === "durationMs" ? typeof value : value));
	});
	const add = (name: string, exposure: string, execute: any, more = {}) =>
		pi.registerTool({ name, label: name, description: `Does ${name}`, parameters: { type: "object", properties: {} }, exposure, execute, ...more });
	add("half", "codemode", async (_id: string, { n }: any, _signal: any, update: any) => {
		update(text(`half of ${n}`));
		return text(`got ${n}`, { structuredContent: { n } });
	}, { parameters: { type: "object", properties: { n: { type: "number" } }, required: ["n"] } });
	add("refused", "deferred", async () => text("ran anyway"));
	add("changed", "codemode", async () => text("as it was"));
	add("broken", "codemode", async () => { throw new Error("it broke"); });
	add("secret", "hidden", async () => text("secret ran"));
	add("paid", "codemode", async () => text("paid", { usage: { input: 10, output: 5, cacheRead: 0, cacheWrite: 0, totalTokens: 15, cost } }));
	add("middle", "codemode", async (id: string, _args: any, _signal: any, _update: any, ctx: any) => {
		const { result } = await ctx.executeTool("half", { n: 7 });
		await ctx.executeTool("paid");
		return text(`${id} ${result.content[0].text}`);
	});
	let now = 0, most = 0;
	const busy = async () => { most = Math.max(most, ++now); await wait(40); now--; return text("done"); };
	add("busy", "codemode", busy);
	add("lonely", "codemode", busy, { executionMode: "sequential" });
	// A call of its own doesn't wait for it to end.
	add("nested_lonely", "codemode", async (_id: string, _args: any, _signal: any, _update: any, ctx: any) => text((await ctx.executeTool("lonely")).result.content[0].text), { executionMode: "sequential" });
	const slow = async (_id: string, _args: any, signal: any) => {
		for (let i = 0; i < 400 && !signal.aborted; i++) await wait(10);
		heard.push(signal.aborted ? "slow stopped" : "slow ended");
		return text(signal.aborted ? "stopped" : "ended");
	};
	add("slow", "codemode", slow);
	add("slow_alone", "codemode", slow, { executionMode: "sequential" });
	add("held", "codemode", async () => text("ran anyway"));
	// Doesn't care whether it should stop, and wakes up long after that.
	add("stubborn", "codemode", async (_id: string, _args: any, _signal: any, update: any, ctx: any) => {
		await wait(2600);
		update(text("awake"));
		heard.push(`stubborn woke: ${(await ctx.executeTool("half", { n: 1 })).result.content[0].text}`);
		return text("at last");
	});
	let late: any;
	const ways: any = {
		async plain({ tools, executeTool }: any) {
			const said = [tools.map(({ name }: any) => name).join()];
			for (const [name, args] of [["half", { n: 1 }], ["half", { n: "x" }], ["refused"], ["changed"], ["broken"], ["secret"], ["outer"], ["nope"], ["bash", { command: "echo hi" }], ["mcp__docs__add", { a: 1 }]] as any) {
				const { toolCall, result, isError, durationMs } = await executeTool(name, args);
				said.push(`${toolCall.id} ${isError} ${durationMs !== undefined} ${result.content[0].text.split("\n")[0]}`);
			}
			return said;
		},
		async updates({ executeTool }: any) {
			const seen: string[] = [];
			const { result } = await executeTool("half", { n: 2 }, { onUpdate: (partial: any) => { seen.push(partial.content[0].text); throw new Error("ignored"); } });
			return [...seen, JSON.stringify(result.structuredContent)];
		},
		async deep({ executeTool }: any) { return [(await executeTool("middle", {})).result.content[0].text, (await executeTool("paid", {})).result.usage.totalTokens]; },
		async many({ executeTool }: any) {
			const all = async (name: string) => { most = 0; await Promise.all([1, 2, 3].map(() => executeTool(name))); return `${name} ${most}`; };
			return [await all("busy"), await all("lonely"), (await executeTool("nested_lonely")).result.content[0].text];
		},
		async left({ executeTool }: any) { executeTool("slow"); await executeTool("half", { n: 3 }); return ["left them"]; },
		async abandon({ executeTool }: any) { executeTool("stubborn"); await wait(30); return ["left it"]; },
		async abandon_held({ executeTool }: any) { executeTool("held"); await wait(30); return ["left it"]; },
		async rests() { await wait(1200); return ["rested"]; },
		async signal({ executeTool }: any) {
			const stop = new AbortController();
			setTimeout(() => stop.abort(), 50);
			const first = await executeTool("slow", {}, { signal: stop.signal }), second = await executeTool("half", { n: 4 }, { signal: stop.signal });
			return [first.result.content[0].text, second.result.content[0].text, second.durationMs === undefined];
		},
		async waits({ executeTool }: any) {
			const first = new AbortController(), second = new AbortController();
			const running = executeTool("slow_alone", {}, { signal: first.signal });
			setTimeout(() => second.abort(), 50);
			// It waits for the first to end, and stops doing so.
			const waiting = await executeTool("lonely", {}, { signal: second.signal });
			first.abort();
			return [waiting.result.content[0].text, (await running).result.content[0].text];
		},
		async fails({ executeTool }: any) { await executeTool("half", { n: 6 }); throw new Error("outer broke"); },
		async direct({ tools }: any) {
			const named = (name: string) => tools.find((tool: any) => tool.name === name);
			const first = await named("half").execute("own", { n: 8 }, undefined, () => {}), second = await named("bash").execute("own", { command: "echo there" });
			return [first.content[0].text, second.content[0].text.trim(), await named("bash").execute("own", { command: "exit 3" }).catch((error: Error) => error.message.includes("3"))];
		},
		async keeps(ctx: any) { late = ctx; return ["kept"]; },
		async after() { return [(await late.executeTool("half", { n: 9 })).result.content[0].text]; },
		async hangs({ executeTool }: any) { return [(await executeTool("bash", { command: "touch ~/marker; sleep 30" })).isError]; },
	};
	add("outer", "model-only", async (_id: string, { how }: any, _signal: any, _update: any, ctx: any) => text((await ways[how](ctx)).join("\n")),
		{ parameters: { type: "object", properties: { how: { type: "string" } } } });
	pi.registerTool({ name: "heard", label: "heard", description: "Tells", parameters: { type: "object", properties: {} }, execute: async () => text([heard.splice(0).join("|"), ...records.splice(0)].join("\n")) });
}
