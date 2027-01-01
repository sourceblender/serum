// A provider that talks to its models by itself. It runs in real pi and in Serum, and says what happens in lines with "@".
// What the model does is the last prompt. From one that ends with "heard" on, the handlers for requests speak up, too.
import { AssistantMessageEventStream, type AssistantMessage, calculateCost, createAssistantMessageEventStream } from "@earendil-works/pi-ai";
import { anthropicMessagesApi, openAICompletionsApi } from "@earendil-works/pi-ai/compat";
import { clampThinkingLevel } from "@earendil-works/pi-ai/models";
import { clampThinkingLevel as old } from "@mariozechner/pi-ai/models";

const say = (...words: unknown[]) => console.error("@", ...words.map((word) => (typeof word === "string" ? word : JSON.stringify(word))));
const SERVER = process.env.OWN_SERVER ?? "https://models.test";

export default function (pi: any) {
	let wasBusy = false, isHeard = false;
	pi.on("before_agent_start", ({ prompt }: any) => { isHeard ||= prompt.endsWith(" heard"); });
	const streamSimple = (model: any, context: any, options: any) => {
		const stream = createAssistantMessageEventStream();
		const out = { role: "assistant", content: [], api: model.api, provider: model.provider, model: model.id, stopReason: "stop", timestamp: Date.now(),
			usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } } } as unknown as AssistantMessage;
		const last = context.messages.at(-1), users = context.messages.filter((one: any) => one.role === "user");
		const words = users.at(-1).content, prompt = (typeof words === "string" ? words : words[0].text).split(" ")[0];
		say("asked", prompt, `${model.provider}/${model.id}`, model.api, options.apiKey, options.reasoning ?? "-", options.headers ?? {}, last.role, options.onPayload ? "seen" : "-");
		const send = (type: string, contentIndex: number, more = {}) => stream.push({ type, contentIndex, partial: out, ...more } as any);
		const text = (words: string) => {
			const at = out.content.push({ type: "text", text: "" }) - 1;
			send("text_start", at);
			for (const delta of words.match(/.{1,3}/g)!) {
				(out.content[at] as any).text += delta;
				send("text_delta", at, { delta });
			}
			send("text_end", at, { content: words });
		};
		const done = (reason = "stop") => {
			Object.assign(out.usage, { input: 100, output: 20, cacheRead: 5, totalTokens: 125 });
			calculateCost(model, out.usage);
			stream.push({ type: "done", reason, message: Object.assign(out, { stopReason: reason }) } as any);
			stream.end();
		};
		const fail = (errorMessage: string) => {
			stream.push({ type: "error", reason: "error", error: Object.assign(out, { stopReason: "error", errorMessage }) } as any);
			stream.end();
		};
		const start = () => stream.push({ type: "start", partial: out });
		const plain = () => { start(); text("hello"); done(); };
		const inner = async (api: any) => {
			const how = { ...options, apiKey: "inner", headers: { ...options.headers, "x-more": "2" } };
			for await (const event of api.streamSimple({ ...model, baseUrl: `${SERVER}/v1` }, context, how)) stream.push(event);
			stream.end();
		};
		const does: Record<string, () => unknown> = {
			plain,
			tool() {
				start();
				if (last.role !== "user") return text("fine"), done();
				out.content.push({ type: "thinking", thinking: "", thinkingSignature: "sig" });
				send("thinking_start", 0);
				(out.content[0] as any).thinking = "hmm";
				send("thinking_delta", 0, { delta: "hmm" });
				send("thinking_end", 0, { content: "hmm" });
				const toolCall = { type: "toolCall" as const, id: "c1", name: "echo", arguments: {} };
				out.content.push(toolCall);
				send("toolcall_start", 1);
				send("toolcall_delta", 1, { delta: '{"text":"x"}' });
				toolCall.arguments = { text: "x" };
				send("toolcall_end", 1, { toolCall });
				done("toolUse");
			},
			async late() { start(); await new Promise((next) => setTimeout(next, 20)); text("late"); done(); },
			early: () => fail("no credit"),
			half() { start(); text("half"); fail("broke"); },
			busy() { if (wasBusy) return plain(); wasBusy = true; fail("overloaded_error"); },
			result() { start(); text("half"); (stream as any).end(out); },
			twice() { start(); text("a"); done(); done(); },
			quiet: () => done(),
			// The next three only run in Serum: pi waits for ever for the first, and shows the third's second start.
			open() { start(); text("half"); stream.end(); },
			async waits() {
				start();
				text("hel");
				while (!options.signal.aborted) await new Promise((next) => setTimeout(next, 2));
				stream.push({ type: "error", reason: "aborted", error: Object.assign(out, { stopReason: "aborted", errorMessage: "stopped by me" }) } as any);
			},
			again() { send("text_start", 7); start(); start(); send("text_delta", 7, { delta: "lost" }); send("text_end", -1, { content: "lost" }); text("kept"); done(); },
			async hooks() {
				say("payload", await options.onPayload({ a: 1 }, model));
				await options.onResponse({ status: 201, headers: { x: "y" } }, model);
				options.onProviderStreamEvent({ type: "mine" }, model);
				plain();
			},
			completions: () => inner(openAICompletionsApi()),
			anthropic: () => inner(anthropicMessagesApi()),
		};
		if (prompt === "nothing") return undefined as any;
		if (prompt === "throws") throw new Error("boom");
		if (prompt === "rejects") return Promise.reject(new Error("later boom"));
		// The prompt for a summary is none of them.
		(does[prompt] ?? plain)();
		return stream;
	};
	const models = [{ id: "m", name: "M", reasoning: true, input: ["text"], cost: { input: 1, output: 2, cacheRead: 0, cacheWrite: 0 }, contextWindow: 10000, maxTokens: 500 }];
	pi.registerProvider("mine", { name: "Mine", baseUrl: "https://mine.test/v1", apiKey: "own", api: "my-own-api", headers: { "x-mine": "1" }, models, streamSimple });
	pi.registerTool({ name: "echo", label: "Echo", description: "Echo", parameters: { type: "object", properties: { text: { type: "string" } } },
		execute: async (_id: string, { text }: any) => ({ content: [{ type: "text", text: `echoed ${text}` }], details: {} }) });

	const brief = ({ content, stopReason, errorMessage, usage, api }: any) => [content.map((one: any) => one.text ?? one.thinking ?? one.arguments), stopReason, errorMessage ?? "-", usage.totalTokens, usage.cost.total, api];
	pi.on("message_end", ({ message }: any) => { if (message.role === "assistant") say("end", ...brief(message)); });
	pi.on("before_provider_headers", ({ headers }: any) => { if (isHeard) { say("headers", headers); headers["x-late"] = "3"; } });
	pi.on("before_provider_request", ({ payload }: any) => { if (isHeard) { say("request", Object.keys(payload).includes("messages") || payload); return { ...payload, b: 2 }; } });
	pi.on("after_provider_response", ({ status, headers }: any) => { if (isHeard) say("response", status, headers.x ?? "-"); });
	pi.on("provider_stream_event", ({ data, provider, api, model }: any) => { if (isHeard) say("data", data.type ?? Object.keys(data)[0], provider, api, model); });
	pi.registerCommand("hand", { async handler(_args: string, ctx: any) {
		const model = { ...ctx.modelRegistry.find("mine", "m"), baseUrl: `${SERVER}/v1` }, context = { messages: [{ role: "user" as const, content: "q", timestamp: 1 }] };
		const ask = async (more: any) => say("by hand", ...brief(await openAICompletionsApi().streamSimple(model, context, { apiKey: "k9", ...more }).result()));
		await ask({ onPayload() { throw new Error("not this"); } });
		await ask({ onResponse() { throw new Error("not that"); } });
		await ask({ maxTokens: 7, onPayload: (payload: any, { api }: any) => say("payload", payload.max_completion_tokens ?? payload.max_tokens, api) });
	} });
	pi.registerCommand("sum", { handler: (_args: string, ctx: any) => new Promise<void>((next) => ctx.compact({
		onComplete: ({ summary }: any) => { say("sum", summary); next(); }, onError: ({ message }: any) => { say("no sum", message); next(); } })) });
	pi.registerCommand("ask", { async handler(_args: string, ctx: any) {
		const model = ctx.modelRegistry.find("mine", "m"), messages = [{ role: "user", content: "plain", timestamp: 1 }];
		const stream = ctx.modelRegistry.streamSimple(model, { messages }, { reasoning: "low" }), types: string[] = [];
		for await (const { type } of stream) types.push(type);
		say("got", types, ...brief(await stream.result()));
		say("clamped", clampThinkingLevel(model, "max"), old === clampThinkingLevel, new AssistantMessageEventStream() instanceof AssistantMessageEventStream);
	} });
}
