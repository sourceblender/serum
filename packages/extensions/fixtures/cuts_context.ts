// Stops the run before its first request, and hears of nothing else.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	pi.on("context", (_event, ctx) => ctx.abort());
}
