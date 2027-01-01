// Ends the program: with `/bye` at once, and with `/bye-later` or the prompt "last one" when the answer is there.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	let last = false;
	pi.registerCommand("bye", { handler: async (_args, ctx) => { ctx.shutdown(); console.log(`bye ${ctx.isIdle()}`); } });
	pi.registerCommand("bye-later", { handler: async (_args, ctx) => void setTimeout(() => ctx.shutdown(), 100) });
	pi.on("input", ({ text }) => { last = text === "last one"; });
	pi.on("turn_start", (_event, ctx) => { if (last) ctx.shutdown(); });
	pi.on("turn_end", () => console.log("turn end"));
	pi.on("session_shutdown", ({ reason }) => console.log(`end ${reason}`));
}
