// Has a command of the same name as one of Serum's own.
export default function (pi: any) {
	pi.registerCommand("mcp", { description: "mine", handler: async (_args: string, ctx: any) => ctx.ui.notify("my servers", "info") });
}
