// A command that asks the model twice.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	pi.registerCommand("several", {
		description: "Ask twice",
		handler: async () => {
			pi.sendUserMessage("one");
			pi.sendUserMessage("two", { deliverAs: "followUp" });
		},
	});
}
