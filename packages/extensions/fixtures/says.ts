// Sends a message in every way there is, and tells where each ended up.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	const say = (text: string, options?: any) => pi.sendMessage({ customType: "says", content: text, display: true }, options);
	let called = false, settled = false;
	pi.on("session_start", () => say("idle"));
	pi.on("tool_call", () => {
		if (called) return;
		called = true;
		say("follow", { deliverAs: "followUp" });
		say("quiet", { triggerTurn: false });
		say("next", { deliverAs: "nextTurn" });
		say("steer");
		say("steer2");
	});
	pi.on("agent_settled", () => {
		if (settled) return;
		settled = true;
		say("after", { triggerTurn: true });
	});
	pi.registerCommand("says", {
		handler: async () => {
			say("first", { triggerTurn: true });
			say("second", { triggerTurn: true });
			say("before", { triggerTurn: false });
		},
	});
	pi.on("session_shutdown", (_event, ctx) => {
		const all = ctx.sessionManager.getBranch().map((entry: any) => entry.type === "custom_message" ? entry.content : entry.message?.role);
		console.log(`said ${all.filter((one) => one && one !== "system").join(" ")}`);
	});
}
