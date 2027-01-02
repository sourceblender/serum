// Requests that an extension makes by itself, through what it imports. It runs in real pi and in Serum, whose server turns
// everything down with "no, thanks". `/direct` with the providers and the names of their keys says in lines with "@" which requests went out, and what was thrown.
import * as ai from "@earendil-works/pi-ai/compat";

const all = ai as any;
const SERVER = process.env.DIRECT_SERVER ?? "https://models.test";
const COMPLETIONS = "openai-completions", RESPONSES = "openai-responses", CLAUDE = "anthropic-messages";
const makers: Record<string, string> = {
	[COMPLETIONS]: "openAICompletionsApi", [RESPONSES]: "openAIResponsesApi", [CLAUDE]: "anthropicMessagesApi",
	"azure-openai-responses": "azureOpenAIResponsesApi", "google-generative-ai": "googleGenerativeAIApi", "mistral-conversations": "mistralConversationsApi",
};
const say = (name: string, got: unknown) => console.error("@", JSON.stringify([name, got]));
const model = (api: string, more = {}) => ({ id: "m", name: "M", api, provider: "other", baseUrl: SERVER, reasoning: false, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1000, maxTokens: 100, ...more });
const asked = () => ({ messages: [{ role: "user", content: "hi", timestamp: 1 }] });
const tried = (name: string, make: () => unknown) => {
	try { say(name, make()); } catch (error: any) { say(name, { threw: error.message }); }
};
const sent = async (name: string, make: () => any) => {
	let stream: any;
	try { stream = make(); } catch (error: any) { return say(name, { threw: error.message }); }
	const kinds: string[] = [];
	for await (const event of stream) kinds.push(event.type);
	const { stopReason, errorMessage } = await stream.result();
	say(name, [kinds.join(), stopReason, errorMessage.includes("no, thanks") ? "sent" : errorMessage]);
};

