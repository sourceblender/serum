import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/** A tool that has the calls next to it run one after another. */
export default function (pi: ExtensionAPI) {
	pi.registerTool({
		name: "step",
		label: "Step",
		description: "Takes a step",
		parameters: { type: "object", properties: {} } as any,
		executionMode: "sequential",
		async execute() {
			return { content: [{ type: "text", text: "stepped" }], details: {} };
		},
	});
}
