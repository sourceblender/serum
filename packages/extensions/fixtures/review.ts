// A command that looks something up and then asks the model about it.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	pi.registerCommand("review", {
		description: "Review something",
		handler: async (args) => {
			const { stdout } = await pi.exec("echo", ["changes in", args]);
			pi.sendUserMessage(`Review the ${stdout.trim()}`);
		},
	});
}
