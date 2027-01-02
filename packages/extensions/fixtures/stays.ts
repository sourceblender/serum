// Keeps every conversation open, and says what it was asked.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	pi.on("session_before_switch", ({ reason, targetSessionFile }) => {
		console.error(`@ switch ${reason} ${targetSessionFile ? "to a file" : "-"}`);
		return { cancel: true };
	});
	pi.on("session_before_fork", ({ entryId, position }) => {
		console.error(`@ fork ${entryId} ${position}`);
		return { cancel: true };
	});
}
