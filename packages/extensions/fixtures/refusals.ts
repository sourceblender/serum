// Marks the results of some commands as failed, as a gate that looks at output would.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	pi.on("tool_result", (event) => {
		const command = String(event.input.command ?? "");
		if (command === "echo refused") return { content: [{ type: "text", text: "Denied" }], isError: true };
		if (command === "echo marked") return { isError: true };
		if (command === "echo both") return { isError: true, structuredContent: { ok: false } };
	});
}
