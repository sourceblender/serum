// Two messages in each queue while the first tool runs.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	const say = (content: string, deliverAs: "steer" | "followUp") => pi.sendMessage({ customType: "queue", content, display: true }, { deliverAs });
	let called = false;
	pi.on("tool_call", () => {
		if (called) return;
		called = true;
		for (const text of ["steer-a", "steer-b"]) say(text, "steer");
		for (const text of ["follow-a", "follow-b"]) say(text, "followUp");
	});
}
