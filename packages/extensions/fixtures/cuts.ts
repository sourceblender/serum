// Stops the run at the event of a request that the prompt names.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	let stop = "";
	pi.on("input", ({ text }) => { stop = text; });
	for (const name of ["before_provider_headers", "before_provider_request", "after_provider_response"])
		pi.on(name as any, (_event: any, ctx: any) => { if (stop === name) ctx.abort(); });
	pi.on("message_end", ({ message }) => { if (message.role === "assistant") console.log(`reply ${message.stopReason}`); });
}
