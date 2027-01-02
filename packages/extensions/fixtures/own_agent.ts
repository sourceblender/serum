// What extensions can do with pi's package for agents, the rest of its package for models, and the parts of TypeBox that check
// values. The lines while it loads are the same in real pi, which `pi_own_agent.txt` has. `/agent` runs one with the chat's model.
import { Agent, agentLoop } from "@earendil-works/pi-agent-core";
import { fauxProvider, fauxAssistantMessage, fauxText, fauxToolCall, createModels, EventStream, uuidv7, validateToolArguments, registerFauxProvider, complete, streamSimple, generateImages, registerImagesApiProvider, getImagesApiProvider, getClassifierApiProvider, lazyStream, AssistantMessageEventStream } from "@earendil-works/pi-ai";
import { createProvider as again, calculateCost } from "@earendil-works/pi-ai/models";
import { Type } from "typebox";
import { Value } from "typebox/value";
import { Compile } from "typebox/compile";
const say = (...args: any[]) => console.error("@", ...args.map((one) => typeof one === "string" ? one : JSON.stringify(one)));
const plain = (message: any) => ({ role: message.role, content: message.content, stop: message.stopReason, error: message.errorMessage });
const word = (message: any) => [message.role, message.stopReason, message.errorMessage];
export default async function (pi: any) {
	pi.registerCommand("agent", { async handler(_args: string, ctx: any) {
		const ways: Record<string, object> = {
			"its own key": { streamFn: (model: any, context: any, options: any) => streamSimple(model, context, { ...options, apiKey: "mine" }) },
			"a key when asked": { getApiKey: () => "asked" },
			"the chat's key": { streamFn: (model: any, context: any, { signal }: any) => ctx.modelRegistry.streamSimple(model, context, { signal }) },
			"no key": {},
			"another name": { getApiKey: () => "k", identity: { client: "somebody" } },
		};
		for (const [way, more] of Object.entries(ways)) {
			const given: string[] = [];
			const tools = [{ name: "look", label: "Look", description: "looks", parameters: Type.Object({ at: Type.String() }), execute: async (_id: string, { at }: any) => { given.push(at); return { content: [{ type: "text", text: `at ${at}` }], details: {} }; } }];
			const agent = new Agent({ initialState: { systemPrompt: "You look.", model: ctx.model, tools } as any, ...more });
			await agent.prompt("look");
			console.error(`${way}: ${JSON.stringify([given, agent.state.messages.map(word)])}`);
		}
		const stopped = new Agent({ initialState: { model: ctx.model } as any, getApiKey: () => "k" }), going = stopped.prompt("again");
		stopped.abort();
		await going;
		console.error(`stopped: ${stopped.state.messages.at(-1)!.stopReason}`);
	} });
	const faux = registerFauxProvider({ tokensPerSecond: undefined } as any);
	faux.setResponses([fauxAssistantMessage([fauxText("let me see"), fauxToolCall("add", { a: 2, b: 3 }, { id: "c1" })], { stopReason: "toolUse" }), fauxAssistantMessage("it is 5"), fauxAssistantMessage("second")]);
	const agent = new Agent({ initialState: { systemPrompt: "You add.", model: faux.getModel(), tools: [{ name: "add", label: "Add", description: "adds", parameters: Type.Object({ a: Type.Number(), b: Type.Number() }), execute: async (_id: string, { a, b }: any, _signal: any, update: any) => { update({ content: [{ type: "text", text: "half" }], details: {} }); return { content: [{ type: "text", text: String(a + b) }], details: { sum: a + b } }; } }] } as any });
	const seen: string[] = [];
	agent.subscribe((event: any) => { seen.push(event.type + (event.toolName ? ":" + event.toolName : "")); });
	try { await agent.prompt("2+3?"); } catch (error: any) { say("prompt threw", error.message); }
	say("events", [...new Set(seen)]);
	say("messages", agent.state.messages.map(plain));
	say("stream", typeof agentLoop, new EventStream(() => true, () => 1) instanceof EventStream);
	say("complete", plain(await complete(faux.getModel(), { messages: [{ role: "user", content: "x", timestamp: 0 }] } as any)));
	faux.unregister();
	try { await complete(faux.getModel(), { messages: [] } as any); } catch (error: any) { say("gone", error.message.replace(/faux[-:\w]*/g, "FAUX")); }
	const schema = Type.Object({ n: Type.Integer({ minimum: 1 }), s: Type.Optional(Type.String()) });
	say("value", Value.Check(schema, { n: 1 }), Value.Check(schema, { n: 0 }), Value.Create(schema), [...Value.Errors(schema, { n: "x" })].length, Value.Convert(schema, { n: "4" }), Value.Clean(schema, { n: 1, more: 2 }), Value.Diff({ a: 1 }, { a: 2 }));
	const quick = Compile(schema);
	say("compile", quick.Check({ n: 3 }), quick.Check({ n: 1.5 }), [...quick.Errors({ n: 0 })].map((one: any) => one.message));
	for (const args of [{ n: "3" }, { n: 0 }, {}]) { try { say("arguments", validateToolArguments({ name: "t", description: "", parameters: schema } as any, { type: "toolCall", id: "1", name: "t", arguments: args } as any)); } catch (error: any) { say("arguments", error.message); } }
	say("images", ["openrouter-images", "pi-image", "none"].map((api) => typeof getImagesApiProvider(api as any)?.generateImages), typeof getClassifierApiProvider("typesafe-system-one" as any)?.classify);
	registerImagesApiProvider({ api: "mine", generateImages: async (model: any, context: any) => ({ drawn: [model.id, context] }) } as any);
	say("drawn", await generateImages({ api: "mine", id: "m" } as any, { input: [] } as any));
	try { await generateImages({ api: "none" } as any, {} as any); } catch (error: any) { say("drawn", error.message); }
	const lazy = lazyStream(faux.getModel(), async () => { throw new Error("not today"); });
	say("lazy", lazy instanceof AssistantMessageEventStream, plain(await lazy.result()));
	say("uuid", /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab]/.test(uuidv7()), uuidv7() !== uuidv7());
	const models = createModels(), one = fauxProvider({ provider: "mine" } as any);
	one.setResponses([fauxAssistantMessage("from a collection")]);
	models.setProvider(one.provider);
	say("models", models.getModels("mine").length, typeof again, typeof calculateCost, plain(await models.completeSimple(one.getModel(), { messages: [{ role: "user", content: "x", timestamp: 0 }] } as any)));
}
