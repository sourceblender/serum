// `/available` notes the models that can be used now.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	pi.registerCommand("available", { handler: async (_args, ctx) => console.error(ctx.modelRegistry.getAvailable().map(({ provider, id }) => `${provider}/${id}`).sort().join(" ")) });
}
