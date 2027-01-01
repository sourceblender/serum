// For each prompt two messages in the queue that it names, once the model is done. And one while a tool runs.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	let queue: "steer" | "followUp" = "steer";
	let called = false;
	pi.on("input", ({ text }) => {
		queue = text === "follow" ? "followUp" : "steer";
		called = false;
	});
	pi.on("tool_call", () => pi.sendMessage({ customType: "queue", content: "meanwhile", display: true }, { deliverAs: "steer" }));
	pi.on("agent_end", () => {
		if (called) return;
		called = true;
		for (const content of ["late-a", "late-b"]) pi.sendMessage({ customType: "queue", content, display: true }, { deliverAs: queue });
	});
}
