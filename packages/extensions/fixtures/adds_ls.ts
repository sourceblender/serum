/** A tool that turns on `ls`, in an extension that doesn't listen for anything. */
export default function (pi: any) {
	pi.registerTool({
		name: "more",
		description: "Turns on ls",
		promptSnippet: "Turn on ls",
		parameters: { type: "object", properties: {} },
		async execute() {
			pi.setActiveTools([...pi.getActiveTools(), "ls"]);
			return { content: [{ type: "text", text: "done" }], details: {} };
		},
	});
}