export default function (pi: any) {
	tried("before", () => all.getApiProvider("nope") ?? null);
	pi.registerCommand("direct", { async handler(given: string) {
		// Keys of whoever runs this stay out of it.
		const { ids, names } = JSON.parse(given);
		for (const name of Object.keys(process.env)) if (names.includes(name) || /^(AWS|GOOGLE|GCLOUD|ANTHROPIC)_/.test(name)) delete process.env[name];
		for (const [api, maker] of Object.entries(makers)) for (const how of ["stream", "streamSimple"]) await sent(`no key: ${api} ${how}`, () => all[maker]()[how](model(api), asked(), {}));
		const completions = all.openAICompletionsApi();
		await sent("a header instead", () => completions.streamSimple(model(COMPLETIONS), asked(), { headers: { Authorization: "Bearer header" } }));
		await sent("a header of the model", () => completions.streamSimple(model(COMPLETIONS, { headers: { Authorization: "Bearer header" } }), asked(), {}));
		await sent("a blank header", () => completions.streamSimple(model(COMPLETIONS), asked(), { headers: { authorization: " " } }));

		await sent("nobody's key", () => all.streamSimple(model(RESPONSES, { provider: "openai" }), asked()));
		process.env.OPENAI_API_KEY = "from-env";
		for (const api of [COMPLETIONS, RESPONSES]) for (const how of ["stream", "streamSimple"]) await sent(`key from the environment: ${api} ${how}`, () => all[how](model(api, { provider: "openai" }), asked()));
		await sent("a blank key", () => all.streamSimple(model(COMPLETIONS, { provider: "openai" }), asked(), { apiKey: "  " }));
		await sent("an own key", () => all.streamSimple(model(COMPLETIONS, { provider: "openai" }), asked(), { apiKey: "own" }));
		await sent("another provider", () => all.streamSimple(model(COMPLETIONS, { provider: "groq" }), asked()));
		await sent("an own environment", () => all.streamSimple(model(COMPLETIONS, { provider: "groq" }), asked(), { env: { GROQ_API_KEY: "scoped" } }));
		await sent("an own environment first", () => all.stream(model(COMPLETIONS, { provider: "openai" }), asked(), { env: { OPENAI_API_KEY: "scoped" } }));
		await sent("not for the API itself", () => completions.streamSimple(model(COMPLETIONS, { provider: "openai" }), asked(), {}));

		const mapped = { thinkingLevelMap: { xhigh: "xhigh", max: "most" } }, thinks = { reasoning: true };
		for (const api of [COMPLETIONS, RESPONSES]) for (const level of ["low", "xhigh", "max"]) for (const more of [thinks, { ...thinks, ...mapped }]) {
			await sent(`${level}${"thinkingLevelMap" in more ? ", mapped" : ""}: ${api} simple`, () => all.streamSimple(model(api, more), asked(), { apiKey: "k", reasoning: level }));
			await sent(`${level}${"thinkingLevelMap" in more ? ", mapped" : ""}: ${api}`, () => all.stream(model(api, more), asked(), { apiKey: "k", reasoningEffort: level }));
		}
		for (const level of ["low", "xhigh", "max"]) await sent(`${level}: ${CLAUDE} simple`, () => all.streamSimple(model(CLAUDE, { ...thinks, maxTokens: 9000, contextWindow: 90000 }), asked(), { apiKey: "k", reasoning: level }));
		const without = { ...thinks, thinkingLevelMap: { xhigh: null, high: "hard" } };
		await sent("left out of the map", () => all.stream(model(COMPLETIONS, without), asked(), { apiKey: "k", reasoningEffort: "xhigh" }));
		await sent("left out of the map, simple", () => all.streamSimple(model(COMPLETIONS, without), asked(), { apiKey: "k", reasoning: "xhigh" }));
		await sent("one that doesn't think", () => all.stream(model(RESPONSES), asked(), { apiKey: "k", reasoningEffort: "xhigh" }));
		for (const thinkingFormat of ["deepseek", "openrouter", "zai", "together"]) await sent(`max: ${thinkingFormat}`, () => all.stream(model(COMPLETIONS, { ...thinks, compat: { thinkingFormat, supportsReasoningEffort: true } }), asked(), { apiKey: "k", reasoningEffort: "max" }));

		await sent("an API nobody speaks", () => all.streamSimple(model("nope"), asked(), { apiKey: "k" }));
		for (const how of ["complete", "completeSimple"]) await all[how](model("nope"), asked()).catch((error: any) => say(how, { rejected: error.message }));
		const heard: unknown[] = [];
		const mine = (how: string) => (model: any, context: any, options: any) => {
			heard.push([how, Object.keys(context), context.messages.map(({ role }: any) => role), options ?? null]);
			return completions[how]({ ...model, api: COMPLETIONS }, context, { ...options, apiKey: "inner" });
		};
		const own = (api: string) => ({ api, stream: mine("stream"), streamSimple: mine("streamSimple") });
		all.registerApiProvider(own("mine-api"), "me");
		await sent("an own API", () => all.streamSimple(model("mine-api"), { systemPrompt: "be", ...asked() }, { maxTokens: 3 }));
		await sent("an own API, in full", () => all.stream(model("mine-api", { provider: "openai" }), asked()));
		tried("another API", () => all.getApiProvider("mine-api").stream(model(COMPLETIONS), asked()));
		all.registerApiProvider(own(COMPLETIONS), "me");
		await sent("instead of a built-in one", () => all.streamSimple(model(COMPLETIONS), asked(), { apiKey: "k" }));
		say("heard", heard);
		const there = () => ["mine-api", COMPLETIONS, RESPONSES].map((api) => [typeof all.getApiProvider(api)?.stream, all.getApiProviders().some((one: any) => one.api === api)]);
		say("there", there());
		all.unregisterApiProviders("me");
		say("taken back", there());
		all.registerApiProvider(own("mine-api"));
		all.registerBuiltInApiProviders();
		say("built-in ones again", there());
		all.resetApiProviders();
		say("reset", there());

		delete process.env.OPENAI_API_KEY;
		for (const env of [{}, Object.fromEntries(names.map((name: string) => [name, `its ${name}`]))]) for (const id of ids) tried(`${Object.keys(env).length > 0 ? "all keys" : "no keys"}: ${id}`, () => [all.findEnvKeys(id, env) ?? null, all.getEnvApiKey(id, env) ?? null]);
		const google = { GOOGLE_APPLICATION_CREDENTIALS: "/dev/null", GOOGLE_CLOUD_PROJECT: "p", GOOGLE_CLOUD_LOCATION: "l" };
		const around = [
			{ ANTHROPIC_AUTH_TOKEN: "t" }, { AWS_PROFILE: "p" }, { AWS_ACCESS_KEY_ID: "a" }, { AWS_ACCESS_KEY_ID: "a", AWS_SECRET_ACCESS_KEY: "s" }, { AWS_BEARER_TOKEN_BEDROCK: "b" }, { AWS_WEB_IDENTITY_TOKEN_FILE: "f" },
			{ AWS_CONTAINER_CREDENTIALS_FULL_URI: "u" }, { AWS_CONTAINER_CREDENTIALS_RELATIVE_URI: "u" }, google, { ...google, GOOGLE_CLOUD_PROJECT: "", GCLOUD_PROJECT: "p" }, { ...google, GOOGLE_CLOUD_PROJECT: "" }, { ...google, GOOGLE_CLOUD_LOCATION: "" },
			{ ...google, GOOGLE_APPLICATION_CREDENTIALS: "/nowhere/key.json" },
		];
		for (const env of around) tried(`around: ${Object.entries(env).map((entry) => entry.join("=")).join(" ")}`, () => ["anthropic", "amazon-bedrock", "google-vertex"].map((id) => all.getEnvApiKey(id, env) ?? null));
	} });
}
