// Two messages in the queue that the prompt names, once the model is done.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	let queue: "steer" | "followUp" = "steer";
	let called = false;
	pi.on("input", ({ text }) => {
		queue = text === "follow" ? "followUp" : "steer";
	});
	pi.on("agent_end", () => {
		if (called) return;
		called = true;
		for (const content of ["late-a", "late-b"]) pi.sendMessage({ customType: "queue", content, display: true }, { deliverAs: queue });
	});
}
