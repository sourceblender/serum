// Looks up the keys of whole providers and of single models.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	pi.on("session_start", async (_event, ctx) => {
		const all = ctx.modelRegistry, tell = (name: string, value: unknown) => console.error(`${name}: ${JSON.stringify(value)}`);
		for (const provider of ["only", "both", "none"]) {
			const auth = await all.getProviderAuth(provider).catch(() => undefined);
			tell(provider, [auth?.auth, await all.getApiKeyForProvider(provider), all.getProviderAuthStatus(provider).configured]);
		}
		const models = [["classifier", "only", "alone"], ["classifier", "only", "second"], ["classifier", "both", "judge"], ["classifier", "both", "same"], ["chat", "both", "eye"], ["chat", "both", "same"]] as const;
		for (const [type, provider, id] of models) {
			const model: any = all.findOfType(type, provider, id), { ok, apiKey, headers, baseUrl } = await all.getApiKeyAndHeaders(model) as any;
			tell(`${type} ${provider}/${id}`, [ok, apiKey, headers, (baseUrl ?? model.baseUrl) === model.baseUrl]);
		}
		tell("none/shut", (await all.getApiKeyAndHeaders(all.findOfType("classifier", "none", "shut") as any)).ok);
	});
}
