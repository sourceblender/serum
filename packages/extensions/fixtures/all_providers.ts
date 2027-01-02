// Pi's built-in providers, as an extension gets them. It runs in real pi and in Serum, whose server turns everything down with
// "no, thanks". `/providers` says in lines with "@" what each provider is, which keys it finds, and what it asks.
import { builtinModels, builtinProviders, getBuiltinModel, getBuiltinProviders, radiusProvider } from "@earendil-works/pi-ai/providers/all";

const SERVER = process.env.DIRECT_SERVER ?? "https://models.test";
const say = (name: string, got: unknown) => console.error("@", JSON.stringify([name, got]));
const KEYS = ["AWS_BEARER_TOKEN_BEDROCK", "AWS_PROFILE", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_CONTAINER_CREDENTIALS_RELATIVE_URI", "AWS_WEB_IDENTITY_TOKEN_FILE",
	"ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_OAUTH_TOKEN", "ANTHROPIC_API_KEY", "CLOUDFLARE_API_KEY", "CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_GATEWAY_ID", "GOOGLE_CLOUD_API_KEY",
	"GOOGLE_CLOUD_PROJECT", "GOOGLE_CLOUD_LOCATION", "GOOGLE_APPLICATION_CREDENTIALS", "QWEN_TOKEN_PLAN_API_KEY", "ANTHROPIC_FEDERATION_RULE_ID", "ANTHROPIC_ORGANIZATION_ID", "ANTHROPIC_IDENTITY_TOKEN_FILE"];
const SETS = [[], ...KEYS.map((name) => [name]), ["AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY"], ["CLOUDFLARE_API_KEY", "CLOUDFLARE_ACCOUNT_ID"], ["CLOUDFLARE_API_KEY", "CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_GATEWAY_ID"],
	["GOOGLE_CLOUD_PROJECT", "GOOGLE_CLOUD_LOCATION"], ["GOOGLE_APPLICATION_CREDENTIALS", "GOOGLE_CLOUD_PROJECT", "GOOGLE_CLOUD_LOCATION"],
	["ANTHROPIC_FEDERATION_RULE_ID", "ANTHROPIC_ORGANIZATION_ID", "ANTHROPIC_IDENTITY_TOKEN_FILE"], ["ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_API_KEY"]];

export default function (pi: any) {
	pi.registerCommand("providers", { async handler() {
		const all = builtinProviders() as any[], signal = new AbortController().signal;
		say("ids", getBuiltinProviders().sort());
		for (const one of all) say(one.id, [one.name, one.baseUrl ?? null, one.chatApis ?? null, one.imageApis ?? null, one.classifierApis ?? null, one.auth.apiKey?.name ?? null, one.auth.oauth?.name ?? null, one.auth.oauth?.loginLabel ?? null, !!one.auth.oauth?.isSubscription, !!one.refreshModels]);
		// Which key each finds where, and what a saved one becomes.
		for (const one of all) {
			if (!one.auth.apiKey) continue;
			const found: unknown[] = [];
			for (const names of SETS) {
				const ctx = { env: async (name: string) => names.includes(name) ? `v-${name}` : undefined, fileExists: async (path: string) => path.startsWith("v-") };
				const got = await one.auth.apiKey.resolve({ ctx, signal });
				if (got) found.push([names.join(), got.source ?? null, got.auth, got.env ?? null]);
			}
			const asked: string[] = [], ctx = { env: async (name: string) => { asked.push(name); return undefined; }, fileExists: async () => false };
			await one.auth.apiKey.resolve({ ctx, signal });
			say(`${one.id} keys`, [asked, found, await one.auth.apiKey.resolve({ ctx, signal, credential: { type: "api_key", key: "saved", env: { CLOUDFLARE_ACCOUNT_ID: "a" } } }) ?? null]);
		}
		// What they ask. Each model is made here, since the two programs don't have the same list of them.
		for (const one of all) for (const api of one.chatApis ?? []) for (const how of ["stream", "streamSimple"]) {
			if (["bedrock-converse-stream", "openai-codex-responses"].includes(api)) continue;
			const path = one.id.startsWith("cloudflare") ? "/{CLOUDFLARE_ACCOUNT_ID}/{CLOUDFLARE_GATEWAY_ID}" : "";
			const model = { id: "m", name: "M", api, provider: one.id, baseUrl: `${SERVER}/${one.id}${path}`, reasoning: false, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1000, maxTokens: 100 };
			if (one.id === "github-copilot") continue;
			const env = { CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_GATEWAY_ID: "gate", AZURE_OPENAI_BASE_URL: `${SERVER}/azure-own`, AZURE_OPENAI_DEPLOYMENT_NAME_MAP: "m=deployed", GOOGLE_CLOUD_PROJECT: "proj", GOOGLE_CLOUD_LOCATION: "place" };
			const message = await one[how](model, { messages: [{ role: "user", content: "hi", timestamp: 1 }] }, { apiKey: "k", sessionId: "s1", env }).result();
			say(`${one.id} ${api} ${how}`, [message.stopReason, message.errorMessage.includes("no, thanks") ? "sent" : message.errorMessage]);
		}
		// Pictures and decisions, with a key that comes along.
		for (const one of all) for (const [type, apis, how] of [["image", one.imageApis, "generateImages"], ["classifier", one.classifierApis, "classify"]]) for (const api of apis ?? []) {
			const path = one.id.startsWith("cloudflare") ? "/{CLOUDFLARE_ACCOUNT_ID}" : "";
			const model = { type, id: "m", name: "M", api, provider: one.id, baseUrl: `${SERVER}/${one.id}${path}`, input: ["text"], output: ["image"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 1000, maxTokens: 100 };
			const context = type === "image" ? { input: [{ type: "text", text: "a cat" }] } : { state: { text: "hi" }, questions: { q: { type: "boolean", instructions: "Is it?", criteria: { true: "yes", false: "no" } } } };
			const result = await one[how](model, context, { apiKey: "k", env: { CLOUDFLARE_ACCOUNT_ID: "acc" } });
			say(`${one.id} ${api}`, [result.stopReason, result.errorMessage.includes("no, thanks") ? "sent" : result.errorMessage]);
		}
		// All of them in one place, with keys from the environment.
		const models = builtinModels() as any;
		process.env.GROQ_API_KEY = "from-env";
		const groq = models.getProvider("groq").getModels()[0];
		const answer = await models.completeSimple({ ...groq, id: "m", baseUrl: `${SERVER}/all` }, { messages: [{ role: "user", content: "hi", timestamp: 1 }] });
		say("all of them", [models.getProviders().length, answer.stopReason, answer.errorMessage.includes("no, thanks") ? "sent" : answer.errorMessage]);
		say("one model", [(getBuiltinModel as any)("groq", groq.id).id === groq.id, (getBuiltinModel as any)("groq", "nope") ?? null, (getBuiltinModel as any)("nope", "m") ?? null]);
		const own = radiusProvider({ id: "gate", name: "Gate", gateway: "https://gate.test" });
		say("an own gateway", [own.id, own.name, own.getModels().length]);
	} });
}
