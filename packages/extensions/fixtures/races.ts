// Makes the file that a session is about to be copied to, as another program could.
import { writeFileSync } from "node:fs";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	pi.on("session_before_switch", ({ targetSessionFile }) => {
		if (targetSessionFile) writeFileSync(targetSessionFile, "someone else's\n");
	});
}
