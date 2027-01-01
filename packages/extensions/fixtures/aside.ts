// Says something after the first reply, whatever became of it, and wants no answer.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	let said = false;
	pi.on("message_end", (event) => {
		if (said || event.message.role !== "assistant") return;
		said = true;
		pi.sendMessage({ customType: "aside", content: "an aside", display: true }, { triggerTurn: false });
	});
}
