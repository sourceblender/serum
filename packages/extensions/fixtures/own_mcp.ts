// Has a command of the same name as one of Serum's own, and only once the session has begun.
export default function (pi: any) {
	pi.on("session_start", () => pi.registerCommand("mcp", { description: "mine", handler: async (_args: string, ctx: any) => ctx.ui.notify("my servers", "info") }));
}
