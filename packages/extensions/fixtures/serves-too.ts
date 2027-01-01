// Wants a name that `serves.ts` has, and can't take its servers away.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	try { pi.registerMcpServer("early-one", { command: "true" }); } catch (error) { console.error(`theirs: ${(error as Error).message.replace(/"[^"]*\/(\w+\.ts)"/g, '"$1"')}`); }
	pi.unregisterMcpServer("early-one");
	console.error(`all: ${pi.getMcpServers().map((one) => `${one.name} ${one.extensionPath.split("/").pop()}`).join(", ")}`);
}
