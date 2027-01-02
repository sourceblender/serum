// Wants to draw everything and then fails, so it may draw nothing. Also not when its API is used later.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	const mine = () => ({ render: () => ["FROM A FAILED EXTENSION"], invalidate() {} });
	const ways = [
		() => pi.registerToolRenderer(() => ({ renderCall: mine, renderResult: mine })),
		() => pi.registerMessageRenderer("card", mine),
		() => pi.registerEntryRenderer("mark", mine),
	];
	for (const way of ways) way();
	pi.registerShortcut("alt+h", { description: "Half", handler() {} });
	(globalThis as any).tryAgain = () => { const errors = ways.map((way) => { try { way(); return "it worked"; } catch (error) { return (error as Error).message; } }); throw new Error(errors.join("; ")); };
	throw new Error("halfway");
}
